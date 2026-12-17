#!/bin/sh
# Registra o AppImage local sem privilégios de administrador.
set -eu
cd "$(dirname "$0")/../build/linux"
case "${1:-}" in
    ""|--prepare) ;;
    *) echo "Uso: $0 [--prepare]" >&2; exit 2 ;;
esac
image=$(awk '$2 ~ /^Noteca-[0-9A-Za-z.-]+-x86_64\.AppImage$/ {print $2}' SHA256SUMS)
if [ ! -x "$image" ] || [ ! -f "$image" ]; then
    echo "Gere o AppImage com ./scripts/test-appimage.sh antes de instalar o atalho." >&2
    exit 1
fi
awk -v image="$image" '$2 == image' SHA256SUMS | sha256sum -c -
dir=$(pwd -P)
case "$dir" in
    *'"'*|*'$'*|*'%'*|*'`'*|*'\'*|*'
'*) echo "Use uma pasta sem caracteres especiais para o lançador." >&2; exit 1 ;;
esac

install -m 644 ../../src-tauri/icons/icon.png noteca.png
cat >noteca.desktop <<DESKTOP
[Desktop Entry]
Type=Application
Name=Noteca
Comment=Notas em Markdown organizadas por projeto
Exec="$dir/$image"
Icon=$dir/noteca.png
StartupWMClass=noteca
Terminal=false
Categories=Utility;TextEditor;
Keywords=notas;Markdown;projetos;
Actions=Toggle;
X-Noteca-AppImage=true

[Desktop Action Toggle]
Name=Mostrar / ocultar Noteca
Exec="$dir/$image" --toggle
DESKTOP
if command -v desktop-file-validate >/dev/null 2>&1; then
    desktop-file-validate noteca.desktop
fi
if [ "${1:-}" = --prepare ]; then exit 0; fi
data_home=${XDG_DATA_HOME:-"$HOME/.local/share"}
apps="$data_home/applications"
icons="$data_home/icons/hicolor/512x512/apps"
target="$apps/noteca.desktop"
if [ -L "$target" ] || { [ -e "$target" ] && ! grep -qx 'X-Noteca-AppImage=true' "$target"; }; then
    echo "Já existe um atalho personalizado em $target. Ele foi preservado." >&2
    exit 1
fi
mkdir -p "$apps" "$icons"
install -m 644 noteca.png "$icons/noteca.png"
install -m 644 noteca.desktop "$target"
bin_dir="$HOME/.local/bin"
bin_link="$bin_dir/noteca"
if [ ! -e "$bin_link" ] && [ ! -L "$bin_link" ]; then
    mkdir -p "$bin_dir"
    ln -s "$dir/$image" "$bin_link"
elif [ -L "$bin_link" ]; then
    current_target=$(readlink "$bin_link" || true)
    case "$current_target" in
        */Noteca-*.AppImage) ln -sfn "$dir/$image" "$bin_link" ;;
    esac
fi
if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$apps" 2>/dev/null || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    gtk-update-icon-cache -f -t "$data_home/icons/hicolor" 2>/dev/null || true
fi
# O Nautilus também pode mostrar o ícone no próprio arquivo AppImage.
if command -v gio >/dev/null 2>&1 && command -v python3 >/dev/null 2>&1; then
    icon_uri=$(python3 -c 'from pathlib import Path; print(Path("noteca.png").resolve().as_uri())')
    if ! gio set "$image" metadata::custom-icon "$icon_uri" 2>/dev/null; then
        echo "O gerenciador de arquivos não aceitou o ícone personalizado do AppImage." >&2
    fi
fi
printf 'Atalho instalado em %s. Feche a Noteca e abra pelo menu de aplicativos.\n' "$target"
