#!/bin/sh
# Exercita o Bake e o coletor com arquivos de teste. Não compila instaladores.
set -eu
cd "$(dirname "$0")/.."
root=$PWD
python3 scripts/version.py
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
mkdir -p version/scripts version/src-tauri
cp "$root/scripts/version.py" version/scripts/
cp "$root/package.json" version/
cp "$root/src-tauri/Cargo.lock" "$root/src-tauri/Cargo.toml" "$root/src-tauri/tauri.conf.json" version/src-tauri/
python3 version/scripts/version.py 1.2.3 2>alert.txt
grep -q "ALERTA DE RELEASE" alert.txt
test "$(python3 version/scripts/version.py)" = 1.2.3
if python3 version/scripts/version.py 1x2x3 2>/dev/null; then exit 1; fi
cp "$root/src-tauri/Cargo.lock" version/src-tauri/
if python3 version/scripts/version.py 2.0.0 2>/dev/null; then exit 1; fi
test "$(node -p 'require("./version/package.json").version')" = 1.2.3
"$root/scripts/docker-build.sh" --print > all.json
"$root/scripts/docker-build-linux.sh" --print > linux.json
"$root/scripts/docker-build-windows.sh" --print > windows.json
"$root/scripts/docker-build.sh" check --print > check.json
docker buildx bake -f "$root/docker-bake.hcl" appimage --print > appimage.json
python3 - <<'PY'
import json
from pathlib import Path
for name in ("linux","windows","check","all","appimage"):
    plan=json.loads(Path(name+".json").read_text())["target"]
    expected={"linux","windows"} if name=="all" else {name}
    assert set(plan)==expected|{"base"}
    for dest in expected:
        assert plan[dest]["contexts"]["noteca-base"]=="target:base"
        path={"check":"artifacts/check","appimage":"build/linux"}.get(dest,"build/"+dest)
        assert plan[dest]["output"][0]["dest"]==path
PY
linux=src-tauri/target/release/bundle
windows=src-tauri/target/x86_64-pc-windows-msvc/release/bundle
mkdir -p "$linux/appimage" "$linux/deb" "$linux/rpm" "$windows/nsis"
cp "$root/package.json" .
cp "$root/src-tauri/tauri.conf.json" "$root/src-tauri/Cargo.toml" src-tauri/
touch pnpm-lock.yaml src-tauri/Cargo.lock
echo teste > "$linux/appimage/test.AppImage"
echo teste > "$linux/deb/test.deb"
echo teste > "$linux/rpm/test.rpm"
echo teste > "$windows/nsis/test.exe"
v=$(node -p 'require("./package.json").version')
for target in linux windows; do
    sh "$root/docker/collect.sh" "$target" "$target"
    (cd "$target" && sha256sum -c SHA256SUMS)
    test -f "$target/locks/src-tauri/Cargo.lock"
done
test -x "linux/Noteca-$v-x86_64.AppImage"
test -s "linux/Noteca-$v-amd64.deb"
test -s "linux/Noteca-$v-x86_64.rpm"
test -s "windows/Noteca-$v-x64-setup.exe"
echo alterado >> "windows/Noteca-$v-x64-setup.exe"
if (cd windows && sha256sum -c SHA256SUMS >/dev/null 2>&1); then exit 1; fi
echo 'version = "0.0.0"' > src-tauri/Cargo.toml
if sh "$root/docker/collect.sh" linux bad 2>/dev/null; then exit 1; fi
echo "Configuração, versões e checksums OK"
cp "$root/src-tauri/Cargo.toml" src-tauri/
mkdir -p scripts
cp "$root/scripts/test-appimage.sh" scripts/
sh "$root/docker/collect.sh" linux build/linux appimage
test ! -f "build/linux/Noteca-$v-amd64.deb"
sh scripts/test-appimage.sh --from-linux
test -x "build/linux/Noteca-$v-x86_64.AppImage"
test ! -d tests
echo adulterado > "build/linux/Noteca-$v-x86_64.AppImage"
if sh scripts/test-appimage.sh --from-linux >/dev/null 2>&1; then exit 1; fi
test ! -d tests

# Simula falhas independentes sem executar o Docker ou escrever no projeto.
mkdir -p bin
cp "$root/scripts/docker-build.sh" scripts/
cat > bin/docker <<'MOCK'
#!/bin/sh
set -eu
if [ "$*" = "buildx version" ]; then exit 0; fi
test "$1 $2" = "buildx bake"
test "$4" = "--progress=plain"
echo "$3" >> calls
case "$3" in
  linux) exit "$LINUX_EXIT" ;;
  windows) exit "$WINDOWS_EXIT" ;;
  *) exit 99 ;;
esac
MOCK
chmod +x bin/docker
printf 'linux\nwindows\n' > expected
test_pair() {
    : > calls
    result=0
    PATH="$work/bin:$PATH" LINUX_EXIT=$1 WINDOWS_EXIT=$2 \
        sh scripts/docker-build.sh --progress=plain > summary 2>&1 || result=$?
    test "$result" = "$3"
    cmp calls expected
    if [ "$1" = 0 ]; then grep -q 'build/linux/' summary; fi
    if [ "$2" = 0 ]; then grep -q 'build/windows/' summary; fi
}
test_pair 0 0 0
test_pair 0 7 7
test_pair 8 0 8
test_pair 8 7 8
echo "Execução independente das plataformas OK"

# Valida o empacotamento do AppImage fino e a checagem de dependências do AppRun.
sh -n "$root/scripts/pack-thin-appimage.sh"
if command -v mksquashfs >/dev/null 2>&1 && command -v unsquashfs >/dev/null 2>&1; then
    thin="$work/thin"
    mkdir -p "$thin/mock-missing" "$thin/mock-ok"
    printf '#!/bin/sh\necho "APP_RAN:$*"\n' >"$thin/noteca"
    chmod +x "$thin/noteca"
    printf 'RUNTIME-HEADER-TEST' >"$thin/runtime"
    sh "$root/scripts/pack-thin-appimage.sh" "$thin/noteca" "$thin/Noteca.AppImage" "$thin/runtime"
    test -x "$thin/Noteca.AppImage"
    offset=$(wc -c <"$thin/runtime")
    unsquashfs -q -d "$thin/extracted" -o "$offset" "$thin/Noteca.AppImage"
    test -x "$thin/extracted/AppRun"
    test -x "$thin/extracted/usr/bin/noteca"
    test ! -d "$thin/extracted/usr/lib"

    cat >"$thin/mock-missing/ldd" <<'MOCK'
#!/bin/sh
printf '\tlibwebkit2gtk-4.1.so.0 => not found\n'
printf '\tlibgtk-3.so.0 => not found\n'
MOCK
    chmod +x "$thin/mock-missing/ldd"
    err_rc=0
    DISPLAY= WAYLAND_DISPLAY= PATH="$thin/mock-missing:$PATH" \
        "$thin/extracted/AppRun" >"$thin/out.txt" 2>"$thin/err.txt" || err_rc=$?
    test "$err_rc" -ne 0
    grep -q 'libwebkit2gtk-4.1.so.0' "$thin/err.txt"
    grep -q 'Não foi possível abrir o Noteca' "$thin/err.txt"
    ! grep -q 'APP_RAN' "$thin/out.txt"

    cat >"$thin/mock-ok/ldd" <<'MOCK'
#!/bin/sh
printf '\tlibwebkit2gtk-4.1.so.0 => /usr/lib/libwebkit2gtk-4.1.so.0\n'
MOCK
    chmod +x "$thin/mock-ok/ldd"
    ok_out=$(DISPLAY= WAYLAND_DISPLAY= PATH="$thin/mock-ok:$PATH" "$thin/extracted/AppRun" --ping)
    test "$ok_out" = "APP_RAN:--ping"
    echo "AppImage fino e checagem do AppRun OK"
fi

# Valida metadados e manifesto Flatpak.
test -s "$root/flatpak/app.noteca.desktop.yml"
test -s "$root/flatpak/app.noteca.desktop.desktop"
python3 - "$root/flatpak/app.noteca.desktop.metainfo.xml" "$root/flatpak/app.noteca.desktop.yml" <<'PY'
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

meta = ET.parse(sys.argv[1]).getroot()
assert meta.findtext("id") == "app.noteca.desktop"
assert meta.findtext("project_license") == "MIT"
manifest = Path(sys.argv[2]).read_text()
assert "id: app.noteca.desktop" in manifest
assert "--share=network" not in manifest
PY
echo "Manifesto Flatpak OK"

# Valida geracao do manifesto latest.json do auto-updater.
upd="$work/updater"
mkdir -p "$upd"
printf 'app' >"$upd/Noteca-0.2.0-x86_64.AppImage"
printf 'SIG-LINUX\n' >"$upd/Noteca-0.2.0-x86_64.AppImage.sig"
printf 'exe' >"$upd/Noteca-0.2.0-x64-setup.exe"
printf 'SIG-WIN\n' >"$upd/Noteca-0.2.0-x64-setup.exe.sig"
python3 "$root/scripts/generate-latest-json.py" \
    --version "0.2.0" \
    --tag "v0.2.0" \
    --repo "railton/noteca" \
    --dir "$upd" \
    --out "$upd/latest.json"
python3 - "$upd/latest.json" <<'PY'
import json, sys
data = json.load(open(sys.argv[1]))
assert data["version"] == "0.2.0"
assert data["platforms"]["linux-x86_64"]["signature"] == "SIG-LINUX"
assert data["platforms"]["linux-x86_64"]["url"].endswith("/v0.2.0/Noteca-0.2.0-x86_64.AppImage")
assert data["platforms"]["windows-x86_64"]["signature"] == "SIG-WIN"
assert data["platforms"]["windows-x86_64"]["url"].endswith("/v0.2.0/Noteca-0.2.0-x64-setup.exe")
PY
echo "Manifesto latest.json do updater OK"
