# Noteca — Identidade visual v2 (integrada ao Starter Kit v3)

Identidade aprovada: **Proposta 2 — Notas empilhadas**. A nova marca substitui o monograma N do Starter Kit, sem modificar o produto.

## Conceito

Três notas sobrepostas representam um acervo pessoal de ideias. As três linhas na nota frontal sugerem conteúdo escrito. A marca textual é `noteca`, em minúsculas. Slogan: **Suas ideias, em um só lugar.**

## Referência e construção

`assets/brand/reference/proposta-2-aprovada.png` é a imagem de referência original. O símbolo foi redesenhado em vetor com geometria regular e cores sólidas, eliminando as pequenas imperfeições e variações de cor da imagem de conceito. O wordmark foi reconstruído em curvas Bézier com base na própria referência, em contornos, sem dependência de fontes instaladas. É uma reconstrução visual, não uma extração pixel a pixel.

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

A paleta acima é exclusiva dos assets da marca. **Usar os tokens de interface v3; não substituir suas cores por valores da marca.** O acento de UI permanece #6944C5 no tema claro e #8054D8 no escuro; o fundo permanece #F7F7FA e #18191F respectivamente.

## Aplicação

- Usar `assets/brand/noteca-logo-light.svg` sobre fundos claros e `assets/brand/noteca-logo-dark.svg` sobre fundos escuros.
- Usar `assets/brand/noteca-icon.svg` quando houver pouco espaço. Os PNGs têm fundo transparente fora do quadrado violeta.
- Preservar a proporção do símbolo e do wordmark. Não inclinar, esticar, adicionar sombras ou trocar as cores internas.
- Reservar uma área de respiro de pelo menos 12% da altura do ícone em aplicações da marca. Usar preferencialmente 24 px ou mais na interface; 16 px é disponibilizado para contextos compactos do sistema.
- O slogan é opcional e deve continuar como texto acessível da interface, não incorporado ao SVG.
- Inter e JetBrains Mono continuam como fontes de UI e código, conforme o Starter Kit; o wordmark é um desenho vetorial independente.

## Distribuição desktop (Tauri 2)

Os arquivos em `assets/tauri-icons/` são destinados ao diretório `src-tauri/icons/`. O ICO inclui 16, 24, 32, 48, 64, 128 e 256 px. O PNG principal tem 512 px. Os PNGs 32, 128 e 256 px complementam o empacotamento. Não foi incluído ICNS, pois macOS está fora do escopo atual.

Os arquivos foram gerados e inspecionados localmente; os instaladores da aplicação não foram compilados neste pacote. Não foi realizada pesquisa de disponibilidade de marca ou registro no INPI.

Os previews da marca são históricos do Brand Kit v2; os mockups em `assets/mockups/` são as referências de layout atuais. O arquivo SVG é a fonte oficial: não redesenhar para se aproximar de eventuais variações na imagem gerada.
