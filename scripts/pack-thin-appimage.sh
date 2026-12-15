#!/bin/sh
# Empacota um AppImage Linux x86_64 sem embutir WebKitGTK/GTK, com checagem de
# dependências no AppRun antes de iniciar o binário.
set -eu

bin=${1:?Informe o caminho do binário noteca}
output=${2:?Informe o caminho de saída do AppImage}
runtime=${3:-${APPIMAGE_RUNTIME:-/usr/local/share/appimage/runtime-x86_64}}

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
icon="$root/src-tauri/icons/icon.png"

test -x "$bin" || { echo "Binário ausente ou sem permissão de execução: $bin" >&2; exit 1; }
test -s "$runtime" || { echo "Runtime AppImage ausente: $runtime" >&2; exit 1; }
test -s "$icon" || { echo "Ícone ausente: $icon" >&2; exit 1; }
command -v mksquashfs >/dev/null 2>&1 || { echo "mksquashfs não encontrado." >&2; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

appdir="$work/AppDir"
mkdir -p \
    "$appdir/usr/bin" \
    "$appdir/usr/share/applications" \
    "$appdir/usr/share/icons/hicolor/512x512/apps"

install -m 755 "$bin" "$appdir/usr/bin/noteca"
install -m 644 "$icon" "$appdir/noteca.png"
install -m 644 "$icon" "$appdir/usr/share/icons/hicolor/512x512/apps/noteca.png"
ln -s noteca.png "$appdir/.DirIcon"

cat >"$appdir/Noteca.desktop" <<'DESKTOP'
[Desktop Entry]
Type=Application
Name=Noteca
Comment=Notas em Markdown organizadas por projeto
Exec=noteca
Icon=noteca
StartupWMClass=noteca
Terminal=false
Categories=Utility;TextEditor;
DESKTOP
install -m 644 "$appdir/Noteca.desktop" "$appdir/usr/share/applications/Noteca.desktop"

cat >"$appdir/AppRun" <<'APPRUN'
#!/bin/sh
set -eu

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN="$HERE/usr/bin/noteca"

missing=""
if command -v ldd >/dev/null 2>&1; then
    missing=$(ldd "$BIN" 2>/dev/null | awk '/=> not found/ {print $1}' | sort -u)
fi

if [ -n "$missing" ]; then
    distro_id=""
    distro_like=""
    if [ -r /etc/os-release ]; then
        # shellcheck disable=SC1091
        . /etc/os-release
        distro_id="${ID:-}"
        distro_like="${ID_LIKE:-}"
    fi

    case " $distro_id $distro_like " in
        *" debian "*|*" ubuntu "*|*" pop "*|*" linuxmint "*)
            cmd="sudo apt update && sudo apt install -y libwebkit2gtk-4.1-0 libgtk-3-0"
            ;;
        *" fedora "*|*" rhel "*|*" centos "*|*" rocky "*|*" almalinux "*)
            cmd="sudo dnf install -y webkit2gtk4.1 gtk3"
            ;;
        *" arch "*|*" manjaro "*|*" endeavouros "*|*" cachyos "*)
            cmd="sudo pacman -S --needed webkit2gtk-4.1 gtk3"
            ;;
        *" opensuse "*|*" suse "*)
            cmd="sudo zypper install -y libwebkit2gtk-4_1-0 gtk3"
            ;;
        *)
            cmd="Instale os pacotes webkit2gtk-4.1 e gtk3 pelo gerenciador da sua distribuição."
            ;;
    esac

    missing_fmt=$(printf '%s\n' "$missing" | sed 's/^/  - /')
    msg="Não foi possível abrir o Noteca porque faltam bibliotecas do sistema necessárias:

$missing_fmt

Para instalar no seu sistema, execute:
$cmd"

    printf '%s\n' "$msg" >&2

    if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
        if command -v zenity >/dev/null 2>&1; then
            zenity --error --width=520 --title="Noteca — Dependência ausente" --text="$msg" 2>/dev/null || true
        elif command -v kdialog >/dev/null 2>&1; then
            kdialog --title "Noteca — Dependência ausente" --error "$msg" 2>/dev/null || true
        elif command -v yad >/dev/null 2>&1; then
            yad --error --width=520 --title="Noteca — Dependência ausente" --text="$msg" 2>/dev/null || true
        elif command -v xmessage >/dev/null 2>&1; then
            xmessage -center "$msg" 2>/dev/null || true
        elif command -v notify-send >/dev/null 2>&1; then
            notify-send -u critical "Noteca — Dependência ausente" "$msg" 2>/dev/null || true
        fi
    fi
    exit 1
fi

exec "$BIN" "$@"
APPRUN
chmod 755 "$appdir/AppRun"

mksquashfs "$appdir" "$work/app.sqfs" -comp zstd -Xcompression-level 19 -b 256K -noappend -quiet
mkdir -p "$(dirname -- "$output")"
cat "$runtime" "$work/app.sqfs" >"$output"
chmod 755 "$output"
