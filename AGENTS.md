# AGENTS.md — Noteca

## Fonte de verdade

- `starter-kit/` contém somente o Starter Kit v3. Leia `starter-kit/docs/SPEC.md` e `starter-kit/docs/DESIGN.md` antes de modificar o projeto; para mudanças visuais, também `starter-kit/docs/VISUAL-QA.md`.
- Use os PNGs de `starter-kit/assets/mockups/` como referência de composição, não como componentes ou fundos da aplicação.
- Use `starter-kit/assets/tokens/` e `starter-kit/assets/brand/` como origem; a implementação efetiva fica em `src/themes/tokens.css` e `src/assets/brand/`.
- Os mockups v3 aprovados prevalecem sobre as faixas numéricas do guia: a tipografia (Inter e JetBrains Mono empacotadas, escala do editor) e três tokens de cor (`--nt-muted` e `--nt-text` escuro) foram calibrados por medição contra os mockups, e `src/themes/tokens.css` é a referência vigente. Não reverter para os valores do kit sem decisão explícita.
- Os dois temas devem compartilhar a mesma estrutura e conteúdo. O escopo funcional continua o já implementado; os mockups v3 não autorizam novas funcionalidades.
- Regras do v3: nenhum filete vertical, `border-left`, pseudo-elemento colorido ou glow para indicar seleção (somente fundo plano e texto, com `:focus-visible` preservado); botão principal e modo ativo Visual/Markdown neutros (`--nt-primary`: preto no claro, cinza-claro no escuro); violeta restrito a seleção, foco, checkbox e marca; painéis com raio 12 sobre o canvas; sem laranja.

## Regras de implementação

- Inspecione o repositório, preserve convenções existentes e evite dependências desnecessárias. Se estiver vazio, registre as escolhas de arquitetura, bibliotecas e persistência antes de implementá-las.
- Implemente somente o MVP. Não introduza tags, favoritos, arquivo, recentes, lixeira como seção de navegação, colaboração, login ou integração Google nesta etapa.
- Não simule sincronização, proteção criptográfica ou recursos inexistentes. Nunca exiba status de backup bem-sucedido sem uma operação real.
- Use componentes semânticos, acessíveis e reutilizáveis. Interface em pt-BR, sem textos fictícios de produção nem credenciais reais.
- Mantenha o Markdown como formato canônico das notas; preserve a edição ao alternar modos. Não escreva um parser Markdown próprio sem necessidade.
- Persista dados localmente e trate falhas de gravação. Não envie dados a serviços externos. Não registre conteúdo de notas em logs.
- Use interfaces claras entre UI, domínio e persistência para viabilizar futuras integrações.
- Evite visual genérico de dashboards: sem brilho, glassmorphism, gradientes decorativos, excesso de cards, bordas grossas ou badges. Siga o guia visual.
- Não sobrescreva arquivos do usuário nem apague alterações existentes sem necessidade.
- Crie testes relevantes, execute lint, testes e build conforme o projeto. Não declare verificação que não foi executada; informe limitações.
- Atualize a documentação de execução, arquitetura e decisões tomadas.
- **Alerta de release — revisar tudo:** a cada nova versão, releia por inteiro os `.md` (README, CONTRIBUTING, AGENTS, `docs/`, `flatpak/`) e o metainfo do Flatpak, e não deixe passar nenhuma versão antiga citada como atual. Isso inclui: a versão do app ("na versão 0.1.3", "em preparação" de versão já publicada); versões do kit visual e da marca (Starter Kit, "Brand Kit v2"); versões de ferramentas e runtimes (Tauri, Node, runtime GNOME do Flatpak); tamanhos de pacote, capturas, contagens de testes, exemplos de comando, links e pendências que já mudaram. Registre as novidades da versão no `CHANGELOG.md`, não no README. Prefira textos sem número de versão; histórico fica só no `CHANGELOG.md`, em títulos "Histórico" e em `docs/IMPLEMENTATION_PLAN.md`. O `scripts/version.py` lista as menções suspeitas ao subir a versão, mas não substitui a leitura: confira cada uma e revise o restante.
- Nunca cite Claude, Codex, Gemini ou nomes de modelos/assistentes de IA em mensagens de commit, trailers (`Co-authored-by`) ou histórico Git.

## Ordem sugerida

1. Inspecionar ambiente e definir arquitetura.
2. Montar shell de três colunas, temas e componentes básicos.
3. Implementar persistência e CRUD de projetos/notas.
4. Implementar editor visual/Markdown, autosave e busca.
5. Implementar estados vazios, falhas, responsividade e acessibilidade.
6. Testar fluxos, revisar mockups, executar build e documentar.

## Stack definitiva
Desktop Tauri 2 com React 19, TypeScript strict, Vite, Zustand, CSS Modules, Lucide React e pnpm. Editor Tiptap 3 e CodeMirror 6 com Remark/GFM. IPC tipado para Rust e SQLite embarcado via rusqlite com FTS5. Sem servidor na aplicação. Execute ESLint, Prettier, Vitest, Testing Library, Playwright, Cargo Test, rustfmt, Clippy e builds conforme README. Mantenha docs/IMPLEMENTATION_PLAN.md atualizado.
