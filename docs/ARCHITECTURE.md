# Arquitetura local da Noteca

React 19 com TypeScript estrito, Vite, Zustand, CSS Modules e Lucide React compõem a janela principal Tauri 2. Os componentes chamam um repositório TypeScript com contratos IPC. Rust valida entradas, abre diálogos e administra uma conexão serializada rusqlite com SQLite embarcado, WAL, chaves estrangeiras e FTS5. A base fica em app_local_data_dir. Migrações incrementam user_version dentro de transações.

UUIDs identificam projetos e notas. Datas em UTC. Título separado do Markdown. Revisões impedem escrita obsoleta. A listagem inicial carrega apenas resumos (`NoteSummary` com prévia curta sem payloads `data:image/...`), enquanto o corpo completo (`bodyMarkdown`) é carregado sob demanda ao abrir ou exportar uma nota; renomear pelo menu atualiza apenas o título (`renameNote`). A fila por nota grava rascunhos antes da consolidação e a abertura recupera rascunhos compatíveis. Alterações ainda em memória podem se perder numa queda. Backup JSON v1 sem criptografia, restauração transacional.

CodeMirror 6 edita a fonte. Remark com GFM converte a árvore para o esquema Tiptap 3. A extensão Markdown oficial estava em beta na avaliação. Verificar equivalência antes da edição visual e manter documentos incompatíveis na fonte. Sem execução de HTML ou recursos externos.

Vitest e Testing Library cobrem interface e conversão, Playwright usa IPC de teste isolado, Cargo Test usa SQLite real. Vite serve apenas desenvolvimento e testes. ESLint, Prettier, rustfmt e Clippy verificam qualidade. Pacotes via pnpm e Cargo.

## Build em container

O Buildx Bake conecta uma base compartilhada Debian 12, Node 22, pnpm e Rust aos Dockerfiles especializados em Linux e Windows. O Linux compila o binário otimizado (`[profile.release]` com `strip`, `lto`, `opt-level = "s"` e `panic = "abort"`), gera o DEB via Tauri e empacota o AppImage fino via `scripts/pack-thin-appimage.sh` com `type2-runtime` fixado e checagem de bibliotecas no `AppRun`, usando WebKitGTK do sistema. A compilação cruzada usa cargo-xwin, LLVM e NSIS com `embedBootstrapper` do WebView2. O runner nativo Windows continua responsável pelo EXE e MSI de release. O runtime desktop independe de Docker. Os scripts seguem o fluxo do Daytona e mantêm os dois projetos independentes.
