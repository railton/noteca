# Noteca — Design v3

## Referências oficiais

- `assets/mockups/noteca-light.png`: novo tema claro aprovado.
- `assets/mockups/noteca-dark.png`: versão escura equivalente.
- `assets/brand/`: marca v2 aprovada (notas empilhadas); usar SVG original do pacote, não recriar o ícone a partir do mockup.
- `assets/tokens/tokens.json` e `tokens.css`: contrato de aparência dos dois temas.
- `assets/tokens/component-reference.css`: exemplos de CSS, não implementação pronta.

Os mockups são imagens de estudo (1585/1586 × 992). Os textos e números são dados fictícios; não fixar datas, contagens, status ou conteúdo. O “0 palavras” visível é apenas ilustrativo e não é regra de contagem. Se houver diferenças menores entre as imagens (ícones, proporções ou pixels), usar os mesmos componentes e medidas definidos abaixo para ambos os temas.

## Direção

Interface desktop clean, elegante, confortável para uso prolongado. Três painéis contínuos, levemente arredondados sobre um fundo neutro; superfícies sólidas, bordas de 1 px muito discretas, tipografia precisa e ícones lineares. O editor domina a largura disponível.

**Regra visual prioritária: nenhuma linha vertical colorida nas seleções.** Não utilizar border-left, pseudo-elementos, barras de ênfase, glow, contornos grossos ou adesivos para destacar projeto/nota ativos. A seleção tem apenas fundo uniforme de baixo contraste, texto legível e semibold onde necessário. Foco de teclado permanece visível, independente do indicador de seleção.

Evitar laranja, gradientes, glassmorphism, sombras pesadas, cards elevados por nota, excesso de pills, emojis ou dashboards. Não modificar marca, menus, atalhos, estado ou comportamento para obter semelhança visual.

## Layout e medidas em pixels CSS

Referência desktop: 1440 × 900; os PNGs têm proporção próxima de 16:10. Medidas são propostas de implementação ajustáveis ao aplicativo; não mudar preferências de tamanho de coluna já gravadas.

| Elemento | Medida/alinhamento |
|---|---|
| Moldura e barra superior | padding externo 8; header 56; marca à esquerda, busca central, engrenagem à direita |
| Projetos | largura inicial 240 (200–320); respeitar largura salva |
| Notas | largura inicial 340 (280–440); respeitar largura salva |
| Editor | flex: 1, min-width: 0; largura mínima desejável 480 em desktop |
| Separação | 3 px entre painéis; borda fina neutra, raio 12 nos painéis |
| Barra de busca | 36–40 de altura, raio 20, atalho Ctrl+K discreto |
| Itens comuns da navegação | altura 36–40, padding horizontal 12, raio 7, ícone 16–18 |
| Linha de nota | 76–86, padding 12, título 14–15 semibold, prévia e data 12–13 |
| Header da nota | título 28–30 semibold/bold, metadados 12–13, ações alinhadas à direita |
| Toolbar | 40–44, padding 6–8, ícones 16–18, controles 32–36; overflow quando necessário |
| Editor | padding horizontal 28–32, conteúdo 15–16 e line-height 1.6; aproveitar largura para a tabela |
| H2 | 22–24, semibold, margem superior 26–32 |
| Tabela | bordas neutras 1 px, cabeçalho superfície secundária, padding 8–10, células com wrap |
| Rodapé editor | 44–48, divisória superior; Visual/Markdown à esquerda, contagem e status à direita |

Não usar espaçamentos exagerados. A lista de notas é uma lista plana, não um conjunto de cards com bordas individuais. Rolagem independente das três colunas; header e footer do editor não se perdem durante a rolagem. Preserve redimensionamento das colunas se existente. Em janela estreita, respeitar os comportamentos atuais e testar overflow; quando aplicável, recolher painel lateral em torno de 1000 px e navegação por etapas abaixo de 720 px.

## Estrutura das telas

1. Topo: marca, busca global, configurações.
2. Coluna esquerda: Favoritos, Recentes, Arquivo, Lixeira (como no aplicativo atual); separador e seção PROJETOS com botão +, lista de pastas, contagens, menu contextual. Os itens de navegação existentes devem continuar respondendo.
3. Coluna central: nome do projeto, contagem, Nova nota, importação/ordenação e lista com ícone de documento, título, prévia e data. Seleção plana; menu contextual não altera largura de texto.
4. Editor: título/metadados/tag (quando existente), ações superiores, toolbar, conteúdo, rodapé. Preservar todos os comandos realmente implementados, incluindo favoritos, histórico, busca na nota, impressão, exportação e expansão se existentes. Não adicionar ação simulada.
5. O botão Nova nota é o comando de maior contraste da coluna central, sem um grande card cromático. O modo Visual/Markdown usa um seletor compacto.

## Semântica de cores

| Função | Claro | Escuro |
|---|---|---|
| Canvas | #F7F7FA | #18191F |
| Sidebar/lista | #F2F2F6 | #1D1E25 |
| Editor | #FFFFFF | #202127 |
| Toolbar/surface | #F6F6F9 | #262730 |
| Divisórias | #DDDDE5 | #383943 |
| Texto | #20212A | #E9E9EF |
| Texto secundário | #626473 | #A6A7B3 |
| Violeta UI | #6944C5 | #8054D8 |
| Seleção | #EDE7FA | #302643 |
| Texto selecionado | #4D2C96 | #DDD0FF |
| Botão primário | #141414 | #E4E4EA |
| Texto botão primário | #FFFFFF | #18191F |

O violeta é restrito à identidade da marca, checkboxes, seleção e foco. O botão principal e modo ativo utilizam alto contraste neutro, preto no claro e cinza muito claro no escuro. Verde e vermelho reservados a estados semânticos; não usar cor como único sinal de erro ou sucesso. Hover sutil e sem animação de tamanho. Definições completas (hover, pressionado, foco, status, borda de controles) estão nos tokens.

## Tipografia e marca

Inter (fallback system) e JetBrains Mono para código (fallback mono); sem buscar fontes remotamente. Pesos 400/500/600/700, sem fonte decorativa. Símbolo e wordmark v2 preservados; consulte BRAND.md. Usar as variantes de logo corretas por tema, não redesenhar para copiar pequenas diferenças da imagem gerada.

## Acessibilidade

- Texto comum deve atingir pelo menos 4.5:1; texto grande 3:1; indicadores essenciais e foco visível pelo menos 3:1 em relação à superfície adjacente.
- Botões de ícone com rótulos acessíveis e tooltip, alvo adequado e estados hover/focus/disabled discerníveis.
- Use aria-selected/current quando semântica apropriada. Não remover foco de teclado por eliminar os filetes de seleção.
- Preservar atalhos, editor acessível, foco após diálogos e preferência por movimento reduzido.
- Modo selecionado não depende somente de cor; use semântica de seleção, contraste e peso de texto.

## Estados reais

Aplicar os tokens também aos estados vazios, menus, diálogos, configurações, busca, editor Visual e Markdown, controles disabled, tabelas e blocos de código. Não renderizar a captura como imagem de fundo. Não transformar o contador ou status de save em texto fixo. As datas, título, conteúdo de notas e contagens vêm do repositório. Não simular status de conexão, backup, favoritos ou sincronização.
