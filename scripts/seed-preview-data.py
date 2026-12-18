#!/usr/bin/env python3
"""Cria um banco de demonstração para capturas de tela da Noteca.

Uso: seed-preview-data.py <noteca.sqlite3> <pasta das migrations> [light|dark]

Somente para perfis descartáveis (CI, containers de teste): recusa-se a
continuar se o banco já existir, para nunca alterar um acervo real.
"""

import datetime
import json
import pathlib
import sqlite3
import sys

if len(sys.argv) not in (3, 4) or (len(sys.argv) == 4 and sys.argv[3] not in ("light", "dark")):
    sys.exit(__doc__)
db_path = pathlib.Path(sys.argv[1])
migrations = sorted(pathlib.Path(sys.argv[2]).glob("*.sql"))
theme = sys.argv[3] if len(sys.argv) == 4 else "light"
if db_path.exists():
    sys.exit(f"{db_path} já existe; use um perfil vazio.")
if not migrations:
    sys.exit("Nenhuma migration encontrada.")
db_path.parent.mkdir(parents=True, exist_ok=True)

projects = [
    ("11111111-1111-4111-8111-111111111111", "Produto"),
    ("22222222-2222-4222-8222-222222222222", "Pessoal"),
    ("33333333-3333-4333-8333-333333333333", "Estudos"),
    ("44444444-4444-4444-8444-444444444444", "Trabalho"),
]
plan = """Pontos para a reunião de **produto.**

## Prioridades

- [x] ~~Revisar as notas da reunião~~
- [ ] Organizar a próxima entrega
- [ ] Validar os instaladores

## Cronograma

| Dia | Atividade | Responsável |
| --- | --- | --- |
| Segunda | Planejamento | Equipe |
| Quarta | Revisão | Design |
| Sexta | Entrega | Produto |
"""
notes = [
    ("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "Planejamento da semana", plan),
    ("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "Reunião de design",
     "Ajustes na hierarquia dos painéis e na leitura das notas."),
    ("cccccccc-cccc-4ccc-8ccc-cccccccccccc", "Referências de pesquisa",
     "Entrevistas e notas do último ciclo"),
    ("dddddddd-dddd-4ddd-8ddd-dddddddddddd", "Checklist de publicação",
     "Conferir a versão e as assinaturas"),
]

now = datetime.datetime.now(datetime.timezone.utc).replace(second=0, microsecond=0)
stamps = [
    (now - datetime.timedelta(minutes=5, days=i)).strftime("%Y-%m-%dT%H:%M:%SZ")
    for i in range(len(notes))
]

db = sqlite3.connect(db_path)
for migration in migrations:
    db.executescript(migration.read_text(encoding="utf-8"))
for pid, name in projects:
    db.execute(
        "INSERT INTO projects(id, name, created, updated) VALUES(?, ?, ?, ?)",
        [pid, name, stamps[0], stamps[0]],
    )
for (nid, title, body), stamp in zip(notes, stamps):
    db.execute(
        "INSERT INTO notes(id, project, title, body, created, updated) VALUES(?, ?, ?, ?, ?, ?)",
        [nid, projects[0][0], title, body, stamp, stamp],
    )
prefs = {
    "checkUpdates": False,
    "language": "pt-BR",
    "theme": theme,
    "lastProjectId": projects[0][0],
    "lastNoteId": notes[0][0],
}
db.execute("INSERT INTO preferences(id, data) VALUES(1, ?)", [json.dumps(prefs)])
db.commit()
count = db.execute("SELECT count(*) FROM notes").fetchone()[0]
version = db.execute("PRAGMA user_version").fetchone()[0]
db.close()
print(f"Banco de demonstração criado: {count} notas, schema {version}, tema {theme}.")
