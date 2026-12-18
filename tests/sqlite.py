"""Verificação direta do esquema, independente da toolchain Tauri."""
import sqlite3
from pathlib import Path

db = sqlite3.connect(':memory:')
db.execute('pragma foreign_keys=on')
db.executescript(Path('src-tauri/migrations/001.sql').read_text())
db.execute("insert into projects values ('p','Projeto','a','b')")
db.execute("insert into notes(id,project,title,body,created,updated) values ('n','p','Ação','palavra','a','b')")
def search(word):
    return db.execute("select rowid from notes_fts where notes_fts match ?", (word,)).fetchall()
assert search('"aca"*') and search('PALAVRA')
db.execute("update notes set body='mudou'")
assert not search('palavra') and search('mudou')
db.commit()
db.execute("delete from projects")
assert not search('mudou')
db.rollback()
assert search('mudou')
db.execute("INSERT INTO notes_fts(notes_fts,rank) VALUES('integrity-check',1)")
assert db.execute('pragma foreign_key_check').fetchall() == []
print('SQLite OK',sqlite3.sqlite_version)
# Executa o SQL de recuperação usado na abertura do aplicativo.
import re
native = Path('src-tauri/src/database.rs').read_text()
recover = re.search(r'"(UPDATE notes SET \(title,body,updated,revision\).*?DELETE FROM note_drafts;)"',native,re.S)[1]
db.execute("insert into note_drafts values ('n','Título','Recuperação',0,'c')")
db.executescript(recover)
assert db.execute("select body,revision from notes").fetchone()==('Recuperação',1)
assert search('recuperacao')
db.execute("insert into note_drafts values ('n','Título','Antigo',0,'a')")
db.executescript(recover)
assert db.execute("select body,revision from notes").fetchone()==('Recuperação',1)
assert not search('antigo')
print('Recuperação de rascunho e proteção contra revisão obsoleta OK')

# Migração 002 (recursos opcionais: favoritos, tags, arquivo, lixeira e histórico).
db.executescript(Path('src-tauri/migrations/002.sql').read_text())
assert db.execute('pragma user_version').fetchone()[0] == 2
db.execute("update notes set pinned=1, archived_at='2026-01-01T00:00:00Z' where id='n'")
db.execute("insert into tags values ('t1','Estudo')")
db.execute("insert into note_tags values ('n','t1')")
db.execute("insert into note_versions values ('v1','n','Título','Anterior','2026-01-01T00:00:00Z')")
assert db.execute('pragma foreign_key_check').fetchall() == []
db.execute("delete from notes where id='n'")
assert db.execute("select count(*) from note_tags").fetchone()[0] == 0
assert db.execute("select count(*) from note_versions").fetchone()[0] == 0
print('Migração 002 (recursos opcionais) OK')
