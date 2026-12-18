# Stack e distribuição — Noteca

## Decisões técnicas consolidadas

| Camada | Decisão |
|---|---|
| Desktop | Tauri 2 |
| Frontend | React + TypeScript (strict), Vite |
| Backend nativo | Rust |
| Persistência | SQLite local, repositório Rust ou plugin SQL oficial compatível com a implementação |
| Busca | SQLite FTS5 |
| Editor visual | Tiptap com parsing/serialização Markdown |
| Editor fonte | CodeMirror 6 |
| Estado | Zustand |
| Estilos | CSS Modules e CSS Custom Properties |
| Ícones UI | Lucide React |
| Gerenciador | pnpm |
| Qualidade | ESLint, Prettier |
| Testes | Vitest, React Testing Library, Playwright (UI web), Cargo Test |
| CI/CD | GitHub Actions, runners nativos Windows e Linux |

Esta é a stack definida anteriormente. Para integrar o v3 em um projeto existente, não troque bibliotecas, versões, gerenciador, dependências ou arquitetura apenas para aplicar a aparência. Preserve lockfiles e scripts.

## Requisitos base

- Local-first; não depender de rede para editar, listar, buscar e persistir notas.
- Markdown armazenado como fonte canônica; não descartar elementos não suportados ao alternar Visual/Markdown.
- SQLite no diretório de dados da aplicação; migrations versionadas, consultas parametrizadas, integridade referencial e tratamento de erro. Autosave com debounce e flush antes de trocar de nota.
- Não sobrescrever dados do usuário, modificar o esquema existente, migrar banco ou alterar o identificador Tauri durante o redesign.
- Capabilities e CSP com menor privilégio; não expor shell, sistema de arquivos arbitrário, scripts presentes em notas nem credenciais.
- Google Drive, autenticação Google, sincronização, notas criptografadas e macOS continuam fora desta entrega visual. A interface existente de backup local deve ser preservada. Não prometer segurança de um cofre de senhas.

## Distribuição

| SO | Principal | Complementar |
|---|---|---|
| Windows x64 | NSIS .exe | .msi |
| Linux x86_64 | .AppImage | .deb |

Use os arquivos existentes em `assets/tauri-icons/` apenas se o ícone atual ainda for o antigo. Copie para a pasta de ícones efetiva do projeto sem sobrescrever outros recursos não relacionados; confira os caminhos em bundle.icon. Não incluir ICNS ou jobs macOS.

Para build, siga os scripts do projeto (por exemplo `pnpm tauri build` se disponível), com WebView2 no Windows e WebKitGTK no Linux conforme requisitos do ambiente. CI deve produzir artefatos nas plataformas correspondentes e reportar falhas, sem alegar validações não executadas. Não publicar releases nem alterar versões sem solicitação.

## Arquitetura local-first sugerida para projeto novo

```text
src/
  components/
  features/
    projects/
    notes/
    editor/
    settings/
  hooks/
  services/
  repositories/
  stores/
  themes/
  types/
src-tauri/
  src/
  migrations/
  capabilities/
  icons/
  Cargo.toml
  tauri.conf.json
tests/
```

O v3 é um pacote de design e documentação, não contém scaffolding compilável nem binários da aplicação.
