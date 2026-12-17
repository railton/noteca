// WebKitGTK may only expose text/uri-list in HTML drops. Authorize each
// native file once, without accepting filesystem paths from the webview.
use crate::{
    database::{Error, Result},
    images,
};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, WindowEvent};
use uuid::Uuid;

#[derive(Default)]
pub struct Pending(Mutex<HashMap<String, (Instant, PathBuf)>>);
const TTL: Duration = Duration::from_secs(300);

pub fn receive(window: &tauri::Window, event: &WindowEvent) {
    if let WindowEvent::DragDrop(DragDropEvent::Drop {
        paths, position, ..
    }) = event
    {
        let pending = window.state::<Pending>();
        let Ok(mut files) = pending.0.lock() else {
            return;
        };
        files.retain(|_, (time, _)| time.elapsed() < TTL);
        let mut tokens = Vec::new();
        for path in paths.iter().filter(|p| p.is_absolute()) {
            let token = Uuid::new_v4().to_string();
            files.insert(token.clone(), (Instant::now(), path.clone()));
            tokens.push(token);
        }
        drop(files);
        let _ = window.emit(
            "noteca-images",
            json!({"tokens":tokens,"x":position.x,"y":position.y}),
        );
    }
}
pub fn take(app: &AppHandle, token: &str) -> Result<Value> {
    let (time, path) = app
        .state::<Pending>()
        .0
        .lock()
        .map_err(|_| Error::Invalid)?
        .remove(token)
        .ok_or(Error::Invalid)?;
    if time.elapsed() >= TTL {
        return Err(Error::Invalid);
    }
    let meta = path.symlink_metadata()?;
    if !meta.is_file() || meta.len() > 10 * 1024 * 1024 {
        return Err(Error::Invalid);
    }
    let bytes = std::fs::read(&path)?;
    let mime = images::mime_type(&bytes)?;
    let name = path.file_name().ok_or(Error::Invalid)?.to_string_lossy();
    Ok(json!({"name":name,"url":crate::image_data_url(mime,&bytes)?}))
}
