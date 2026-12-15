#!/bin/sh
# Executado dentro do build, antes de desmontar o cache de target/.
set -eu
platform=${1:?Informe linux ou windows}
out=${2:?Informe a pasta de saída}
version=$(node -e '
const version = require("./package.json").version;
if (!/^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/.test(version) ||
    require("./src-tauri/tauri.conf.json").version !== version)
  throw Error("Revise a versão do package.json e do tauri.conf.json");
console.log(version);
')
cargo_version=$(sed -n '/^\[package\]/,/^\[.*\]/s/^version *= *"\([^"]*\)".*/\1/p' src-tauri/Cargo.toml)
if [ "$version" != "$cargo_version" ]; then
    echo "A versão do Cargo.toml difere do package.json" >&2
    exit 1
fi

mkdir -p "$out/locks/src-tauri"
cp pnpm-lock.yaml "$out/locks/"
cp src-tauri/Cargo.lock "$out/locks/src-tauri/"
case "$platform" in
    linux)
        bundle=src-tauri/target/release/bundle
        bundles=${3:-appimage,deb,rpm}
        set -- "Noteca-$version-x86_64.AppImage"
        cp "$bundle"/appimage/*.AppImage "$out/$1"
        chmod +x "$out/$1"
        case ",$bundles," in
            *,deb,*)
                set -- "$@" "Noteca-$version-amd64.deb"
                cp "$bundle"/deb/*.deb "$out/Noteca-$version-amd64.deb"
                ;;
        esac
        case ",$bundles," in
            *,rpm,*)
                set -- "$@" "Noteca-$version-x86_64.rpm"
                cp "$bundle"/rpm/*.rpm "$out/Noteca-$version-x86_64.rpm"
                ;;
        esac
        ;;
    windows)
        bundle=src-tauri/target/x86_64-pc-windows-msvc/release/bundle
        set -- "Noteca-$version-x64-setup.exe"
        cp "$bundle"/nsis/*.exe "$out/$1"
        ;;
    *) echo "Plataforma inválida" >&2; exit 2 ;;
esac
cd "$out"
for package do
    test -s "$package"
done
sha256sum "$@" > SHA256SUMS
sha256sum -c SHA256SUMS
