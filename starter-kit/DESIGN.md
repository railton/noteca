# Noteca — guia de interface

## Direção visual

Uma aplicação desktop de produtividade, simples e consistente. Identidade Noteca com o símbolo de três notas empilhadas (**Proposta 2 — Notas empilhadas**, detalhada em `docs/BRAND.md`) e violeta discreto nos tokens de UI. Evitar a estética de dashboards genéricos e de interfaces geradas automaticamente: utilizar linhas, superfícies sólidas, poucos raios de borda e hierarquia tipográfica; não usar gradientes, brilhos, emojis decorativos, ilustrações de fundo, sombras intensas, badges ou slogans repetidos na área de trabalho.

## Referências

- Claro: `assets/mockups/noteca-light.png`.
- Escuro: `assets/mockups/noteca-dark.png`.

As imagens são conceitos visuais. A composição de ambas deve ser unificada na implementação. Ignorar gradientes e elementos ornamentais das referências, ícones de favorito remanescentes, indicadores Google ativos, exemplos de credenciais e cronogramas fictícios. Não reproduzir o nome da nota duas vezes no editor. A implementação final deve usar o mesmo conteúdo, espaçamento e estrutura nos dois temas.

## Composição desktop

Janela de referência: 1440 × 900 px. Barra superior de 56 px. Abaixo, três painéis contínuos, com divisórias de 1 px e rolagem vertical independente.

```text
┌──────────────────────────────────────────────────────────────────┐
│ N Noteca           Buscar notas ou conteúdo…  Ctrl+K       ⚙    │
├─────────────────┬───────────────────────┬────────────────────────┤
│ Projetos      + │ Projeto Noteca     ⋯  │ Planejamento do projeto│
│                 │ 5 notas               │ Editado hoje           │
│ Projeto Noteca  │ + Nova nota      ⇅    │ ────────────────────── │
│ Trabalho        │ ───────────────────── │ H  B  I  S  ≡  ☑  …    │
│ Pessoal         │ Planejamento          │                        │
│ Estudos         │ Definições e escopo…  │ Objetivos              │
│ Ideias          │ Hoje, 14:32           │ • Consolidar o escopo  │
│                 │ ───────────────────── │ • Melhorar a edição    │
│                 │ Arquitetura           │                        │
│                 │ Componentes…          │ Próximos passos        │
│                 │ ───────────────────── │ ☑ Definir MVP          │
│                 │ Referências e links   │ ☐ Implementar editor   │
│                 │                       │                        │
│                 │                       │ Visual | Markdown      │
│                 │                       │ Salvo localmente       │
└─────────────────┴───────────────────────┴────────────────────────┘
```

- Projetos: largura inicial 240 px, intervalo sugerido 200–320 px.
- Notas: largura inicial 340 px, intervalo 280–440 px.
- Editor: restante do espaço, mínimo desejável de 480 px em layout desktop.
- Barras de redimensionamento discretas devem incluir alternativa acessível via teclado.
- Editor com conteúdo alinhado à esquerda, largura de leitura de aproximadamente 760–840 px, margens internas 24–40 px conforme janela. Toolbar fixa no topo da área de edição; rodapé compacto.
- Em janelas menores que aproximadamente 1000 px, permitir recolher painel de projetos; abaixo de 720 px, apresentar navegação em etapas (projetos → notas → editor) com ação de voltar. Evitar truncar a toolbar: agrupar ferramentas em menu.

## Componentes

| Componente | Especificação |
|---|---|
| Marca | Símbolo de três notas empilhadas + wordmark `noteca` (`noteca-logo-light.svg` / `noteca-logo-dark.svg`), sem slogan permanente na barra |
| Projeto | Ícone de pasta 18 px, nome, contador discreto; seleção por fundo suave e filete lateral |
| Nota | Linha plana de 70–88 px, título 14–15 px semibold, prévia e data 12–13 px; separador sutil, sem cartão individual elevado |
| Botão Nova nota | Única ação primária de destaque no painel de notas; sólido, raio 6 px |
| Botão + | Ícone simples 18 px, alvo de clique 32–36 px; rótulo acessível Criar projeto |
| Busca | Campo de altura 36–40 px, ícone de lupa, placeholder e indicação de atalho |
| Toolbar | Ícones de traço uniforme, 16–18 px, controles de 32 px; tooltips e estado ativo; sem multicolorido |
| Editor | Título 26–30 px; H2 20–22 px; corpo 15–16 px, linha 1.6; fonte monoespaçada para código |
| Rodapé | Modos Visual/Markdown como controle discreto; status de gravação, contagem opcional |
| Diálogo | Superfície sólida, borda sutil; foco inicial e retorno de foco após fechar |

## Paleta e tipografia

Tokens canônicos disponíveis em `assets/tokens/tokens.json` e `tokens.css`. Usar os mesmos tokens semânticos em todos os componentes e evitar cores fixas por tela. Violeta restrito a ações primárias, foco e seleção; verde somente para sucesso confirmado e vermelho para erro/destruição. Títulos de documento em cor de texto principal, não violeta por padrão.

- Interface: Inter, com fallback para fontes de sistema. Não depender de carregamento de fontes remotas.
- Código: JetBrains Mono, com fallback `ui-monospace`, `monospace`.
- Espaçamento base de 4 px; escalas 4, 8, 12, 16, 24, 32 e 40 px.
- Raio padrão 6 px; máximo habitual 8 px (ícone da marca pode ter raio maior).
- Ícones: biblioteca de traço consistente, como Lucide, se compatível com a stack. Não usar emojis como substitutos. Não incluir dependências apenas para um ícone.
- Contraste: validar texto normal e foco conforme WCAG AA; testar ambos os temas, incluindo seleção, texto secundário e controles desabilitados.

## Marca

A identidade visual vigente é a **Proposta 2 — Notas empilhadas**, documentada em `docs/BRAND.md` e `starter-kit/BRAND.md` (com ativos de origem em `starter-kit/brand/` e `starter-kit/tauri-icons/`). Os ativos de runtime ficam em `src/assets/brand/` (`noteca-logo-light.svg`, `noteca-logo-dark.svg`, `noteca-icon.svg` e `noteca-icon-512.png`) e os ícones de empacotamento desktop Windows/Linux em `src-tauri/icons/`. O wordmark `noteca` é desenhado em curvas Bézier próprias, sem dependência de fontes instaladas, mantendo a paleta dos ativos de marca independente dos tokens da interface.

## Exemplos de conteúdo para desenvolvimento

Usar somente dados fictícios em seeds/testes (não criar automaticamente em produção sem intenção explícita).

Projetos: Projeto Noteca, Trabalho, Pessoal, Estudos, Ideias.
Notas de Projeto Noteca: Planejamento do projeto, Arquitetura da solução, Ideias de funcionalidades, Referências e links, Snippets úteis.

Nota selecionada: Planejamento do projeto.

```markdown
## Objetivos

- Consolidar as funcionalidades principais.
- Melhorar a experiência de uso.
- Preparar a integração futura com o Google Drive.

## Próximos passos

- [x] Definir escopo da primeira versão.
- [ ] Implementar persistência local.
- [ ] Ajustar interface e usabilidade.
- [ ] Realizar testes e validação.

## Cronograma

| Etapa | Status |
| --- | --- |
| Escopo | Concluído |
| Editor | A iniciar |
```

## Revisão antes de aceitar

Verificar tema claro e escuro no mesmo tamanho de janela, alinhamentos consistentes, leitura confortável, interação de teclado e ausência de recursos fora do MVP. O editor deve receber a maior parte da área útil. Não usar PNG de referência como fundo nem implementar dados como texto fixo da UI.
