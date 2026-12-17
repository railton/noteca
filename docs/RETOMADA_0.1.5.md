# Retomada da Noteca 0.1.5

Atualizado em 17/12/2026. Branch `release/0.1.5`. A última versão pública é a 0.1.4. A candidata 0.1.5 permanece local. Antes de retomar, confira `git status -sb`, `git log -3 --oneline`, `AGENTS.md` e `docs/IMPLEMENTATION_PLAN.md`.

## Implementado

- A primeira etapa até `cda2812` inclui arraste de notas, seleção múltipla, desfazer em lote, posição da janela e imagens fora do Markdown.
- O complemento inclui desfazer pelo menu individual, ampliação de imagens, indicação de processamento e aviso de arquivos indisponíveis. Armazenamento e verificação de imagens ficam nas configurações. Backup parcial exige uma escolha explícita, inclui relatório e sinaliza as referências indisponíveis na restauração.
- Cada nota usa UUID. Imagens ficam em `images/` junto ao SQLite. Nomes curtos têm arquivo irmão `.sha256`. Ao exportar, mantenha a pasta completa. A exclusão definitiva da nota, da lixeira ou do projeto remove somente as imagens verificadas que perderam a última referência. A lixeira, versões e rascunhos contam como uso. Falhas de limpeza podem deixar arquivos sem uso.
- O arraste de arquivos em ambos os editores aceita lotes. O Linux precisou de evento nativo no Tauri porque o WebKitGTK entregava texto `file://`. Mantenha `src-tauri/tauri.linux.conf.json` no contexto Docker. O Windows usa o arraste HTML. Veja `src-tauri/src/drops.rs`, `src/features/editor/drop.ts` e o teste GTK descrito em `CONTRIBUTING.md`.

## Retomada e publicação

1. Conferir as verificações locais e os artefatos em `build/{linux,windows}/0.1.5/`. Os arquivos gerados ficam fora do Git. Repetir com `./scripts/docker-build.sh check` e `./scripts/docker-build.sh all`. Verificar `sha256sum -c SHA256SUMS` em cada pasta de saída.
2. Testar o AppImage em sessão Wayland e gerenciador de arquivos do usuário. Validar no Windows nativo o arraste de múltiplas imagens, colagem, desfazer, reinício e instalação. O EXE NSIS cruzado não foi executado no Windows. O MSI requer o runner Windows.
3. Antes da publicação, testar atualização a partir da 0.1.4 com cópia descartável de dados, exportação/importação com a pasta de imagens e restauração de backups completos e parciais pelos diálogos nativos. Conferir a preservação de versões antigas.
4. Após autorização de publicação, sincronizar a branch, validar GitHub Actions nos dois sistemas, conferir assinaturas, manifesto de atualização e artefatos antes de publicar a tag e o release. Nenhum envio remoto foi feito nesta etapa.

## Resultado da validação local

- Docker Buildx concluiu a verificação e o empacotamento. Foram aprovados 83 testes Vitest, 17 Cargo e 28 Playwright, além de lint, tipagem, formatação, Clippy e build. Os scripts de distribuição e a versão também foram conferidos. O estágio base reutilizou as dependências em cache de `tmp/nt013-deps` com o mesmo lockfile.
- AppImage, DEB e RPM em `build/linux/0.1.5/` e NSIS sem assinatura em `build/windows/0.1.5/`. As quatro somas SHA-256 conferem. O AppImage depende do WebKitGTK 4.1 do sistema.
- O ensaio no AppImage sem rede em Xvfb confirmou quatro referências a um mesmo arquivo em dois arrastes. A colagem real persistiu após 20 trocas e reinício. Outra execução confirmou a preservação da imagem ao fechar logo após colar.
- A suíte de interface revelou um aviso de desfazer obsoleto depois de restaurar uma nota. A correção passou na suíte completa. O travamento intermitente não foi reproduzido em 100 trocas com tabela e 20 imagens. Recolher um caso reproduzível se voltar a ocorrer, sem incluir conteúdo privado nos logs.
