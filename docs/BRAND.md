# Noteca — Identidade visual (Starter Kit v3)

Identidade aprovada: **Proposta 2 — Notas empilhadas**. O Starter Kit v3 manteve a mesma marca e atualizou as regras da interface. A fonte oficial é [`starter-kit/docs/BRAND.md`](../starter-kit/docs/BRAND.md); este guia resume como ela é aplicada no aplicativo.

## Conceito

Três notas sobrepostas representam um acervo pessoal de ideias. As três linhas na nota frontal sugerem conteúdo escrito. A marca textual é `noteca`, em minúsculas. Slogan: **Suas ideias, em um só lugar.**

## Referência e construção

`starter-kit/assets/brand/reference/proposta-2-aprovada.png` é a imagem de referência original. O símbolo foi redesenhado em vetor com geometria regular e cores sólidas, eliminando as pequenas imperfeições e variações de cor da imagem de conceito. O wordmark foi reconstruído em curvas Bézier com base na própria referência, em contornos, sem dependência de fontes instaladas. É uma reconstrução visual, não uma extração pixel a pixel. O SVG é a fonte oficial: não redesenhar para se aproximar de variações da imagem de referência.

## Cores do símbolo

| Elemento | HEX |
|---|---|
| Fundo violeta | #792CE8 |
| Nota traseira | #CFB0FA |
| Nota intermediária | #E4D0FC |
| Nota frontal | #FCFBFD |
| Linhas | #CAA3F8 |
| Wordmark tema claro | #32106B |
| Wordmark tema escuro | #F3EFFA |

A paleta acima é exclusiva dos assets da marca. **A interface usa os tokens v3 de [`src/themes/tokens.css`](../src/themes/tokens.css); não substituir suas cores por valores da marca.** O acento de UI é #6944C5 no tema claro e #8054D8 no escuro, e o fundo é #F7F7FA e #18191F, respectivamente.

## Aplicação

- Os arquivos usados pelo aplicativo ficam em `src/assets/brand/` e são cópias idênticas dos de `starter-kit/assets/brand/`.
- Usar `noteca-logo-light.svg` sobre fundos claros e `noteca-logo-dark.svg` sobre fundos escuros.
- Usar `noteca-icon.svg` quando houver pouco espaço. Os PNGs têm fundo transparente fora do quadrado violeta.
- Preservar a proporção do símbolo e do wordmark. Não inclinar, esticar, adicionar sombras ou trocar as cores internas.
- Reservar uma área de respiro de pelo menos 12% da altura do ícone em aplicações da marca. Usar preferencialmente 24 px ou mais na interface; 16 px é disponibilizado para contextos compactos do sistema.
- O slogan é opcional e deve continuar como texto acessível da interface, não incorporado ao SVG.
- Inter e JetBrains Mono são as fontes de UI e código, empacotadas no aplicativo; o wordmark é um desenho vetorial independente.
- As prévias em `starter-kit/assets/brand/previews/` são históricas; as referências de layout atuais são os mockups de `starter-kit/assets/mockups/`.

## Distribuição desktop (Tauri 2)

Os ícones de `src-tauri/icons/` são cópias idênticas de `starter-kit/assets/tauri-icons/`. O ICO inclui 16, 24, 32, 48, 64, 128 e 256 px. O PNG principal tem 512 px. Os PNGs 32, 128 e 256 px complementam o empacotamento. Não há ICNS, pois macOS está fora do escopo atual.

Não foi realizada pesquisa de disponibilidade de marca ou registro no INPI.
