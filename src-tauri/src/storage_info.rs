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
}
