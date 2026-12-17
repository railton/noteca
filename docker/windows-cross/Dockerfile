# syntax=docker/dockerfile:1
# Bookworm's NSIS lacks the Restart Manager macros used by Tauri's installer.
# Extract only the portable include, keeping all native tools on Bookworm.
FROM debian:trixie-slim AS nsis-headers
RUN apt-get update && apt-get install -y --no-install-recommends nsis-common \
    && test -s /usr/share/nsis/Include/Win/RestartManager.nsh \
    && rm -rf /var/lib/apt/lists/*

FROM noteca-base AS windows
ENV XWIN_CACHE_DIR=/opt/xwin \
    XWIN_ARCH=x86_64 \
    PATH="/usr/lib/llvm-14/bin:${PATH}"
RUN apt-get update && apt-get install -y --no-install-recommends \
    clang llvm lld nsis cmake nasm unzip \
    && rm -rf /var/lib/apt/lists/* \
    && ln -s /usr/lib/llvm-14/bin/clang /usr/local/bin/clang-cl \
    && command -v llvm-rc && command -v clang-cl && command -v lld-link \
    && makensis -VERSION \
    && rustup target add x86_64-pc-windows-msvc
RUN cargo install --locked --version 0.25.0 cargo-xwin

COPY --from=nsis-headers /usr/share/nsis/Include/Win/RestartManager.nsh /usr/share/nsis/Include/Win/RestartManager.nsh
# Exercise the same Windows-style include path and macro expansion as Tauri.
RUN <<'CHECK'
set -eu
makensis -V2 - <<'NSIS'
Unicode true
!include "Win\RestartManager.nsh"
OutFile "/tmp/noteca-nsis-check.exe"
Section
  !insertmacro RestartManager_ShutdownFile "$INSTDIR\noteca.exe" $0
SectionEnd
NSIS
test -s /tmp/noteca-nsis-check.exe
rm /tmp/noteca-nsis-check.exe
CHECK

# tauri-cli on a Linux host probes libayatana-appindicator3 whenever the tray-icon
# feature is enabled in Cargo.toml, even when cross-bundling NSIS for Windows.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libayatana-appindicator3-dev \
    && rm -rf /var/lib/apt/lists/*

FROM windows AS bundle
COPY . .
RUN --mount=type=cache,id=noteca-windows-xwin,target=/opt/xwin,sharing=locked \
    --mount=type=cache,id=noteca-windows-registry,target=/usr/local/cargo/registry,sharing=locked \
    --mount=type=cache,id=noteca-windows-target,target=/work/src-tauri/target,sharing=locked \
    --mount=type=cache,id=noteca-windows-tauri,target=/root/.cache/tauri,sharing=locked \
    rm -rf src-tauri/target/x86_64-pc-windows-msvc/release/bundle \
    && pnpm tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis \
    && sh /usr/local/bin/noteca-collect windows /out

FROM scratch AS packages
COPY --from=bundle /out/ /
