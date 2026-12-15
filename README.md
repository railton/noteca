# Noteca

> *Suas ideias, em um só lugar.*

Aplicativo desktop pessoal de anotações em Markdown organizadas por projeto, com interface em **português do Brasil (pt-BR)** e **inglês (en)**. Projetado para funcionar **100% offline** após a instalação, sem conta, sem servidor remoto e com persistência local em SQLite.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/noteca-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/noteca-light.png" />
    <img alt="Interface principal do Noteca" src="docs/screenshots/noteca-dark.png" width="900" />
  </picture>
</p>

<details>
  <summary>Ver mais capturas (tema claro, tema escuro e tela de Configurações)</summary>
  <br />
  <p align="center">
    <strong>Tema claro</strong><br />
    <img alt="Noteca no tema claro" src="docs/screenshots/noteca-light.png" width="840" />
  </p>
  <p align="center">
    <strong>Tema escuro</strong><br />
    <img alt="Noteca no tema escuro" src="docs/screenshots/noteca-dark.png" width="840" />
  </p>
  <p align="center">
    <strong>Configurações (temas, idioma, recursos opcionais, atualizações e backup)</strong><br />
    <img alt="Tela de Configurações do Noteca" src="docs/screenshots/noteca-settings.png" width="840" />
  </p>
</details>

---

## Funcionalidades (MVP v0.1.0)

- **Organização em três painéis:** projetos, lista de notas e editor com divisórias redimensionáveis (mouse e teclado) e adaptação para janelas estreitas.
- **Gestão de projetos e notas:** criar, renomear, ordenar (última edição, criação ou título A–Z), mover notas entre projetos e excluir com confirmação.
- **Editor duplo (Visual + Markdown puro):**
  - Modo **Visual** com **Tiptap 3** (títulos H1–H6, negrito, itálico, tachado, listas, checklists, links sanitizados, citações, código inline, blocos de código, tabelas interativas e colagem/arraste de imagens capturadas da área de transferência).
  - Modo **Markdown** com **CodeMirror 6** em fonte monoespaçada.
  - Conversão validada via **Remark + GFM** mantendo Markdown como formato canônico e preservando o conteúdo ao alternar modos.
- **Autossalvamento com proteção contra perda:** debounce local, controle de revisão, rascunhos de recuperação em caso de queda e aviso claro em falhas de gravação.
- **Busca global instantânea (`Ctrl+K`):** pesquisa por título e conteúdo entre todos os projetos usando **SQLite FTS5** com tolerância a acentos e trechos destacados.
- **Temas claro, escuro e sistema + idiomas (pt-BR e inglês):** troca imediata sem recarregar o documento, detecção automática do idioma do sistema operacional e preferências persistidas localmente.
- **Organização avançada opcional (ativável/desativável em Configurações):** favoritos, tags por nota, recentes, arquivo, lixeira com recuperação e histórico local de versões — qualquer recurso pode ser ocultado dos menus e da barra lateral sem perder dados.
- **Portabilidade local:** importar/exportar notas individuais em `.md` (UTF-8) e exportar/restaurar backup completo em JSON (v1/v2) com validação e restauração atômica.
- **Atualizações assinadas no aplicativo:** consulta opcional (ativada por padrão e desabilitável em Configurações) ao manifesto assinado no GitHub Releases (`railton/noteca`), com aviso discreto, changelog e atualização direta em Windows NSIS e Linux AppImage (ou link para download em DEB/RPM/Flatpak).

> **Aviso de privacidade e segurança:** na versão 0.1.0, o banco local (`noteca.sqlite3`) e os backups JSON **não são criptografados**. Não armazene senhas ou credenciais reais até a entrega da fase de notas protegidas. Exporte backups regularmente.

---

## Stack tecnológica

| Camada | Tecnologias |
|---|---|
| **Desktop / Backend** | Tauri 2, Rust, `rusqlite` (SQLite embarcado com WAL, foreign keys e FTS5) |
| **Frontend** | React 19, TypeScript (`strict`), Vite 7, Zustand, CSS Modules, Lucide React |
| **Editores e Markdown** | Tiptap 3, CodeMirror 6, `unified` / `remark-parse` / `remark-stringify` / `remark-gfm` |
| **Empacotamento** | Docker Buildx Bake, AppImage fino (`type2-runtime` + check de dependências no `AppRun`), DEB, RPM, Flatpak, NSIS (`embedBootstrapper`) e MSI |
| **Qualidade e Testes** | ESLint, Prettier, Vitest, Testing Library, Playwright, `rustfmt`, Clippy, Cargo Test, Python `sqlite3` |

---

## Estrutura do repositório

```text
noteca/
├── .github/workflows/       # Pipeline CI/CD (Linux, Windows nativo/cross e rascunho de release)
├── docker/                  # Dockerfiles por plataforma (Linux e Windows cross) e coletor
├── docs/                    # Documentação técnica viva do projeto
│   ├── ARCHITECTURE.md      # Decisões de arquitetura local e build em container
│   ├── DISTRIBUTION.md      # Empacotamento, validação e medições de tamanho
│   └── IMPLEMENTATION_PLAN.md # Registro de etapas, validações e histórico técnico
├── flatpak/                 # Manifesto Flatpak e metadados AppStream (org.gnome.Platform)
├── scripts/                 # Scripts de build Docker, AppImage fino, teste e lançador Linux
├── src/                     # Código-fonte do frontend React/TypeScript
│   ├── assets/brand/        # Logos usados em runtime (claro/escuro)
│   ├── components/          # Componentes reutilizáveis (diálogos, menus de ação)
│   ├── features/            # Módulos por domínio (editor, notes, projects, search, settings)
│   ├── repositories/        # Contratos IPC com o backend Tauri/Rust
│   ├── stores/              # Estado global Zustand e fila de autossalvamento
│   ├── themes/              # Tokens CSS, estilos base e layout responsivo
│   └── types/               # Definições de tipos TypeScript
├── src-tauri/               # Backend Rust, migrations SQLite, ícones e tauri.conf.json
├── starter-kit/             # Materiais originais do starter kit (referência)
│   ├── SPEC.md              # Especificação funcional do MVP e fases futuras
│   ├── DESIGN.md            # Guia visual e diretrizes de interface
│   ├── brand/               # Arquivos originais de marca (SVG/PNG)
│   ├── mockups/             # Mockups conceituais (claro/escuro)
│   └── tokens/              # Tokens de design originais (JSON/CSS)
├── tests/                   # Testes unitários, componentes, SQLite, scripts e E2E Playwright
├── Dockerfile               # Imagem base compartilhada (Debian 12 + Node 22 + pnpm + Rust)
├── docker-bake.hcl          # Definição dos alvos de build e verificação
└── package.json             # Dependências e scripts do frontend
```

Diretórios gerados localmente (`node_modules/`, `dist/`, `build/`, `artifacts/`, `src-tauri/target/`, relatórios de teste e bancos locais) estão listados no [.gitignore](.gitignore) e não devem ser versionados.

---

## Como gerar os instaladores (Docker)

Na raiz do projeto, com Docker Engine e plugin Buildx instalados:

| Comando | O que faz | Saída |
|---|---|---|
| `./scripts/docker-build.sh` | Compila Linux primeiro e depois Windows de forma independente | `build/linux/` e `build/windows/` |
| `./scripts/docker-build-linux.sh` | Gera AppImage fino (~3,4 MiB), DEB (~3,0 MiB) e RPM (~3,0 MiB) + `SHA256SUMS` | `build/linux/` |
| `./scripts/docker-build-windows.sh` | Gera instalador NSIS (~4,0 MiB) com ícone e bootstrapper do WebView2 | `build/windows/` |
| `./scripts/test-appimage.sh` | Gera somente o AppImage Linux e valida o SHA-256 | `build/linux/` |
| `./scripts/test-appimage.sh --from-linux` | Confere integridade do AppImage do último build Linux | `build/linux/` |
| `./scripts/docker-build.sh check` | Roda toda a suíte: SQLite, lint, Prettier, Vitest, build, Rust e Playwright | `artifacts/check/` |
| `sh tests/build-scripts.sh` | Valida planos Bake, coletor, checksums e checagem do `AppRun` | — |

### Dependências de runtime nos instaladores enxutos

- **Linux:** nem o `.deb` nem o `.AppImage` embutem o motor WebKitGTK (~100 MiB). O `.deb` declara `libwebkit2gtk-4.1-0` e `libgtk-3-0` automaticamente; no `.AppImage`, o lançador `AppRun` verifica bibliotecas ausentes antes de abrir e exibe um aviso em pt-BR (diálogo gráfico e terminal) com o comando de instalação da distribuição.
- **Ícone do AppImage no Linux:** após gerar o AppImage em `build/linux/`, execute `./scripts/install-linux-launcher.sh` (sem `sudo`) para registrar o atalho em `~/.local/share/applications/noteca.desktop`, o ícone em `hicolor` e o ícone personalizado do arquivo no Nautilus. O `.deb` já instala o lançador e os ícones no sistema.
- **Windows:** o instalador usa `embedBootstrapper` do WebView2 (~1,8 MiB). No Windows 10 atualizado e Windows 11 o runtime já está presente; caso falte, o instalador baixa e instala o WebView2 automaticamente. Depois de instalado, o app opera 100% offline. Consulte [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) para gerar variante com instalador offline completo.

---

## Desenvolvimento nativo

### Pré-requisitos
- Node.js 22.18+ (série 22), Corepack e `pnpm` 10
- Rust estável (`cargo`, `rustfmt`, `clippy`)
- [Pré-requisitos do Tauri 2](https://v2.tauri.app/start/prerequisites/):
  - **Ubuntu/Debian:** `sudo apt update && sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev squashfs-tools`
  - **Windows x64:** Visual Studio Build Tools (C++ Desktop), Windows SDK, Rust MSVC e WebView2

### Execução e verificações

```sh
corepack enable
pnpm install
pnpm tauri dev
```

Suíte completa de verificações:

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
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

---

## Atalhos de teclado e dados locais

| Atalho | Ação |
|---|---|
| `Ctrl+K` | Abrir ou focar busca global |
| `Ctrl+N` | Nova nota no projeto ativo |
| `Ctrl+Shift+N` | Novo projeto |
| `Ctrl+S` | Forçar salvamento imediato |
| `Ctrl+Shift+M` | Alternar entre modo Visual e Markdown |
| `Ctrl+Shift+F` | Expandir/recolher modo foco do editor |
| `Ctrl+,` | Abrir configurações |
| `Ctrl+B` / `Ctrl+I` | Negrito / Itálico no modo Visual |
| `Enter` / `Tab` / `Shift+Tab` | Quebra de linha / avançar / voltar célula em tabelas |

Os dados são gravados em `noteca.sqlite3` dentro do diretório local do aplicativo (`app.noteca.desktop`):
- **Linux:** `~/.local/share/app.noteca.desktop/noteca.sqlite3`
- **Windows:** `%LOCALAPPDATA%\app.noteca.desktop\noteca.sqlite3`

---

## Roadmap

### Fase 1 — MVP Desktop Offline (`v0.1.0` — atual)
- [x] Estrutura de três painéis adaptativos com temas claro, escuro e sistema
- [x] CRUD de projetos e notas com ordenação, movimentação e confirmação destrutiva
- [x] Editor Visual (Tiptap 3) + Markdown puro (CodeMirror 6) com round-trip GFM e tabelas
- [x] Persistência SQLite local (WAL + FTS5 sem acentos) e recuperação de rascunhos
- [x] Importação/exportação `.md` e backup/restauração JSON v1 atômico
- [x] Empacotamento enxuto (~3–4 MiB): AppImage fino com checagem de dependências, DEB e NSIS Windows com ícone e bootstrapper do WebView2
- [ ] Validação manual final dos instaladores nativos em Windows (NSIS/MSI) e publicação da primeira release `v0.1.0`

### Fase 1.5 — Distribuição e Polimento (`v0.2.x`)
- [x] Adicionar empacotamento `.rpm` (~3,0 MiB) e manifesto **Flatpak** (`flatpak/app.noteca.desktop.yml`) para cobertura nativa em mais distribuições Linux
- [x] Versionar `pnpm-lock.yaml` e `src-tauri/Cargo.lock` para builds reproduzíveis
- [x] Carregamento sob demanda de notas (`NoteSummary` + prévia sem base64 na listagem; corpo completo carregado ao abrir a nota)
- [x] Internacionalização (**pt-BR** e **inglês**): detecção automática do idioma do sistema operacional na primeira abertura e seletor de idioma na tela de Configurações
- [x] Notificação e atualização pelo aplicativo (`tauri-plugin-updater`): verificação de versões assinadas via GitHub Releases (`railton/noteca`), aviso discreto no topo com diálogo de changelog/progresso, atualização direta em Windows NSIS e Linux AppImage (fallback para página de downloads em DEB/RPM/Flatpak) e toggle em Configurações (ativado por padrão)
- [ ] Assinatura digital dos pacotes Windows (ex.: SignPath Foundation após publicação no GitHub) e automação completa de release por tag

### Fase 2 — Backup Google
- [ ] Fluxo OAuth com menor escopo suficiente (sem segredos embutidos no cliente)
- [ ] Backup unidirecional manual e agendado com restauração versionada e recuperação de falhas
- [ ] Avaliação futura de sincronização bidirecional com regras explícitas de conflito e exclusão

### Fase 3 — Notas Protegidas
- [ ] Modelo de ameaça e criptografia autenticada em repouso (banco e backups)
- [ ] Gestão segura de chaves, bloqueio automático, ocultação de prévias e expiração de área de transferência

### Fase 4 — Organização Avançada
- [x] Tags/etiquetas, favoritos, notas recentes e arquivo (todos configuráveis individualmente em Configurações → Recursos opcionais)
- [x] Histórico de versões por nota (até 30 snapshots locais com prévia e restauração) e lixeira com recuperação de exclusões (e esvaziar lixeira)

---

## Documentação complementar

- [Arquitetura local e build em container](docs/ARCHITECTURE.md)
- [Distribuição, validação e medições de tamanho](docs/DISTRIBUTION.md)
- [Plano e histórico de implementação](docs/IMPLEMENTATION_PLAN.md)
- [Especificação funcional original (Starter Kit)](starter-kit/SPEC.md)
- [Guia visual original (Starter Kit)](starter-kit/DESIGN.md)

---

## Licença

Distribuído sob a licença **MIT**. Consulte [LICENSE.md](LICENSE.md) para mais detalhes.
