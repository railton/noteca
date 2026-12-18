# Implementação 0.1.0

Executar em ordem e registrar evidências de validação separadamente.
1. Preparar ferramentas, registrar decisões e divergências do Starter Kit.
2. Inicializar Tauri 2, React, TypeScript e Vite.
3. Configurar arquitetura, lint, formatação e testes.
4. Integrar marca, tokens e temas.
5. Montar três painéis adaptativos com divisórias acessíveis.
6. Criar migrations, integridade, FTS5 e IPC.
7. Projetos com contagens e exclusão confirmada.
8. Notas, ordenação e movimentação.
9. Validar round-trip antes de permitir edição visual.
10. Autosave em 600 ms, recuperação e bloqueio em falhas.
11. Busca global com trechos e prefixos.
12. Markdown e backup JSON v1 com restauração atômica.
13. Preferências, atalhos e foco.
14. Testes unitários, componentes, interface e banco real.
15. Comparar temas em 1440×900, 1672×941, 1024×768, 800×700 e 680×700.
16. Builds e instaladores nos respectivos sistemas, documentação final.

## Registro
01. Documentação preparada. Ambiente Linux com Node 22.18.0, sem pnpm, Cargo, Rust e headers GTK. DNS externo indisponível.
02–03. Manifests e configurações criados. Ícones convertidos do PNG original. Corepack falhou ao acessar o registro.
06–08, 11–12. Backend e comandos locais criados. Verificação direta de SQLite em tests/sqlite.py. Testes Rust pendentes.
04–05, 07–10, 13. Interface e editores conectados ao IPC. Formatação do frontend executada. Revisão interativa pendente.

14. Testes adicionados em Vitest, Testing Library, Playwright, Cargo e Python. A verificação direta com SQLite 3.46.1 passou para índices FTS5, remoção de acentos, cascata, rollback, integridade e recuperação com revisão. O ensaio isolado da fila com persistência e estado simulados passou para debounce, rascunho, atualização concorrente e nova tentativa. Os testes completos das bibliotecas continuam pendentes.

15. Estrutura conferida contra os dois mockups. Teste Playwright configurado para gerar dez capturas. Ainda sem renderização ou revisão visual da aplicação.

16. Workflow e instruções criados. Prettier 3.8.1 passou. Sintaxe dos 18 arquivos TS/TSX verificada via transpileModule e dos três arquivos Rust via Tree-sitter. Leitura de TOML, JSON e YAML, versões e ícones conferidos. As verificações de sintaxe não substituem compilação e tipagem.

## Pendências de validação
O Corepack tentou baixar pnpm 10.28.0 e recebeu EAI_AGAIN em registry.npmjs.org. Cargo e rustc ausentes. O tsc disponível em cache parou em TS2688 pela falta de node e vite/client. Faltam os dois lockfiles, ESLint, typecheck completo, Vitest, Playwright, rustfmt, Clippy, Cargo Test, builds, testes nativos offline e validação dos instaladores. O diretório .git disponível não é um repositório válido. Nenhum workflow remoto foi executado.

## Decisões em relação ao kit
A stack desktop substitui a sugestão web. Foram incluídos importação de Markdown individual, H1 a H6, contagem, modo expandido e redimensionamento por teclado. Preservamos a marca original e adotamos as superfícies sólidas do guia, sem indicadores de nuvem, conta, favoritos ou credenciais. A primeira versão carrega um snapshot das notas em memória. Revisar custo de memória e latência com acervos grandes. O plugin de instância única evita que uma segunda janela recupere rascunhos em uso. A fila de escrita é serial, pois há apenas uma nota ativa.

## Revisão da etapa 16
Build Linux x86_64 e verificações isolados com Docker Buildx Bake. CI Linux usa os mesmos alvos. Windows permanece nativo. Configuração dos alvos validada com --print. A execução local dos dois alvos foi bloqueada pelo acesso negado ao socket do Docker neste ambiente.

## Builds por plataforma e AppImage de teste
Criados base comum e alvos Linux, Windows Cross, verificações e AppImage isolado. Scripts, saídas versionadas, caches e manifestos SHA-256 implementados. A CI mantém as releases Windows nativas. Testes de configuração e coleta com fixtures passaram, inclusive a rejeição de uma cópia adulterada. As tentativas locais de compilar o grupo all e o AppImage foram bloqueadas pelo daemon inacessível no sandbox. Não houve geração ou execução de binário local.

## Saída dos instaladores
Os builds locais e a CI foram direcionados para build/linux/ e build/windows/. O AppImage é verificado no próprio diretório Linux. A pasta tests/ permanece exclusiva para testes automatizados. A resolução dos cinco planos Bake e a coleta isolada passaram. As tentativas conjunta e individuais de gerar os pacotes falharam antes da compilação por acesso negado ao socket Docker.

## Empacotamento NSIS
O log da compilação cruzada confirmou a geração de noteca.exe. O makensis parou ao incluir Win/RestartManager.nsh. O Dockerfile Windows passou a copiar esse cabeçalho do nsis-common de Debian 13 e compilar um instalador mínimo antes do build da aplicação. Planos Bake e testes do coletor passaram. Nova execução de makensis pendente por falta de acesso ao socket do Docker.

## Isolamento das falhas de build
O script conjunto executa dois comandos Bake independentes. O Linux termina e exporta antes de iniciar o Windows. O resumo preserva o erro de qualquer uma das plataformas. Os testes simulam sucesso e falha de cada combinação, ordem de execução e passagem de argumentos.

## Otimização do tamanho dos pacotes
Aplicado `[profile.release]` (`strip = true`, `lto = true`, `codegen-units = 1`, `opt-level = "s"`, `panic = "abort"`) em `src-tauri/Cargo.toml`, alterado `bundle.windows.webviewInstallMode` para `embedBootstrapper` em `src-tauri/tauri.conf.json` e criado `scripts/pack-thin-appimage.sh` integrado ao Dockerfile Linux com `AppImage/type2-runtime` fixado (`20251108`, SHA-256 verificado) e checagem de dependências via `ldd` no `AppRun` (com aviso gráfico/terminal em pt-BR e comando de instalação por distro). Tamanhos medidos após rebuild em container: `Noteca-0.1.0-x86_64.AppImage` caiu de 97 MiB para 3,43 MiB, `Noteca-0.1.0-amd64.deb` de 5,7 MiB para 2,96 MiB e `Noteca-0.1.0-x64-setup.exe` de 289 MiB para 3,97 MiB. Validados `SHA256SUMS`, `tests/build-scripts.sh`, execução do AppImage fino em container sem WebKitGTK (aviso pt-BR + código 1) e inicialização real isolada no host Ubuntu com WebKitGTK. A instalação do EXE em Windows real continua pendente de validação no sistema de destino.

## Editor visual e tabelas
O seletor pede dimensões antes da inserção, de 1 a 100 linhas incluindo o cabeçalho e de 1 a 20 colunas. Enter cria uma quebra dentro da célula, Tab navega. Células admitem conteúdo inline. A gravação mantém espaços de borda e quebras com entidades numéricas Markdown. Corrigidas divergências em listas, itens vazios e endereços literais.

Foram executados testes em Node com as bibliotecas Tiptap e Remark do DEB local, adaptando as asserções e dispensando a montagem do DOM. O agente de testes validou a regressão de digitação, o histórico e listas. As suítes Vitest, Testing Library e Playwright completas dependem de ambiente com pacotes instalados ou Docker acessível. A medição inicial do tamanho dos instaladores foi registrada em DISTRIBUTION.md. A otimização e validação dos pacotes permanecem pendentes.

## Organização do repositório
Os arquivos originais vindos do starter kit (`SPEC.md`, `DESIGN.md`, `brand/`, `mockups/` e `tokens/`) foram centralizados em `starter-kit/`. Os ativos efetivamente usados em runtime foram movidos para `src/assets/brand/` e `src/themes/tokens.css`, removendo a pasta raiz `assets/` e a pasta vazia `src/services/`. Atualizados `.dockerignore`, `.gitignore`, `AGENTS.md` e `README.md` (com descrição completa do projeto, estrutura e roadmap). Configurados `installerIcon` e `uninstallerIcon` no NSIS e validados os 7 tamanhos do ícone no `.rsrc` de `Noteca-0.1.0-x64-setup.exe`.

## Colagem de imagens no editor visual
Adicionado suporte a colar (`Ctrl+V`) e arrastar imagens capturadas (PNG, JPEG, WebP e GIF) no editor visual, mantendo Markdown como formato canônico (`![alt](data:image/...)`) compatível com a CSP (`img-src 'self' data:`), round-trip Visual ↔ Markdown, exportação `.md` e backup JSON. Imagens grandes são otimizadas automaticamente no cliente via canvas (limite de 10 MB de entrada e lado máximo de 1920 px); formatos inseguros como SVG e URLs externas são bloqueados no modo visual. No Linux/Wayland, adicionado comando IPC `clipboardImage` lendo diretamente do `gtk::Clipboard` na thread principal do GTK3 como fallback quando o WebKitGTK entrega `clipboardData` vazio ou ignora `Ctrl+V`. Coberto por testes em `tests/markdown.test.ts`, `tests/visual-images.test.tsx`, `src-tauri/src/main.rs` e `tests/e2e/desktop.spec.ts`.

## Fase 1.5 — Performance e distribuição Linux
- Carregamento sob demanda de notas: `Action::Load` passou a retornar `NoteSummary` (com `preview` curta sem `data:image/...`), adicionados `Action::Note` e `Action::RenameNote` em `src-tauri/src/database.rs` e `openNote` em `src/stores/workspace.ts`.
- Empacotamento `.rpm` (~2,98 MiB) integrado ao `docker/linux-build/Dockerfile`, `docker/collect.sh`, `src-tauri/tauri.conf.json`, `.github/workflows/desktop.yml` e `tests/build-scripts.sh`.
- Adicionados manifesto e metadados Flatpak em `flatpak/` (`app.noteca.desktop.yml`, `.desktop`, `.metainfo.xml`, `README.md`) usando `org.gnome.Platform` 47 sem permissão de rede.
- Versionados `pnpm-lock.yaml` e `src-tauri/Cargo.lock` na raiz para builds reproduzíveis com `--frozen-lockfile` e `--locked`.
- Internacionalização (`pt-BR` e `en`) implementada em `src/i18n/` com detecção automática pelo idioma do sistema operacional (`navigator.languages`/`navigator.language`), seletor de idioma em Configurações (`LanguageSelect`), sincronização de `<html lang>`, persistência validada em `preferences.language` no SQLite e testes unitários/E2E.

## Fase 4 — Organização avançada com recursos opcionais
- Adicionada migration `src-tauri/migrations/002.sql` (`user_version = 2`) com colunas `pinned`, `archived_at` e `deleted_at` em `notes` e tabelas `tags`, `note_tags` e `note_versions` (até 30 snapshots por nota).
- Implementadas ações IPC `favorite`, `archive`, `trashNote`, `restoreNote`, `emptyTrash`, `setTags`, `listVersions`, `getVersion` e `restoreVersion`, além de backup JSON v2 mantendo compatibilidade de restauração com v1.
- Adicionados toggles individuais em Configurações (`prefs.features`: `favorites`, `tags`, `recents`, `archive`, `trash`, `history`) que ocultam imediatamente os respectivos itens da barra lateral, menus de ações e editor sem apagar dados, retornando à visão do projeto ativo caso a visão atual seja desabilitada.
- Cobertura de testes adicionada em `tests/sqlite.py`, `src-tauri/src/database.rs`, `tests/phase4.test.tsx` e `tests/e2e/desktop.spec.ts`.

## Auto-updater e reorganização de Configurações
- Configurado `tauri-plugin-updater` apontando para `https://github.com/railton/noteca/releases/latest/download/latest.json` com chave pública minisign em `src-tauri/tauri.conf.json` e par de chaves gerado localmente em `keys/` (ignorado em `.gitignore` e `.dockerignore`).
- Adicionado módulo `src-tauri/src/updater.rs` com comandos IPC `checkUpdate`, `installUpdate` (com eventos `noteca://update-progress` e `app.restart()` em Windows/AppImage) e `openReleases` (URL fixa da página de releases para DEB/RPM/Flatpak).
- Adicionado `src/stores/updater.ts`, `src/features/updates/UpdateDialog.tsx`, botão discreto de atualização na barra superior (`App.tsx`) e preferência `checkUpdates` (padrão `true`) validada em SQLite.
- Reorganizada e ampliada a janela de Configurações (`Dialog` `size="wide"`, 720px) em 4 seções claras (Aparência e idioma em 2 colunas, Recursos opcionais em grade de 3 colunas, Atualizações com versão instalada/toggle/checagem manual e Armazenamento local).
- Atualizado `.github/workflows/desktop.yml` e criado `scripts/generate-latest-json.py` para assinar o AppImage fino e o NSIS e publicar `latest.json` nas releases com `TAURI_SIGNING_PRIVATE_KEY`. Coberto por `src-tauri/src/updater.rs`, `tests/updater.test.tsx`, `tests/e2e/desktop.spec.ts` e `tests/build-scripts.sh`.

## Preparação da versão 0.1.1

A execução da tag v0.1.0 falhou na verificação do rustfmt no Windows. Aplicadas as correções indicadas pelo runner e alinhada a validação Linux com `cargo fmt --check`. A publicação exige cinco pacotes, três assinaturas, manifesto e checksums. O fluxo de publicação está em DISTRIBUTION.md.

Verificações locais realizadas com tests/sqlite.py, tests/build-scripts.sh, Prettier, análise sintática do Rust, YAML e Bash e git diff --check. Os testes de instalação e uso offline nos sistemas de destino permanecem pendentes.

## 0.1.2 em desenvolvimento

- [x] Versões alinhadas em package.json, tauri.conf.json e manifestos Rust por `scripts/version.py`. Somente tags explícitas vX.Y.Z publicam no GitHub.
- [x] Corrigida a colagem no Visual em tabelas. As quebras de linha de Windows e Linux passam a nós hardBreak na mesma transação. Testes incluem texto formatado, barras verticais, linhas vazias, troca de modo e reabertura.
- [x] Revisada a hierarquia dos painéis, o contexto do projeto no editor, a barra de ferramentas por largura e o rodapé com confirmação de gravação. Capturas atualizadas em docs/screenshots. Playwright verifica ambos os temas a 420, 680, 800, 1024 e 1440 px com dados sintéticos.
- [x] Testada a recuperação de um rascunho em SQLite após saída abrupta de um subprocesso com transação aberta. A segunda abertura confirma que o rascunho não foi aplicado duas vezes. Testadas rejeição de JSON truncado, duplicidade de IDs e conservação da base.
- [x] Limitada a montagem da lista a páginas de 100 notas após medir o custo de renderizar 10 mil linhas. A seleção acompanha a página e a busca permanece global.
- [ ] Validar instalação e atualização da 0.1.1 para a candidata em máquinas de teste. Manter a versão pública até encerrar a validação.

### Medição local

Uma execução com 10 mil notas curtas sintéticas no container Linux, no perfil de teste Rust, levou 414 ms para desserializar e restaurar o backup, 25 ms para carregar resumos e 0,20 ms para buscar um termo exclusivo no FTS5. Para repetir, execute `cargo test --locked --manifest-path src-tauri/Cargo.toml large_backup_and_search -- --show-output`.

Em experimento separado no Chrome com Vite e IPC de teste, a recarga até exibir o editor passou de 2914 para 204 ms e a árvore de elementos passou de 170326 para 2034. O intervalo da edição à indicação de salvamento passou de 4494 para 975 ms, incluindo debounce. São amostras locais de uma execução por configuração. O IPC de teste usa armazenamento de sessão. O tempo de gravação no SQLite real pode diferir.

### Validação da candidata

Container Linux aprovado em ESLint, Prettier, TypeScript, build Vite, 74 testes Vitest, rustfmt, Clippy, oito testes Cargo e oito cenários Playwright. Testes de SQLite e scripts de distribuição aprovados. O Vite alerta sobre o tamanho do JavaScript principal (cerca de 1,53 MB minificado).

AppImage, DEB e RPM gerados em `build/linux/0.1.2/` e NSIS cruzado em `build/windows/0.1.2/`, com SHA-256 conferidos. Para reaproveitar o estágio de dependências do Bake, foi usado o contexto base da v0.1.0, com os mesmos lockfile pnpm e dependências. Os estágios de compilação e testes receberam os fontes e manifestos da 0.1.2. Conferidas a extração do AppImage e as dependências dinâmicas no host Linux. A candidata local não está assinada para atualização.

## 0.1.3 candidata

1. Backup local opcional com rotação, importação Markdown em lote transacional, duplicação e ordem de projetos.
2. Localizar e substituir nos dois editores, menu contextual, tabelas e imagens, tipografia, ortografia e impressão em PDF.
3. Testes de regressão, revisão nos dois temas e builds candidatos no Docker. Não publicar até a validação.

### Validação da candidata 0.1.3

Etapas 1 a 3 concluídas localmente. ESLint, Prettier, TypeScript, build Vite, rustfmt, Clippy, testes de SQLite e scripts de distribuição passaram. Foram aprovados 78 testes Vitest, 10 testes Cargo e 13 cenários Playwright. Capturas dos dois temas atualizadas. PDF conferido no Chromium. O Vite ainda avisa sobre o tamanho do JavaScript principal.

AppImage, DEB e RPM em `build/linux/0.1.3/` e NSIS em `build/windows/0.1.3/`, com SHA-256 conferidos. O Docker reutilizou o estágio de dependências da 0.1.0 com o mesmo lockfile pnpm e compilou os fontes e manifestos da 0.1.3. Em container sem rede, o AppImage extraído abriu com perfil temporário e o agendamento gerou um backup JSON válido.

Antes da publicação, testar instalação e execução no Windows nativo, gerar MSI, validar o diálogo de impressão e os dicionários nos dois sistemas, instalar DEB e RPM nas distribuições de destino e assinar os artefatos de atualização. O NSIS foi compilado em Linux. A candidata permanece local.

## 0.1.4 em desenvolvimento

A 0.1.3 foi publicada após a validação das pipelines Linux e Windows e das assinaturas de atualização. A instalação manual no Windows continua pendente.

1. Melhorar a edição de imagens, colunas, código e conteúdo colado. Testar a ida e volta pelo Markdown.
2. Recuperar a posição por nota, separar o carregamento do Markdown e revisar foco, menus e configurações.
3. Exercitar documentos extensos, recuperação e restauração. Medir início e memória em perfil isolado.
4. Gerar candidatos no Docker, documentar resultados, instalação no Windows, atualização e assinatura.

### Validação local da candidata 0.1.4

- Editor e interface implementados. Revisão a 1440 × 900 nos dois temas, com testes de layout até 420 px. Contraste mínimo calculado do texto secundário nas superfícies principais de 5,24 no claro e 6,22 no escuro.
- Docker aprovou ESLint, Prettier, TypeScript, Vite, SQLite, rustfmt, Clippy, 81 testes Vitest, 11 testes Cargo e 17 cenários Playwright. Scripts de distribuição e versão aprovados. Inclui recuperação após saída abrupta, restauração de cópia automática em outra base e ida e volta de nota sintética com 50 imagens pequenas e 50 tabelas. Colagem exercitada com dados simulados.
- JavaScript inicial minificado de 1.548,21 kB na 0.1.3 para 935,90 kB na 0.1.4. O CodeMirror ocupa mais 617,32 kB quando solicitado. O Vite mantém o aviso de arquivos acima de 500 kB.
- Três inicializações do AppImage com extração, sem rede, Xvfb e perfil vazio em containers descartáveis. Medianas de 138 ms até a janela visível e 226,2 MiB de PSS agregado da Noteca e WebKit após quatro segundos. A medição não indica tempo até a primeira digitação nem representa uso em todos os ambientes.
- Conferidos SHA-256 dos candidatos em `build/linux/0.1.4/` e `build/windows/0.1.4/`. O estágio de dependências reutilizou o cache da 0.1.0 com lockfile idêntico. Os estágios de teste e compilação receberam os manifestos e fontes da 0.1.4. No Linux, o AppImage abriu offline, gerou backup e gravou uma edição Markdown no SQLite antes de voltar ao Visual. O DEB instalou e desinstalou em container.
- Em perfil isolado com rede, o atualizador do AppImage 0.1.1 baixou a versão 0.1.3 e o SHA-256 coincidiu com o publicado. O reinício automático falhou sem FUSE. A reabertura por extração funcionou.
- Pendentes a execução do novo teste de instalação no runner Windows, geração de MSI, verificação manual em Windows e instalação em distribuição RPM. O EXE local foi compilado no Linux. Candidata local sem assinatura ou publicação.

## 0.1.5 — organização e estabilidade

1. Mover notas por arraste (issue #1) e seleção Ctrl/Shift, operações em lote, lixeira e desfazer transacional. Preservar o projeto de origem e o salvamento antes de mover.
2. Guardar as imagens coladas fora do texto, com arquivos locais, exportação e backups portáteis. Manter leitura de conteúdo anterior e limitar o acesso a arquivos.
3. Persistir geometria da janela. Investigar travamentos ao trocar de modo, reduzir conversões repetidas e testar ciclos com edições pendentes.
4. Revisar os dois temas, testes nativos e no navegador, medir a alternância e gerar pacotes locais no Docker.

### Validação local da candidata 0.1.5

- Arraste direto de nota aberta ou fechada, seleção por Ctrl e Shift, retorno de foco ao editor, confirmação da lixeira, desfazer e restauração da janela. Prévias de arraste individual e de grupo em `docs/screenshots/`.
- Imagens locais com leitura restrita, referências relativas, exportação, importação e backup com histórico. Testes nativos de deduplicação, restauração em outra base, rejeição de referências inválidas e reversão de operações em lote.
- Docker aprovou ESLint, Prettier, TypeScript, Vite, SQLite, rustfmt, Clippy, 82 testes Vitest, 13 Cargo e 24 Playwright. O navegador exercitou 40 trocas com tabela, imagem e edição, 30 atalhos rápidos e tentativas repetidas com conteúdo incompatível. O travamento intermitente relatado não foi reproduzido nesses cenários.
- Em container sem rede com WebKitGTK, a colagem real no AppImage gravou a imagem e um caminho relativo no SQLite. Após 20 trocas e reinício, a imagem foi exibida e a janela voltou a 1100 × 700 na posição (82, 60).
- Candidatos AppImage, DEB, RPM e NSIS cruzado em `build/{linux,windows}/0.1.5/`. Integridade SHA-256 conferida. Estágio de dependências de frontend em cache com lockfile idêntico. Falta validar a versão em Windows nativo, gerar MSI e testar instalação nas distribuições de destino. Sem publicação.

### Complemento da 0.1.5

1. Nomes curtos de imagens com verificação SHA-256, suporte às referências existentes e colisões.
2. Verificação de backups, relatório e cópia parcial explícita. Medição do armazenamento local.
3. Ampliação, indicação de processamento, imagem ausente e desfazer pelo menu.
4. Ensaios com grandes imagens, repetição de alternâncias, memória e fechamento durante colagem. Refazer builds e revisão.

5. Implementado o arraste de múltiplas imagens em ambos os modos. O teste GTK externo reproduziu a inserção incorreta de uma URI no WebKitGTK. A integração nativa corrigiu os dois modos.
6. Implementada a remoção de imagens após exclusão definitiva. A lixeira, o histórico e os rascunhos protegem referências compartilhadas. Os testes incluem rollback, exclusão de projeto e esvaziamento da lixeira.

### Verificação final do complemento

- Aprovados 85 testes Vitest, 17 Cargo e 29 Playwright em Docker, além das verificações de qualidade e build. A restauração manual agora invalida a opção de desfazer o envio à lixeira, o dropdown de mover em lote (`MoveSelect`) segue o mesmo padrão visual e de teclado do seletor de tema em Configurações e a identidade visual foi atualizada para o Brand Kit v2 (*Proposta 2 — Notas empilhadas*, `docs/BRAND.md`), incluindo ativos de runtime (`src/assets/brand/`), favicon (`index.html`), ícones Windows/Linux (`src-tauri/icons/`) e revisão em 1440×900 e 420 px nos dois temas.
- No Chromium, 100 alternâncias com uma tabela e 20 referências de imagem mantiveram 751 nós e 310 ouvintes nas duas amostras após coleta de lixo. O heap JavaScript usado variou de 17,29 para 17,47 MB. O ensaio não descarta falhas intermitentes em outros ambientes.
- AppImage offline com Xvfb e WebKitGTK aprovado no arraste de dois arquivos em cada modo, colagem, 20 alternâncias, reinício, fechamento logo após colar, atualização a partir da 0.1.4 com cópia descartável (preservando notas, imagem legada em `data:image`, tags e histórico `note_versions`), exportação/importação Markdown com pasta `images/` e exportação/restauração de backups completos e parciais pelos diálogos nativos GTK. Atualização e desinstalação do pacote DEB (`0.1.4` → `0.1.5`) validadas em container descartável. Quatro pacotes locais gerados e verificados com SHA-256, incluindo conferência byte a byte dos novos ícones no AppImage, no DEB e nos 7 tamanhos embutidos do NSIS EXE.

## 0.1.6 — polimentos, bandeja e CI

1. Reposicionar a barra de desfazer para o canto inferior direito (acima de *Salvo localmente*, `right: 12px; bottom: 62px`) com superfície elevada, destaque no botão de ação, pausa do temporizador no hover/foco e atalho `Ctrl+Z` quando o foco está fora do editor.
2. Implementar limpeza manual confirmada de imagens sem referência em *Configurações → Armazenamento local* (`CleanUnusedImages`), executando `flush()` antes de medir o uso e protegendo notas ativas, lixeira, versões e rascunhos.
3. Unificar todos os seletores (incluindo `ThemeSelect` e `LanguageSelect`) no componente reutilizável acessível `src/components/Select.tsx` com `scrollIntoView` durante navegação por teclado, removendo estilos duplicados (`themeSelect.module.css`).
4. Dividir chunks no Vite (`manualChunks` com normalização de separadores de caminho para Windows) e atualizar as actions do GitHub Actions (`.github/workflows/desktop.yml`) para o runtime Node 24 (`checkout@v7`, `setup-node@v7`, `upload-artifact@v7`, `download-artifact@v8`, `setup-buildx-action@v4`, `pnpm/action-setup@v6`).
5. Implementar bandeja do sistema (`tray-icon` do Tauri 2) com atualizações na main thread (`MenuItem::set_text` via `run_on_main_thread`, evitando recriar o `GtkMenu` no `ubuntu-appindicators`), minimizar para bandeja no Windows (`Resized`) e Linux GTK (`connect_window_state_event` / `ICONIFIED`), ocultar ao fechar (`trayClose` via `closeAfterWork`), iniciar oculto (`trayStartHidden` / `--hidden`), saída segura (`Quit`/`CancelQuit` + watchdog), gravador de atalho global personalizado (`shortcut.ts`), preservação do estado maximizado ao reabrir, flag `--toggle` no `single-instance` e link estável `~/.local/bin/noteca` + `Desktop Action Toggle` em `scripts/install-linux-launcher.sh`.

### Validação local da candidata 0.1.6

- Docker Buildx aprovou `SQLite`, `ESLint`, `Prettier`, `tsc --noEmit`, `Vite build`, 91 testes Vitest (14 arquivos, incluindo gravador de atalhos e `scrollIntoView` do `Select`), `rustfmt`, `Clippy (-D warnings)`, 21 testes Cargo (incluindo unidade de bandeja e resolução do link estável `--toggle`) e 30 cenários Playwright (incluindo `Ctrl+Z` na barra de desfazer, `trayStartHidden`, gravador de atalho global, Wayland e limpeza manual de imagens, revisados nos temas claro e escuro). Scripts de distribuição (`sh tests/build-scripts.sh`) e consistência de versão (`0.1.6`) aprovados.
- AppImage fino `0.1.6` verificado em container offline (`--network none`) sem daemon de bandeja: `ldd` sem dependências faltantes (`libayatana-appindicator3` carregada dinamicamente), teste de arraste de imagens (`tests/linux-image-drop.sh`) aprovado nos modos Visual e Markdown, fallback seguro de `--hidden` sem bandeja (`visível=1`) e alternância real de visibilidade via `single-instance` com `--toggle` sob `dbus-run-session` (`visível=1 → 0 → 1`).
- Adicionado `libayatana-appindicator3-dev` em `docker/windows-cross/Dockerfile` para atender à checagem de host Linux do `tauri-cli` quando a feature `tray-icon` está ativa durante o empacotamento cruzado NSIS.
- Pacotes candidatos `AppImage`, `DEB`, `RPM` gerados em `build/linux/0.1.6/` (e `build/linux/`) e `NSIS` cruzado (`PE32`) em `build/windows/0.1.6/`, todos com `SHA256SUMS` conferidos.
- Validação interativa confirmada em Ubuntu GNOME Wayland (`ubuntu-appindicators`): menu da bandeja exibe *Mostrar / ocultar Noteca* e *Sair* após migrar atualizações de rótulo para `MenuItem::set_text` na thread principal.
- GitHub Actions (`Noteca desktop`, run `50210897748` em `release/0.1.6` com actions Node 24) aprovado nos três jobs: `linux` (container de verificação + AppImage/DEB/RPM + assinatura), `windows-cross` (NSIS em Linux) e `windows` (lint, format, typecheck, 91 Vitest, 30 Playwright, Vite build, rustfmt, Clippy, 21 Cargo, geração de NSIS + MSI + assinaturas e teste real de instalação, abertura, fechamento da janela principal `Tauri Window` e desinstalação de ambos os instaladores via `scripts/test-windows-install.ps1`).

## Redesign visual v3 (Starter Kit v3) — versão de testes

Redesign incremental dos dois temas conforme o Starter Kit v3 (DESIGN, BRAND, VISUAL-QA, tokens e mockups claro/escuro), hoje em `starter-kit/`. Sem mudança de funcionalidades, dados, schema, IPC, capabilities, bundle ID ou versão.

1. Tokens: `src/themes/tokens.css` recebeu o contrato v3 (primário neutro, hover, seleção com hover, borda de campo, texto desabilitado, cabeçalho de tabela, checkbox, raios 7/12/pill, moldura de 8 px, vão de 3 px, alturas de toolbar/rodapé/linhas). `--nt-accent-text` escuro passou a `#101016`. As cores base já eram as do v3. Marca e ícones Tauri já eram idênticos aos do Brand Kit v2 do pacote e foram mantidos.
2. Shell: barra superior sobre o canvas, sem borda; três painéis sólidos com borda de 1 px e raio 12 sobre o fundo neutro; divisórias de redimensionamento ocupam o vão de 3 px e continuam acessíveis por teclado e ponteiro.
3. Seleção: removido o filete lateral (`border-left`) de projetos e notas. Seleção é só fundo plano (lilás no claro, violeta fechado no escuro) com hover próprio. `:focus-visible` preservado. Lista de notas plana, com divisórias neutras recuadas que somem ao redor da linha selecionada.
4. Ações: `Nova nota` e botões `.primary` (inclusive em Configurações) usam preto no claro e cinza-claro no escuro; o modo ativo Visual/Markdown segue a mesma inversão em seletor tipo pílula. `+ tag` deixou o tracejado e o hover violeta.
5. Editor: toolbar em superfície arredondada e recuada; rodapé com divisória superior recuada; tabela com cabeçalho `--nt-table-header` e padding 4×12 (após a calibração); H2 na proporção 23/15 do texto da nota (`--nt-font-section-heading-scale`, ≈ 27,6 px com 18 px); checkbox `--nt-checkbox`; citação com borda neutra. No modo normal, o conteúdo usa toda a largura do painel; o modo expandido continua centralizado em 800 px (divergência intencional: `--nt-editor-max-content: none` do kit quebraria o `calc()` da centralização).
6. Larguras: `App.tsx` passou a descontar a moldura v3 (padding, vãos e bordas) no cálculo das colunas, para o painel do editor manter 480 px a partir de 743 px de janela (entre 720 e 742 px, com a lista de notas nos 240 px mínimos, o editor fica entre 457 e 479 px). O E2E "painéis com conteúdo, ferramentas e rodapé" teve o limiar ajustado à geometria recuada (440 px no desktop; largura da janela − 48 abaixo de 720 px), mantendo a verificação de ausência de transbordo.

### Validação local

- `prettier --check`, `eslint`, `tsc --noEmit` e Vitest (91 testes, 14 arquivos) aprovados localmente.
- Playwright E2E local (Chromium headless, mock do IPC): 30/30 aprovados após o ajuste do limiar acima.
- Capturas comparativas antes/depois em 1440×900, 1280×800 e 900×700 nos dois temas, mais modo Markdown, Configurações, busca global, menu da nota, ordenação, estado vazio e foco de teclado, geradas em `tmp/v3-preview/` (fora do Git).
- `vite build` local aprovado.
- `./scripts/docker-build.sh check`: na primeira execução, concorrente com uma rodada local de Playwright, o E2E "localiza, substitui e desfaz" estourou 30 s; o mesmo teste passou 10/10 isolado. A segunda execução aprovou tudo: Vitest 91/91, rustfmt, Clippy `-D warnings`, Cargo Test 21/21 e Playwright 30/30.
- AppImage de teste gerado com `docker buildx bake appimage --set "appimage.output=type=local,dest=build/test/v3-design"` (fora de `build/linux/0.1.6/`), `SHA256SUMS` conferido. Ainda mantém a versão 0.1.6 no nome. Não executado em sessão gráfica nesta etapa; DEB, RPM e NSIS não foram gerados.
- `starter-kit/` passou a conter apenas o kit v3 (o kit anterior pedia filete lateral e violeta nas ações primárias e foi removido; continua no histórico Git). `AGENTS.md` aponta para `starter-kit/docs/` e registra as regras do v3 e a calibração aprovada.

### Tipografia v3 (calibrada contra os mockups)

Medição pixel a pixel dos mockups (reduzidos a 1440 px) contra capturas do app mostrou texto maior, mais pesado e com mais contraste nos mockups. Sem Inter instalada, a interface caía em Noto Sans (Linux) ou Segoe UI (Windows).

1. Fontes empacotadas localmente: Inter 4.1 variável (normal e itálico) e JetBrains Mono 2.304 (400/700) em `src/assets/fonts/`, declaradas em `src/themes/fonts.css` com `font-display: block`. Licenças SIL OFL 1.1 em `public/licenses/`, copiadas para o pacote. Nada é buscado da rede; o CSP `default-src 'self'` cobre `font-src`. O AppImage passou de 5,1 para 6,0 MB.
2. Escala: navegação 15 px, contagens e "PROJETOS" 13 px, título da nota na lista 16 px/700, data 13 px, "Nova nota" 15 px, metadados e rodapé 14 px, título do editor 32 px, H2 em 700. Tamanho padrão do texto das notas passou de 15 para 18 px (`defaultFontSize`); quem já escolheu um tamanho em Configurações mantém a escolha. Divergência intencional: as faixas do DESIGN v3 (título 28–30, H2 22–24, corpo 15–16) ficam abaixo do que os mockups aprovados medem (≈ 32, ≈ 27 e ≈ 18 px); priorizou-se a fidelidade aos mockups, a pedido.
3. Peso e contraste: texto base 450, antialiasing em escala de cinza; ícones de navegação, lista, toolbar e cabeçalho em cor de texto (antes, secundária). Tokens ajustados: `--nt-muted` claro `#626473` → `#50525f`, escuro `#a6a7b3` → `#b5b6c1`; `--nt-text` escuro `#e9e9ef` → `#efeff4`. Projeto/atalho ativo mantém o texto principal (só o fundo indica a seleção), como nos mockups.
4. Editor: checkbox próprio de 19 px (borda neutra, marcado em `--nt-checkbox`), ritmo vertical mais compacto (H2, listas, células de tabela com padding 4×12 e line-height 1,5), ícones da toolbar 19 px, margem lateral até 32 px.
5. `.dockerignore` (lista de permissões) passou a incluir `public/`; sem isso os builds Docker/CI saíam sem as licenças. Conferido extraindo o AppImage: fontes e licenças embutidas no binário.
6. Validação local após a calibração: Prettier, ESLint, `tsc`, Vitest 91/91, Playwright 30/30 e `vite build` (fontes e licenças presentes em `dist/`). Comparações lado a lado em `tmp/v3-preview/compare-*.png` (fora do Git). `./scripts/docker-build.sh check` aprovado (Vitest 91/91, rustfmt, Clippy, Cargo Test 21/21, Playwright 30/30). AppImage de teste regerado em `build/test/v3-design/` (6,0 MB, `SHA256SUMS` conferido); não aberto em sessão gráfica, portanto o carregamento das fontes no WebKitGTK real ainda não foi confirmado visualmente.

### Teste do AppImage real (WebKitGTK)

Executado em container offline (`--network none`, imagem `noteca-test-desktop`, Xvfb 1440×900, xdotool), com dados temporários semeados pelas migrations (4 projetos, 4 notas, incluindo checklist e tabela) e sem a fonte Inter instalada no sistema:

- Janela abre e renderiza com Inter e JetBrains Mono empacotadas (confirmado nas capturas), tema claro.
- Digitação no editor gravada no SQLite pelo autosave; alternância Visual/Markdown (Ctrl+Shift+M) persistida em `editorMode` nos dois sentidos; busca global (Ctrl+K) com resultado; nova nota (Ctrl+N) com título gravado (4 → 5 notas); janela 1100×700 sem recorte.
- Após fechar: `PRAGMA integrity_check` = `ok`. Reaberto em tema escuro: 5 notas e texto digitado preservados.
- Limitação do harness: `xdotool type` não envia caracteres acentuados no locale do container; o texto digitado no teste foi ASCII (acentos seguem cobertos pelo Vitest/Playwright).

### Ajustes incluídos na 0.2.0

1. Trecho da busca: o FTS5 devolve o Markdown cru (`snippet()` em `database.rs`). A limpeza é feita na UI por `snippetText` (`src/features/search/snippet.ts`): remove cercas, réguas, delimitadores de tabela, marcadores de título, citação, lista e tarefa, marcação inline e HTML, decodifica entidades, separa células por vírgula e linhas por " · ". O texto continua vindo do mesmo índice; só a exibição muda. Testes em `tests/search-snippet.test.ts`, incluindo fragmentos cortados no meio da marcação.
2. Título do editor: tamanho fluido (`clamp(20px, 4.4cqw, 32px)` sobre o container do editor) no lugar dos degraus de 21/22 px. A quebra para a linha de cima dos ícones passou de 540 para 440 px de painel, de modo que em janelas de 1100 px o título continua ao lado das ações.
3. Prévia de arraste: o botão arrastável da linha herda fundo e raio da linha. A prévia gerada pelo WebView é uma foto do botão e saía transparente, com texto lilás sobre fundo claro no tema escuro.
4. Configurações: as caixas de marcação usam `--nt-checkbox`, e o anel de foco fica só na linha (`.toggle:focus-within`). O anel interno deformava o checkbox nativo no WebKitGTK.
5. Capturas do README (`docs/screenshots/`, 1440×900) refeitas no AppImage real, em container offline com dados temporários: claro, escuro, Configurações, arraste e seleção múltipla nos dois temas.
6. Conferência visual no Windows: `scripts/test-windows-install.ps1` passou a capturar a interface no WebView2 real depois do teste de instalação com perfil limpo, que continua igual. Com o MSI instalado, cria dados de demonstração (`scripts/seed-preview-data.py`, as mesmas notas das capturas do README), abre os temas claro e escuro e salva janela, tela inteira e Configurações no artefato `capturas-app-Windows`. Falhas na captura viram aviso (`::warning::`) sem reprovar a instalação. Validado localmente: parse do script e compilação do C# no `pwsh` em container, escopo do bloco de captura simulado e semeador testado (4 notas, schema 2, FTS sem acentos, recusa de banco existente). A execução no runner Windows ainda depende do próximo push ou disparo manual.
7. Barras de rolagem: no WebView2 a barra clássica do Windows (com setas, sempre visível) destoava do v3. `base.css` passou a definir uma pílula de 4 px sem setas nem trilho (`--nt-scrollbar` e `--nt-scrollbar-hover` nos dois temas), sempre visível, igual no WebView2 e no WebKitGTK. Revelá-la só no `:hover` da área foi descartado: o WebKitGTK não redesenha a barra quando o hover muda no conteúdo (conferido no AppImage real). As capturas do Windows passaram a apagar `.window-state.json` antes de cada tema, para a janela abrir em 1440×900, e não no tamanho salvo pela execução com perfil limpo (1044×788 na primeira execução da CI, run `50309933045`).
8. E2E na CI: o teste "localiza, substitui e desfaz" travou até o limite de 30 s no job Linux da run `50324303451` e passou ao repetir o job. Não reproduziu localmente (20/20 repetido e `docker-build.sh check` aprovado) e não aparece nas falhas anteriores; sem rastro, a causa não pôde ser identificada. Na CI, o Playwright passou a repetir uma vez e guardar rastro e captura das tentativas que falham (`playwright.config.ts`, `CI` repassado ao container pelo bake). A etapa do E2E no container passou a sempre concluir, gravando `e2e-exit-code`, para os relatórios serem exportados; `scripts/docker-build.sh check` reprova depois pelo código. Validado localmente com um teste que falha de propósito (duas tentativas, `trace.zip` exportado, saída 1) e com a verificação normal (saída 0, sem repetição).

### Publicação da 0.2.0

- Versão alinhada em 0.2.0 com `python3 scripts/version.py 0.2.0` (package.json, tauri.conf.json, Cargo.toml e Cargo.lock). Antes da tag, a branch `feat/redesign-v3` passou nos três jobs da CI (run `50331548891`: `linux`, `windows` com instalação real, capturas no WebView2 e MSI, e `windows-cross`).
- Tag `v0.2.0` publicada a partir do commit de versão, após a CI desse commit. Pull request da branch para `main` aberto junto com a release.

## 0.2.1 — atualização pelo MSI e registro de diagnóstico

Relato de 2026-12-18: no Windows, "Baixar e atualizar" da 0.1.5 para a 0.2.0 fechava o app depois do download e a versão continuava 0.1.5. O usuário tinha instalado pelo MSI. Sem arquivo de log, a causa foi encontrada lendo o código do `tauri-plugin-updater` 2.14.1 e inspecionando os pacotes da 0.2.0:

- o empacotador grava o tipo de pacote no executável (conferido: o `noteca.exe` do MSI traz `__TAURI_BUNDLE_TYPE_VAR_MSI`, o do NSIS traz `_NSS`);
- o atualizador procura `windows-x86_64-msi` e, sem essa chave, usa `windows-x86_64`, que apontava para o `.exe`;
- no Windows, o plugin abre o instalador e encerra o app (`std::process::exit`), por isso a janela some; o `.exe` em modo passivo instala por usuário, separado da instalação do MSI em `Program Files`. Numa segunda tentativa a atualização foi concluída pelo `.exe`, o que provavelmente deixou duas instalações na máquina.

Mudanças:

1. `scripts/generate-latest-json.py` gera `windows-x86_64-msi`, `windows-x86_64-nsis` e `windows-x86_64` (o `.exe`, para executáveis sem tipo). As instalações MSI da 0.1.x e da 0.2.0 já procuram a chave `-msi`, então passam a receber o MSI sem precisar de outra versão antes. Centralizar tudo no `.exe` foi descartado: obrigaria quem usa o MSI a manter duas instalações, e o próprio `.exe` falhou na máquina do relato.
2. Registro local com `tauri-plugin-log` (`src-tauri/src/logging.rs`): `logs/noteca.log` na pasta de dados, 1 MB por arquivo e até três arquivos, horário local. Registra a abertura (versão, sistema e tipo de pacote), as etapas e falhas do atualizador (`updater.rs`; as mensagens de depuração do plugin, com caminho e argumentos do instalador, só durante uma instalação), as operações que falham (nome e erro técnico, `Request::name`), falhas de inicialização e pânicos. Erros de JSON só com categoria e posição; pânicos só com mensagens fixas. A pasta do usuário nos caminhos vira `%USERPROFILE%` (Windows) ou `~` (Linux), só no limite de pasta (`/home/maria` não altera `/home/mariana`). O botão "Abrir pasta de dados" já leva à pasta, então não foi preciso outro botão.
3. `scripts/test-windows-install.ps1` confere no `noteca.log` a linha de abertura com `pacote nsis` e `pacote msi` depois de abrir cada instalação.
4. Alerta de release para os `.md`: regra no `AGENTS.md`, no `CONTRIBUTING.md` e no fluxo de `docs/DISTRIBUTION.md`. Ao subir a versão, `scripts/version.py` lista em stderr as linhas que citam outra versão ou títulos "em preparação", fora das seções de histórico (`### X.Y.Z publicada` e títulos "Histórico"); a saída padrão continua só com a versão. Corrigidos os textos presos a versões passadas: "Produtividade na versão 0.1.3" no README, "Editor na 0.1.4" e "Organização e imagens na 0.1.5" na arquitetura, o exemplo e o tamanho da 0.2.0 no Flatpak, "A partir da versão 0.1.2" e "A 0.1.4 local não usa Authenticode" na distribuição.

### Validação local

- `./scripts/docker-build.sh check`: rustfmt, Clippy, Cargo Test 26/26 (cinco testes novos do registro, incluindo a troca da pasta do usuário), lint, typecheck, Vitest 100/100 e Playwright 30/30.
- AppImage de teste (`build/test/v021`, 6,09 MB, 61 KB a mais que a 0.2.0) aberto em container com pasta de dados temporária: `logs/noteca.log` criado com a abertura (`pacote appimage`) e a verificação de atualização em três linhas, sem o manifesto. A instalação pelo MSI e pelo `.exe` só pode ser conferida no Windows: o teste de instalação da CI cobre o tipo de pacote gravado; a atualização de ponta a ponta fica para depois da publicação, a partir de uma 0.2.0 instalada por MSI.
- `generate-latest-json.py` com arquivos de teste: gera as quatro chaves e omite a do MSI quando falta o `.msi.sig`.

### Publicação da 0.2.1

- Antes da tag, a branch `fix/atualizacao-msi-e-log` passou nos três jobs da CI (run `50390109814`). No job `windows`, o teste de instalação confirmou no `noteca.log` os pacotes `nsis` e `msi`.
- Tag `v0.2.1` publicada a partir do commit de versão, após a CI desse commit. Pull request da branch para `main` aberto junto com a release.
- Release publicada pela run `50394947790`: os cinco pacotes conferem com o `SHA256SUMS` (AppImage 6.093.304, DEB 5.816.940, RPM 5.823.294, EXE 6.312.754 e MSI 7.372.800 bytes). O `latest.json` traz `linux-x86_64`, `windows-x86_64-nsis`, `windows-x86_64-msi` e `windows-x86_64`, com as assinaturas iguais às dos `.sig`, e `releases/latest/download/latest.json` já serve a 0.2.1. Tamanhos do README atualizados (DEB e RPM ~5,8 MB, AppImage ~6,1 MB).
- Desinstalação conferida no código do empacotador (`tauri-bundler` 2.11.1): o MSI remove só a pasta do programa; o desinstalador NSIS apaga `%LOCALAPPDATA%\app.noteca.desktop` apenas se a opção de apagar os dados for marcada (desmarcada por padrão). O texto da release orienta quem ficou com duas instalações.
- A atualização de ponta a ponta de uma 0.2.0 instalada pelo MSI só pode ser conferida numa máquina Windows.

## Revisão da documentação após a 0.2.1

- Histórico de versões movido do Roadmap do README para o `CHANGELOG.md`, com a data de cada tag; o README aponta para ele e para as Releases.
- Fases do Roadmap renumeradas em ordem de execução: 1 MVP (igual), 2 Distribuição, idiomas e atualizações (era 1.5), 3 Organização avançada (era 4), 4 Backup em nuvem (era 2) e 5 Notas protegidas (era 3). As seções antigas deste plano mantêm a numeração da época. Comentários e nomes de testes deixaram de citar "fase 4" (`tests/optional-features.test.tsx`, teste E2E, `tests/sqlite.py`, `database.rs`, `i18n`).
- `docs/BRAND.md` sincronizado com `starter-kit/docs/BRAND.md`: a identidade (Proposta 2) é a mesma do kit v3, com logo e ícones idênticos aos do kit (conferido byte a byte); os caminhos antigos do Brand Kit v2 saíram. O README deixou de chamar o guia de "Brand Kit v2".
- Alerta de release ampliado para "revisar tudo": versões do app, do kit visual e da marca, ferramentas e runtimes, tamanhos, capturas, links e pendências. O `version.py` passou a apontar também menções a outra versão do kit (`Starter Kit vN`, `Brand Kit vN`), comparadas com a versão declarada no `AGENTS.md`.
