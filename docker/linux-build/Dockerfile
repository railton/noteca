# syntax=docker/dockerfile:1
FROM noteca-base AS linux
ARG APPIMAGE_RUNTIME_TAG=20251108
ARG APPIMAGE_RUNTIME_SHA256=2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d
RUN apt-get update && apt-get install -y --no-install-recommends \
    libayatana-appindicator3-dev librsvg2-dev libwebkit2gtk-4.1-dev \
    libxdo-dev patchelf rpm squashfs-tools xdg-utils \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /usr/local/share/appimage \
    && curl -fsSL "https://github.com/AppImage/type2-runtime/releases/download/${APPIMAGE_RUNTIME_TAG}/runtime-x86_64" \
       -o /usr/local/share/appimage/runtime-x86_64 \
    && printf '%s  %s\n' "$APPIMAGE_RUNTIME_SHA256" /usr/local/share/appimage/runtime-x86_64 | sha256sum -c - \
    && chmod 644 /usr/local/share/appimage/runtime-x86_64

FROM linux AS checks
RUN rustup component add rustfmt clippy && pnpm exec playwright install --with-deps chromium
COPY . .
RUN python3 tests/sqlite.py && pnpm lint && pnpm format:check && pnpm test && pnpm build
RUN if ! test -f src-tauri/Cargo.lock; then cargo generate-lockfile --manifest-path src-tauri/Cargo.toml; fi \
    && cargo fmt --manifest-path src-tauri/Cargo.toml --check \
    && cargo clippy --locked --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings \
    && cargo test --locked --manifest-path src-tauri/Cargo.toml
# A etapa sempre conclui para os relatórios (com rastros das falhas) serem
# exportados; scripts/docker-build.sh check reprova depois pelo código salvo.
ARG CI
RUN status=0; pnpm test:e2e || status=$?; \
    mkdir -p test-results && echo "$status" > test-results/e2e-exit-code

FROM scratch AS reports
COPY --from=checks /work/test-results/ /test-results/

FROM linux AS bundle
ENV APPIMAGE_EXTRACT_AND_RUN=1
ARG BUNDLES=appimage,deb,rpm
COPY . .
RUN --mount=type=cache,id=noteca-linux-registry,target=/usr/local/cargo/registry,sharing=locked \
    --mount=type=cache,id=noteca-linux-target,target=/work/src-tauri/target,sharing=locked \
    --mount=type=cache,id=noteca-linux-tauri,target=/root/.cache/tauri,sharing=locked \
    rm -rf src-tauri/target/release/bundle \
    && case "$BUNDLES" in \
         appimage) pnpm tauri build --no-bundle ;; \
         appimage,deb) pnpm tauri build --bundles deb ;; \
         appimage,deb,rpm) pnpm tauri build --bundles deb,rpm ;; \
         *) echo "BUNDLES não suportado: $BUNDLES" >&2; exit 2 ;; \
       esac \
    && sh scripts/pack-thin-appimage.sh \
         src-tauri/target/release/noteca \
         src-tauri/target/release/bundle/appimage/noteca.AppImage \
    && sh /usr/local/bin/noteca-collect linux /out "$BUNDLES"

FROM scratch AS packages
COPY --from=bundle /out/ /
