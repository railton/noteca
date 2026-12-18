# Noteca — Especificação funcional do MVP

**Documentação:** v3 — atualização visual (não é a versão do binário)  
**Idioma da interface:** português do Brasil  
**Produto:** Noteca  
**Slogan:** Suas ideias, em um só lugar.

## 1. Objetivo

Aplicativo pessoal de anotações, com foco em velocidade de captura, organização por projetos e edição confortável de ideias, textos, listas, referências e trechos técnicos. Deve funcionar sem conta, sem servidor remoto e sem conexão permanente à internet, depois de instalado/carregado com os recursos locais necessários.

A primeira versão deve ser simples: abrir um projeto, selecionar ou criar uma nota, escrever e voltar depois sem perder o conteúdo. A interface é uma aplicação desktop Tauri 2 para Windows e Linux.

## 2. Escopo do MVP

### Incluído

- Criar, selecionar, renomear e excluir projetos.
- Criar, selecionar, editar, mover entre projetos e excluir notas.
- Lista de notas com título, trecho de conteúdo e última alteração.
- Busca por título e conteúdo, inclusive entre projetos.
- Editor visual e edição de Markdown puro, com toolbar e atalhos.
- Salvamento automático local e feedback de estado da gravação.
- Temas claro e escuro com preferência persistida.
- Exportar/importar backup local completo e exportar nota individual em Markdown (proposta de proteção de dados mínima para o MVP).
- Estados vazios, mensagens de erro, confirmação de operações destrutivas e navegação por teclado.

### Funções adicionais observadas no aplicativo atual

Os mockups v3 reproduzem a captura da aplicação em andamento, que exibe Favoritos, Recentes, Arquivo, Lixeira, tags, histórico, busca na nota, impressão e exportação. Estes elementos são referências do layout existente; a captura não comprova que todas as ações estejam implementadas. Na integração v3, preserve as funcionalidades, menus, atalhos e fluxos existentes; não altere a semântica nem introduza novas regras de negócio para adequá-los ao mockup. Se alguma ação não existir no repositório, registre a divergência em vez de simular implementação ou expandir o escopo sem autorização.

### Fora do MVP original (para repositório novo)

- Na base inicial do MVP, tags, favoritos, arquivo, recentes, lixeira e uma seção global “Todas as notas” não são requisitos obrigatórios de implementação nova. Se já existirem no aplicativo atual, devem ser mantidos na atualização v3.
- Google OAuth, Google Drive, sincronização entre dispositivos, colaboração e compartilhamento.
- Cofre de senhas, criptografia de notas sensíveis, autenticação e biometria.
- Aplicativo móvel dedicado, anexos complexos, edição em tempo real e exportação PDF/DOCX.

**Segurança:** o armazenamento local básico não equivale a um cofre de senhas. Não utilize o MVP para armazenar credenciais reais. Até existir proteção criptográfica adequada, não disponibilizar templates, campos ou indicadores que insinuem armazenamento seguro de senhas. Os exemplos de senhas nos mockups são ilustrativos. Se a proteção de credenciais se tornar indispensável, priorizar a fase de segurança antes de liberar esse uso.

## 3. Layout principal

A interface consiste em uma barra superior compacta e três colunas independentes.

| Área | Conteúdo | Interações |
|---|---|---|
| Barra superior | Marca Noteca, busca global, configurações | Busca, alternância de tema, exportação/importação |
| Coluna 1 — Projetos | Cabeçalho Projetos, botão +, pastas e contagem de notas | Selecionar, criar, renomear, excluir |
| Coluna 2 — Notas | Nome do projeto, contagem, Nova nota, ordenação, lista | Criar, selecionar, renomear, mover, excluir |
| Coluna 3 — Editor | Título editável, informações da nota, toolbar, conteúdo, status inferior | Escrever, formatar, alternar modos, exportar |

A versão visual v3 mantém a navegação existente: Favoritos, Recentes, Arquivo e Lixeira antes da seção Projetos, como nos mockups. Em um repositório novo, implementar primeiro o escopo funcional original; não adicionar controles inertes somente para imitar a referência. A busca global continua disponível na barra superior.

### 3.1 Projetos

- Selecionar um projeto atualiza a coluna de notas.
- Criar projeto por um diálogo pequeno ou edição inline. Nome obrigatório, espaços nas extremidades removidos. Nomes iguais são permitidos desde que a UI permita distingui-los; preferir avisar antes de criar duplicados.
- Menu contextual com Renomear e Excluir. Exibir apenas quando necessário.
- Exclusão exige confirmação com quantidade de notas afetadas. Preferir remover projeto e notas em uma transação local; não deixar notas órfãs.
- Ao excluir o projeto ativo, selecionar outro projeto existente ou mostrar estado vazio.

### 3.2 Notas

- Ordenação inicial: última edição decrescente; opcionalmente título A–Z e data de criação.
- “Nova nota” cria uma nota no projeto ativo, seleciona-a e foca o título ou o editor. Usar título padrão “Sem título” até edição.
- Cada linha mostra título, uma prévia de uma ou duas linhas, data relativa e estado selecionado.
- Prévia de Markdown deve ser texto seguro e legível, sem marcação excessiva.
- Ações contextuais: renomear, mover para outro projeto, exportar Markdown, excluir.
- Exclusão pede confirmação quando apropriado. Se houver lixeira/restauração existentes, preserve a semântica e o fluxo atuais; não substituir por exclusão definitiva no redesign.
- Ao mudar de nota ou projeto, preservar alterações pendentes antes da troca. Se falhar, informar e permitir tentar novamente, sem descartar conteúdo silenciosamente.

### 3.3 Editor

- Título separado do corpo; armazenado como metadado, não inserir automaticamente um H1 duplicado no corpo.
- Visual: editar formatação renderizada diretamente, sem mostrar caracteres Markdown desnecessários.
- Markdown: editar o texto-fonte em fonte monoespaçada. Alternar entre Visual e Markdown sem perda de conteúdo.
- Toolbar: desfazer/refazer, seletor parágrafo/H1/H2/H3, negrito, itálico, tachado, listas, lista numerada, checklist, link, citação, código inline, bloco de código e tabela. Agrupar comandos menos frequentes em menu de overflow quando faltar espaço.
- Suportar Markdown comum e extensões usadas pela interface, especialmente tarefas e tabelas. Atalhos de digitação e comandos de toolbar devem gerar Markdown equivalente.
- Subconjunto obrigatório: parágrafos, headings, **negrito**, *itálico*, ~~tachado~~, listas, checklists, links, citações, código inline, blocos cercados e tabelas simples.
- Não oferecer sublinhado como formato básico se não houver uma representação estável de ida e volta no Markdown.
- No modo visual não mostrar `#` de títulos renderizados; no modo fonte, sim.
- Links externos devem ser tratados com segurança; não executar HTML ou scripts inseridos no Markdown. Sanitizar renderização e validar protocolos de links.
- Autossalvamento com debounce sugerido de 400–800 ms após alterações; salvar também nas transições de nota/projeto. Não depender exclusivamente de eventos de encerramento do processo.
- Rodapé: seletor Visual/Markdown, contagem de palavras opcional, status de gravação discreto e ação de foco se implementada.
- Estados de gravação: “Salvando…”, “Salvo localmente”, “Falha ao salvar — tentar novamente”. Não mostrar “Salvo” antes da persistência confirmar sucesso.

### 3.4 Busca

- Campo global “Buscar notas ou conteúdo…”. `Ctrl+K` / `Cmd+K` abre ou foca a busca.
- Filtrar por título e corpo, sem distinção de maiúsculas/minúsculas; preferir tolerância a acentos.
- Resultados mostram título, projeto e trecho do texto encontrado. Selecionar um resultado abre o projeto e a nota correspondentes.
- Busca vazia retorna ao contexto anterior. Escape fecha resultados. Nenhuma correspondência: “Nenhuma nota encontrada”.

### 3.5 Temas e configurações

- Temas claro e escuro; opção “Sistema” se a plataforma permitir detectar a preferência.
- Troca de tema sem recarregar e sem modificar o documento, com persistência da escolha.
- Configurações compactas: aparência, exportar/importar backup local, informações sobre armazenamento.
- Google Drive: não exibir estado conectado/sincronizado no MVP. Se necessário reservar a posição futura com texto neutro “Google Drive — em breve” nas configurações, sem botão operacional.

### 3.6 Exportação e importação local

- Exportar nota: arquivo `.md`, nome sanitizado e conteúdo Markdown, incluindo título como heading apenas se não houver heading equivalente no início.
- Backup completo: JSON versionado com projetos, notas, preferências relevantes e timestamp. Conteúdo não criptografado nesta versão; informar isso antes da exportação.
- Importar: validar esquema, IDs, relações e formato; mostrar quantidade de projetos/notas e confirmar antes de substituir dados. Nunca alterar a base se validação falhar. Fazer substituição atômica ou rollback; oferecer exportar o estado atual antes de sobrescrever.
- Não prometer recuperação automática caso o armazenamento local seja apagado. Informar ao usuário a importância de exportar backups.

## 4. Modelo de dados lógico

```ts
type Project = {
  id: string; // identificador estável, UUID ou equivalente
  name: string;
  createdAt: string; // ISO 8601 UTC
  updatedAt: string;
};

type Note = {
  id: string;
  projectId: string;
  title: string;
  bodyMarkdown: string;
  createdAt: string;
  updatedAt: string;
};

type Preferences = {
  theme: 'light' | 'dark' | 'system';
  editorMode: 'visual' | 'markdown';
  lastProjectId?: string;
  lastNoteId?: string;
  noteSort?: 'updated-desc' | 'created-desc' | 'title-asc';
};

type Backup = {
  schemaVersion: 1;
  exportedAt: string;
  projects: Project[];
  notes: Note[];
  preferences: Preferences;
};
```

O modelo é conceitual e representa somente o núcleo de projetos e notas. Preserve o esquema SQLite, migrations, preferências e campos adicionais do repositório existente; não recrie ou redefina o banco para aplicar o redesign. Contagens são derivadas. Projetos e notas devem possuir IDs independentes dos nomes. Armazenar timestamps em UTC e apresentar em horário local. Toda nota deve apontar para um projeto existente.

## 5. Arquitetura definida

- Desktop: Tauri 2, backend nativo Rust, SQLite local (plugin oficial ou repositório em Rust já existente).
- Frontend: React + TypeScript strict, Vite, Zustand, CSS Modules e CSS Custom Properties, Lucide React.
- Editor: Tiptap e CodeMirror 6, Markdown como formato canônico; testes de round-trip.
- Busca: SQLite FTS5 quando aplicável; mantenha a implementação existente durante o redesign.
- Ferramentas: pnpm, ESLint, Prettier, Vitest, React Testing Library, Playwright para a UI web e Cargo Test para Rust.
- Distribuição: Windows x64 NSIS EXE (MSI complementar), Linux x86_64 AppImage (DEB complementar); GitHub Actions em runners nativos. macOS fora do escopo atual.
- Sem Electron, API REST local permanente, Docker, servidor remoto ou banco externo para o funcionamento básico.
- Requisitos específicos de integração, dados e distribuição: veja `STACK.md`.

Para um repositório já iniciado, preserve dependências, versões, arquitetura, migrations, capabilities e configuração de release efetivamente utilizadas. Alterações de stack não fazem parte do redesign.

## 6. Estados e comportamento

| Situação | Resposta esperada |
|---|---|
| Primeira abertura | Estado vazio com “Criar projeto”; nenhuma conta exigida |
| Projeto sem notas | “Este projeto ainda não tem notas” + Nova nota |
| Nenhuma nota selecionada | Área de edição neutra com orientação curta |
| Falha de persistência | Mensagem clara, tentativa novamente, conteúdo mantido em memória enquanto possível |
| Nota salva | Feedback local discreto |
| Exclusão | Diálogo com ação cancelar e ação destrutiva explícita |
| Importação inválida | Explicar erro, manter dados atuais |
| Tela estreita | Navegação adaptativa descrita no guia visual |

## 7. Critérios de aceitação

- [ ] Criar dois projetos, criar notas em cada um e visualizar apenas as notas do projeto selecionado.
- [ ] Renomear projeto e nota, mover uma nota, atualizar contagens e manter integridade dos IDs.
- [ ] Editar nota, aguardar confirmação de salvamento e reabrir o aplicativo; título e corpo persistem.
- [ ] Alternar entre notas rapidamente durante autosave sem sobrescrever conteúdo de uma nota com outra.
- [ ] Alternar Visual → Markdown → Visual; preservar títulos, listas, checklists, links, código e tabelas do subconjunto suportado.
- [ ] Buscar uma palavra de uma nota em outro projeto e abrir o resultado correto.
- [ ] Alternar tema, reabrir o app e verificar a preferência e legibilidade.
- [ ] Excluir nota/projeto somente após confirmação; cancelar não altera dados.
- [ ] Exportar backup, importar em base de teste e comparar dados; backup inválido não altera a base.
- [ ] Testar falha de gravação simulada; status não indica sucesso incorretamente.
- [ ] Verificar navegação por teclado, foco, rótulos acessíveis e ausência de overflow horizontal na janela desktop de referência.
- [ ] Confirmar que nenhum login, sincronização fictícia ou credencial de demonstração entrou na interface de produção; recursos de organização existentes permanecem funcionais.
- [ ] Validar ambos os temas conforme `VISUAL-QA.md`, sem filetes decorativos de seleção.

## 8. Entregas e testes

- Implementação executável, instruções de instalação e execução local.
- Testes unitários para regras de dados, busca, backup e conversão de Markdown.
- Testes de integração para persistência/autosave e troca de contexto.
- Teste ponta a ponta dos fluxos essenciais quando houver ferramenta adequada na stack.
- Revisão visual em ambos os temas, com o mesmo conjunto de notas de teste. Sem alegar comparação pixel a pixel.
- Lint, checagem de tipos (quando aplicável), testes e build. Reportar resultados reais.

## 9. Roadmap (não implementar agora)

**Fase 2 — Backup Google:** consentimento OAuth com menor escopo suficiente, backup manual e agendado quando a plataforma permitir, restauração versionada, recuperação de falhas. Distinguir backup unidirecional de sincronização bidirecional; esta última requer regras de conflito e exclusão. Não embutir segredos OAuth no cliente.

**Fase 3 — Notas protegidas:** desenho de ameaça, criptografia autenticada em repouso e nos backups, gestão segura de chaves, bloqueio automático, ocultação de prévias, cópia e expiração de credenciais. Preferir gerenciador de senhas dedicado para segredos críticos até existir implementação revisada. A ordem das fases pode mudar se o armazenamento de credenciais for requisito imediato.

**Fase 4 — Organização avançada:** ampliar somente recursos ainda não implementados, conforme necessidade real de uso. A atualização visual v3 não modifica os fluxos de organização já existentes.
