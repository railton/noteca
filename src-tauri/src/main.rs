#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod automatic;
mod database;
#[cfg(target_os = "linux")]
mod drops;
mod images;
mod logging;
mod storage_info;
mod tray;
mod updater;
use database::{Backup, Error, Result};
use rusqlite::Connection;
use serde::Deserialize;
use serde_json::{json, Value};
use std::{io::Write, path::PathBuf, sync::Mutex};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::{DialogExt, FilePath};

struct Storage {
    db: Connection,
    pending: Option<Backup>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Request {
    Db {
        action: database::Action,
    },
    Import,
    AutoBackup,
    Export {
        name: String,
        text: String,
    },
    Backup,
    PartialBackup,
    CheckBackup,
    StorageInfo,
    CleanUnusedImages,
    TrayInfo,
    HideToTray,
    FrontendReady,
    Quit,
    CancelQuit,
    OpenData,
    Preview,
    Restore,
    Cancel,
    ClipboardImage,
    StoreImage {
        url: String,
    },
    #[cfg(target_os = "linux")]
    DroppedImage {
        token: String,
    },
    CheckUpdate,
    InstallUpdate,
    OpenReleases,
}

impl Request {
    /// Nome da operação para o registro de diagnóstico, sem os dados que ela carrega.
    fn name(&self) -> &'static str {
        match self {
            Request::Db { .. } => "db",
            Request::Import => "import",
            Request::AutoBackup => "autoBackup",
            Request::Export { .. } => "export",
            Request::Backup => "backup",
            Request::PartialBackup => "partialBackup",
            Request::CheckBackup => "checkBackup",
            Request::StorageInfo => "storageInfo",
            Request::CleanUnusedImages => "cleanUnusedImages",
            Request::TrayInfo => "trayInfo",
            Request::HideToTray => "hideToTray",
            Request::FrontendReady => "frontendReady",
            Request::Quit => "quit",
            Request::CancelQuit => "cancelQuit",
            Request::OpenData => "openData",
            Request::Preview => "preview",
            Request::Restore => "restore",
            Request::Cancel => "cancel",
            Request::ClipboardImage => "clipboardImage",
            Request::StoreImage { .. } => "storeImage",
            #[cfg(target_os = "linux")]
            Request::DroppedImage { .. } => "droppedImage",
            Request::CheckUpdate => "checkUpdate",
            Request::InstallUpdate => "installUpdate",
            Request::OpenReleases => "openReleases",
        }
    }
}

#[cfg(any(target_os = "linux", test))]
const MAX_CLIPBOARD_IMAGE_BYTES: usize = 10 * 1024 * 1024;

#[cfg(any(target_os = "linux", test))]
fn encode_base64(input: &[u8]) -> String {
    use base64::Engine;
    base64::engine::general_purpose::STANDARD.encode(input)
}

#[cfg(any(target_os = "linux", test))]
fn image_data_url(mime: &str, bytes: &[u8]) -> Result<Option<String>> {
    if bytes.is_empty() {
        return Ok(None);
    }
    if bytes.len() > MAX_CLIPBOARD_IMAGE_BYTES {
        return Err(Error::Invalid);
    }
    Ok(Some(format!("data:{mime};base64,{}", encode_base64(bytes))))
}

#[cfg(target_os = "linux")]
type ClipboardResult = Result<Option<String>>;

#[cfg(target_os = "linux")]
type ClipboardSlot = std::sync::Arc<Mutex<Option<std::sync::mpsc::Sender<ClipboardResult>>>>;

#[cfg(target_os = "linux")]
fn finish_clipboard(slot: &ClipboardSlot, value: ClipboardResult) {
    if let Ok(mut guard) = slot.lock() {
        if let Some(sender) = guard.take() {
            let _ = sender.send(value);
        }
    }
}

#[cfg(target_os = "linux")]
fn read_clipboard_image(app: &AppHandle) -> Result<Option<String>> {
    use std::sync::{mpsc, Arc};
    use std::time::Duration;

    let (tx, rx) = mpsc::channel::<Result<Option<String>>>();
    let slot = Arc::new(Mutex::new(Some(tx)));
    let main_slot = Arc::clone(&slot);

    if app
        .run_on_main_thread(move || {
            let clipboard = gtk::Clipboard::get(&gdk::SELECTION_CLIPBOARD);
            let png_atom = gdk::Atom::intern("image/png");
            clipboard.request_contents(&png_atom, move |cb, sel| {
                let bytes = sel.data();
                if !bytes.is_empty() {
                    finish_clipboard(&main_slot, image_data_url("image/png", &bytes));
                    return;
                }
                let img_slot = Arc::clone(&main_slot);
                cb.request_image(move |_, pixbuf| {
                    let res = match pixbuf {
                        Some(pb) => match pb.save_to_bufferv("png", &[]) {
                            Ok(png) => image_data_url("image/png", &png),
                            Err(_) => Ok(None),
                        },
                        None => Ok(None),
                    };
                    finish_clipboard(&img_slot, res);
                });
            });
        })
        .is_err()
    {
        return Ok(None);
    }

    match rx.recv_timeout(Duration::from_secs(5)) {
        Ok(res) => res,
        Err(_) => Ok(None),
    }
}

#[cfg(not(target_os = "linux"))]
fn read_clipboard_image(_app: &AppHandle) -> Result<Option<String>> {
    Ok(None)
}

fn selected(path: FilePath, extension: &str) -> Result<PathBuf> {
    let path = path.into_path().map_err(|_| Error::Invalid)?;
    if path
        .extension()
        .and_then(|s| s.to_str())
        .is_some_and(|s| s.eq_ignore_ascii_case(extension))
    {
        Ok(path)
    } else {
        Err(Error::Invalid)
    }
}

fn save(app: &AppHandle, name: &str, extension: &str, data: &[u8]) -> Result<Value> {
    let safe: String = name
        .chars()
        .filter(|c| c.is_alphanumeric() || " -_".contains(*c))
        .take(56)
        .collect();
    let file = app
        .dialog()
        .file()
        .add_filter(extension, &[extension])
        .set_file_name(format!("{}.{}", safe.trim(), extension))
        .blocking_save_file();
    let Some(file) = file else {
        return Ok(json!(false));
    };
    let path = selected(file, extension)?;
    let mut tmp = tempfile::NamedTempFile::new_in(path.parent().ok_or(Error::Invalid)?)?;
    tmp.write_all(data)?;
    tmp.as_file().sync_all()?;
    if extension == "md" {
        images::copy(
            std::str::from_utf8(data).map_err(|_| Error::Invalid)?,
            &app.path()
                .app_local_data_dir()
                .map_err(|_| Error::Invalid)?,
            path.parent().ok_or(Error::Invalid)?,
        )?;
    }
    tmp.persist(path).map_err(|e| Error::File(e.error))?;
    Ok(json!(true))
}

fn dispatch(app: AppHandle, storage: &Mutex<Storage>, input: Request) -> Result<Value> {
    let root = || app.path().app_local_data_dir().map_err(|_| Error::Invalid);
    let lock = || storage.lock().map_err(|_| Error::Invalid);
    match input {
        #[cfg(target_os = "linux")]
        Request::DroppedImage { token } => drops::take(&app, &token),
        Request::StoreImage { url } => Ok(json!(images::store(&root()?, &url)?)),
        Request::Db { action } => {
            let pref_update = match &action {
                database::Action::Preferences { value } => Some(value.clone()),
                _ => None,
            };
            let result = database::execute(&mut lock()?.db, action)?;
            if let Some(value) = pref_update {
                let _ = tray::sync(&app, &value);
            }
            Ok(result)
        }
        Request::AutoBackup => automatic::check(
            &lock()?.db,
            &app.path()
                .app_local_data_dir()
                .map_err(|_| Error::Invalid)?
                .join("backups"),
            chrono::Utc::now(),
        ),
        Request::Import => {
            let Some(files) = app
                .dialog()
                .file()
                .add_filter("Markdown", &["md"])
                .blocking_pick_files()
            else {
                return Ok(Value::Null);
            };
            let mut result = Vec::new();
            for file in files {
                let path = selected(file, "md")?;
                let text = std::fs::read_to_string(&path)?;
                if text.contains('\0') {
                    return Err(Error::Invalid);
                }
                images::copy(&text, path.parent().ok_or(Error::Invalid)?, &root()?)?;
                result.push(json!({"name":path.file_stem().and_then(|s| s.to_str()).unwrap_or("Sem título"),"text":text.trim_start_matches('\u{feff}')}));
            }
            Ok(Value::Array(result))
        }
        Request::Export { name, text } => save(&app, &name, "md", text.as_bytes()),
        Request::StorageInfo => storage_info::measure(&root()?, &lock()?.db),
        Request::CleanUnusedImages => storage_info::clean_unused(&root()?, &lock()?.db),
        Request::TrayInfo => Ok(tray::info(&app)),
        Request::HideToTray => Ok(json!(tray::hide_to_tray(&app))),
        Request::FrontendReady => {
            tray::mark_frontend_ready(&app);
            Ok(Value::Null)
        }
        Request::Quit => {
            tray::quit_now(&app);
            Ok(Value::Null)
        }
        Request::CancelQuit => {
            tray::cancel_quit(&app);
            Ok(Value::Null)
        }
        Request::OpenData => {
            let folder = root()?;
            #[cfg(target_os = "windows")]
            let opener = "explorer.exe";
            #[cfg(not(target_os = "windows"))]
            let opener = "xdg-open";
            let mut child = std::process::Command::new(opener).arg(folder).spawn()?;
            std::thread::spawn(move || {
                let _ = child.wait();
            });
            Ok(Value::Null)
        }
        Request::CheckBackup | Request::Backup | Request::PartialBackup => {
            let backup = database::inspect_backup(&lock()?.db)?;
            backup.validate()?;
            let issues = backup.issues();
            if matches!(input, Request::CheckBackup)
                || (!issues.is_empty() && !matches!(input, Request::PartialBackup))
            {
                return Ok(json!({"issues":issues}));
            }
            #[derive(serde::Serialize)]
            struct Export<'a> {
                #[serde(flatten)]
                backup: &'a Backup,
                #[serde(skip_serializing_if = "Vec::is_empty")]
                report: Vec<Value>,
            }
            let name = if issues.is_empty() {
                "Noteca-backup"
            } else {
                "Noteca-parcial"
            };
            save(
                &app,
                name,
                "json",
                &serde_json::to_vec_pretty(&Export {
                    backup: &backup,
                    report: issues,
                })?,
            )
        }
        Request::Preview => {
            lock()?.pending = None;
            let Some(file) = app
                .dialog()
                .file()
                .add_filter("Backup", &["json"])
                .blocking_pick_file()
            else {
                return Ok(Value::Null);
            };
            let backup: Backup = serde_json::from_slice(&std::fs::read(selected(file, "json")?)?)?;
            backup.validate()?;
            let summary = json!({"projects":backup.projects.len(),"notes":backup.notes.len(),"issues":backup.issues()});
            lock()?.pending = Some(backup);
            Ok(summary)
        }
        Request::Restore => {
            let mut state = lock()?;
            let backup = state.pending.take().ok_or(Error::Invalid)?;
            database::restore(&mut state.db, backup)?;
            let prefs = database::load_preferences(&state.db);
            drop(state);
            let _ = tray::sync(&app, &prefs);
            Ok(Value::Null)
        }
        Request::Cancel => {
            lock()?.pending = None;
            Ok(Value::Null)
        }
        Request::ClipboardImage => Ok(json!(read_clipboard_image(&app)?)),
        Request::CheckUpdate | Request::InstallUpdate | Request::OpenReleases => {
            Err(Error::Invalid)
        }
    }
}

#[tauri::command]
async fn request(app: AppHandle, input: Request) -> std::result::Result<Value, String> {
    match input {
        Request::CheckUpdate => return updater::check(&app).await,
        Request::InstallUpdate => return updater::install(&app).await,
        Request::OpenReleases => return updater::open_releases(),
        _ => {}
    }
    tauri::async_runtime::spawn_blocking(move || {
        let storage: State<'_, Mutex<Storage>> = app.state();
        let name = input.name();
        dispatch(app.clone(), &storage, input).map_err(|e| {
            log::warn!("Operação {name} falhou: {}", logging::detail(&e));
            e.to_string()
        })
    })
    .await
    .map_err(|_| "Falha na operação local.".to_owned())?
}

fn main() {
    logging::install_panic_hook();
    let builder = tauri::Builder::default()
        .plugin(logging::plugin())
        .manage(tray::TrayState::default());
    #[cfg(target_os = "linux")]
    let builder = builder.manage(drops::Pending::default());
    builder
        .on_window_event(|window, event| {
            #[cfg(target_os = "linux")]
            drops::receive(window, event);
            tray::on_window_event(window, event);
        })
        .plugin(tauri_plugin_single_instance::init(|app, argv, _| {
            if argv.iter().any(|arg| arg == "--toggle") {
                tray::toggle_window(app);
            } else {
                tray::show_window(app);
            }
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::SIZE
                        | tauri_plugin_window_state::StateFlags::POSITION
                        | tauri_plugin_window_state::StateFlags::MAXIMIZED,
                )
                .build(),
        )
        .register_asynchronous_uri_scheme_protocol("notecaimg", |ctx, req, responder| {
            let root = ctx.app_handle().path().app_local_data_dir();
            tauri::async_runtime::spawn_blocking(move || {
                let result = root.map_err(|_| Error::Invalid).and_then(|dir| {
                    images::read(
                        &dir,
                        &format!("images/{}", req.uri().path().trim_start_matches('/')),
                    )
                });
                let response =
                    tauri::http::Response::builder().header("X-Content-Type-Options", "nosniff");
                responder.respond(match result {
                    Ok(bytes) => response
                        .header(
                            "Content-Type",
                            images::mime_type(&bytes).unwrap_or("application/octet-stream"),
                        )
                        .body(bytes)
                        .unwrap(),
                    Err(_) => response.status(404).body(Vec::new()).unwrap(),
                });
            });
        })
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            logging::started(&app.package_info().version.to_string());
            setup(app).map_err(|e| {
                log::error!("Falha ao iniciar: {e}");
                e
            })
        })
        .invoke_handler(tauri::generate_handler![request])
        .run(tauri::generate_context!())
        .expect("Falha ao iniciar a Noteca");
}

fn setup(app: &mut tauri::App) -> std::result::Result<(), Box<dyn std::error::Error>> {
    let path = app.path().app_local_data_dir()?;
    std::fs::create_dir_all(&path)?;
    let mut db = Connection::open(path.join("noteca.sqlite3"))?;
    database::init(&mut db)?;
    #[cfg(target_os = "linux")]
    if let Some(window) = app.get_webview_window("main") {
        window.with_webview(|webview| {
            use webkit2gtk::{WebContextExt, WebViewExt};
            if let Some(context) = webview.inner().context() {
                context.set_spell_checking_enabled(true);
            }
        })?;
    }
    let initial_prefs = database::load_preferences(&db);
    app.manage(Mutex::new(Storage { db, pending: None }));
    let args: Vec<String> = std::env::args().collect();
    let start_hidden_arg = args.iter().any(|arg| arg == "--hidden");
    let toggle_arg = args.iter().any(|arg| arg == "--toggle");
    tray::init(app.handle(), &initial_prefs, start_hidden_arg, toggle_arg);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_clipboard_image_data_url() -> Result<()> {
        assert_eq!(encode_base64(b"hi"), "aGk=");
        assert_eq!(encode_base64(b"abc"), "YWJj");
        assert_eq!(image_data_url("image/png", b"")?, None);
        assert_eq!(
            image_data_url("image/png", b"abc")?,
            Some("data:image/png;base64,YWJj".to_owned())
        );
        let huge = vec![0u8; MAX_CLIPBOARD_IMAGE_BYTES + 1];
        assert!(image_data_url("image/png", &huge).is_err());
        Ok(())
    }
}
