use crate::database::Result;
use serde_json::{json, Value};
use std::{
    fs::OpenOptions,
    io::Write,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Mutex,
    },
    time::Duration,
};
#[cfg(not(target_os = "linux"))]
use tauri::tray::{MouseButton, MouseButtonState, TrayIconEvent};
use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

const TRAY_ID: &str = "noteca-tray";
const ITEM_TOGGLE: &str = "tray-toggle";
const ITEM_QUIT: &str = "tray-quit";

#[derive(Default)]
struct Config {
    tray_available: bool,
    tray_minimize: bool,
    tray_close: bool,
    tray_start_hidden: bool,
    shortcut: String,
    shortcut_active: bool,
    shortcut_failed: bool,
    language: String,
    toggle_item: Option<MenuItem<tauri::Wry>>,
    quit_item: Option<MenuItem<tauri::Wry>>,
}

pub struct TrayState {
    config: Mutex<Config>,
    quitting: AtomicBool,
    frontend_ready: AtomicBool,
}

impl Default for TrayState {
    fn default() -> Self {
        Self {
            config: Mutex::new(Config::default()),
            quitting: AtomicBool::new(false),
            frontend_ready: AtomicBool::new(false),
        }
    }
}

fn trace(event: &str) {
    if let Some(path) = std::env::var_os("NOTECA_TRACE_FILE") {
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(path) {
            let _ = writeln!(file, "{event}");
        }
    }
}

pub fn mark_frontend_ready(app: &AppHandle) {
    trace("frontend_ready");
    if let Some(state) = app.try_state::<TrayState>() {
        state.frontend_ready.store(true, Ordering::SeqCst);
    }
}

pub fn is_wayland() -> bool {
    #[cfg(target_os = "linux")]
    {
        std::env::var("XDG_SESSION_TYPE")
            .map(|v| v.eq_ignore_ascii_case("wayland"))
            .unwrap_or(false)
            || std::env::var_os("WAYLAND_DISPLAY").is_some_and(|v| !v.is_empty())
    }
    #[cfg(not(target_os = "linux"))]
    {
        false
    }
}

fn format_toggle_command(exe: &str) -> String {
    if exe.contains(' ') {
        format!("\"{exe}\" --toggle")
    } else {
        format!("{exe} --toggle")
    }
}

fn resolve_toggle_command(
    appimage: Option<&str>,
    stable_link: Option<&Path>,
    current_exe: Option<&Path>,
) -> String {
    if let Some(img) = appimage.filter(|s| !s.is_empty()) {
        if let Some(link) = stable_link {
            if let (Ok(link_real), Ok(img_real)) =
                (std::fs::canonicalize(link), std::fs::canonicalize(img))
            {
                if link_real == img_real {
                    return format_toggle_command(&link.to_string_lossy());
                }
            }
        }
        return format_toggle_command(img);
    }
    let exe = current_exe
        .map(|p| p.to_string_lossy().into_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "noteca".to_owned());
    format_toggle_command(&exe)
}

pub fn toggle_command() -> String {
    let appimage = std::env::var("APPIMAGE").ok();
    #[cfg(target_os = "linux")]
    let stable = std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/bin/noteca"));
    #[cfg(not(target_os = "linux"))]
    let stable: Option<PathBuf> = None;
    let current = std::env::current_exe().ok();
    resolve_toggle_command(appimage.as_deref(), stable.as_deref(), current.as_deref())
}

fn detect_system_language() -> &'static str {
    for key in ["LC_ALL", "LC_MESSAGES", "LANG"] {
        if let Ok(val) = std::env::var(key) {
            let trimmed = val.trim();
            if !trimmed.is_empty() && trimmed != "C" && trimmed != "POSIX" {
                return if trimmed.to_ascii_lowercase().starts_with("pt") {
                    "pt-BR"
                } else {
                    "en"
                };
            }
        }
    }
    "pt-BR"
}

fn resolve_language(pref: Option<&str>) -> &'static str {
    match pref {
        Some("en") => "en",
        Some("pt-BR") => "pt-BR",
        _ => detect_system_language(),
    }
}

fn labels(lang: &str) -> (&'static str, &'static str) {
    if lang == "en" {
        ("Show / hide Noteca", "Quit")
    } else {
        ("Mostrar / ocultar Noteca", "Sair")
    }
}

fn shortcut_error_message(lang: &str) -> String {
    if lang == "en" {
        "Could not register this shortcut. It may already be in use by another app.".to_owned()
    } else {
        "Não foi possível registrar este atalho. Ele pode estar em uso por outro aplicativo."
            .to_owned()
    }
}

fn build_menu(
    app: &AppHandle,
    lang: &str,
) -> tauri::Result<(Menu<tauri::Wry>, MenuItem<tauri::Wry>, MenuItem<tauri::Wry>)> {
    let (toggle_label, quit_label) = labels(lang);
    let toggle = MenuItem::with_id(app, ITEM_TOGGLE, toggle_label, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, ITEM_QUIT, quit_label, true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle, &quit])?;
    Ok((menu, toggle, quit))
}

fn show_window_on_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let was_minimized = window.is_minimized().unwrap_or(false);
        let _ = window.show();
        if was_minimized || window.is_minimized().unwrap_or(false) {
            let _ = window.unminimize();
        }
        let _ = window.set_focus();
    }
}

pub fn show_window(app: &AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || show_window_on_main(&handle));
}

fn hide_to_tray_on_main(app: &AppHandle) -> bool {
    let available = app
        .try_state::<TrayState>()
        .and_then(|s| s.config.lock().ok().map(|c| c.tray_available))
        .unwrap_or(false);
    if !available {
        return false;
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
        return true;
    }
    false
}

pub fn hide_to_tray(app: &AppHandle) -> bool {
    let available = app
        .try_state::<TrayState>()
        .and_then(|s| s.config.lock().ok().map(|c| c.tray_available))
        .unwrap_or(false);
    if !available {
        return false;
    }
    let (tx, rx) = mpsc::channel();
    let handle = app.clone();
    if app
        .run_on_main_thread(move || {
            let _ = tx.send(hide_to_tray_on_main(&handle));
        })
        .is_err()
    {
        return false;
    }
    rx.recv_timeout(Duration::from_secs(2)).unwrap_or(false)
}

fn force_exit_fallback() {
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(1));
        std::process::exit(0);
    });
}

fn quit_now_on_main(app: &AppHandle) {
    trace("quit_on_main");
    force_exit_fallback();
    if let Some(state) = app.try_state::<TrayState>() {
        state.quitting.store(true, Ordering::SeqCst);
    }
    let _ = app.remove_tray_by_id(TRAY_ID);
    app.exit(0);
}

pub fn quit_now(app: &AppHandle) {
    trace("quit_ipc");
    let handle = app.clone();
    if app
        .run_on_main_thread(move || quit_now_on_main(&handle))
        .is_err()
    {
        app.exit(0);
    }
}

pub fn cancel_quit(app: &AppHandle) {
    if let Some(state) = app.try_state::<TrayState>() {
        state.quitting.store(false, Ordering::SeqCst);
    }
    show_window(app);
}

fn toggle_with_mode_on_main(app: &AppHandle, require_focus: bool) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let visible = window.is_visible().unwrap_or(true);
    let minimized = window.is_minimized().unwrap_or(false);
    let focused = window.is_focused().unwrap_or(false);
    let should_hide = visible && !minimized && (!require_focus || focused);
    if should_hide {
        if !hide_to_tray_on_main(app) {
            let _ = window.minimize();
        }
    } else {
        show_window_on_main(app);
    }
}

// Tray clicks and tray menu items steal focus before firing, so toggle strictly on visibility.
pub fn toggle_from_tray(app: &AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || toggle_with_mode_on_main(&handle, false));
}

// Global shortcuts bring an unfocused window to the front on Windows/X11; on Wayland toggle visibility directly.
pub fn toggle_window(app: &AppHandle) {
    let handle = app.clone();
    let require_focus = !is_wayland();
    let _ = app.run_on_main_thread(move || toggle_with_mode_on_main(&handle, require_focus));
}

fn maybe_hide_on_minimize(app: &AppHandle) {
    let Some(state) = app.try_state::<TrayState>() else {
        return;
    };
    if state.quitting.load(Ordering::SeqCst) {
        return;
    }
    let should_hide = state
        .config
        .lock()
        .ok()
        .is_some_and(|c| c.tray_available && c.tray_minimize);
    if should_hide {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.hide();
        }
    }
}

pub fn init(app: &AppHandle, prefs: &Value, start_hidden_arg: bool, toggle_arg: bool) {
    let lang = resolve_language(prefs.get("language").and_then(Value::as_str));
    let icon = Image::from_bytes(include_bytes!("../icons/32x32.png"));
    let menu_parts = build_menu(app, lang);
    let mut items_to_store: Option<(MenuItem<tauri::Wry>, MenuItem<tauri::Wry>)> = None;

    let built = match (icon, menu_parts) {
        (Ok(icon), Ok((menu, toggle_item, quit_item))) => {
            items_to_store = Some((toggle_item, quit_item));
            let builder = TrayIconBuilder::with_id(TRAY_ID)
                .icon(icon)
                .tooltip("Noteca")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    ITEM_TOGGLE => toggle_from_tray(app),
                    ITEM_QUIT => {
                        if let Some(state) = app.try_state::<TrayState>() {
                            state.quitting.store(true, Ordering::SeqCst);
                        }
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.emit("noteca-quit", ());
                            let handle = app.clone();
                            std::thread::spawn(move || {
                                std::thread::sleep(Duration::from_secs(3));
                                let still_quitting = handle
                                    .try_state::<TrayState>()
                                    .is_some_and(|s| s.quitting.load(Ordering::SeqCst));
                                let hidden = handle
                                    .get_webview_window("main")
                                    .is_none_or(|w| !w.is_visible().unwrap_or(false));
                                if still_quitting && hidden {
                                    quit_now(&handle);
                                }
                            });
                        } else {
                            quit_now(app);
                        }
                    }
                    _ => {}
                });
            #[cfg(not(target_os = "linux"))]
            let builder =
                builder
                    .show_menu_on_left_click(false)
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            toggle_from_tray(tray.app_handle());
                        }
                    });
            builder.build(app)
        }
        _ => Err(tauri::Error::AssetNotFound("tray".into())),
    };
    let tray_available = built.is_ok();
    if let Some(state) = app.try_state::<TrayState>() {
        if let Ok(mut cfg) = state.config.lock() {
            cfg.tray_available = tray_available;
            cfg.language = lang.to_owned();
            if tray_available {
                if let Some((toggle_item, quit_item)) = items_to_store {
                    cfg.toggle_item = Some(toggle_item);
                    cfg.quit_item = Some(quit_item);
                }
            }
        }
    }

    #[cfg(target_os = "linux")]
    if let Some(window) = app.get_webview_window("main") {
        if let Ok(gtk_win) = window.gtk_window() {
            use gtk::prelude::WidgetExt;
            let app_handle = app.clone();
            gtk_win.connect_window_state_event(move |_, event| {
                let changed = event.changed_mask();
                let state = event.new_window_state();
                if changed.contains(gdk::WindowState::ICONIFIED)
                    && state.contains(gdk::WindowState::ICONIFIED)
                {
                    let handle = app_handle.clone();
                    gtk::glib::idle_add_local_once(move || maybe_hide_on_minimize(&handle));
                }
                gtk::glib::Propagation::Proceed
            });
        }
    }

    let _ = sync(app, prefs);

    let pref_start_hidden = prefs
        .get("trayStartHidden")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let should_start_hidden =
        !toggle_arg && (start_hidden_arg || pref_start_hidden) && tray_available;
    if !should_start_hidden {
        show_window_on_main(app);
    }
    #[cfg(target_os = "windows")]
    let hwnd_info = app
        .get_webview_window("main")
        .and_then(|w| w.hwnd().ok())
        .map(|h| format!(" hwnd={:?}", h.0))
        .unwrap_or_default();
    #[cfg(not(target_os = "windows"))]
    let hwnd_info = String::new();
    trace(&format!(
        "init_done tray_available={tray_available}{hwnd_info}"
    ));
}

pub fn sync(app: &AppHandle, prefs: &Value) -> Result<Value> {
    let tray_minimize = prefs
        .get("trayMinimize")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let tray_close = prefs
        .get("trayClose")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let tray_start_hidden = prefs
        .get("trayStartHidden")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let shortcut = prefs
        .get("globalShortcut")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_owned();
    let lang = resolve_language(prefs.get("language").and_then(Value::as_str)).to_owned();

    let (prev_shortcut, prev_failed, prev_lang, tray_available, toggle_item, quit_item) = {
        let state = app.state::<TrayState>();
        let Ok(cfg) = state.config.lock() else {
            return Ok(info(app));
        };
        (
            cfg.shortcut.clone(),
            cfg.shortcut_failed,
            cfg.language.clone(),
            cfg.tray_available,
            cfg.toggle_item.clone(),
            cfg.quit_item.clone(),
        )
    };

    // Update menu item labels on the main thread instead of replacing the GtkMenu,
    // which avoids breaking libayatana-appindicator / ubuntu-appindicators dbusmenu state.
    if tray_available && prev_lang != lang {
        let (toggle_label, quit_label) = labels(&lang);
        let _ = app.run_on_main_thread(move || {
            if let Some(item) = toggle_item {
                let _ = item.set_text(toggle_label);
            }
            if let Some(item) = quit_item {
                let _ = item.set_text(quit_label);
            }
        });
    }

    let wayland = is_wayland();
    let mut shortcut_active = false;
    let mut shortcut_failed = false;

    if !wayland && prev_shortcut != shortcut {
        if !prev_shortcut.is_empty() {
            let _ = app.global_shortcut().unregister(prev_shortcut.as_str());
        }
        if !shortcut.is_empty() {
            match app
                .global_shortcut()
                .on_shortcut(shortcut.as_str(), |app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        toggle_window(app);
                    }
                }) {
                Ok(()) => shortcut_active = true,
                Err(_) => shortcut_failed = true,
            }
        }
    } else if !wayland && !shortcut.is_empty() {
        shortcut_active = app.global_shortcut().is_registered(shortcut.as_str());
        shortcut_failed = !shortcut_active && prev_failed;
    }

    if let Some(state) = app.try_state::<TrayState>() {
        if let Ok(mut cfg) = state.config.lock() {
            cfg.tray_minimize = tray_minimize;
            cfg.tray_close = tray_close;
            cfg.tray_start_hidden = tray_start_hidden;
            cfg.shortcut = shortcut;
            cfg.shortcut_active = shortcut_active;
            cfg.shortcut_failed = shortcut_failed;
            cfg.language = lang;
        }
    }
    Ok(info(app))
}

pub fn info(app: &AppHandle) -> Value {
    let (tray_available, shortcut_active, shortcut_error) = app
        .try_state::<TrayState>()
        .and_then(|s| {
            s.config.lock().ok().map(|c| {
                let err = if c.shortcut_failed && !c.shortcut.is_empty() {
                    Some(shortcut_error_message(&c.language))
                } else {
                    None
                };
                (c.tray_available, c.shortcut_active, err)
            })
        })
        .unwrap_or((false, false, None));
    json!({
        "trayAvailable": tray_available,
        "wayland": is_wayland(),
        "toggleCommand": toggle_command(),
        "shortcutActive": shortcut_active,
        "shortcutError": shortcut_error,
    })
}

pub fn on_window_event(window: &tauri::Window, event: &WindowEvent) {
    match event {
        WindowEvent::CloseRequested { api, .. } if window.label() == "main" => {
            let app = window.app_handle();
            let ready = app
                .try_state::<TrayState>()
                .is_some_and(|s| s.frontend_ready.load(Ordering::SeqCst));
            trace(&format!("close_requested ready={ready}"));
            if ready {
                api.prevent_close();
                let _ = window.emit("noteca-close-requested", ());
            } else {
                quit_now_on_main(app);
            }
        }
        WindowEvent::Resized(_) => {
            if window.is_minimized().unwrap_or(false) {
                maybe_hide_on_minimize(window.app_handle());
            }
        }
        WindowEvent::Destroyed if window.label() == "main" => {
            trace("window_destroyed");
            force_exit_fallback();
            let app = window.app_handle();
            let _ = app.remove_tray_by_id(TRAY_ID);
            app.exit(0);
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_toggle_command() {
        let cmd = toggle_command();
        assert!(cmd.ends_with(" --toggle"));
        assert_eq!(
            format_toggle_command("/home/user/My Apps/Noteca.AppImage"),
            "\"/home/user/My Apps/Noteca.AppImage\" --toggle"
        );
    }

    #[test]
    fn prefers_stable_symlink_when_pointing_to_appimage() -> std::io::Result<()> {
        let dir = tempfile::tempdir()?;
        let img = dir.path().join("Noteca-0.1.6-x86_64.AppImage");
        std::fs::write(&img, b"fake")?;
        #[cfg(unix)]
        {
            let link = dir.path().join("noteca");
            std::os::unix::fs::symlink(&img, &link)?;
            let cmd = resolve_toggle_command(
                Some(&img.to_string_lossy()),
                Some(&link),
                Some(Path::new("/usr/bin/other")),
            );
            assert_eq!(cmd, format_toggle_command(&link.to_string_lossy()));

            let other = dir.path().join("other");
            std::fs::write(&other, b"other")?;
            let fallback = resolve_toggle_command(
                Some(&img.to_string_lossy()),
                Some(&other),
                Some(Path::new("/usr/bin/other")),
            );
            assert_eq!(fallback, format_toggle_command(&img.to_string_lossy()));
        }
        Ok(())
    }

    #[test]
    fn returns_localized_tray_labels_and_errors() {
        assert_eq!(labels("pt-BR"), ("Mostrar / ocultar Noteca", "Sair"));
        assert_eq!(labels("en"), ("Show / hide Noteca", "Quit"));
        assert_eq!(resolve_language(Some("en")), "en");
        assert_eq!(resolve_language(Some("pt-BR")), "pt-BR");
        assert!(shortcut_error_message("pt-BR").contains("registrar este atalho"));
        assert!(shortcut_error_message("en").contains("register this shortcut"));
    }
}
