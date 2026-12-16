use crate::database::{self, Error, Result};
use chrono::{DateTime, Utc};
use rusqlite::{Connection, OptionalExtension};
use serde_json::{json, Value};
use std::{fs, path::Path};
use uuid::Uuid;

const KEEP: usize = 7;

pub fn check(db: &Connection, directory: &Path, now: DateTime<Utc>) -> Result<Value> {
    let prefs: Option<String> = db
        .query_row("SELECT data FROM preferences", [], |row| row.get(0))
        .optional()?;
    let settings: Value = serde_json::from_str(prefs.as_deref().unwrap_or("{}"))?;
    let hours = settings["backupHours"].as_i64().unwrap_or_default();
    if !matches!(hours, 1 | 6 | 24 | 168) {
        return Ok(Value::Null);
    }
    fs::create_dir_all(directory)?;
    let mut copies = Vec::new();
    for entry in fs::read_dir(directory)? {
        let entry = entry?;
        let name = entry.file_name();
        let Some(id) = name
            .to_str()
            .and_then(|s| s.strip_prefix("noteca-auto-"))
            .and_then(|s| s.strip_suffix(".json"))
        else {
            continue;
        };
        if Uuid::parse_str(id).is_ok() && entry.file_type()?.is_file() {
            copies.push((
                DateTime::<Utc>::from(entry.metadata()?.modified()?),
                entry.path(),
            ));
        }
    }
    copies.sort();
    let last = copies.last().map(|(time, _)| *time);
    let mut saved = last;
    if last.is_none_or(|time| {
        time > now + chrono::Duration::minutes(1) || now - time >= chrono::Duration::hours(hours)
    }) {
        let backup = database::snapshot(db)?;
        backup.validate()?;
        let mut temporary = tempfile::NamedTempFile::new_in(directory)?;
        serde_json::to_writer(&mut temporary, &backup)?;
        temporary.as_file().sync_all()?;
        let file = temporary
            .persist_noclobber(directory.join(format!("noteca-auto-{}.json", Uuid::new_v4())))
            .map_err(|e| Error::File(e.error))?;
        saved = Some(DateTime::<Utc>::from(file.metadata()?.modified()?));
        for (_, path) in copies.iter().take(copies.len().saturating_sub(KEEP - 1)) {
            fs::remove_file(path)?;
        }
    }
    Ok(json!({"saved":saved.map(|time| time.to_rfc3339()),"directory":directory}))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn restore_scheduled_copy_into_clean_database() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        database::init(&mut db)?;
        let project = database::execute(
            &mut db,
            serde_json::from_value(json!({"op":"project","name":"Projeto"}))?,
        )?;
        database::execute(
            &mut db,
            serde_json::from_value(json!({
                "op":"create","project":project,"title":"Teste","body":"**conteúdo**"
            }))?,
        )?;
        db.execute(
            "INSERT INTO preferences VALUES(1,?)",
            [r#"{"backupHours":6}"#],
        )?;
        let directory = tempfile::tempdir()?;
        check(&db, directory.path(), Utc::now())?;
        let path = fs::read_dir(directory.path())?.next().unwrap()?.path();
        let mut clean = Connection::open_in_memory()?;
        database::init(&mut clean)?;
        database::restore(&mut clean, serde_json::from_slice(&fs::read(path)?)?)?;
        let restored = serde_json::to_value(database::snapshot(&clean)?)?;
        let original = serde_json::to_value(database::snapshot(&db)?)?;
        for field in ["projects", "notes", "preferences"] {
            assert_eq!(original[field], restored[field]);
        }
        assert_eq!(restored["notes"][0]["bodyMarkdown"], "**conteúdo**");
        Ok(())
    }

    #[test]
    fn rotation_and_disabled_schedule() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        database::init(&mut db)?;
        let temp = tempfile::tempdir()?;
        let root = temp.path();
        assert!(check(&db, root, Utc::now())?.is_null());
        db.execute(
            "INSERT INTO preferences VALUES(1,?)",
            [r#"{"backupHours":1}"#],
        )?;
        fs::write(root.join("manual.json"), b"manual")?;
        let first = check(&db, root, Utc::now())?;
        assert_eq!(first, check(&db, root, Utc::now())?);
        assert_eq!(fs::read_dir(root)?.count(), 2);
        for _ in 0..9 {
            check(&db, root, Utc::now() + chrono::Duration::hours(2))?;
        }
        assert_eq!(fs::read_dir(root)?.count(), KEEP + 1);
        assert_eq!(fs::read(root.join("manual.json"))?, b"manual");
        for file in fs::read_dir(root)? {
            let path = file?.path();
            if path != root.join("manual.json") {
                serde_json::from_slice::<database::Backup>(&fs::read(path)?)?.validate()?;
            }
        }
        Ok(())
    }
}
