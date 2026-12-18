"""Atualiza ou confere as versões do frontend, Tauri e pacote Rust."""
import argparse
import json
import re
import sys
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


def stale_docs(version: str) -> list[str]:
    """Linhas dos .md que citam outra versão do app ou do kit visual, ou títulos "em preparação".

    Ficam de fora os registros de histórico: CHANGELOG.md, docs/IMPLEMENTATION_PLAN.md e as seções
    com títulos que começam com "Histórico" ou "### X.Y.Z publicada".
    """
    # Versões do app (0.2.1, v0.1.3); números como 5.958.164 (bytes) não casam.
    mention = re.compile(r"(?<![\d.])v?(\d\.\d{1,2}\.\d{1,2})(?![\d]|\.\d)")
    # Versão vigente do kit visual, declarada no AGENTS.md ("Starter Kit v3").
    agents = root / "AGENTS.md"
    kit = re.search(r"Starter Kit v(\d+)", agents.read_text(encoding="utf-8")) if agents.is_file() else None
    kit_mention = re.compile(r"\b(?:Starter|Brand) Kit v(\d+)", re.I)
    files = [root / "README.md", root / "CONTRIBUTING.md"]
    files += sorted((root / "docs").glob("*.md")) + sorted((root / "flatpak").glob("*.md"))
    found = []
    for path in files:
        if path.name == "IMPLEMENTATION_PLAN.md" or not path.is_file():
            continue
        history = 0  # nível do título da seção histórica atual; 0 fora dela
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            heading = re.match(r"(#+) ", line)
            if heading:
                level = len(heading[1])
                if history and level <= history:
                    history = 0
                if not history and (
                    re.match(r"### \d+\.\d+\.\d+ (publicada|incluída)", line)
                    or re.match(r"#+ Histórico", line)
                ):
                    history = level
            if history:
                continue
            others = [v for v in mention.findall(line) if v != version]
            if kit:
                others += [f"kit v{v}" for v in kit_mention.findall(line) if v != kit[1]]
            pending = line.startswith("#") and re.search(r"em preparação|em desenvolvimento", line, re.I)
            if others or pending:
                found.append(f"  {path.relative_to(root)}:{number}: {line.strip()[:120]}")
    return found


if args.version:
    for path, text in updates.items():
        path.write_text(text, encoding="utf-8")
    lines = stale_docs(version)
    print(
        "\nALERTA DE RELEASE: releia tudo (README, CONTRIBUTING, AGENTS, docs/, flatpak/ e metainfo) e não deixe"
        " versão antiga citada como atual: app, kit visual, marca, ferramentas, runtimes, tamanhos, capturas e links."
        + ("\nLinhas suspeitas (outra versão do app ou do kit, ou \"em preparação\"):\n" + "\n".join(lines) if lines else ""),
        file=sys.stderr,
    )
print(version)
