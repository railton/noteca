# Starter Kit — Noteca

Esta pasta centraliza a versão vigente da especificação, do guia visual, da identidade de marca e dos tokens de design do projeto:

- `SPEC.md` — especificação funcional do MVP e roadmap de fases.
- `DESIGN.md` — guia visual, composição desktop e diretrizes de componentes.
- `BRAND.md` — guia da identidade visual vigente (**Proposta 2 — Notas empilhadas**).
- `brand/` — ativos oficiais da marca (SVGs e PNGs em tema claro/escuro, ícone e wordmark).
- `tauri-icons/` — ícones de origem para empacotamento desktop Windows e Linux.
- `previews/` — prévias da identidade visual nos temas claro e escuro (`brand-light.png` e `brand-dark.png`).
- `reference/` — imagem de referência aprovada da marca (`proposta-2-aprovada.png`).
- `mockups/` — referências de composição desktop (`noteca-light.png` e `noteca-dark.png`), não usadas em runtime.
- `tokens/` — tokens canônicos de cores, tipografia e espaçamentos (`tokens.json` e `tokens.css`).

Os ativos efetivamente usados pela aplicação em runtime ficam em `src/assets/brand/` e `src/themes/tokens.css`, os ícones do empacotamento desktop em `src-tauri/icons/`, e a documentação viva do projeto (incluindo `docs/BRAND.md`) em `docs/`.
