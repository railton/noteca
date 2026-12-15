# syntax=docker/dockerfile:1
# Base compartilhada pelos dois alvos do Bake.
FROM rust:1-slim-bookworm AS rust
FROM node:22-bookworm-slim AS toolchain
ENV RUSTUP_HOME=/usr/local/rustup \
    CARGO_HOME=/usr/local/cargo \
    PATH="/usr/local/cargo/bin:${PATH}" \
    CI=true
COPY --from=rust /usr/local/rustup /usr/local/rustup
COPY --from=rust /usr/local/cargo/bin /usr/local/cargo/bin
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential ca-certificates curl file git libssl-dev pkg-config \
    python3 wget && rm -rf /var/lib/apt/lists/*
WORKDIR /work
COPY package.json pnpm-lock.yaml* ./
RUN --mount=type=cache,id=noteca-pnpm,target=/pnpm/store,sharing=locked \
    npm install -g "$(node -p 'require("./package.json").packageManager')" \
    && if test -f pnpm-lock.yaml; then pnpm install --store-dir /pnpm/store --frozen-lockfile; \
       else pnpm install --store-dir /pnpm/store --no-frozen-lockfile; fi
COPY docker/collect.sh /usr/local/bin/noteca-collect
