#!/usr/bin/env python3
"""Gera o manifesto latest.json do tauri-plugin-updater para GitHub Releases."""

from __future__ import annotations

import argparse
import datetime as dt
import glob
import json
import os
import sys


def find_single(directory: str, pattern: str) -> str | None:
    matches = sorted(glob.glob(os.path.join(directory, pattern)))
    if not matches:
        return None
    return matches[0]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", required=True)
    parser.add_argument("--tag", required=True)
    parser.add_argument("--repo", default="railton/noteca")
    parser.add_argument("--dir", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--notes", default="")
    args = parser.parse_args()

    base_url = f"https://github.com/{args.repo}/releases/download/{args.tag}"
    platforms: dict[str, dict[str, str]] = {}

    linux_bin = find_single(args.dir, "Noteca-*-x86_64.AppImage")
    if linux_bin and os.path.isfile(linux_bin + ".sig"):
        sig = open(linux_bin + ".sig", encoding="utf-8").read().strip()
        platforms["linux-x86_64"] = {
            "signature": sig,
            "url": f"{base_url}/{os.path.basename(linux_bin)}",
        }

    # O empacotador grava no executável o tipo de pacote (msi ou nsis), e o atualizador procura primeiro
    # "windows-x86_64-<tipo>" e só depois "windows-x86_64". Cada instalação recebe o próprio formato:
    # o MSI atualiza o MSI em Program Files, o .exe atualiza a instalação por usuário. A chave sem tipo
    # aponta para o .exe e atende executáveis sem o tipo gravado.
    windows = {
        "nsis": find_single(args.dir, "Noteca-*-x64-setup.exe")
        or find_single(args.dir, "Noteca_*_x64-setup.exe"),
        "msi": find_single(args.dir, "Noteca-*-x64.msi")
        or find_single(args.dir, "Noteca_*_x64_*.msi"),
    }
    for installer, path in windows.items():
        if path and os.path.isfile(path + ".sig"):
            sig = open(path + ".sig", encoding="utf-8").read().strip()
            platforms[f"windows-x86_64-{installer}"] = {
                "signature": sig,
                "url": f"{base_url}/{os.path.basename(path)}",
            }
    if "windows-x86_64-nsis" in platforms:
        platforms["windows-x86_64"] = dict(platforms["windows-x86_64-nsis"])

    if not platforms:
        print(
            "Nenhum pacote assinado (.sig) encontrado para gerar latest.json",
            file=sys.stderr,
        )
        return 1

    manifest = {
        "version": args.version.lstrip("v"),
        "notes": args.notes or f"Noteca {args.tag}",
        "pub_date": dt.datetime.now(dt.timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z"),
        "platforms": platforms,
    }
    with open(args.out, "w", encoding="utf-8") as fp:
        json.dump(manifest, fp, ensure_ascii=False, indent=2)
        fp.write("\n")
    print(f"latest.json gerado em {args.out} ({', '.join(sorted(platforms))})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
