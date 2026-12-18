# Guia de Desenvolvimento e Contribuição

Obrigado pelo interesse em contribuir ou compilar o **Noteca** localmente. Este guia reúne os comandos de build em container (recomendado, sem instalar toolchains no host) e de desenvolvimento nativo.

---

## 1. Build e verificação via Docker (recomendado)

Com **Docker Engine** e o plugin **Docker Buildx** instalados, você pode executar toda a suíte de testes e gerar os instaladores de Linux e Windows a partir de uma máquina Linux `x86_64`:

| Comando | Descrição | Saída |
|---|---|---|
| `./scripts/docker-build.sh check` | Executa toda a suíte de qualidade (SQLite, ESLint, Prettier, Vitest, build Vite/TS, `rustfmt`, Clippy, Cargo Test e Playwright E2E) | `artifacts/check/` |
| `./scripts/docker-build.sh` | Compila os instaladores Linux e em seguida o instalador Windows de forma isolada | `build/linux/` e `build/windows/` |
| `./scripts/docker-build-linux.sh` | Gera `AppImage` fino, `DEB`, `RPM` e `SHA256SUMS` | `build/linux/` |
| `./scripts/docker-build-windows.sh` | Gera o instalador Windows `NSIS` (`.exe`) e `SHA256SUMS` | `build/windows/` |
| `./scripts/test-appimage.sh` | Compila apenas o `AppImage` Linux e valida o checksum SHA-256 | `build/linux/` |
| `sh tests/build-scripts.sh` | Testa planos Bake, coleta de pacotes, `AppRun`, manifesto Flatpak e `latest.json` | — |

Para registrar o `AppImage` gerado no menu de aplicativos do seu desktop Linux (sem `sudo`):

```sh
./scripts/install-linux-launcher.sh
```

---

## 2. Desenvolvimento nativo

### Pré-requisitos
- **Node.js 22.18+** (série 22), Corepack e **pnpm 10**
- **Rust estável** (`rustup`, `cargo`, `rustfmt`, `clippy`)
- **Dependências de sistema do Tauri 2**:
  - **Ubuntu / Debian:**
    ```sh
    sudo apt update && sudo apt install -y \
      libwebkit2gtk-4.1-dev build-essential curl wget file \
      libxdo-dev libssl-dev libayatana-appindicator3-dev \
      librsvg2-dev squashfs-tools rpm patchelf xdg-utils
    ```
  - **Windows x64:** Visual Studio Build Tools (C++ Desktop), Windows SDK, Rust toolchain MSVC e Microsoft Edge WebView2.

### Executando em modo desenvolvimento

```sh
corepack enable
pnpm install
pnpm tauri dev
```

### Executando todas as verificações localmente

```sh
python3 tests/sqlite.py
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --locked --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

---

## 3. Convenções do projeto

- **Qualidade obrigatória:** alterações devem manter `ESLint`, `Prettier`, `tsc --noEmit`, `Clippy (-D warnings)` e todas as suítes `Vitest`, `Cargo Test` e `Playwright` verdes.
- **Formato canônico:** o Markdown (GFM) é sempre a representação oficial da nota; nunca introduza elementos visuais que quebrem a conversão bidirecional sem fallback explícito.
- **Privacidade:** não adicione telemetria, analytics, fontes externas remotas ou chamadas de rede para conteúdos de notas.
- **Internacionalização:** todo texto visível na interface deve existir nos dicionários `pt-BR` e `en` em [`src/i18n/index.ts`](src/i18n/index.ts).
- **Versionamento e releases:** atualize a versão com `python3 scripts/version.py X.Y.Z`, que mantém o mesmo número em `package.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` e `src-tauri/tauri.conf.json`.
- **Revisão completa a cada release:** antes de publicar, releia README, CONTRIBUTING, AGENTS, `docs/` e `flatpak/` e não deixe nenhuma versão antiga citada como atual: versão do app, do kit visual e da marca, de ferramentas e runtimes, além de tamanhos, capturas, exemplos de comando, links e pendências. As novidades de cada versão vão para o [`CHANGELOG.md`](CHANGELOG.md). O `version.py` lista as menções suspeitas ao subir a versão, mas a leitura continua necessária.
- **Histórico Git:** escreva mensagens de commit claras e objetivas (ex.: `feat: ...`, `fix: ...`, `docs: ...`), sem mencionar assistentes ou modelos de IA em mensagens ou trailers de commit.

### Arraste nativo de arquivos no Linux

O teste `tests/linux-image-drop.sh` usa um processo GTK externo para soltar dois PNGs no AppImage em cada modo. Verifica os caminhos relativos, a deduplicação e a gravação no SQLite em um perfil descartável. Execute na raiz com uma imagem Debian que tenha WebKitGTK 4.1, GTK 3, Python 3, dbus-x11, Xvfb e xdotool. Substitua `$DESKTOP_IMAGE` pela imagem local de testes.

```sh
docker run --rm --network none --user 1000:1000 \
  -e HOME=/tmp/noteca-drop-test -e DISPLAY=:88 \
  -e XDG_DATA_HOME=/tmp/noteca-drop-test/data -e WEBKIT_DISABLE_DMABUF_RENDERER=1 \
  -v "$PWD/build/linux/$(python3 scripts/version.py):/packages:ro" \
  -v "$PWD/src-tauri/migrations:/migrations:ro" \
  -v "$PWD/src-tauri/icons/128x128.png:/logo.png:ro" \
  -v "$PWD/tests/linux-image-drop.sh:/smoke.sh:ro" \
  "$DESKTOP_IMAGE" dbus-run-session -- sh /smoke.sh
```
