use crate::{database::Result, images};
use rusqlite::Connection;
use serde_json::{json, Value};
use std::{collections::HashSet, fs, path::Path};

fn size(path: &Path) -> Result<u64> {
    match path.symlink_metadata() {
        Ok(meta) => Ok(if meta.is_file() { meta.len() } else { 0 }),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(0),
        Err(e) => Err(e.into()),
    }
}

fn files(folder: &Path) -> Result<Vec<(String, u64)>> {
    if !folder.try_exists()? || !folder.symlink_metadata()?.is_dir() {
        return Ok(Vec::new());
    }
    let mut files = Vec::new();
    for item in fs::read_dir(folder)? {
        let item = item?;
        if item.file_type()?.is_file() {
            files.push((
                item.file_name().to_string_lossy().into_owned(),
                item.metadata()?.len(),
            ));
        }
    }
    Ok(files)
}

// Also protect references in raw Markdown (reference definitions, angle brackets, HTML).
pub fn references(db: &Connection, conservative: bool) -> Result<HashSet<String>> {
    let mut refs = HashSet::new();
    let mut stmt=db.prepare("SELECT body FROM notes UNION ALL SELECT body FROM note_versions UNION ALL SELECT body FROM note_drafts")?;
    let mut rows = stmt.query([])?;
    while let Some(row) = rows.next()? {
        let text: String = row.get(0)?;
        if conservative {
            for (start, _) in text.match_indices("images/") {
                let file = text[start..]
                    .split(|c: char| !c.is_ascii_alphanumeric() && !matches!(c, '/' | '-' | '.'))
                    .next()
                    .unwrap_or_default();
                if images::managed(file) {
                    refs.insert(file.to_owned());
                }
            }
        } else {
            refs.extend(images::links(&text).map(str::to_owned));
        }
    }
    Ok(refs)
}

pub fn measure(root: &Path, db: &Connection) -> Result<Value> {
    let refs = references(db, true)?;
    let mut database = 0;
    for suffix in ["", "-wal", "-shm", "-journal"] {
        database += size(&root.join(format!("noteca.sqlite3{suffix}")))?;
    }
    let mut images = 0;
    let mut unused = 0;
    let mut unused_bytes = 0;
    for (name, len) in files(&root.join("images"))? {
        images += len;
        let file = name.strip_suffix(".sha256").unwrap_or(&name);
        let key = format!("images/{file}");
        if images::managed(&key) && !refs.contains(&key) {
            unused_bytes += len;
            if name == file {
                unused += 1
            }
        }
    }
    let backups: u64 = files(&root.join("backups"))?
        .into_iter()
        .filter(|(name, _)| name.starts_with("noteca-auto-") && name.ends_with(".json"))
        .map(|(_, bytes)| bytes)
        .sum();
    Ok(
        json!({"database":database,"images":images,"backups":backups,"unused":unused,"unusedBytes":unused_bytes}),
    )
}

pub fn clean_unused(root: &Path, db: &Connection) -> Result<Value> {
    let refs = references(db, true)?;
    let mut removed = 0u64;
    let mut freed_bytes = 0u64;
    let mut failed = 0u64;
    let mut candidates = Vec::new();
    for (name, len) in files(&root.join("images"))? {
        if name.ends_with(".sha256") {
            continue;
        }
        let key = format!("images/{name}");
        if images::managed(&key) && !refs.contains(&key) {
            let sidecar = if key.starts_with("images/img-") {
                size(&root.join(format!("{key}.sha256")))?
            } else {
                0
            };
            candidates.push((key, len + sidecar));
        }
    }
    for (key, bytes) in candidates {
        match images::remove_owned(root, &key) {
            Ok(()) => {
                removed += 1;
                freed_bytes += bytes;
            }
            Err(_) => {
                failed += 1;
            }
        }
    }
    let storage = measure(root, db)?;
    Ok(json!({
        "removed": removed,
        "freedBytes": freed_bytes,
        "failed": failed,
        "storage": storage,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn counts_only_local_files() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let root = dir.path();
        let mut db = Connection::open_in_memory()?;
        crate::database::init(&mut db)?;
        fs::write(root.join("noteca.sqlite3-wal"), b"wal")?;
        fs::create_dir(root.join("backups"))?;
        fs::write(root.join("backups/noteca-auto-example.json"), b"test")?;
        fs::write(root.join("backups/manual.json"), b"manual")?;
        images::store(root, "data:image/gif;base64,R0lGODlh")?;
        let usage = measure(root, &db)?;
        assert_eq!(usage["database"], 3);
        assert_eq!(usage["backups"], 4);
        assert_eq!(usage["unused"], 1);
        assert_eq!(usage["images"], 70);
        Ok(())
    }

    #[test]
    fn cleans_only_unreferenced_verified_images() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let root = dir.path();
        let mut db = Connection::open_in_memory()?;
        crate::database::init(&mut db)?;
        let used = images::store(root, "data:image/gif;base64,R0lGODlhAQAB")?;
        let orphan = images::store(root, "data:image/gif;base64,R0lGODlh")?;
        fs::write(root.join("images/external.txt"), b"keep")?;
        let t = "2026-12-17T00:00:00.000Z";
        let pid = "11111111-1111-4111-8111-111111111111";
        let nid = "22222222-2222-4222-8222-222222222222";
        let vid = "33333333-3333-4333-8333-333333333333";
        db.execute(
            "INSERT INTO projects(id,name,created,updated) VALUES(?,?,?,?)",
            [pid, "P", t, t],
        )?;
        db.execute(
            "INSERT INTO notes(id,project,title,body,created,updated) VALUES(?,?,?,?,?,?)",
            [nid, pid, "N", "sem imagem", t, t],
        )?;
        db.execute(
            "INSERT INTO note_versions(id,note_id,title,body,created) VALUES(?,?,?,?,?)",
            [vid, nid, "N", &format!("![ok]({used})"), t],
        )?;
        let res = clean_unused(root, &db)?;
        assert_eq!(res["removed"], 1);
        assert_eq!(res["failed"], 0);
        assert_eq!(res["freedBytes"], 70);
        assert_eq!(res["storage"]["unused"], 0);
        assert!(root.join(&used).is_file());
        assert!(!root.join(&orphan).exists());
        assert!(!root.join(format!("{orphan}.sha256")).exists());
        assert!(root.join("images/external.txt").is_file());
        Ok(())
    }
}
