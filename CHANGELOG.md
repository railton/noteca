# Histórico de versões

Mudanças de cada versão publicada da Noteca, da mais recente para a mais antiga. Os pacotes, as assinaturas e o `SHA256SUMS` de cada versão estão na página de [Releases](https://github.com/railton/noteca/releases).

## 0.2.1 — 2026-12-18

- **Atualização pelo MSI no Windows:** quem instalou pelo `.msi` passa a receber a atualização em MSI, na mesma instalação. Até a 0.2.0, o atualizador baixava o instalador `.exe` também para essas instalações, o que criava uma segunda cópia ou falhava.
- **Registro de diagnóstico local** (`logs/noteca.log` na pasta de dados), sem conteúdo de notas, para facilitar o suporte.

## 0.2.0 — 2026-12-18

- **Novo visual nos temas claro e escuro:** painéis com cantos arredondados sobre o fundo da janela, seleção indicada só pelo fundo da linha, botão principal e modo ativo Visual/Markdown em cor neutra e violeta reservado para seleção, foco e caixas de marcação. Os dois temas têm a mesma estrutura.
- **Fontes incluídas no aplicativo:** Inter na interface e JetBrains Mono no Markdown e nos blocos de código, com a mesma aparência no Windows e no Linux, sem depender das fontes instaladas. As licenças (SIL OFL 1.1) estão em [`public/licenses/`](public/licenses/) e vão embutidas no aplicativo.
- O texto das notas passa a usar **18 px** por padrão. Quem já escolheu um tamanho em Configurações mantém a escolha.
- A **busca** mostra o trecho encontrado como texto corrido, sem a marcação Markdown (`**`, `#`, `|`, `- [ ]`). As células de tabela aparecem separadas por vírgula.
- Em janelas médias, o **título da nota** continua na linha dos ícones do editor e diminui junto com o painel. Ele só passa para a linha de cima em painéis estreitos.
- A prévia exibida ao **arrastar uma nota** mantém o fundo da linha e fica legível nos dois temas.

## 0.1.6 — 2026-12-17

- **Bandeja do sistema (tray) e atalho global:** opções em Configurações para minimizar, ocultar ao fechar (X) ou iniciar oculto na bandeja (`--hidden`), menu rápido *Mostrar / ocultar Noteca* e *Sair* (salvando alterações pendentes), gravador de atalho global personalizado no Windows/Linux X11, flag `--toggle` para sessões Wayland e link estável `~/.local/bin/noteca` + ação `Toggle` no lançador Linux.
- Barra de notificação **Desfazer** reposicionada para o canto inferior direito (acima de *Salvo localmente*), com superfície elevada, pausa do temporizador ao passar o mouse/foco e suporte a `Ctrl+Z` fora do editor.
- Limpeza manual confirmada de imagens sem referência em **Configurações → Armazenamento local**, aguardando o flush de edições pendentes e preservando notas ativas, lixeira, rascunhos e histórico de versões.
- Todos os seletores (`Tema`, `Idioma`, `Fonte`, `Tamanho`, `Backup automático`, `Ordenar notas`, `Estilo de texto`, `Linguagem do código` e diálogo `Mover nota`) unificados no mesmo componente acessível (`Select`) com acompanhamento de rolagem por teclado.
- Divisão de chunks do frontend no Vite e atualização das GitHub Actions para o runtime Node 24.

## 0.1.5 — 2026-12-17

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

## 0.1.4 — 2026-12-16

- Selecione uma imagem no Visual e arraste horizontalmente para ajustar a largura entre 10% e 100%. Os botões de tamanhos predefinidos continuam disponíveis.
- Arraste a borda de uma coluna para mudar sua largura. O Markdown guarda essas medidas em um comentário antes da tabela. Remover o comentário devolve as larguras automáticas.
- Cole uma faixa retangular de planilha fora de uma tabela para criar outra tabela. A primeira linha vira cabeçalho. A colagem de texto formatado preserva estilos básicos e links com protocolos permitidos.
- Em um bloco de código, escolha a linguagem, use Tab para indentar e Ctrl+Enter para sair.
- Ao voltar a uma nota na mesma sessão, o aplicativo retoma a posição por modo de edição. O modo expandido centraliza o texto. Use as setas no menu contextual e Esc para sair.

## 0.1.3 — 2026-12-15

- Busca e substituição, menu contextual, ferramentas de tabela e dimensionamento das imagens.
- Personalização do editor, ortografia do sistema e impressão em PDF.
- Backup local agendado, importação em lote, duplicação de notas e ordenação manual de projetos.

## 0.1.2 (incluída na 0.1.3)

- Painéis com títulos e prévias mais legíveis, identificação do projeto no editor e ferramentas agrupadas por função.
- Seletor Visual/Markdown compacto e confirmação de gravação no rodapé.
- Colagem de várias linhas em células preservando quebras, linhas vazias e o caractere `|`.
- Listagem em páginas de 100 notas nos projetos maiores, com busca sobre o acervo completo.
- Testes de recuperação após interrupção e restauração de acervos com 10 mil notas.

## 0.1.1 e anteriores

Primeiras versões do MVP desktop offline. Os detalhes estão nas notas das [Releases](https://github.com/railton/noteca/releases) e em [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md).
