# Checklist de aceitação visual v3

Execute com a aplicação existente, em uma base de dados temporária de teste. Não usar ou apagar notas reais.

## Capturas comparáveis

- [ ] Abrir a mesma nota e projeto em 1440 × 900 e capturar ambos os temas.
- [ ] Repetir em janela de aproximadamente 1280 × 800; verificar compactação da toolbar, rolagem e ausência de recorte.
- [ ] Comparar posições, hierarquia, superfícies, raio, proporções e densidade com os PNGs v3; não exigir identidade pixel a pixel de uma imagem gerada.
- [ ] Tema claro: cinza neutro, branco, ação primária preta; escuro: grafite, ação primária clara; violeta contido nos detalhes.
- [ ] Zero filetes laterais coloridos nas linhas selecionadas, inclusive pseudo-elementos e bordas de seleção antigas. Foco de teclado ainda visível.
- [ ] Marca correta do Brand Kit v2 nos dois temas e ícones do app preservados.
- [ ] Mesma estrutura, comandos, conteúdo e sequência de navegação em ambos os temas.
- [ ] Não há laranja, brilho, gradiente decorativo, badges gratuitos, sombras exageradas, controles inertes ou novos menus não solicitados.
- [ ] Tipografia e contraste legíveis; texto não truncado indevidamente, tabela cabe no painel ou oferece overflow apropriado.
- [ ] Menus, popovers, diálogos, configurações, busca, estados vazios, erros, hover e disabled seguem a paleta correta.

## Não regressão

- [ ] Criar/renomear/excluir ou restaurar conforme comportamento existente; selecionar projeto e nota.
- [ ] Buscar globalmente; ordenar/importar notas; preservar todos os recursos adicionais já implementados.
- [ ] Editar com a toolbar, alternar Visual/Markdown e verificar preservação de conteúdo.
- [ ] Alternar tema durante edição; texto, seleção, preferências e dimensões das colunas permanecem consistentes.
- [ ] Confirmar autosave, contagem de palavras real, navegação por teclado, mensagens de erro e status de persistência.
- [ ] Verificar reabertura do app e integridade dos dados de teste.
- [ ] Executar lint, typecheck, testes e build conforme scripts disponíveis. Reportar falhas preexistentes separadamente e o que não foi possível executar.
- [ ] Sem alteração de banco, schema, permissões, bundle ID ou formatos de backup necessária apenas para aparência.
- [ ] Nenhum build macOS, integração Google, refatoração ampla ou feature nova acrescentada por este trabalho.

Registrar screenshots finais, diferenças justificadas e resultados no resumo da alteração. Não declarar teste de instalador Windows/Linux sem executá-lo na plataforma correspondente.
