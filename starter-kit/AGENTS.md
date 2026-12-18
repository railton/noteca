# AGENTS.md — Noteca Starter Kit v3

## Precedência e escopo

Antes de editar, leia `README.md`, `docs/DESIGN.md`, `docs/BRAND.md`, `docs/SPEC.md`, `docs/STACK.md`, `docs/VISUAL-QA.md` e `PROMPT-CODEX.md`. Use as duas imagens em assets/mockups como referência visual e os tokens v3 como fonte de medidas e cores. Os SVGs do Brand Kit v2 são a referência de marca.

A tarefa padrão deste pacote em repo existente é exclusivamente o **redesign dos dois temas**. Os mockups mostram a interface atual, não uma lista de features a construir. Preserve Favoritos, Recentes, Arquivo, Lixeira, tags, histórico, busca na nota, impressão, exportação e outros recursos que já existam; não adicione nem remova funcionalidades para imitar a imagem. Caso não exista app, consulte o escopo funcional original em SPEC.md e o caminho de implementação nova no README. Não simule controles inexistentes.

- Inspecione o repositório e o git status. Não sobrescreva alterações não relacionadas. Se houver AGENTS.md existente, integre apenas as regras necessárias; não substitua instruções do projeto.
- Preserve Tauri 2, React/TypeScript, Rust, SQLite, biblioteca de editor, modelos, dados, capabilities, lockfiles e scripts existentes. Não iniciar projeto do zero se já houver código.
- Implemente o novo visual em componentes reais. Compartilhe estrutura entre os dois temas.
- **Nunca desenhe filetes verticais de seleção, border-left, pseudo-elementos coloridos ou glow.** Seleção é apenas fundo suave, texto e semântica de estado. Preserve :focus-visible.
- Botões principais neutros: preto no claro, cinza-claro no escuro; violeta original em seleções, checkbox e foco. Nada de laranja.
- Não redesenhe a marca, não usar o N antigo. Não modificar a identidade da aplicação, bundle ID, dados ou permissões.
- Não introduza integração Google, login, sincronização, macOS, cofre de senhas, colaboração ou novas features sem solicitação.
- Markdown permanece canônico; preserve round-trip e autosave. Não logar nem enviar conteúdo de notas a serviços externos.
- Aplicar aparência a toolbar, editor Visual/Markdown, tabela, menus, diálogos e demais telas existentes. Conservar acessibilidade, navegação por teclado e status reais.
- Execute verificações disponíveis e compare capturas dos temas. Reporte resultados reais e limitações; não publicar release ou fazer commit sem autorização.

## Ordem sugerida (redesign)

1. Inventariar componentes, temas, estado e scripts; registrar baseline e divergências.
2. Integrar tokens/brand v3 e mapear classes ao sistema existente.
3. Ajustar barra superior, painéis, navegação, lista e editor sem mudar handlers.
4. Revisar menus, estados, temas e resoluções.
5. Executar testes/regressão e build disponíveis; atualizar somente documentação pertinente.
