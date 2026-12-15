"""Atualiza ou confere as versões do frontend, Tauri e pacote Rust."""
import argparse
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("version", nargs="?", help="nova versão X.Y.Z (omitir para conferir)")
args = parser.parse_args()
current = json.loads((root / "package.json").read_text())["version"]
version = args.version if args.version is not None else current
if not re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", version):
    parser.error("Use X.Y.Z")

updates = {}
for filename in ["package.json", "src-tauri/tauri.conf.json", "src-tauri/Cargo.toml", "src-tauri/Cargo.lock"]:
    path = root / filename
    text = path.read_text(encoding="utf-8")
    prefix = r'^  "version": "' if filename.endswith(".json") else r'^name = "noteca"\nversion = "'
    match = re.search(prefix + r'([^"]+)"', text, re.M)
    if not match or match[1] != current:
        parser.error(f"Versão divergente em {filename}, esperada {current}")
    updates[path] = text[:match.start(1)] + version + text[match.end(1):]
if args.version:
    for path, text in updates.items():
        path.write_text(text, encoding="utf-8")
print(version)
