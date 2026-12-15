use serde::Serialize;
use serde_json::{json, Value};
use std::sync::{
    atomic::{AtomicU64, Ordering},
    Arc,
};
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;

pub const RELEASES_URL: &str = "https://github.com/railton/noteca/releases/latest";
pub const PROGRESS_EVENT: &str = "noteca://update-progress";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    available: bool,
    current_version: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    version: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    date: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    body: Option<String>,
    can_auto_install: bool,
    releases_url: &'static str,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct UpdateProgress {
    stage: &'static str,
    downloaded: u64,
    total: Option<u64>,
}

pub fn can_auto_install() -> bool {
    cfg!(target_os = "windows") || std::env::var_os("APPIMAGE").is_some()
}

pub async fn check(app: &AppHandle) -> std::result::Result<Value, String> {
    let current_version = app.package_info().version.to_string();
    let updater = app
        .updater()
        .map_err(|e| format!("Não foi possível inicializar o atualizador: {e}"))?;
    let maybe = updater
        .check()
        .await
        .map_err(|e| format!("Não foi possível verificar atualizações: {e}"))?;

    let info = match maybe {
        Some(update) => UpdateInfo {
            available: true,
            current_version,
            version: Some(update.version),
            date: update.date.map(|d| d.to_string()),
            body: update.body,
            can_auto_install: can_auto_install(),
            releases_url: RELEASES_URL,
        },
        None => UpdateInfo {
            available: false,
            current_version,
            version: None,
            date: None,
            body: None,
            can_auto_install: can_auto_install(),
            releases_url: RELEASES_URL,
        },
    };
    serde_json::to_value(info).map_err(|e| e.to_string())
}

pub async fn install(app: &AppHandle) -> std::result::Result<Value, String> {
    if !can_auto_install() {
        return Err(
            "Atualização direta indisponível neste tipo de pacote. Baixe a nova versão pela página de releases."
                .to_owned(),
        );
    }

    let updater = app
        .updater()
        .map_err(|e| format!("Não foi possível inicializar o atualizador: {e}"))?;
    let Some(update) = updater
        .check()
        .await
        .map_err(|e| format!("Não foi possível verificar atualizações: {e}"))?
    else {
        return Ok(json!({ "installed": false }));
    };

    let downloaded = Arc::new(AtomicU64::new(0));
    let app_chunk = app.clone();
    let app_finish = app.clone();
    let downloaded_chunk = Arc::clone(&downloaded);
    let downloaded_finish = Arc::clone(&downloaded);

    update
        .download_and_install(
            move |chunk_length, content_length| {
                let total_so_far =
                    downloaded_chunk.fetch_add(chunk_length as u64, Ordering::Relaxed)
                        + chunk_length as u64;
                let _ = app_chunk.emit(
                    PROGRESS_EVENT,
                    UpdateProgress {
                        stage: "downloading",
                        downloaded: total_so_far,
                        total: content_length,
                    },
                );
            },
            move || {
                let total_so_far = downloaded_finish.load(Ordering::Relaxed);
                let _ = app_finish.emit(
                    PROGRESS_EVENT,
                    UpdateProgress {
                        stage: "installing",
                        downloaded: total_so_far,
                        total: Some(total_so_far),
                    },
                );
            },
        )
        .await
        .map_err(|e| format!("Falha ao baixar ou instalar a atualização: {e}"))?;

    app.restart();
}

pub fn open_releases() -> std::result::Result<Value, String> {
    #[cfg(target_os = "windows")]
    let status = std::process::Command::new("cmd")
        .args(["/C", "start", "", RELEASES_URL])
        .spawn();

    #[cfg(target_os = "macos")]
    let status = std::process::Command::new("open")
        .arg(RELEASES_URL)
        .spawn();

    #[cfg(all(unix, not(target_os = "macos")))]
    let status = std::process::Command::new("xdg-open")
        .arg(RELEASES_URL)
        .spawn();

    status.map_err(|e| format!("Não foi possível abrir o navegador: {e}"))?;
    Ok(json!(true))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_update_info_and_releases_url() {
        assert_eq!(
            RELEASES_URL,
            "https://github.com/railton/noteca/releases/latest"
        );
        let info = UpdateInfo {
            available: true,
            current_version: "0.1.0".into(),
            version: Some("0.2.0".into()),
            date: None,
            body: Some("Novidades".into()),
            can_auto_install: true,
            releases_url: RELEASES_URL,
        };
        let value = serde_json::to_value(info).unwrap();
        assert_eq!(value["available"], true);
        assert_eq!(value["currentVersion"], "0.1.0");
        assert_eq!(value["version"], "0.2.0");
        assert_eq!(value["canAutoInstall"], true);
        assert_eq!(value["releasesUrl"], RELEASES_URL);
        assert!(value.get("date").is_none());
    }
}
