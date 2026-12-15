#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ "${1:-}" != "--from-linux" ]; then
    docker buildx bake appimage
fi
cd build/linux
sha256sum --check SHA256SUMS
name=$(awk '$2 ~ /^Noteca-[0-9A-Za-z.-]+-x86_64\.AppImage$/ {print $2}' SHA256SUMS)
test -f "$name" && test -x "$name" || exit 1
printf 'Arquivo verificado: ./build/linux/%s\n' "$name"
