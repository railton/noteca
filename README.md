<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/assets/brand/noteca-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="src/assets/brand/noteca-logo-light.svg" />
    <img alt="Noteca" src="src/assets/brand/noteca-logo-light.svg" width="210" />
  </picture>
</p>

<p align="center">
  <strong>Suas ideias, em um só lugar.</strong><br />
  Aplicativo desktop de anotações em Markdown organizadas por projetos — rápido, leve e 100% local.
</p>

<p align="center">
  <a href="#instalação">Instalação</a> ·
  <a href="#funcionalidades">Funcionalidades</a> ·
  <a href="#atalhos-de-teclado">Atalhos</a> ·
  <a href="#privacidade-e-dados-locais">Privacidade</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="CONTRIBUTING.md">Desenvolvimento</a> ·
  <a href="docs/ARCHITECTURE.md">Arquitetura</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/noteca-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/noteca-light.png" />
    <img alt="Interface principal do Noteca" src="docs/screenshots/noteca-dark.png" width="920" />
  </picture>
</p>

<details>
  <summary>Ver mais capturas da interface (tema claro, tema escuro e tela de Configurações)</summary>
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

## Visão geral

O **Noteca** é um caderno digital desktop para quem quer escrever e organizar notas técnicas ou pessoais sem depender de nuvem, cadastro ou aplicativos pesados. Todo o acervo fica gravado localmente no seu computador em uma base **SQLite**, com **Markdown (GFM)** como formato canônico e interface nativa em **português do Brasil** e **inglês**.

### Por que o Noteca?

- **Local-first de verdade:** funciona integralmente offline após instalado. Sem login, sem telemetria e sem bloqueio de formato — suas notas continuam sendo Markdown padrão exportável a qualquer momento.
- **Leve e instantâneo (~6 MB):** construído sobre **Rust + Tauri 2**, reutiliza o motor web nativo do sistema operacional em vez de embutir centenas de megabytes do Chromium/Electron.
- **Complexidade sob seu controle:** recursos avançados como *Favoritos*, *Tags*, *Recentes*, *Arquivo*, *Lixeira* e *Histórico de versões* podem ser desativados individualmente nas Configurações, deixando a interface tão enxuta quanto você preferir.

---

## Funcionalidades

### Escrita em modo duplo (Visual + Markdown)
- **Editor Visual rico:** títulos `H1–H6`, negrito, itálico, tachado, listas, checklists interativas, citações, código inline, blocos de código, links sanitizados e tabelas com navegação por `Tab` / `Shift+Tab`.
- **Colagem direta de imagens:** cole capturas da área de transferência (`Ctrl+V`) ou arraste arquivos PNG, JPEG, WebP e GIF diretamente na nota, com redimensionamento automático no cliente.
- **Editor Markdown puro:** edição em fonte monoespaçada com **CodeMirror 6** e conversão bidirecional validada via **Remark + GFM**, preservando a fidelidade do documento ao alternar modos.

### Organização adaptável
- **Layout de três painéis:** navegação fluida entre projetos, lista de notas e editor, com divisórias redimensionáveis por mouse ou teclado e modo foco (`Ctrl+Shift+F`).
- **Projetos e ordenação:** crie, renomeie e mova notas entre projetos, ordenando por última edição, data de criação ou ordem alfabética.
- **Recursos opcionais (habilitáveis individualmente):** favoritos, etiquetas (`#tags`), notas recentes, arquivo, lixeira com restauração e histórico local de até **30 versões** por nota com visualização prévia.

### Busca, segurança contra perda e portabilidade
- **Busca global instantânea (`Ctrl+K`):** pesquisa em tempo real por título e conteúdo em todos os projetos via **SQLite FTS5**, tolerante a acentos e com destaque de trechos.
- **Autossalvamento resiliente:** gravação local automática com controle de revisão, rascunhos de recuperação em caso de fechamento inesperado e alerta explícito em falhas de disco.
- **Importação, exportação e backup:** importe/exporte notas individuais em `.md` (UTF-8) e gere ou restaure backups completos em `.json` com validação transacional atômica.
- **Idiomas e temas:** temas claro, escuro ou automático conforme o sistema, além de detecção automática de idioma (**pt-BR** / **English**) com troca imediata.
- **Atualizações assinadas:** verificação opcional de novas releases publicadas no GitHub com validação criptográfica (`minisign`) e atualização direta pelo aplicativo.

---

## Instalação

Baixe o pacote correspondente ao seu sistema na página de [**Releases**](https://github.com/railton/noteca/releases):

| Plataforma | Formato | Tamanho aprox. | Observações |
|---|---|---|---|
| **Windows 10 / 11 (x64)** | `.exe` (NSIS) / `.msi` | ~6,3 MB (`.exe`); o `.msi` tem cerca de 1 MB a mais | Usa o WebView2 nativo do sistema (baixa automaticamente na instalação caso ausente). |
| **Ubuntu / Debian (x64)** | `.deb` | ~5,7 MB | Instala dependências (`libwebkit2gtk-4.1-0`, `libgtk-3-0`) e atalho automaticamente. |
| **Fedora / RHEL / openSUSE (x64)** | `.rpm` | ~5,7 MB | Integração nativa via `dnf` / `zypper` com bibliotecas do sistema. |
| **Linux universal (x64)** | `.AppImage` | ~6,0 MB | Portátil; verifica dependências de WebKitGTK no `AppRun` antes de iniciar. |
| **Linux Flatpak** | Manifesto Flatpak | — | Construção isolada sem permissão de rede em [`flatpak/`](flatpak/README.md). |

Cada release acompanha o arquivo `SHA256SUMS` para verificação de integridade (`sha256sum -c SHA256SUMS`).

---

## Atalhos de teclado

| Atalho | Ação |
|---|---|
| `Ctrl+F` / `Ctrl+H` | Localizar / substituir no corpo da nota |
| `Enter` / `Shift+Enter` | Próxima ocorrência / anterior no campo de busca |
| `Ctrl+P` | Imprimir a nota ou salvar em PDF pelo diálogo do sistema |
| `Alt+↑` / `Alt+↓` | Mover o projeto com foco na lista |
| `Ctrl+K` | Abrir busca global entre projetos |
| `Ctrl+N` | Criar nova nota no projeto ativo |
| `Ctrl+Shift+N` | Criar novo projeto |
| `Ctrl+S` | Forçar salvamento imediato |
| `Ctrl+Shift+M` | Alternar entre modo Visual e Markdown |
| `Ctrl+Shift+F` | Expandir ou recolher modo foco do editor |
| `Ctrl+,` | Abrir Configurações |
| `Ctrl+B` / `Ctrl+I` | Aplicar negrito / itálico no modo Visual |
| `Enter` / `Tab` / `Shift+Tab` | Quebra de linha / avançar / voltar célula em tabelas |

---

## Recursos de edição e organização

- **Localizar e substituir** funciona no Visual e no Markdown. Busca texto literal sem distinguir maiúsculas. No Visual, considera apenas o texto de cada bloco ou célula. No Markdown, a busca inclui a sintaxe do documento. Use Desfazer para reverter uma substituição.
- **Menu contextual** no Visual com o botão direito. Em tabelas, permite inserir e excluir linhas e colunas. A primeira linha é o cabeçalho. Para acessar o menu do sistema, use Shift com o clique direito quando o WebView permitir.
- **Imagens** podem ser selecionadas para definir largura de 25%, 50%, 75%, 100% ou original. As imagens coladas são guardadas como arquivos locais, com referências relativas na nota.
- **Configurações** permitem escolher a família da fonte do Visual, definir o tamanho entre 12 e 24 px e ativar a ortografia do sistema no Visual. A disponibilidade das correções depende do WebView e dos dicionários instalados.
- **PDF** pelo botão da impressora ou Ctrl+P. Escolha a saída PDF no diálogo do sistema. Se o Visual não representar o documento, a impressão preserva a fonte Markdown.
- **Importar Markdown** aceita vários arquivos `.md` UTF-8 na mesma seleção. O lote cria novas notas no projeto e é revertido por inteiro em caso de erro. A opção **Duplicar nota** copia o título e o conteúdo para uma nova nota editável.
- **Projetos** podem ser reordenados por arraste ou teclado. A ordem é salva localmente.

## Privacidade e dados locais

- **Onde ficam seus dados:** tudo é armazenado localmente no arquivo `noteca.sqlite3`:
  - **Linux:** `~/.local/share/app.noteca.desktop/noteca.sqlite3`
  - **Windows:** `%LOCALAPPDATA%\app.noteca.desktop\noteca.sqlite3`
- **Registro de diagnóstico:** a subpasta `logs` da mesma pasta guarda o `noteca.log`, com eventos do aplicativo e do atualizador, sem conteúdo de notas e sem o nome de usuário nos caminhos. Ele não é enviado a lugar nenhum. Em caso de problema, abra **Configurações → Abrir pasta de dados** e anexe o arquivo ao relato, se quiser.
- **Zero coleta de dados:** nenhum conteúdo de notas, nomes de projetos ou métricas de uso é enviado para servidores externos. A única requisição de rede opcional é a leitura anônima do manifesto assinado `latest.json` no GitHub Releases para avisar sobre novas versões — opção que pode ser desativada em **Configurações → Atualizações**.

### Backup automático opcional

Em **Configurações → Armazenamento local**, escolha uma frequência de 1, 6, 24 ou 168 horas. A opção começa desativada. A Noteca verifica o prazo enquanto está aberta, depois de salvar as edições. Se o prazo vencer com o aplicativo fechado, a verificação acontece na próxima abertura. A tela mostra a data e o caminho da cópia mais recente.

As sete cópias automáticas mais recentes ficam na subpasta `backups` ao lado de `noteca.sqlite3`. Os arquivos reservados para a rotação seguem o padrão `noteca-auto-<UUID>.json`. Para restaurar, escolha o JSON no seletor de backup, confira os totais e confirme a substituição. Mantenha também uma cópia manual em outro dispositivo.

> **Aviso importante de segurança** — nesta versão, a base SQLite local e os arquivos de backup JSON **ainda não são criptografados em repouso**. Evite guardar senhas, chaves privadas ou credenciais sensíveis até a entrega da **Fase 3 (Notas Protegidas)** e mantenha cópias regulares de backup.

---

## Roadmap

### 0.2.1 em preparação

- **Atualização pelo MSI no Windows:** quem instalou pelo `.msi` passa a receber a atualização em MSI, na mesma instalação. Até a 0.2.0, o atualizador baixava o instalador `.exe` também para essas instalações, o que criava uma segunda cópia ou falhava.
- **Registro de diagnóstico local** (`logs/noteca.log` na pasta de dados), sem conteúdo de notas, para facilitar o suporte.

### 0.2.0 publicada

- **Novo visual nos temas claro e escuro:** painéis com cantos arredondados sobre o fundo da janela, seleção indicada só pelo fundo da linha, botão principal e modo ativo Visual/Markdown em cor neutra e violeta reservado para seleção, foco e caixas de marcação. Os dois temas têm a mesma estrutura.
- **Fontes incluídas no aplicativo:** Inter na interface e JetBrains Mono no Markdown e nos blocos de código, com a mesma aparência no Windows e no Linux, sem depender das fontes instaladas. As licenças (SIL OFL 1.1) estão em [`public/licenses/`](public/licenses/) e vão embutidas no aplicativo.
- O texto das notas passa a usar **18 px** por padrão. Quem já escolheu um tamanho em Configurações mantém a escolha.
- A **busca** mostra o trecho encontrado como texto corrido, sem a marcação Markdown (`**`, `#`, `|`, `- [ ]`). As células de tabela aparecem separadas por vírgula.
- Em janelas médias, o **título da nota** continua na linha dos ícones do editor e diminui junto com o painel. Ele só passa para a linha de cima em painéis estreitos.
- A prévia exibida ao **arrastar uma nota** mantém o fundo da linha e fica legível nos dois temas.

### 0.1.6 publicada

- **Bandeja do sistema (tray) e atalho global:** opções em Configurações para minimizar, ocultar ao fechar (X) ou iniciar oculto na bandeja (`--hidden`), menu rápido *Mostrar / ocultar Noteca* e *Sair* (salvando alterações pendentes), gravador de atalho global personalizado no Windows/Linux X11, flag `--toggle` para sessões Wayland e link estável `~/.local/bin/noteca` + ação `Toggle` no lançador Linux.
- Barra de notificação **Desfazer** reposicionada para o canto inferior direito (acima de *Salvo localmente*), com superfície elevada, pausa do temporizador ao passar o mouse/foco e suporte a `Ctrl+Z` fora do editor.
- Limpeza manual confirmada de imagens sem referência em **Configurações → Armazenamento local**, aguardando o flush de edições pendentes e preservando notas ativas, lixeira, rascunhos e histórico de versões.
- Todos os seletores (`Tema`, `Idioma`, `Fonte`, `Tamanho`, `Backup automático`, `Ordenar notas`, `Estilo de texto`, `Linguagem do código` e diálogo `Mover nota`) unificados no mesmo componente acessível (`Select`) com acompanhamento de rolagem por teclado.
- Divisão de chunks do frontend no Vite e atualização das GitHub Actions para o runtime Node 24.

### 0.1.5 publicada

- Identidade visual atualizada para o Brand Kit v2 (*Proposta 2 — Notas empilhadas*), com novos SVGs claro/escuro, favicon e ícones desktop para Windows e Linux.
- Arraste uma nota diretamente da lista para um projeto, mesmo que outra nota esteja aberta. O projeto de origem permanece visível. A notificação oferece **Desfazer** por 15 segundos. Isso também vale para mover uma nota ou enviá-la à lixeira pelo menu.
- Use Ctrl+clique para alternar a seleção ou Shift+clique para marcar um intervalo. Arraste o grupo ou use o menu **Mover** na barra de seleção. A lixeira exige confirmação. Esc fecha o menu ou cancela a seleção.
- O tamanho, a posição e o estado maximizado da janela são restaurados ao abrir.
- Arraste uma ou várias imagens do gerenciador de arquivos para o corpo da nota em Visual ou Markdown. Aceita PNG, JPEG, GIF e WebP de até 10 MiB por arquivo. No Visual, dê dois cliques na imagem ou selecione **Ampliar imagem**. Esc fecha a visualização.
- Cada nota tem um UUID estável. Imagens coladas ou arrastadas ficam na pasta compartilhada `images` ao lado de `noteca.sqlite3`. O Markdown mostra um caminho como `![Foto](images/img-a7f32b91.png)`. Ao alternar do Visual para o Markdown, imagens embutidas compatíveis são convertidas em arquivos. A nota original permanece disponível se a conversão falhar.
- A lixeira mantém as imagens disponíveis para restauração. Ao excluir uma nota definitivamente, esvaziar a lixeira ou apagar um projeto, a Noteca remove as cópias locais que perderam a última referência. Outras notas, versões salvas e rascunhos preservam os arquivos compartilhados. Os originais e os backups anteriores permanecem intactos.
- Em Configurações, consulte o espaço ocupado, abra a pasta de dados e use **Verificar imagens**. Se faltarem arquivos ou houver falha de integridade, confira as notas afetadas antes de decidir se quer salvar um backup parcial com relatório. Um backup parcial não recupera imagens ausentes.
- Ao exportar uma nota com imagens locais, leve o arquivo `.md` **e a pasta `images` completa**, incluindo os arquivos `.sha256`. O backup JSON inclui as imagens referenciadas pelas notas e pelo histórico. Restaure backups com imagens locais na versão 0.1.5 ou superior. Os arquivos permanecem sem criptografia.

[Arraste individual](docs/screenshots/arraste-light.png) · [Seleção múltipla](docs/screenshots/selecao-dark.png)

### 0.1.4 publicada

- Selecione uma imagem no Visual e arraste horizontalmente para ajustar a largura entre 10% e 100%. Os botões de tamanhos predefinidos continuam disponíveis.
- Arraste a borda de uma coluna para mudar sua largura. O Markdown guarda essas medidas em um comentário antes da tabela. Remover o comentário devolve as larguras automáticas.
- Cole uma faixa retangular de planilha fora de uma tabela para criar outra tabela. A primeira linha vira cabeçalho. A colagem de texto formatado preserva estilos básicos e links com protocolos permitidos.
- Em um bloco de código, escolha a linguagem, use Tab para indentar e Ctrl+Enter para sair.
- Ao voltar a uma nota na mesma sessão, o aplicativo retoma a posição por modo de edição. O modo expandido centraliza o texto. Use as setas no menu contextual e Esc para sair.

### 0.1.3 publicada

- Busca e substituição, menu contextual, ferramentas de tabela e dimensionamento das imagens.
- Personalização do editor, ortografia do sistema e impressão em PDF.
- Backup local agendado, importação em lote, duplicação de notas e ordenação manual de projetos.

### 0.1.2 incluída na 0.1.3

- Painéis com títulos e prévias mais legíveis, identificação do projeto no editor e ferramentas agrupadas por função.
- Seletor Visual/Markdown compacto e confirmação de gravação no rodapé.
- Colagem de várias linhas em células preservando quebras, linhas vazias e o caractere `|`.
- Listagem em páginas de 100 notas nos projetos maiores, com busca sobre o acervo completo.
- Testes de recuperação após interrupção e restauração de acervos com 10 mil notas.

### Fases do produto

- **Fase 1 — MVP Desktop Offline (`v0.1.1`)**
  - [x] Interface de três painéis com temas claro, escuro e automático
  - [x] CRUD de projetos e notas, editor duplo (Tiptap 3 + CodeMirror 6 / GFM), tabelas e colagem de imagens
  - [x] Persistência SQLite local (WAL + FTS5 sem acentos), autossalvamento e recuperação de rascunhos
  - [x] Importação/exportação `.md`, backup/restauração JSON atômica e instaladores enxutos (~4 MB)
  - [ ] Validação manual final dos instaladores em Windows da versão `v0.1.3`
- **Fase 1.5 — Distribuição, Idiomas e Atualizações**
  - [x] Pacote `.rpm`, manifesto Flatpak e lockfiles versionados para builds reproduzíveis
  - [x] Carregamento sob demanda de notas (`NoteSummary`) para acervos grandes
  - [x] Internacionalização completa (**pt-BR** e **English**) com detecção pelo sistema operacional
  - [x] Auto-updater (`tauri-plugin-updater`) integrado ao GitHub Releases com aviso discreto e controle em Configurações
  - [x] Assinatura criptográfica dos pacotes de atualização (`minisign` / `.exe.sig`, `.msi.sig` e `.AppImage.sig`) automatizada no pipeline de release
  - [ ] Assinatura digital Authenticode dos pacotes Windows para o SmartScreen (ex.: SignPath Foundation)
- **Fase 2 — Backup em Nuvem (Google Drive)**
  - [ ] Autenticação OAuth desktop (PKCE, menor escopo necessário, sem segredos embutidos)
  - [ ] Backup versionado manual/agendado e estudo de sincronização entre múltiplos computadores
- **Fase 3 — Notas Protegidas**
  - [ ] Criptografia autenticada em repouso para notas protegidas e backups
  - [ ] Bloqueio automático por inatividade, ocultação de prévias e expiração da área de transferência
- **Fase 4 — Organização Avançada Modular**
  - [x] Favoritos, tags, recentes, arquivo, lixeira e histórico local de versões (30 snapshots/nota)
  - [x] Controle individual em Configurações para ocultar qualquer recurso sem apagar dados

---

## Desenvolvimento e documentação técnica

O Noteca é desenvolvido com **Tauri 2**, **Rust** (`rusqlite` + FTS5), **React 19**, **TypeScript (`strict`)** e **Vite**, com pipeline de compilação e testes reproduzível em containers **Docker Buildx Bake**.

Para manter este README focado em quem usa o aplicativo, a documentação de engenharia está organizada em arquivos dedicados:

- **[Guia de marca (Brand Kit v2)](docs/BRAND.md)** — identidade visual oficial (*Proposta 2 — Notas empilhadas*), aplicações claro/escuro, área de respiro e ícones desktop Windows/Linux.
- **[Guia de desenvolvimento e contribuição](CONTRIBUTING.md)** — pré-requisitos nativos, comandos Docker de build, execução da suíte de testes e padrões de código.
- **[Arquitetura e estrutura do projeto](docs/ARCHITECTURE.md)** — stack tecnológica detalhada, árvore de diretórios, contratos IPC, modelo SQLite e decisões técnicas.
- **[Distribuição e empacotamento](docs/DISTRIBUTION.md)** — geração de instaladores Linux/Windows, assinaturas do auto-updater e benchmarks de tamanho.
- **[Histórico de implementação](docs/IMPLEMENTATION_PLAN.md)** — registro cronológico das entregas e validações.

---

## Licença

Distribuído sob a licença **MIT**. Consulte [LICENSE.md](LICENSE.md) para os termos completos.
