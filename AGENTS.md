# AGENTS.md — Noteca

## Fonte de verdade

- Leia `starter-kit/SPEC.md` e `starter-kit/DESIGN.md` antes de modificar o projeto.
- Use os PNGs de `starter-kit/mockups/` como referência de composição, não como componentes ou fundos da aplicação.
- Use `starter-kit/tokens/tokens.json` / `src/themes/tokens.css` e `starter-kit/brand/` / `src/assets/brand/` como base da implementação visual.
- Em conflitos entre mockups e documentos, siga a especificação e o guia de design. Os dois temas devem compartilhar a mesma estrutura e conteúdo.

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
