#!/bin/sh
# Only run against an isolated data directory in a disposable Linux container.
set -eu
test "$HOME" = /tmp/noteca-drop-test
test "$XDG_DATA_HOME" = "$HOME/data"
mkdir -p "$XDG_DATA_HOME/app.noteca.desktop"
cd "$HOME"
python3 - <<'PY'
import sqlite3,pathlib,json
db=sqlite3.connect('data/app.noteca.desktop/noteca.sqlite3')
for f in sorted(pathlib.Path('/migrations').glob('*.sql')):
 db.executescript(f.read_text())
db.execute("INSERT INTO preferences VALUES (1,?)",[json.dumps(dict(backupHours=1,checkUpdates=False,language="pt-BR"))])
import uuid
t='2026-12-16T00:00:00Z'
p=str(uuid.uuid4())
db.execute("INSERT INTO projects VALUES(?,?,?,?)",[p,'Teste',t,t])
db.execute("INSERT INTO notes(id,project,title,body,created,updated) VALUES(?,?,?,?,?,?)",[str(uuid.uuid4()),p,'Nota','## Offline',t,t])
db.commit()
PY
Xvfb :88 -screen 0 1440x900x24 -nolisten tcp &
sleep 1
/packages/*.AppImage --appimage-extract-and-run &
sleep 3
win=$(xdotool search --onlyvisible --name Noteca |head -1)
cp /logo.png /tmp/segunda.png
python3 - <<'PY' &
from ctypes import *
g=CDLL('libgtk-3.so')
g.gtk_init(None,None)
g.gtk_window_new.restype=c_void_p
w=c_void_p(g.gtk_window_new(0))
g.gtk_window_move(w,5,5)
g.gtk_window_set_default_size(w,160,80)
g.gtk_button_new_with_label.restype=c_void_p
b=c_void_p(g.gtk_button_new_with_label(b'Files'))
g.gtk_container_add(w,b)
g.gtk_drag_source_set(b,256,None,0,2)
g.gtk_drag_source_add_uri_targets(b)
@CFUNCTYPE(None,c_void_p,c_void_p,c_void_p,c_uint,c_uint,c_void_p)
def data(widget,ctx,s,i,t,u):
 arr=(c_char_p*3)(b'file:///logo.png',b'file:///tmp/segunda.png',None)
 print('drag data',g.gtk_selection_data_set_uris(c_void_p(s),arr),flush=True)
g.g_signal_connect_data(b,b'drag-data-get',data,None,None,0)
g.gtk_widget_show_all(w)
g.gtk_main()
PY
sleep 1
for mode in visual markdown; do
xdotool mousemove 80 45 mousedown 1 sleep .2 mousemove 105 45 sleep .2 mousemove 240 95 sleep .1 mousemove 660 210 sleep .1 mousemove 810 286 sleep .3 mousemove 820 287 sleep .2 mouseup 1
sleep 2
python3 - "$mode" <<'PYTHON'
from pathlib import Path
import sqlite3,sys,json,re
root = Path("data/app.noteca.desktop")
db = sqlite3.connect(root / "noteca.sqlite3")
body = db.execute("SELECT body FROM notes").fetchone()[0]
mode = sys.argv[1]
prefs = json.loads(db.execute("SELECT data FROM preferences").fetchone()[0])
assert prefs.get("editorMode", "visual") == mode
assert "file://" not in body and "base64" not in body
files = re.findall(r"!\[(?:logo|segunda)\]\((images/img-[0-9a-f]+\.\w+)\)", body)
assert len(files) == (2 if mode == "visual" else 4)
assert len(set(files)) == 1 and (root / files[0]).is_file()
print(mode, len(files), "referências à mesma imagem")
PYTHON
xdotool windowfocus "$win" key ctrl+shift+m
sleep 1
done
