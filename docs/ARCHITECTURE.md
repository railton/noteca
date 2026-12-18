# Arquitetura e Estrutura do Projeto

Este documento descreve a stack tecnológica, a organização de diretórios e as principais decisões arquiteturais do **Noteca**.

---

## Stack tecnológica

| Camada | Tecnologias | Papel na aplicação |
|---|---|---|
| **Runtime Desktop & Backend** | Tauri 2, Rust (edição 2021) | Janela nativa, isolamento de segurança (CSP restrita), diálogos de arquivos, instância única e comandos IPC |
| **Persistência Local** | `rusqlite` (`bundled`), SQLite 3 | Armazenamento local em modo `WAL`, `foreign_keys = ON`, busca textual `FTS5` sem acentos e migrações transacionais (`user_version`) |
| **Atualizações** | `tauri-plugin-updater` (minisign + `rustls`) | Verificação criptográfica do manifesto `latest.json` no GitHub Releases e instalação assistida, com o instalador do mesmo tipo da instalação (MSI ou `.exe`) |
| **Diagnóstico** | `tauri-plugin-log` | Registro local `logs/noteca.log` na pasta de dados (1 MB por arquivo, até três), com eventos do app e do atualizador e sem conteúdo de notas (`src-tauri/src/logging.rs`) |
| **Frontend & Estado** | React 19, TypeScript (`strict`), Vite 7, Zustand | Interface reativa em três painéis, gerenciamento de estado do workspace, fila serial de autossalvamento e internacionalização (`pt-BR` / `en`) |
| **Estilo & Ícones** | CSS Modules, Design Tokens CSS, Lucide React | Temas claro/escuro/sistema com superfícies sólidas e componentes acessíveis por teclado |
| **Editores & Markdown** | Tiptap 3, CodeMirror 6, `unified` / `remark-parse` / `remark-stringify` / `remark-gfm` | Edição visual e em código-fonte mantendo Markdown GFM como formato canônico único |
| **Build & Empacotamento** | Docker Buildx Bake, `cargo-xwin`, NSIS, SquashFS (`type2-runtime`), Flatpak | Compilação reproduzível Linux/Windows e geração de pacotes enxutos (~3,9–4,8 MB) |
| **Qualidade & Testes** | ESLint, Prettier, Vitest, Testing Library, Playwright, `rustfmt`, Clippy, Cargo Test, Python `sqlite3` | Validação estática, testes unitários/componentes, testes de banco real e testes E2E |

---

## Estrutura do repositório

```text
noteca/
├── .github/workflows/          # Pipeline CI/CD (Linux, Windows nativo/cross, assinatura e release)
├── docker/                     # Dockerfiles especializados (Linux e Windows cross) e script coletor
├── docs/                       # Documentação técnica e capturas da aplicação
│   ├── screenshots/            # Capturas reais usadas no README (temas, configurações, arraste e seleção)
│   ├── ARCHITECTURE.md         # Stack, estrutura do código e decisões arquiteturais
│   ├── DISTRIBUTION.md         # Empacotamento, assinaturas do updater e medições de tamanho
│   └── IMPLEMENTATION_PLAN.md  # Histórico técnico de entregas e validações
├── flatpak/                    # Manifesto Flatpak e metadados AppStream (org.gnome.Platform)
├── scripts/                    # Automação de build Docker, AppImage fino, lançador Linux e latest.json
├── src/                        # Frontend React + TypeScript
│   ├── assets/brand/           # Logotipos SVG utilizados em runtime (tema claro e escuro)
│   ├── components/             # Componentes base acessíveis (Dialog, Actions)
│   ├── features/               # Módulos organizados por domínio funcional
│   │   ├── editor/             # Editor Visual (Tiptap), Markdown (CodeMirror), tabelas, imagens e histórico
│   │   ├── notes/              # Item de listagem de notas com resumo, tags e favoritos
│   │   ├── projects/           # Divisórias redimensionáveis por mouse e teclado
│   │   ├── search/             # Busca global instantânea (Ctrl+K)
│   │   ├── settings/           # Tela de Configurações (aparência, idioma, recursos, updates e backup)
│   │   └── updates/            # Diálogo de atualização e progresso de download
│   ├── i18n/                   # Dicionários pt-BR e English + detecção de idioma do SO
│   ├── repositories/           # Camada de contratos IPC tipados para o backend Rust
│   ├── stores/                 # Stores Zustand (workspace, fila de autossalvamento e updater)
│   ├── themes/                 # Tokens CSS, estilos globais e layout responsivo dos painéis
│   └── types/                  # Contratos TypeScript compartilhados na UI
├── src-tauri/                  # Backend Rust e configuração Tauri 2
│   ├── capabilities/           # Permissões mínimas da janela principal
│   ├── icons/                  # Ícones multi-resolução (.png e .ico com 7 tamanhos)
│   ├── migrations/             # Migrações SQL versionadas (001.sql, 002.sql)
│   ├── src/
│   │   ├── main.rs             # Inicialização Tauri, roteamento IPC, diálogos e clipboard Linux/GTK
│   │   ├── database.rs         # Domínio SQLite, FTS5, histórico de versões, validação e backup v1/v2
│   │   └── updater.rs          # Verificação, download com progresso e instalação de atualizações
│   └── tauri.conf.json         # Configuração de janela, CSP, bundles e chave pública do updater
├── starter-kit/                # Starter Kit v3: docs (SPEC, DESIGN, VISUAL-QA), mockups, tokens e marca
├── tests/                      # Suítes Vitest, SQLite (Python), scripts de build e E2E (Playwright)
├── CONTRIBUTING.md             # Guia de ambiente de desenvolvimento, builds e testes
├── Dockerfile                  # Toolchain base compartilhado (Debian 12 + Node 22 + pnpm + Rust)
├── docker-bake.hcl             # Orquestração dos alvos Buildx (base, check, linux, windows, appimage)
└── package.json                # Manifesto e scripts do frontend
```

Diretórios gerados localmente (`node_modules/`, `dist/`, `build/`, `artifacts/`, `src-tauri/target/`, `keys/` e bancos `.sqlite3`) estão listados no [`.gitignore`](../.gitignore) e ficam fora do controle de versão e do contexto Docker.

---

## Fluxo de dados e persistência

1. **Fronteira IPC única e tipada:** a interface React nunca acessa o sistema de arquivos diretamente. Todas as operações passam por `src/repositories/local.ts`, que invoca o comando Rust `request` com payloads validados via `serde`.
2. **Carregamento sob demanda (`NoteSummary`):** ao abrir o aplicativo, `Action::Load` retorna apenas projetos, contagens de tags, preferências e metadados leves das notas (com prévia textual curta de até 280 caracteres, filtrando imagens `data:image/...`). O corpo completo (`bodyMarkdown`) só é lido do SQLite quando a nota é selecionada, editada ou exportada.
3. **Fila serial de escrita e controle de revisão:** o store `workspace.ts` agenda rascunhos rápidos (`150 ms`) em `note_drafts` e consolida a gravação principal (`600 ms`) incrementando `revision` para impedir sobrescrita obsoleta. Na abertura de uma nota, rascunhos íntegros mais recentes são recuperados automaticamente.
4. **Histórico de versões e organização modular:** cada gravação consolidada registra um snapshot em `note_versions` (mantendo até 30 versões por nota). Favoritos, tags, arquivo, lixeira e histórico residem na migração `002.sql`, podendo ser ocultados na UI via `preferences.features` sem remover nenhum dado persistido.
5. **Busca textual sem acentos:** uma tabela virtual `FTS5` sincronizada com triggers (ou atualizada nas transações de escrita) indexa títulos e conteúdos normalizados sem diacríticos, excluindo notas movidas para a lixeira.
6. **Backups atômicos:** a exportação gera um JSON versionado (`schemaVersion: 2`, retrocompatível na leitura com `v1`). A restauração valida todos os UUIDs, datas RFC 3339, referências entre projetos/notas/versões e preferências antes de substituir os dados dentro de uma única transação SQLite (com rollback integral em caso de erro).

---

## Fidelidade Markdown e segurança de conteúdo

- **Markdown como fonte da verdade:** `CodeMirror 6` edita o texto bruto; `Remark` + `remark-gfm` convertem a AST Markdown para o documento `Tiptap 3` e vice-versa.
- **Proteção de round-trip:** antes de habilitar a edição visual em uma nota, o conversor verifica se a estrutura é suportada sem perda; construções incompatíveis permanecem protegidas no modo Markdown com aviso claro ao usuário.
- **CSP e sanitização:** HTML arbitrário não é executado, imagens externas remotas não são carregadas automaticamente (`img-src 'self' data:`) e links passam por validação de esquema seguro.

---

## Compilação isolada em container

O `docker-bake.hcl` compartilha um estágio base (`Debian 12` + `Node 22` + `pnpm` + `Rust`) entre três finalidades independentes:
- **`check`**: executa verificações de SQLite, ESLint, Prettier, Vitest, build TypeScript/Vite, `rustfmt`, Clippy (`-D warnings`), Cargo Test e Playwright E2E com Chromium headless.
- **`linux`**: compila o binário com `[profile.release]` (`strip = true`, `lto = true`, `codegen-units = 1`, `opt-level = "s"`, `panic = "abort"`), gera `.deb` e `.rpm` via Tauri e monta o `.AppImage` fino via `scripts/pack-thin-appimage.sh` (sem embutir WebKitGTK, validando bibliotecas com `ldd` no `AppRun`).
- **`windows`**: realiza compilação cruzada `x86_64-pc-windows-msvc` com `cargo-xwin` + LLVM e empacota o instalador NSIS com ícone multi-resolução e `embedBootstrapper` do WebView2. Na CI de release, o runner Windows nativo também gera o `.msi` e assina os artefatos do auto-updater.


## Busca no editor, impressão e persistência

A busca local opera nas posições do ProseMirror ou do CodeMirror. Os trechos contíguos de texto podem ter marcas diferentes. No Visual, cada substituição herda as marcas do primeiro caractere e o conjunto de mudanças entra em uma transação de histórico. O redimensionamento não recodifica a imagem. O título opcional de uma imagem Markdown armazena a largura como `"noteca-width=50%"`. Títulos desconhecidos permanecem no modo fonte.

A impressão usa um documento temporário construído a partir do esquema restrito do editor, sem inserir HTML do usuário. A folha de estilos de impressão exclui a interface. A integração Linux declara diretamente a biblioteca webkit2gtk já presente no Tauri para habilitar a verificação de ortografia do WebContext. O atributo spellcheck é aplicado ao Visual conforme a preferência. O arraste de projetos usa eventos HTML, com a captura de arquivos pelo Tauri desativada.

A ordem dos projetos é uma preferência de IDs únicos. A importação seleciona arquivos pelo diálogo nativo, lê todos antes da escrita e cria o conjunto em uma única transação SQLite. O frontend reaproveita o mesmo tratamento do título Markdown para cada arquivo.

O temporizador de backup é local ao processo e aguarda o salvamento. Rust consulta o intervalo validado no SQLite e a hora de modificação das cópias no diretório privado de dados. Grava JSON em um arquivo temporário no mesmo diretório, sincroniza e publica sem sobrescrita. A rotação só ocorre após a nova gravação e considera arquivos regulares com o padrão reservado. Nenhum caminho de destino é fornecido pelo frontend.

## Editor Markdown, tabelas e colagem

O modo Markdown carrega o CodeMirror com React.lazy de um arquivo local empacotado. A busca compartilha apenas o tipo da instância. Cada editor mantém em memória as posições de seleção e rolagem por nota e modo, com limite conjunto de 200 entradas. O histórico de posições não inclui texto nem vai para o backup.

O redimensionamento usa o recurso de colunas do [Tiptap Table](https://tiptap.dev/docs/editor/extensions/nodes/table). A extensão GFM da Noteca usa o comentário `<!-- noteca-columns:192,0 -->` imediatamente antes da tabela para registrar larguras em pixels. Zero indica dimensionamento automático. Metadados inválidos ou inconsistentes preservam o texto no modo fonte. Nas imagens o título opcional `noteca-width=37%` controla a apresentação sem recodificar os dados.

A colagem reconstrói uma lista restrita de elementos em DOM separado e testa a serialização antes de aceitar a transação. Não transfere estilos, scripts ou atributos de evento para o editor. Planilhas tabuladas retangulares com pelo menos duas linhas e duas colunas têm limite de 5 mil células para conversão automática. A alternativa é colar o texto. A integração não importa arquivos proprietários do Office.

## Arraste de notas e imagens locais

O arraste individual usa o identificador da nota sob o ponteiro. O arraste de uma nota selecionada usa a seleção inteira. Cada mudança contém o projeto anterior e o novo, com valor nulo para representar a lixeira. O comando Rust valida a origem, exige uma linha afetada por nota e reverte a transação em caso de conflito. Desfazer inverte somente o último lote, sem regravar o corpo. O menu de movimentação individual continua disponível quando os painéis não cabem lado a lado.

Cada imagem é identificada pelo SHA-256 dos bytes otimizados e pela extensão validada. O processo nativo publica o arquivo por gravação temporária sem substituir arquivos existentes. O protocolo local `notecaimg` só atende nomes de imagens válidos e confere o hash antes de entregar os bytes. Não há permissão genérica de leitura do sistema de arquivos. O protocolo também é permitido na política de desenvolvimento.

O transporte entre interface e Rust usa uma URL de dados transitória. O Markdown usa uma referência relativa. A exportação copia as imagens usadas para a pasta irmã `images`. A importação consulta essa pasta e verifica o conteúdo. Novos arquivos usam o prefixo de oito caracteres hexadecimais do SHA-256. Uma colisão estende o prefixo em oito caracteres por tentativa. O arquivo irmão `.sha256` contém o hash completo. Referências antigas com 64 caracteres continuam válidas.

O Windows usa os objetos File do arraste HTML. No Linux, o WebKitGTK pode entregar apenas uma URI. A configuração `tauri.linux.conf.json` habilita o evento nativo. Rust associa cada arquivo soltado a um UUID de uso único com validade de cinco minutos. O editor só consome o identificador se as coordenadas corresponderem à área do corpo. O comando recusa links simbólicos e arquivos acima do limite. A interface processa a fila antes de trocar de nota, trocar de modo ou fechar a janela.

A exclusão definitiva compara as referências antes e depois da alteração na mesma transação. A comparação inclui a lixeira, rascunhos e histórico. A remoção física de arquivos gerenciados e verificados só ocorre após o commit. Uma interrupção nesse ponto, uma falha no sistema de arquivos ou um cancelamento de importação pode deixar arquivos órfãos. O painel de armazenamento mede esses arquivos sem executar uma limpeza global.

O esquema 4 do backup inclui os hashes dos nomes curtos e permite declarar arquivos ausentes em um backup parcial. A interface exibe as referências afetadas antes de restaurar. O relatório é recalculado ao ler o backup. Backups automáticos exigem integridade completa. Os esquemas 1 a 3 permanecem legíveis. Os bytes são codificados em Base64 dentro do JSON.

Ao alternar o modo, o editor reutiliza a análise da última fonte idêntica, aguarda colagens pendentes e ignora repetições automáticas da tecla de atalho. A contagem de palavras aguarda uma pausa de 180 ms. A geometria é local à máquina e usa o plugin oficial de estado de janela.
