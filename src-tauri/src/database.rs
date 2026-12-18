use crate::images;
use chrono::{DateTime, SecondsFormat, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeSet, HashMap, HashSet};
use uuid::Uuid;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("Falha no banco local. Verifique o espaço e as permissões e tente novamente.")]
    Sql(#[from] rusqlite::Error),
    #[error("Não foi possível acessar o arquivo selecionado.")]
    File(#[from] std::io::Error),
    #[error("Formato inválido ou versão de backup incompatível.")]
    Format(#[from] serde_json::Error),
    #[error("Dados inválidos ou desatualizados. Verifique a operação.")]
    Invalid,
    #[error("Backup interrompido. Há imagens ausentes ou corrompidas. Verifique o armazenamento nas configurações.")]
    MissingImage,
}
pub type Result<T> = std::result::Result<T, Error>;

const MAX_VERSIONS_PER_NOTE: i64 = 30;
const MAX_TAGS_PER_NOTE: usize = 20;

fn check(ok: bool) -> Result<()> {
    if ok {
        Ok(())
    } else {
        Err(Error::Invalid)
    }
}

fn now() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    id: String,
    name: String,
    created_at: String,
    updated_at: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    id: String,
    project_id: String,
    title: String,
    body_markdown: String,
    created_at: String,
    updated_at: String,
    #[serde(default)]
    revision: i64,
    #[serde(default)]
    favorite: bool,
    #[serde(default)]
    archived_at: Option<String>,
    #[serde(default)]
    deleted_at: Option<String>,
    #[serde(default)]
    tags: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteSummary {
    id: String,
    project_id: String,
    title: String,
    preview: String,
    created_at: String,
    updated_at: String,
    revision: i64,
    favorite: bool,
    archived_at: Option<String>,
    deleted_at: Option<String>,
    tags: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TagCount {
    name: String,
    count: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceLoad {
    projects: Vec<Project>,
    notes: Vec<NoteSummary>,
    tags: Vec<TagCount>,
    preferences: Value,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteVersion {
    id: String,
    note_id: String,
    title: String,
    body_markdown: String,
    created_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteVersionSummary {
    id: String,
    note_id: String,
    title: String,
    preview: String,
    created_at: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Backup {
    schema_version: u8,
    #[serde(default, skip_serializing_if = "images::Images::is_empty")]
    images: images::Images,
    #[serde(default, skip_serializing_if = "images::Images::is_empty")]
    image_hashes: images::Images,
    #[serde(default, skip_serializing_if = "BTreeSet::is_empty")]
    pub missing_images: BTreeSet<String>,
    exported_at: String,
    pub projects: Vec<Project>,
    pub notes: Vec<Note>,
    #[serde(default)]
    pub versions: Vec<NoteVersion>,
    preferences: Value,
}

fn preview_of(body: &str) -> String {
    let mut out = String::with_capacity(body.len().min(280));
    let mut rest = body;
    while let Some(pos) = rest.find("data:image/") {
        out.push_str(&rest[..pos]);
        rest = &rest[pos..];
        if let Some(end) = rest.find(')') {
            rest = &rest[end..];
        } else {
            rest = "";
            break;
        }
        if out.len() >= 280 {
            break;
        }
    }
    if out.len() < 280 {
        out.push_str(rest);
    }
    out.chars().take(280).collect()
}

fn normalize_tags(input: &[String]) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for raw in input {
        let cleaned = raw
            .trim()
            .trim_start_matches('#')
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        if cleaned.is_empty() {
            continue;
        }
        let limited: String = cleaned.chars().take(40).collect();
        let key = limited.to_lowercase();
        if seen.insert(key) {
            out.push(limited);
            if out.len() >= MAX_TAGS_PER_NOTE {
                break;
            }
        }
    }
    out
}

fn valid_id(id: &str) -> bool {
    Uuid::parse_str(id).is_ok()
}

fn valid_date(s: &str) -> bool {
    DateTime::parse_from_rfc3339(s).is_ok()
}

fn validate_features(v: &Value) -> bool {
    let Some(obj) = v.as_object() else {
        return false;
    };
    obj.iter().all(|(k, val)| {
        matches!(
            k.as_str(),
            "favorites" | "tags" | "recents" | "archive" | "trash" | "history"
        ) && val.is_boolean()
    })
}

fn validate_preferences(p: &Value) -> Result<()> {
    for (k, v) in p.as_object().ok_or(Error::Invalid)? {
        let s = v.as_str().unwrap_or("");
        check(match k.as_str() {
            "theme" => matches!(s, "system" | "light" | "dark"),
            "language" => matches!(s, "system" | "pt-BR" | "en"),
            "editorMode" => matches!(s, "markdown" | "visual"),
            "noteSort" => matches!(s, "updated-desc" | "title-asc" | "created-desc"),
            "lastProjectId" | "lastNoteId" => valid_id(s) || v.is_null(),
            "projectsWidth" => v.as_u64().is_some_and(|n| (200..=320).contains(&n)),
            "notesWidth" => v.as_u64().is_some_and(|n| (280..=440).contains(&n)),
            "features" => validate_features(v),
            "checkUpdates" | "spellcheck" | "trayMinimize" | "trayClose" | "trayStartHidden" => {
                v.is_boolean()
            }
            "globalShortcut" => v.as_str().is_some_and(|s| {
                s.len() <= 40
                    && s.bytes()
                        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'-' | b' '))
            }),
            "fontSize" => v.as_u64().is_some_and(|n| (12..=24).contains(&n)),
            "fontFamily" => matches!(s, "system" | "serif" | "mono"),
            "backupHours" => matches!(v.as_u64(), Some(0 | 1 | 6 | 24 | 168)),
            "projectOrder" => v.as_array().is_some_and(|ids| {
                let mut seen = HashSet::new();
                ids.iter().all(|id| {
                    id.as_str()
                        .is_some_and(|id| valid_id(id) && seen.insert(id))
                })
            }),
            _ => false,
        })?;
    }
    Ok(())
}

fn data_dir(db: &Connection) -> std::path::PathBuf {
    std::path::Path::new(db.path().unwrap_or(""))
        .parent()
        .unwrap_or(std::path::Path::new(""))
        .to_path_buf()
}
impl Backup {
    fn references(&self) -> impl Iterator<Item = &str> {
        self.notes
            .iter()
            .map(|n| n.body_markdown.as_str())
            .chain(self.versions.iter().map(|v| v.body_markdown.as_str()))
            .flat_map(images::links)
    }

    pub fn issues(&self) -> Vec<Value> {
        let mut rows = Vec::new();
        for (title, body, history) in self
            .notes
            .iter()
            .map(|n| (&n.title, &n.body_markdown, false))
            .chain(
                self.versions
                    .iter()
                    .map(|v| (&v.title, &v.body_markdown, true)),
            )
        {
            for name in images::links(body)
                .filter(|n| self.missing_images.contains(*n))
                .collect::<BTreeSet<_>>()
            {
                rows.push(json!({"title":title,"file":name,"history":history}));
            }
        }
        rows
    }
    pub fn validate(&self) -> Result<()> {
        check(
            self.schema_version == 4
                || (self.missing_images.is_empty() && self.image_hashes.is_empty()),
        )?;
        check(matches!(self.schema_version, 1..=4) && valid_date(&self.exported_at))?;
        images::verify(
            &self.images,
            &self.image_hashes,
            &self.missing_images,
            self.references(),
        )?;
        validate_preferences(&self.preferences)?;
        let mut projects = HashSet::new();
        for p in &self.projects {
            check(
                valid_id(&p.id)
                    && projects.insert(&p.id)
                    && !p.name.trim().is_empty()
                    && valid_date(&p.created_at)
                    && valid_date(&p.updated_at),
            )?;
        }
        let mut notes = HashSet::new();
        for n in &self.notes {
            check(
                valid_id(&n.id)
                    && notes.insert(&n.id)
                    && projects.contains(&n.project_id)
                    && valid_date(&n.created_at)
                    && valid_date(&n.updated_at)
                    && n.archived_at.as_deref().is_none_or(valid_date)
                    && n.deleted_at.as_deref().is_none_or(valid_date)
                    && n.revision >= 0
                    && n.revision < i64::MAX,
            )?;
        }
        let mut versions = HashSet::new();
        for v in &self.versions {
            check(
                valid_id(&v.id)
                    && versions.insert(&v.id)
                    && notes.contains(&v.note_id)
                    && valid_date(&v.created_at),
            )?;
        }
        Ok(())
    }
}

pub fn init(db: &mut Connection) -> Result<()> {
    db.busy_timeout(std::time::Duration::from_secs(5))?;
    db.execute_batch("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;")?;
    let tx = db.transaction()?;
    let mut version: i64 = tx.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if version == 0 {
        tx.execute_batch(include_str!("../migrations/001.sql"))?;
        version = 1;
    }
    if version == 1 {
        tx.execute_batch(include_str!("../migrations/002.sql"))?;
        version = 2;
    }
    if version != 2 {
        return Err(Error::Invalid);
    }
    tx.execute_batch(
        "UPDATE notes SET (title,body,updated,revision) =
      (SELECT title,body,updated,revision+1 FROM note_drafts WHERE id=notes.id)
      WHERE EXISTS (SELECT 1 FROM note_drafts WHERE id=notes.id AND revision=notes.revision);
      DELETE FROM note_drafts;",
    )?;
    tx.commit()?;
    Ok(())
}

fn load_note_tags_map(db: &Connection) -> Result<HashMap<String, Vec<String>>> {
    let mut stmt = db.prepare(
        "SELECT nt.note_id, t.name FROM note_tags nt
         JOIN tags t ON t.id = nt.tag_id
         ORDER BY lower(t.name)",
    )?;
    let mut map: HashMap<String, Vec<String>> = HashMap::new();
    let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
    for row in rows {
        let (note_id, tag) = row?;
        map.entry(note_id).or_default().push(tag);
    }
    Ok(map)
}

fn set_note_tags(tx: &Connection, note_id: &str, tags: &[String]) -> Result<()> {
    tx.execute("DELETE FROM note_tags WHERE note_id=?", [note_id])?;
    for name in normalize_tags(tags) {
        let existing: Option<String> = tx
            .query_row(
                "SELECT id FROM tags WHERE name = ? COLLATE NOCASE",
                [&name],
                |r| r.get(0),
            )
            .optional()?;
        let tag_id = match existing {
            Some(id) => id,
            None => {
                let id = Uuid::new_v4().to_string();
                tx.execute("INSERT INTO tags(id, name) VALUES(?, ?)", params![id, name])?;
                id
            }
        };
        tx.execute(
            "INSERT OR IGNORE INTO note_tags(note_id, tag_id) VALUES(?, ?)",
            params![note_id, tag_id],
        )?;
    }
    tx.execute(
        "DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)",
        [],
    )?;
    Ok(())
}

fn record_version(tx: &Connection, note_id: &str, title: &str, body: &str, at: &str) -> Result<()> {
    if body.trim().is_empty() && (title.trim().is_empty() || title == "Sem título") {
        return Ok(());
    }
    let last: Option<(String, String)> = tx
        .query_row(
            "SELECT title, body FROM note_versions WHERE note_id=? ORDER BY created DESC, rowid DESC LIMIT 1",
            [note_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
    if let Some((lt, lb)) = last {
        if lt == title && lb == body {
            return Ok(());
        }
    }
    let id = Uuid::new_v4().to_string();
    tx.execute(
        "INSERT INTO note_versions(id, note_id, title, body, created) VALUES(?, ?, ?, ?, ?)",
        params![id, note_id, title, body, at],
    )?;
    tx.execute(
        "DELETE FROM note_versions WHERE note_id=?1 AND id NOT IN (
           SELECT id FROM note_versions WHERE note_id=?1 ORDER BY created DESC, rowid DESC LIMIT ?2
         )",
        params![note_id, MAX_VERSIONS_PER_NOTE],
    )?;
    Ok(())
}

pub fn snapshot(db: &Connection) -> Result<Backup> {
    let backup = inspect_backup(db)?;
    if !backup.missing_images.is_empty() {
        return Err(Error::MissingImage);
    }
    Ok(backup)
}
pub fn inspect_backup(db: &Connection) -> Result<Backup> {
    let mut stmt =
        db.prepare("SELECT id,name,created,updated FROM projects ORDER BY created,rowid")?;
    let projects = stmt
        .query_map([], |r| {
            Ok(Project {
                id: r.get(0)?,
                name: r.get(1)?,
                created_at: r.get(2)?,
                updated_at: r.get(3)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut tags_map = load_note_tags_map(db)?;
    let mut stmt = db.prepare(
        "SELECT id,project,title,body,created,updated,revision,pinned,archived_at,deleted_at
         FROM notes ORDER BY updated DESC,rowid DESC",
    )?;
    let notes = stmt
        .query_map([], |r| {
            let id: String = r.get(0)?;
            let tags = tags_map.remove(&id).unwrap_or_default();
            Ok(Note {
                id,
                project_id: r.get(1)?,
                title: r.get(2)?,
                body_markdown: r.get(3)?,
                created_at: r.get(4)?,
                updated_at: r.get(5)?,
                revision: r.get(6)?,
                favorite: r.get::<_, i64>(7)? != 0,
                archived_at: r.get(8)?,
                deleted_at: r.get(9)?,
                tags,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut stmt = db.prepare(
        "SELECT id,note_id,title,body,created FROM note_versions ORDER BY created DESC,rowid DESC",
    )?;
    let versions = stmt
        .query_map([], |r| {
            Ok(NoteVersion {
                id: r.get(0)?,
                note_id: r.get(1)?,
                title: r.get(2)?,
                body_markdown: r.get(3)?,
                created_at: r.get(4)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let data: Option<String> = db
        .query_row("SELECT data FROM preferences", [], |r| r.get(0))
        .optional()?;
    let mut backup = Backup {
        schema_version: 2,
        images: images::Images::new(),
        image_hashes: images::Images::new(),
        missing_images: BTreeSet::new(),
        exported_at: now(),
        projects,
        notes,
        versions,
        preferences: serde_json::from_str(data.as_deref().unwrap_or("{}"))?,
    };
    let root = data_dir(db);
    for name in backup
        .references()
        .map(str::to_owned)
        .collect::<BTreeSet<_>>()
    {
        match images::read(&root, &name) {
            Ok(bytes) => {
                if name.starts_with("images/img-") {
                    backup
                        .image_hashes
                        .insert(name.clone(), images::digest(&bytes));
                }
                backup.images.insert(name, images::encoded(&bytes));
            }
            Err(_) => {
                backup.missing_images.insert(name);
            }
        }
    }
    if !backup.missing_images.is_empty() || !backup.image_hashes.is_empty() {
        backup.schema_version = 4
    } else if !backup.images.is_empty() {
        backup.schema_version = 3
    }
    Ok(backup)
}

pub fn load_workspace(db: &Connection) -> Result<WorkspaceLoad> {
    let mut stmt =
        db.prepare("SELECT id,name,created,updated FROM projects ORDER BY created,rowid")?;
    let projects = stmt
        .query_map([], |r| {
            Ok(Project {
                id: r.get(0)?,
                name: r.get(1)?,
                created_at: r.get(2)?,
                updated_at: r.get(3)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut tags_map = load_note_tags_map(db)?;
    let mut stmt = db.prepare(
        "SELECT id,project,title,body,created,updated,revision,pinned,archived_at,deleted_at
         FROM notes ORDER BY updated DESC,rowid DESC",
    )?;
    let notes: Vec<NoteSummary> = stmt
        .query_map([], |r| {
            let id: String = r.get(0)?;
            let body: String = r.get(3)?;
            let tags = tags_map.remove(&id).unwrap_or_default();
            Ok(NoteSummary {
                id,
                project_id: r.get(1)?,
                title: r.get(2)?,
                preview: preview_of(&body),
                created_at: r.get(4)?,
                updated_at: r.get(5)?,
                revision: r.get(6)?,
                favorite: r.get::<_, i64>(7)? != 0,
                archived_at: r.get(8)?,
                deleted_at: r.get(9)?,
                tags,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut stmt = db.prepare(
        "SELECT t.name, COUNT(nt.note_id)
         FROM tags t
         JOIN note_tags nt ON nt.tag_id = t.id
         JOIN notes n ON n.id = nt.note_id
         WHERE n.deleted_at IS NULL
         GROUP BY t.id
         ORDER BY lower(t.name)",
    )?;
    let tags = stmt
        .query_map([], |r| {
            Ok(TagCount {
                name: r.get(0)?,
                count: r.get::<_, i64>(1)? as usize,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let data: Option<String> = db
        .query_row("SELECT data FROM preferences", [], |r| r.get(0))
        .optional()?;
    Ok(WorkspaceLoad {
        projects,
        notes,
        tags,
        preferences: serde_json::from_str(data.as_deref().unwrap_or("{}"))?,
    })
}

pub fn load_note(db: &Connection, id: &str) -> Result<Note> {
    let mut note = db
        .query_row(
            "SELECT id,project,title,body,created,updated,revision,pinned,archived_at,deleted_at
             FROM notes WHERE id=?",
            [id],
            |r| {
                Ok(Note {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    title: r.get(2)?,
                    body_markdown: r.get(3)?,
                    created_at: r.get(4)?,
                    updated_at: r.get(5)?,
                    revision: r.get(6)?,
                    favorite: r.get::<_, i64>(7)? != 0,
                    archived_at: r.get(8)?,
                    deleted_at: r.get(9)?,
                    tags: Vec::new(),
                })
            },
        )
        .optional()?
        .ok_or(Error::Invalid)?;
    let mut stmt = db.prepare(
        "SELECT t.name FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
         WHERE nt.note_id=? ORDER BY lower(t.name)",
    )?;
    note.tags = stmt
        .query_map([id], |r| r.get(0))?
        .collect::<rusqlite::Result<_>>()?;
    Ok(note)
}

pub fn load_preferences(db: &Connection) -> Value {
    db.query_row("SELECT data FROM preferences", [], |r| {
        r.get::<_, String>(0)
    })
    .ok()
    .and_then(|raw| serde_json::from_str(&raw).ok())
    .unwrap_or_else(|| json!({}))
}

fn prefs(db: &Connection, value: &Value) -> Result<()> {
    validate_preferences(value)?;
    db.execute(
        "INSERT OR REPLACE INTO preferences VALUES(1,?)",
        [value.to_string()],
    )?;
    Ok(())
}

pub fn restore(db: &mut Connection, backup: Backup) -> Result<()> {
    backup.validate()?;
    let tx = db.transaction()?;
    tx.execute("DELETE FROM projects", [])?;
    tx.execute("DELETE FROM tags", [])?;
    for p in backup.projects {
        tx.execute(
            "INSERT INTO projects VALUES(?,?,?,?)",
            params![p.id, p.name, p.created_at, p.updated_at],
        )?;
    }
    for n in backup.notes {
        tx.execute(
            "INSERT INTO notes(id,project,title,body,created,updated,revision,pinned,archived_at,deleted_at)
             VALUES(?,?,?,?,?,?,?,?,?,?)",
            params![
                n.id,
                n.project_id,
                n.title,
                n.body_markdown,
                n.created_at,
                n.updated_at,
                n.revision,
                i64::from(n.favorite),
                n.archived_at,
                n.deleted_at
            ],
        )?;
        if !n.tags.is_empty() {
            set_note_tags(&tx, &n.id, &n.tags)?;
        }
    }
    for v in backup.versions {
        tx.execute(
            "INSERT INTO note_versions(id,note_id,title,body,created) VALUES(?,?,?,?,?)",
            params![v.id, v.note_id, v.title, v.body_markdown, v.created_at],
        )?;
    }
    prefs(&tx, &backup.preferences)?;
    images::restore(&data_dir(&tx), &backup.images)?;
    tx.execute(
        "INSERT INTO notes_fts(notes_fts,rank) VALUES('integrity-check',1)",
        [],
    )?;
    tx.commit()?;
    Ok(())
}

#[derive(Deserialize)]
pub struct ImportedNote {
    title: String,
    body: String,
}

#[derive(Deserialize)]
pub struct Change {
    id: String,
    from: Option<String>,
    to: Option<String>,
}
#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
pub enum Action {
    Batch {
        changes: Vec<Change>,
    },
    ImportNotes {
        project: String,
        notes: Vec<ImportedNote>,
    },
    Load,
    Note {
        id: String,
    },
    Project {
        id: Option<String>,
        name: String,
    },
    DeleteProject {
        id: String,
        count: usize,
    },
    Create {
        project: String,
        title: String,
        body: String,
    },
    DeleteNote {
        id: String,
    },
    TrashNote {
        id: String,
    },
    RestoreNote {
        id: String,
    },
    EmptyTrash,
    Favorite {
        id: String,
        favorite: bool,
    },
    Archive {
        id: String,
        archived: bool,
    },
    SetTags {
        id: String,
        tags: Vec<String>,
    },
    ListVersions {
        id: String,
    },
    GetVersion {
        id: String,
    },
    #[serde(rename_all = "camelCase")]
    RestoreVersion {
        note_id: String,
        version_id: String,
    },
    Move {
        id: String,
        project: String,
    },
    RenameNote {
        id: String,
        title: String,
        revision: i64,
    },
    Write {
        id: String,
        title: String,
        body: String,
        revision: i64,
        draft: bool,
    },
    Preferences {
        value: Value,
    },
    Search {
        query: String,
    },
}

fn commit_deletion(tx: rusqlite::Transaction<'_>, before: HashSet<String>) -> Result<()> {
    let root = data_dir(&tx);
    let after = crate::storage_info::references(&tx, true)?;
    tx.commit()?;
    // A filesystem failure must not report a committed deletion as rolled back.
    if !root.as_os_str().is_empty() {
        for name in before.difference(&after) {
            if images::remove_owned(&root, name).is_err() {
                eprintln!("Não foi possível remover uma imagem sem referência.");
            }
        }
    }
    Ok(())
}

pub fn execute(db: &mut Connection, action: Action) -> Result<Value> {
    let time = now();
    let key = Uuid::new_v4().to_string();
    let changed = match action {
        Action::Batch { changes } => {
            check(!changes.is_empty())?;
            let mut seen = HashSet::new();
            let tx = db.transaction()?;
            for Change { id, from, to } in changes {
                check(seen.insert(id.clone()) && from != to)?;
                let count=match(from,to){
              (Some(src),Some(dest))=>tx.execute("UPDATE notes SET project=?,updated=? WHERE id=? AND project=? AND deleted_at IS NULL",params![dest,time,id,src])?,
              (Some(src),None)=>tx.execute("UPDATE notes SET deleted_at=?,updated=? WHERE id=? AND project=? AND deleted_at IS NULL",params![time,time,id,src])?,
              (None,Some(dest))=>tx.execute("UPDATE notes SET deleted_at=NULL,updated=? WHERE id=? AND project=? AND deleted_at IS NOT NULL",params![time,id,dest])?,
              _=>return Err(Error::Invalid)
            };
                check(count == 1)?;
            }
            tx.commit()?;
            return Ok(Value::Null);
        }
        Action::Load => return Ok(serde_json::to_value(load_workspace(db)?)?),
        Action::Note { id } => return Ok(serde_json::to_value(load_note(db, &id)?)?),
        Action::Project { id, name } => {
            let name = name.trim();
            check(!name.is_empty())?;
            if let Some(id) = id {
                db.execute(
                    "UPDATE projects SET name=?,updated=? WHERE id=?",
                    params![name, time, id],
                )?
            } else {
                db.execute(
                    "INSERT INTO projects VALUES(?1,?2,?3,?3)",
                    params![key, name, time],
                )?;
                return Ok(json!(key));
            }
        }
        Action::DeleteProject { id, count } => {
            let tx = db.transaction()?;
            let before = crate::storage_info::references(&tx, false)?;
            let n = tx.execute(
                "DELETE FROM projects WHERE id=?1 AND (SELECT count(*) FROM notes WHERE project=?1)=?2",
                params![id, count],
            )?;
            check(n == 1)?;
            tx.execute(
                "DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)",
                [],
            )?;
            commit_deletion(tx, before)?;
            1
        }
        Action::ImportNotes { project, notes } => {
            check(valid_id(&project) && !notes.is_empty())?;
            let tx = db.transaction()?;
            for (i, note) in notes.into_iter().enumerate() {
                check(!note.title.contains('\0') && !note.body.contains('\0'))?;
                let id = if i == 0 {
                    key.clone()
                } else {
                    Uuid::new_v4().to_string()
                };
                tx.execute("INSERT INTO notes(id,project,title,body,created,updated) VALUES(?1,?2,?3,?4,?5,?5)",params![id,project,note.title,note.body,time])?;
            }
            tx.commit()?;
            return Ok(json!(key));
        }
        Action::Create {
            project,
            title,
            body,
        } => {
            db.execute(
                "INSERT INTO notes(id,project,title,body,created,updated) VALUES(?1,?2,?3,?4,?5,?5)",
                params![key, project, title, body, time],
            )?;
            return Ok(json!(key));
        }
        Action::DeleteNote { id } => {
            let tx = db.transaction()?;
            let before = crate::storage_info::references(&tx, false)?;
            let n = tx.execute("DELETE FROM notes WHERE id=?", [id])?;
            check(n == 1)?;
            tx.execute(
                "DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)",
                [],
            )?;
            commit_deletion(tx, before)?;
            1
        }
        Action::TrashNote { id } => {
            let tx = db.transaction()?;
            let n = tx.execute(
                "UPDATE notes SET deleted_at=?, updated=? WHERE id=? AND deleted_at IS NULL",
                params![time, time, id],
            )?;
            check(n == 1)?;
            tx.execute("DELETE FROM note_drafts WHERE id=?", [id])?;
            tx.commit()?;
            1
        }
        Action::RestoreNote { id } => db.execute(
            "UPDATE notes SET deleted_at=NULL, updated=? WHERE id=? AND deleted_at IS NOT NULL",
            params![time, id],
        )?,
        Action::EmptyTrash => {
            let tx = db.transaction()?;
            let before = crate::storage_info::references(&tx, false)?;
            tx.execute("DELETE FROM notes WHERE deleted_at IS NOT NULL", [])?;
            tx.execute(
                "DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)",
                [],
            )?;
            commit_deletion(tx, before)?;
            return Ok(Value::Null);
        }
        Action::Favorite { id, favorite } => db.execute(
            "UPDATE notes SET pinned=? WHERE id=? AND deleted_at IS NULL",
            params![i64::from(favorite), id],
        )?,
        Action::Archive { id, archived } => db.execute(
            "UPDATE notes SET archived_at=?, updated=? WHERE id=? AND deleted_at IS NULL",
            params![if archived { Some(time.as_str()) } else { None }, time, id],
        )?,
        Action::SetTags { id, tags } => {
            let tx = db.transaction()?;
            let exists: Option<i64> = tx
                .query_row(
                    "SELECT 1 FROM notes WHERE id=? AND deleted_at IS NULL",
                    [&id],
                    |r| r.get(0),
                )
                .optional()?;
            check(exists.is_some())?;
            set_note_tags(&tx, &id, &tags)?;
            tx.commit()?;
            return Ok(serde_json::to_value(normalize_tags(&tags))?);
        }
        Action::ListVersions { id } => {
            let mut stmt = db.prepare(
                "SELECT id, note_id, title, body, created FROM note_versions
                 WHERE note_id=? ORDER BY created DESC, rowid DESC",
            )?;
            let rows: Vec<NoteVersionSummary> = stmt
                .query_map([id], |r| {
                    let body: String = r.get(3)?;
                    Ok(NoteVersionSummary {
                        id: r.get(0)?,
                        note_id: r.get(1)?,
                        title: r.get(2)?,
                        preview: preview_of(&body),
                        created_at: r.get(4)?,
                    })
                })?
                .collect::<rusqlite::Result<_>>()?;
            return Ok(serde_json::to_value(rows)?);
        }
        Action::GetVersion { id } => {
            let ver = db
                .query_row(
                    "SELECT id, note_id, title, body, created FROM note_versions WHERE id=?",
                    [id],
                    |r| {
                        Ok(NoteVersion {
                            id: r.get(0)?,
                            note_id: r.get(1)?,
                            title: r.get(2)?,
                            body_markdown: r.get(3)?,
                            created_at: r.get(4)?,
                        })
                    },
                )
                .optional()?
                .ok_or(Error::Invalid)?;
            return Ok(serde_json::to_value(ver)?);
        }
        Action::RestoreVersion {
            note_id,
            version_id,
        } => {
            let tx = db.transaction()?;
            let current: Option<(String, String)> = tx
                .query_row(
                    "SELECT title, body FROM notes WHERE id=? AND deleted_at IS NULL",
                    [&note_id],
                    |r| Ok((r.get(0)?, r.get(1)?)),
                )
                .optional()?;
            let (cur_title, cur_body) = current.ok_or(Error::Invalid)?;
            let target: Option<(String, String)> = tx
                .query_row(
                    "SELECT title, body FROM note_versions WHERE id=? AND note_id=?",
                    params![version_id, note_id],
                    |r| Ok((r.get(0)?, r.get(1)?)),
                )
                .optional()?;
            let (ver_title, ver_body) = target.ok_or(Error::Invalid)?;
            record_version(&tx, &note_id, &cur_title, &cur_body, &time)?;
            check(
                tx.execute(
                    "UPDATE notes SET title=?, body=?, updated=?, revision=revision+1 WHERE id=?",
                    params![ver_title, ver_body, time, note_id],
                )? == 1,
            )?;
            tx.execute("DELETE FROM note_drafts WHERE id=?", [&note_id])?;
            tx.commit()?;
            return Ok(serde_json::to_value(load_note(db, &note_id)?)?);
        }
        Action::Move { id, project } => db.execute(
            "UPDATE notes SET project=?,updated=? WHERE id=?",
            params![project, time, id],
        )?,
        Action::RenameNote {
            id,
            title,
            revision,
        } => {
            let title = if title.trim().is_empty() {
                "Sem título"
            } else {
                title.trim()
            };
            let tx = db.transaction()?;
            let prev: Option<(String, String)> = tx
                .query_row(
                    "SELECT title, body FROM notes WHERE id=? AND revision=?",
                    params![id, revision],
                    |r| Ok((r.get(0)?, r.get(1)?)),
                )
                .optional()?;
            let (old_title, old_body) = prev.ok_or(Error::Invalid)?;
            if old_title != title {
                record_version(&tx, &id, &old_title, &old_body, &time)?;
            }
            check(
                tx.execute(
                    "UPDATE notes SET title=?,updated=?,revision=revision+1 WHERE id=? AND revision=?",
                    params![title, time, id, revision],
                )? == 1,
            )?;
            tx.execute("DELETE FROM note_drafts WHERE id=?", [id])?;
            tx.commit()?;
            return Ok(json!(time));
        }
        Action::Write {
            id,
            title,
            body,
            revision,
            draft,
        } => {
            let title = if title.trim().is_empty() {
                "Sem título"
            } else {
                &title
            };
            let tx = db.transaction()?;
            if draft {
                check(
                    tx.execute(
                        "INSERT OR REPLACE INTO note_drafts SELECT id,?1,?2,revision,?3 FROM notes WHERE id=?4 AND revision=?5",
                        params![title, body, time, id, revision],
                    )? == 1,
                )?;
            } else {
                let prev: Option<(String, String)> = tx
                    .query_row(
                        "SELECT title, body FROM notes WHERE id=? AND revision=?",
                        params![id, revision],
                        |r| Ok((r.get(0)?, r.get(1)?)),
                    )
                    .optional()?;
                let (old_title, old_body) = prev.ok_or(Error::Invalid)?;
                if old_title != title || old_body != body {
                    record_version(&tx, &id, &old_title, &old_body, &time)?;
                }
                check(
                    tx.execute(
                        "UPDATE notes SET title=?,body=?,updated=?,revision=revision+1 WHERE id=? AND revision=?",
                        params![title, body, time, id, revision],
                    )? == 1,
                )?;
                tx.execute("DELETE FROM note_drafts WHERE id=?", [id])?;
            }
            tx.commit()?;
            return Ok(json!(time));
        }
        Action::Preferences { value } => {
            prefs(db, &value)?;
            1
        }
        Action::Search { query } => {
            let terms = query
                .split(|c: char| !c.is_alphanumeric())
                .filter(|s| !s.is_empty())
                .take(32)
                .map(|s| format!("\"{s}\"*"))
                .collect::<Vec<_>>()
                .join(" AND ");
            if terms.is_empty() {
                return Ok(json!([]));
            }
            let mut stmt = db.prepare(
                "SELECT n.id,snippet(notes_fts,1,'','','…',12)
                FROM notes_fts JOIN notes n ON notes_fts.rowid=n.rowid
                WHERE notes_fts MATCH ? AND n.deleted_at IS NULL
                ORDER BY bm25(notes_fts,5,1),n.updated DESC LIMIT 100",
            )?;
            let rows = stmt.query_map([terms], |r| {
                Ok(json!({"id":r.get::<_,String>(0)?,"snippet":r.get::<_,String>(1)?}))
            })?;
            return Ok(Value::Array(rows.collect::<rusqlite::Result<_>>()?));
        }
    };
    check(changed == 1)?;
    Ok(Value::Null)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn act(db: &mut Connection, value: Value) -> Value {
        execute(db, serde_json::from_value(value).unwrap()).unwrap()
    }

    #[test]
    fn batch_move_trash_undo_and_rollback() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        init(&mut db)?;
        let a = act(&mut db, json!({"op":"project","name":"A"}));
        let b = act(&mut db, json!({"op":"project","name":"B"}));
        let note = act(
            &mut db,
            json!({"op":"create","project":a,"title":"N","body":"texto"}),
        );
        let change = json!({"id":note,"from":a,"to":b});
        let invalid = json!({"op":"batch","changes":[change,{"id":"missing","from":a,"to":b}]});
        assert!(execute(&mut db, serde_json::from_value(invalid)?).is_err());
        assert_eq!(snapshot(&db)?.notes[0].project_id, a);
        act(&mut db, json!({"op":"batch","changes":[change]}));
        assert_eq!(snapshot(&db)?.notes[0].project_id, b);
        for (from, to) in [
            (b.clone(), Value::Null),
            (Value::Null, b.clone()),
            (b, a.clone()),
        ] {
            act(
                &mut db,
                json!({"op":"batch","changes":[{"id":note,"from":from,"to":to}]}),
            );
            assert_eq!(snapshot(&db)?.notes[0].deleted_at.is_some(), to.is_null());
        }
        assert_eq!(snapshot(&db)?.notes[0].project_id, a);
        Ok(())
    }

    #[test]
    fn deleting_preserves_drafts_and_history() -> Result<()> {
        for draft in [false, true] {
            let dir = tempfile::tempdir()?;
            let mut db = Connection::open(dir.path().join("db"))?;
            init(&mut db)?;
            let name = images::store(dir.path(), "data:image/gif;base64,R0lGODlh")?;
            let p = act(&mut db, json!({"op":"project","name":"P"}));
            let body = format!("![foto]({name})");
            let a = act(
                &mut db,
                json!({"op":"create","project":p,"title":"N","body":body}),
            );
            let b = act(
                &mut db,
                json!({"op":"create","project":p,"title":"B","body":""}),
            );
            let sql = if draft {
                "INSERT INTO note_drafts VALUES(?1,'B',?2,0,'today')"
            } else {
                "INSERT INTO note_versions VALUES('v',?1,'B',?2,'today')"
            };
            db.execute(sql, params![b.as_str().unwrap(), body])?;
            let wrong = serde_json::from_value(json!({"op":"deleteProject","id":p,"count":1}))?;
            assert!(execute(&mut db, wrong).is_err());
            act(&mut db, json!({"op":"deleteNote","id":a}));
            assert!(images::read(dir.path(), &name).is_ok());
            act(&mut db, json!({"op":"deleteNote","id":b}));
            assert!(!dir.path().join(name).exists());
        }
        Ok(())
    }

    #[test]
    fn cleanup_after_permanent_deletion() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let mut db = Connection::open(dir.path().join("db"))?;
        init(&mut db)?;
        let name = images::store(dir.path(), "data:image/gif;base64,R0lGODlh")?;
        let path = dir.path().join(&name);
        let p = act(&mut db, json!({"op":"project","name":"P"}));
        let create =
            json!({"op":"create","project":p,"title":"N","body":format!("![foto]({name})")});
        let a = act(&mut db, create.clone());
        let b = act(&mut db, create.clone());
        act(&mut db, json!({"op":"deleteNote","id":a}));
        act(&mut db, json!({"op":"trashNote","id":b}));
        assert!(images::read(dir.path(), &name).is_ok());
        act(&mut db, json!({"op":"emptyTrash"}));
        assert!(!path.exists() && !dir.path().join(format!("{name}.sha256")).exists());
        images::store(dir.path(), "data:image/gif;base64,R0lGODlh")?;
        act(&mut db, create);
        act(&mut db, json!({"op":"deleteProject","id":p,"count":1}));
        assert!(!path.exists());
        Ok(())
    }
    #[test]
    fn image_backup_export_and_restore() -> Result<()> {
        let root = tempfile::tempdir()?;
        let target = tempfile::tempdir()?;
        let mut db = Connection::open(root.path().join("db"))?;
        init(&mut db)?;
        let data="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
        let key = images::store(root.path(), data)?;
        assert_eq!(images::store(root.path(), data)?, key);
        assert!(images::store(root.path(), "data:image/png;base64,YWJj").is_err());
        assert!(images::read(root.path(), "images/../db").is_err());
        let project = act(&mut db, json!({"op":"project","name":"P"}));
        let body = format!("![Foto]({key} \"noteca-width=35%\") ![Foto]({key})");
        act(
            &mut db,
            json!({"op":"create","project":project,"title":"N","body":body}),
        );
        let backup = snapshot(&db)?;
        assert_eq!(backup.images.len(), 1);
        let serialized = serde_json::to_vec(&backup)?;
        let mut clean = Connection::open(target.path().join("db"))?;
        init(&mut clean)?;
        restore(&mut clean, serde_json::from_slice(&serialized)?)?;
        assert_eq!(
            images::read(root.path(), &key)?,
            images::read(target.path(), &key)?
        );
        let exported = tempfile::tempdir()?;
        images::copy(&body, root.path(), exported.path())?;
        assert_eq!(
            images::read(exported.path(), &key)?,
            images::read(target.path(), &key)?
        );
        assert_eq!(backup.schema_version, 4);
        std::fs::remove_file(root.path().join(&key))?;
        assert!(matches!(snapshot(&db), Err(Error::MissingImage)));
        let partial = inspect_backup(&db)?;
        assert_eq!(partial.issues()[0]["title"], "N");
        partial.validate()?;
        assert_eq!(partial.missing_images.len(), 1);
        let partial_root = tempfile::tempdir()?;
        let mut partial_db = Connection::open(partial_root.path().join("db"))?;
        init(&mut partial_db)?;
        restore(
            &mut partial_db,
            serde_json::from_slice(&serde_json::to_vec(&partial)?)?,
        )?;
        assert_eq!(inspect_backup(&partial_db)?.issues().len(), 1);
        let mut broken = backup;
        broken.images.clear();
        assert!(restore(&mut clean, broken).is_err());
        assert_eq!(snapshot(&clean)?.notes[0].body_markdown, body);
        Ok(())
    }

    #[test]
    fn batch_import_is_atomic() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        init(&mut db)?;
        let project = act(&mut db, json!({"op":"project","name":"Importação"}));
        let mut input = json!({"op":"importNotes","project":project,"notes":[{"title":"A","body":"Olá"},{"title":"B","body":"\0"}]});
        assert!(execute(&mut db, serde_json::from_value(input.clone())?).is_err());
        assert!(snapshot(&db)?.notes.is_empty());
        input["notes"][1]["body"] = json!("Texto");
        let id = act(&mut db, input);
        assert_eq!(snapshot(&db)?.notes.len(), 2);
        assert_eq!(load_note(&db, id.as_str().unwrap())?.body_markdown, "Olá");
        assert!(validate_preferences(&json!({"fontSize":25})).is_err());
        assert!(validate_preferences(&json!({"backupHours":2})).is_err());
        assert!(validate_preferences(&json!({"projectOrder":[project,project]})).is_err());
        Ok(())
    }

    #[test]
    fn crash_recovery() -> Result<()> {
        const CHILD: &str = "NOTECA_TEST_CRASH_DIR";
        if let Some(folder) = std::env::var_os(CHILD) {
            let mut db = Connection::open(std::path::PathBuf::from(folder).join("test.db"))?;
            init(&mut db)?;
            let p = act(&mut db, json!({"op":"project","name":"Teste"}));
            let id = act(
                &mut db,
                json!({"op":"create","project":p,"title":"Original","body":""}),
            );
            act(
                &mut db,
                json!({"op":"write","id":id,"title":"Rascunho","body":"Revisão","draft":true,"revision":0}),
            );
            db.execute_batch("BEGIN IMMEDIATE; DELETE FROM projects;")?;
            // Exit without dropping the connection, leaving the transaction uncommitted.
            std::process::exit(42);
        }
        let folder = tempfile::tempdir()?;
        let status = std::process::Command::new(std::env::current_exe()?)
            .args(["--exact", "database::tests::crash_recovery"])
            .env(CHILD, folder.path())
            .status()?;
        assert_eq!(status.code(), Some(42));
        for _ in 0..2 {
            let mut db = Connection::open(folder.path().join("test.db"))?;
            init(&mut db)?;
            let backup = snapshot(&db)?;
            assert_eq!(backup.notes.len(), 1);
            assert_eq!(backup.notes[0].title, "Rascunho");
            assert_eq!(backup.notes[0].revision, 1);
            let hits = act(&mut db, json!({"op":"search","query":"revisao"}));
            assert_eq!(hits[0]["id"], backup.notes[0].id);
        }
        Ok(())
    }

    #[test]
    fn large_backup_and_search() -> Result<()> {
        let folder = tempfile::tempdir()?;
        let mut db = Connection::open(folder.path().join("load.db"))?;
        init(&mut db)?;
        act(&mut db, json!({"op":"project","name":"Carga"}));
        let mut backup = snapshot(&db)?;
        let date = now();
        for i in 0..10_000 {
            backup.notes.push(Note {
                id: Uuid::new_v4().to_string(),
                project_id: backup.projects[0].id.clone(),
                title: format!("Registro {i}"),
                body_markdown: format!("Referência código{i}"),
                created_at: date.clone(),
                updated_at: date.clone(),
                revision: 0,
                favorite: false,
                archived_at: None,
                deleted_at: None,
                tags: vec![],
            });
        }
        let bytes = serde_json::to_vec(&backup)?;
        assert!(serde_json::from_slice::<Backup>(&bytes[..bytes.len() - 1]).is_err());
        let start = std::time::Instant::now();
        restore(&mut db, serde_json::from_slice(&bytes)?)?;
        let restored = start.elapsed();
        let start = std::time::Instant::now();
        assert_eq!(load_workspace(&db)?.notes.len(), 10_000);
        let loaded = start.elapsed();
        let start = std::time::Instant::now();
        let hits = act(&mut db, json!({"op":"search","query":"codigo9999"}));
        eprintln!(
            "10k restore={restored:?} load={loaded:?} search={:?}",
            start.elapsed()
        );
        assert_eq!(hits.as_array().unwrap().len(), 1);
        assert_eq!(hits[0]["id"], backup.notes[9999].id);
        backup.notes[9999].id = backup.notes[0].id.clone();
        assert!(restore(&mut db, backup).is_err());
        assert_eq!(snapshot(&db)?.notes.len(), 10_000);
        Ok(())
    }

    #[test]
    fn recovery_search_and_restore() -> Result<()> {
        let folder = tempfile::tempdir()?;
        let path = folder.path().join("noteca.sqlite3");
        let mut db = Connection::open(&path)?;
        init(&mut db)?;
        let p = act(&mut db, json!({"op":"project","name":" Trabalho "}));
        let n = act(
            &mut db,
            json!({"op":"create","project":p,"title":"Nota","body":""}),
        );
        let write =
            json!({"op":"write","id":n,"title":"Nota","body":"Ação","draft":true,"revision":0});
        act(&mut db, write.clone());
        drop(db);
        let mut db = Connection::open(path)?;
        init(&mut db)?;
        assert!(execute(&mut db, serde_json::from_value(write)?).is_err());
        let hits = act(&mut db, json!({"op":"search","query":"aca"}));
        assert_eq!(hits[0]["id"], n);
        let backup = snapshot(&db)?;
        assert_eq!(backup.projects[0].name, "Trabalho");
        assert_eq!(backup.notes[0].body_markdown, "Ação");
        act(&mut db, json!({"op":"deleteProject","id":p,"count":1}));
        assert!(snapshot(&db)?.notes.is_empty());
        restore(&mut db, backup)?;
        let mut invalid = snapshot(&db)?;
        invalid.notes[0].project_id = Uuid::new_v4().to_string();
        assert!(restore(&mut db, invalid).is_err());
        assert_eq!(snapshot(&db)?.notes[0].id, n);
        Ok(())
    }

    #[test]
    fn rollback_during_restore() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        init(&mut db)?;
        act(&mut db, json!({"op":"project","name":"Original"}));
        let backup = snapshot(&db)?;
        db.execute_batch(
            "CREATE TRIGGER reject BEFORE INSERT ON projects BEGIN SELECT RAISE(ABORT,'test'); END;",
        )?;
        assert!(restore(&mut db, backup).is_err());
        assert_eq!(snapshot(&db)?.projects[0].name, "Original");
        Ok(())
    }

    #[test]
    fn lazy_load_and_rename_note() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        init(&mut db)?;
        let p = act(&mut db, json!({"op":"project","name":"Docs"}));
        let body = "![Imagem colada](data:image/png;base64,AAAA) Resumo importante";
        let n = act(
            &mut db,
            json!({"op":"create","project":p,"title":"Inicial","body":body}),
        );
        let loaded = act(&mut db, json!({"op":"load"}));
        assert!(loaded["notes"][0].get("bodyMarkdown").is_none());
        let preview = loaded["notes"][0]["preview"].as_str().unwrap_or("");
        assert!(!preview.contains("base64"));
        assert!(preview.contains("Resumo importante"));
        let full = act(&mut db, json!({"op":"note","id":n}));
        assert_eq!(full["bodyMarkdown"], body);
        act(
            &mut db,
            json!({"op":"renameNote","id":n,"title":"Renomeada","revision":0}),
        );
        let renamed = act(&mut db, json!({"op":"note","id":n}));
        assert_eq!(renamed["title"], "Renomeada");
        assert_eq!(renamed["bodyMarkdown"], body);
        assert_eq!(renamed["revision"], 1);
        act(
            &mut db,
            json!({"op":"preferences","value":{"language":"en"}}),
        );
        assert_eq!(
            act(&mut db, json!({"op":"load"}))["preferences"]["language"],
            "en"
        );
        assert!(execute(
            &mut db,
            serde_json::from_value(json!({"op":"preferences","value":{"language":"xx"}}))?
        )
        .is_err());
        Ok(())
    }

    #[test]
    fn optional_features_favorites_tags_archive_trash_and_history() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        init(&mut db)?;
        let p = act(&mut db, json!({"op":"project","name":"Pessoal"}));
        let n = act(
            &mut db,
            json!({"op":"create","project":p,"title":"Diário","body":"Versão 1"}),
        );

        // Favorites & tags
        act(&mut db, json!({"op":"favorite","id":n,"favorite":true}));
        act(
            &mut db,
            json!({"op":"setTags","id":n,"tags":["#Estudo","estudo","  Ideias  "]}),
        );
        let loaded = act(&mut db, json!({"op":"load"}));
        assert_eq!(loaded["notes"][0]["favorite"], true);
        assert_eq!(loaded["notes"][0]["tags"], json!(["Estudo", "Ideias"]));
        assert_eq!(loaded["tags"].as_array().unwrap().len(), 2);

        // History on write + restore version
        act(
            &mut db,
            json!({"op":"write","id":n,"title":"Diário","body":"Versão 2","revision":0,"draft":false}),
        );
        let versions = act(&mut db, json!({"op":"listVersions","id":n}));
        assert_eq!(versions.as_array().unwrap().len(), 1);
        let v1_id = versions[0]["id"].as_str().unwrap().to_owned();
        let v1 = act(&mut db, json!({"op":"getVersion","id":v1_id}));
        assert_eq!(v1["bodyMarkdown"], "Versão 1");
        let restored = act(
            &mut db,
            json!({"op":"restoreVersion","noteId":n,"versionId":v1_id}),
        );
        assert_eq!(restored["bodyMarkdown"], "Versão 1");
        assert_eq!(
            act(&mut db, json!({"op":"listVersions","id":n}))
                .as_array()
                .unwrap()
                .len(),
            2
        );

        // Archive & unarchive
        act(&mut db, json!({"op":"archive","id":n,"archived":true}));
        assert!(act(&mut db, json!({"op":"note","id":n}))["archivedAt"].is_string());
        act(&mut db, json!({"op":"archive","id":n,"archived":false}));
        assert!(act(&mut db, json!({"op":"note","id":n}))["archivedAt"].is_null());

        // Trash hides from search & restores cleanly
        act(&mut db, json!({"op":"trashNote","id":n}));
        assert!(act(&mut db, json!({"op":"search","query":"Versao"}))
            .as_array()
            .unwrap()
            .is_empty());
        act(&mut db, json!({"op":"restoreNote","id":n}));
        assert_eq!(
            act(&mut db, json!({"op":"search","query":"Versao"}))
                .as_array()
                .unwrap()
                .len(),
            1
        );

        // Backup v2 preserves tags, favorite & versions
        let bkp = snapshot(&db)?;
        assert_eq!(bkp.schema_version, 2);
        assert!(bkp.notes[0].favorite);
        assert_eq!(bkp.notes[0].tags.len(), 2);
        assert_eq!(bkp.versions.len(), 2);

        // Empty trash removes trashed notes & cleans orphan tags
        act(&mut db, json!({"op":"trashNote","id":n}));
        act(&mut db, json!({"op":"emptyTrash"}));
        assert!(act(&mut db, json!({"op":"load"}))["notes"]
            .as_array()
            .unwrap()
            .is_empty());
        assert!(act(&mut db, json!({"op":"load"}))["tags"]
            .as_array()
            .unwrap()
            .is_empty());

        // Restore v2 backup brings everything back
        restore(&mut db, bkp)?;
        assert_eq!(
            act(&mut db, json!({"op":"note","id":n}))["tags"],
            json!(["Estudo", "Ideias"])
        );
        assert_eq!(
            act(&mut db, json!({"op":"listVersions","id":n}))
                .as_array()
                .unwrap()
                .len(),
            2
        );

        // Preferences feature flags validation
        act(
            &mut db,
            json!({"op":"preferences","value":{"features":{"favorites":false,"trash":true}}}),
        );
        assert_eq!(
            act(&mut db, json!({"op":"load"}))["preferences"]["features"]["favorites"],
            false
        );
        assert!(execute(
            &mut db,
            serde_json::from_value(
                json!({"op":"preferences","value":{"features":{"unknown":true}}})
            )?
        )
        .is_err());
        Ok(())
    }
}
