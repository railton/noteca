# Noteca — Starter Kit v3

**Suas ideias, em um só lugar.**

Pacote consolidado de especificação, identidade visual e integração com Codex CLI. Inclui os novos temas claro/escuro com paleta violeta original, sem filetes verticais de seleção, e a marca de notas empilhadas do Brand Kit v2. O app permanece baseado em Tauri 2, para Windows e Linux.

## Aplicar em um repositório existente (recomendado)

1. Extraia o ZIP **como uma subpasta** `noteca-starter-kit-v3/` na raiz do repositório existente. Não sobrescreva AGENTS.md, README, tokens ou outros arquivos reais antes da análise.
2. Execute `codex` na raiz do repositório.
3. Passe o prompt:

```text
Leia e execute noteca-starter-kit-v3/PROMPT-CODEX.md.
Analise todos os documentos e os mockups claro/escuro contidos no pacote.
Aplique exclusivamente o redesign v3 ao aplicativo existente, preserve as
funcionalidades, arquitetura Tauri 2, dados e marca. Não introduza filetes
laterais de seleção; mantenha a mesma estrutura nos dois temas.
Execute os testes e verifique o build conforme o ambiente disponível.
```

## Para um projeto novo

Use docs/SPEC.md, docs/STACK.md e docs/DESIGN.md como requisitos e leia AGENTS.md. Inicie a implementação do núcleo do MVP na stack definida. Os mockups v3 representam uma versão existente que exibe menus adicionais; preserve-os quando já implementados, mas não simule ações nem expanda escopo sem decisão explícita. A especificação original preservada no documento descreve os fluxos de dados e editor. Este ZIP não contém código funcional, instalador ou projeto compilável.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| AGENTS.md | Regras do agente de desenvolvimento |
| PROMPT-CODEX.md | Prompt completo para atualizar a aplicação existente |
| docs/SPEC.md | Especificação funcional consolidada |
| docs/STACK.md | Stack Tauri 2 e distribuição Windows/Linux |
| docs/DESIGN.md | Layout, componentes, cores, critérios visuais |
| docs/BRAND.md | Identidade de notas empilhadas v2 |
| docs/VISUAL-QA.md | Checklist visual e não regressão |
| assets/mockups/ | PNGs finais claro/escuro (estudos visuais) |
| assets/brand/ | SVGs, PNGs, favicon e referência aprovada do Brand Kit v2 |
| assets/tauri-icons/ | ICO multirresolução e PNGs para Windows/Linux |
| assets/tokens/ | Tokens CSS/JSON e exemplos de componentes |

## O que mudou desde os pacotes anteriores

- Mockups substituídos pelas duas últimas versões refinadas, com a **estrutura do aplicativo atual**.
- Remoção explícita dos filetes laterais e demais detalhes de aspecto genérico.
- Violeta original, seleção plana, ações principais com contraste neutro, painéis arredondados discretos.
- Tokens semânticos para botões, hovers, foco e seleção; CSS de exemplo separado.
- Marca de notas empilhadas v2 e ícones reaproveitados sem redesenho.
- Stack e distribuição definidas (sem macOS); prompt específico de atualização não destrutiva.
- As especificações não obrigam ampliar o conjunto de recursos existentes.

Os pacotes anteriores não foram modificados. “v3” significa revisão deste kit de design, não versão do aplicativo. O ZIP e os assets foram inspecionados; não houve implementação, compilação ou testes do aplicativo.
