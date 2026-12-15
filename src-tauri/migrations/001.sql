CREATE TABLE projects(id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL CHECK(length(trim(name))>0), created TEXT NOT NULL, updated TEXT NOT NULL);
CREATE TABLE notes(rowid INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0);
CREATE INDEX project_notes ON notes(project, updated DESC);
CREATE TABLE preferences(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
CREATE TABLE note_drafts(id TEXT PRIMARY KEY REFERENCES notes(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL, revision INTEGER NOT NULL, updated TEXT NOT NULL);
CREATE VIRTUAL TABLE notes_fts USING fts5(title,body,content='notes',content_rowid='rowid',tokenize='unicode61 remove_diacritics 2');
CREATE TRIGGER add_note AFTER INSERT ON notes BEGIN
 INSERT INTO notes_fts(rowid,title,body) VALUES(new.rowid,new.title,new.body);
END;
CREATE TRIGGER remove_note AFTER DELETE ON notes BEGIN
 INSERT INTO notes_fts(notes_fts,rowid,title,body) VALUES('delete',old.rowid,old.title,old.body);
END;
CREATE TRIGGER edit_note AFTER UPDATE OF title,body ON notes BEGIN
 INSERT INTO notes_fts(notes_fts,rowid,title,body) VALUES('delete',old.rowid,old.title,old.body);
 INSERT INTO notes_fts(rowid,title,body) VALUES(new.rowid,new.title,new.body);
END;
PRAGMA user_version=1;
