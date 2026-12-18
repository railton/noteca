# Distribuição

## Builds em container a partir do Linux

Na raiz do projeto, use Docker Engine com acesso ao daemon, BuildKit e Buildx recente, com suporte a contextos entre alvos Bake. O ambiente de compilação é linux/amd64. O primeiro build precisa de rede para baixar as imagens, os pacotes e as ferramentas do Tauri. Não requer modo privilegiado ou montagem FUSE durante a compilação.

| Comando | Resultado |
| --- | --- |
| `./scripts/test-appimage.sh` | Gera apenas AppImage em `build/linux/`, confere o SHA-256 e verifica a permissão de execução |
| `./scripts/docker-build.sh` | Compila e exporta Linux antes de iniciar Windows. Tenta ambos e retorna erro se qualquer um falhar |
| `./scripts/docker-build-linux.sh` | AppImage, DEB e RPM em `build/linux/` |
| `./scripts/docker-build-windows.sh` | Instalador NSIS com bootstrapper do WebView2 em `build/windows/` |
| `./scripts/test-appimage.sh --from-linux` | Confere o AppImage do último build Linux completo |
| `./scripts/docker-build.sh check` | SQLite, lint, Prettier, Vitest, build web com tipos, rustfmt, Clippy, Cargo Test e Playwright. Relatórios em `artifacts/check/test-results/`, exportados também quando o Playwright falha |
| `./scripts/docker-build.sh --print` | Inspeciona o plano de build sem compilar |
| `sh tests/build-scripts.sh` | Testa scripts e integridade com arquivos temporários, usando Node, Python 3 e Buildx no host |

O comando anterior `docker buildx bake` continua gerando Linux. Use Bake ou os scripts para fornecer o contexto compartilhado `noteca-base`. O Dockerfile da raiz prepara as ferramentas. Os Dockerfiles de plataforma geram os pacotes. O exportador local do Buildx grava os resultados como o usuário que executou o comando. Os dados da aplicação, a pasta .git e os binários de teste ficam fora do contexto.

Com `CI` definido (GitHub Actions, ou `CI=true ./scripts/docker-build.sh check`), o Playwright repete uma vez o teste que falhar e guarda rastro (`trace.zip`, aberto com `pnpm exec playwright show-trace`), captura e contexto de cada tentativa que falhou. Um teste aprovado na repetição aparece como `flaky` e não reprova o job. Sem `CI`, nada é repetido nem gravado. No container, a etapa do E2E sempre conclui para exportar os relatórios; o script lê `e2e-exit-code` e retorna erro se o Playwright falhou. Na CI, os relatórios ficam nos artefatos `telas-Linux` e `telas-Windows`, enviados mesmo quando o job falha.

Cada saída de distribuição inclui `SHA256SUMS`. Para conferir, execute `sha256sum -c SHA256SUMS` dentro da respectiva pasta. Os hashes verificam integridade e não constituem assinatura digital. Pacotes com o mesmo nome são substituídos em novos builds. Arquivos de outras versões podem permanecer na pasta. O script de teste usa o nome registrado no manifesto do build atual.

Mantenha a versão alinhada em package.json, src-tauri/tauri.conf.json e src-tauri/Cargo.toml. Quando faltarem lockfiles, revise as cópias exportadas em `locks/` e versione pnpm-lock.yaml e src-tauri/Cargo.lock. Os caches de compilação são separados por plataforma. A opção `--no-cache` refaz as camadas, mas os diretórios de cache do BuildKit podem ser reutilizados. Se uma plataforma falhar, o pacote da outra fica disponível. Repita apenas o script da plataforma que falhou. O comando direto `docker buildx bake all` agrupa os alvos e pode cancelar ambos em caso de falha.

### Windows

A [compilação cruzada do Tauri](https://v2.tauri.app/distribute/windows-installer/) usa LLVM, NSIS e [cargo-xwin](https://github.com/rust-cross/cargo-xwin) para o alvo x86_64-pc-windows-msvc. O cargo-xwin baixa o SDK e CRT da Microsoft e informa que o uso implica aceitação dos [termos da Microsoft](https://go.microsoft.com/fwlink/?LinkId=2086102). Use apenas o alvo Linux se não quiser executar essa etapa. Valide o instalador em Windows antes de distribuí-lo.

O NSIS do Debian 12 precisa do cabeçalho Win/RestartManager.nsh para o modelo de instalador do Tauri. O estágio nsis-headers traz esse arquivo do pacote nsis-common do Debian 13. Antes da compilação cruzada, o container testa a inclusão e a expansão da macro em um instalador temporário. Para diagnosticar o empacotamento, execute `./scripts/docker-build-windows.sh --progress=plain`.

## Compilação nativa

Execute na raiz após instalar as dependências. O Tauri compila o frontend e o executável. Os pacotes aparecem em `src-tauri/target/release/bundle/`.

- Linux x86_64 com WebKitGTK 4.1 — `pnpm tauri build --bundles deb,rpm` para DEB e RPM e `sh scripts/pack-thin-appimage.sh src-tauri/target/release/noteca <saida.AppImage>` para o AppImage fino. Para Flatpak, consulte `flatpak/README.md`. Use uma base compatível com a glibc mais antiga suportada. O AppImage não embute WebKitGTK/GTK: o script `AppRun` verifica bibliotecas ausentes via `ldd` antes de iniciar e orienta a instalação na distro (via diálogo gráfico e terminal). Para AppImage, habilite execução do arquivo e instale FUSE 2 quando necessário. Os pacotes DEB e RPM declaram `webkit2gtk-4.1` e `gtk3` como dependências do sistema.
- Windows x64 com MSVC — `pnpm tauri build --bundles nsis,msi`. Habilite o recurso VBSCRIPT para WiX se necessário. O instalador usa `embedBootstrapper` (~1,8 MiB): aproveita o WebView2 já presente no Windows 10/11 e só baixa o runtime na instalação se estiver ausente; depois de instalado, o aplicativo funciona offline. Para ambientes sem rede na instalação, gere um pacote específico com `--config '{"bundle":{"windows":{"webviewInstallMode":{"type":"offlineInstaller"}}}}'`. Os pacotes não estão assinados.

A CI confere a extração do AppImage e publica o EXE cruzado como artefato separado cross-NSIS. A release usa os instaladores Linux e os pacotes NSIS e MSI do runner Windows nativo. O job exige cinco pacotes e três assinaturas e publica também SHA256SUMS e latest.json. Somente o envio de uma tag `vX.Y.Z` correspondente à versão do projeto dispara a publicação com notas geradas pelo GitHub. Push de branch executa apenas a validação.

Para iniciar uma versão, execute `python3 scripts/version.py X.Y.Z` na raiz do projeto. O comando valida as versões atuais antes de modificar package.json, tauri.conf.json, Cargo.toml e Cargo.lock. Execute `python3 scripts/version.py` sem argumentos para conferir a consistência. Ao subir a versão, o script lista no terminal as linhas dos `.md` que citam outras versões do app ou do kit visual, ou títulos "em preparação". **Antes de toda release, revise tudo** (README, CONTRIBUTING, AGENTS, `docs/`, `flatpak/` e o metainfo) e atualize ou remova qualquer versão antiga citada como atual: versão do app, do kit visual e da marca, de ferramentas e runtimes, tamanhos de pacote, capturas, exemplos de comando, links e pendências. A lista do script ajuda, mas não substitui a leitura. Acrescente a nova versão, com a data, ao topo do `CHANGELOG.md`. Registre as mudanças no Git e confirme a CI do commit antes de publicar a tag. Para gerar candidatos locais sem misturar versões, use `./scripts/docker-build.sh all --set linux.output=type=local,dest=build/linux/$(python3 scripts/version.py) --set windows.output=type=local,dest=build/windows/$(python3 scripts/version.py)`.

Antes de publicar, instale cada formato no sistema de destino com perfil de teste. Desconecte a rede, abra o aplicativo e crie dois projetos. Edite notas em ambos os modos, troque rapidamente de nota e reinicie. Confirme os dados, as larguras e o tema. Teste mover, buscar sem acento, exportar, importar, restaurar backup e rejeitar arquivo inválido. Confira os dois temas e navegação por teclado. Registre os resultados por formato. A geração de um instalador sozinha não comprova seu funcionamento.

## Histórico: medições de tamanho na versão 0.1.0

Registro da otimização de tamanho. Os tamanhos atuais dos pacotes estão na tabela de instalação do README.

### Antes da otimização (com WebView2 offline e WebKitGTK embutido)

- Instalador NSIS Windows: 302.564.566 bytes (~289 MiB), dos quais ~295 MB correspondiam ao instalador offline do WebView2 e ~11,2 MB ao executável sem otimização de release.
- AppImage Linux (Tauri/linuxdeploy): 101.464.568 bytes (~97 MiB), contendo 313,9 MiB descompactados de WebKitGTK, JavaScriptCore, GTK, ICU, vozes Flite e codecs de vídeo.
- DEB Linux: 5.958.164 bytes (~5,7 MiB), com binário `usr/bin/noteca` de 19,3 MB sem `strip`/LTO.

### Após a otimização (`[profile.release]`, `embedBootstrapper` e AppImage fino)

- Instalador NSIS Windows (`Noteca-0.1.0-x64-setup.exe`): **~4,71 MiB (4,8 MB, já incluindo `tauri-plugin-updater` + `rustls`; ~3,97 MiB sem updater)** — redução superior a 98%. Usa `[profile.release]` (`strip = true`, `lto = true`, `codegen-units = 1`, `opt-level = "s"`, `panic = "abort"`) e `webviewInstallMode: "embedBootstrapper"`.
- AppImage Linux (`Noteca-0.1.0-x86_64.AppImage`): **~4,3 MB com `tauri-plugin-updater` (~3,43 MiB sem updater)** — redução superior a 95%. Empacotado por `scripts/pack-thin-appimage.sh` com `type2-runtime` fixado (tag `20251108`, verificado por SHA-256) e SquashFS zstd, sem embutir WebKitGTK/GTK. O `AppRun` checa dependências com `ldd` antes de abrir o binário e informa em pt-BR o comando de instalação por distribuição caso falte alguma biblioteca.
- DEB Linux (`Noteca-0.1.0-amd64.deb`): **~3,9 MB com updater (~2,97 MiB sem updater)** — usa as bibliotecas do sistema (`libwebkit2gtk-4.1-0`, `libgtk-3-0`).
- RPM Linux (`Noteca-0.1.0-x86_64.rpm`): **~3,9 MB com updater (~2,98 MiB sem updater)** — usa as bibliotecas do sistema (`webkit2gtk4.1`, `gtk3`), cobrindo Fedora/openSUSE/RHEL.
- Flatpak (`flatpak/app.noteca.desktop.yml`): usa o runtime compartilhado `org.gnome.Platform` 47 sem permissão de rede (`--share=network` omitido).

## Assinatura do Auto-updater (`latest.json`)

- A chave pública minisign fica em `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`), enquanto a chave privada permanece fora do repositório (`keys/noteca.key` localmente e secret `TAURI_SIGNING_PRIVATE_KEY` no GitHub Actions).
- Builds locais e de PR mantêm `bundle.createUpdaterArtifacts: false` para não exigir a chave privada.
- Em builds de release com `TAURI_SIGNING_PRIVATE_KEY` configurado, o workflow `.github/workflows/desktop.yml` assina o AppImage fino (`.AppImage.sig`) e os instaladores NSIS (`.exe.sig`) e MSI (`.msi.sig`), executa `scripts/generate-latest-json.py` e anexa `latest.json` à release no GitHub.
- O `latest.json` traz uma entrada por instalador do Windows: `windows-x86_64-msi` (MSI) e `windows-x86_64-nsis` (`.exe`), além de `windows-x86_64`, que aponta para o `.exe`. O empacotador do Tauri grava no executável de cada pacote o tipo de instalação (`__TAURI_BUNDLE_TYPE_VAR_MSI` ou `_NSS`), e o `tauri-plugin-updater` procura primeiro `windows-x86_64-<tipo>` e só depois a chave sem tipo. Assim, uma instalação pelo MSI (por máquina, em `Program Files`) é atualizada pelo MSI, com `msiexec /passive` e pedido de elevação, e uma instalação pelo `.exe` (por usuário) é atualizada pelo `.exe`. Até a 0.2.0 só existia a chave sem tipo: quem instalou pelo MSI recebia o `.exe`, que instalava uma segunda cópia por usuário ou falhava.
- No Linux só o AppImage se atualiza pelo aplicativo (`linux-x86_64`). DEB e RPM mostram o link para a página de releases.

## Registro de diagnóstico

A Noteca grava um registro local (`tauri-plugin-log`) em `logs/noteca.log`, dentro da pasta de dados: `%LOCALAPPDATA%\app.noteca.desktop\logs` no Windows e `~/.local/share/app.noteca.desktop/logs` no Linux. O botão **Configurações → Abrir pasta de dados** leva até lá. Cada arquivo gira ao passar de 1 MB, e ficam no máximo três. O registro contém:

- a abertura do app, com versão, sistema e tipo de pacote (`msi`, `nsis`, `appimage`, `deb`, `rpm`);
- as etapas do atualizador: verificação, versão e endereço baixado, fim do download e as falhas. Durante uma instalação entram também as mensagens de depuração do plugin, com o manifesto recebido e o caminho e os argumentos do instalador; nas verificações comuns elas ficam de fora, porque repetem o manifesto inteiro;
- as operações que falharam, só com o nome da operação e o erro técnico, e falhas internas (pânicos) com o local no código.

Nunca entram títulos, conteúdo de notas, nomes de projetos ou valores lidos de backups: dos erros de JSON saem só a categoria e a posição, e das falhas internas só mensagens fixas do código. A pasta do usuário nos caminhos é trocada por `%USERPROFILE%` no Windows (inclusive o formato curto `NOME~1` da pasta temporária e as barras duplicadas das mensagens do plugin) e por `~` no Linux, para o arquivo não levar o nome de usuário. O registro não sai do computador; para suporte, o usuário envia o arquivo se quiser.

## Verificação de instalação no Windows

Em pushes e execuções manuais, o job Windows executa `scripts/test-windows-install.ps1` na VM descartável do GitHub depois da coleta. O teste instala o NSIS e depois o MSI, abre a janela, solicita fechamento normal, confere no `noteca.log` a linha de abertura com o tipo de pacote (`nsis` ou `msi`, o que define o instalador usado pelo atualizador), desinstala e verifica a remoção do executável em cada ciclo. No runner hospedado, o teste consulta o diretório registrado pelo MSI, que pode reutilizar o caminho da instalação NSIS anterior. Antes de desinstalar o MSI, o teste cria um perfil de demonstração com `scripts/seed-preview-data.py`, abre a Noteca nos temas claro e escuro e captura a janela e as Configurações renderizadas pelo WebView2, salvando cada imagem também como captura da tela inteira. As imagens ficam no artefato `capturas-app-Windows`. Uma falha nas capturas gera apenas um aviso no job e não reprova o teste de instalação. O semeador recusa bancos existentes e só deve ser usado em perfis descartáveis. A inspeção manual deve cobrir também atalhos, abertura após reiniciar, impressão, dicionários e preservação das notas.

A assinatura de atualização Tauri protege a entrega ao atualizador. Para Authenticode, avaliar um certificado de assinatura de código ou serviço gerenciado, com acesso restrito à publicação. Assinar o executável e os instaladores antes de produzir as assinaturas de atualização e os hashes. Verificar a cadeia de confiança e o carimbo de tempo em Windows com [SignTool](https://learn.microsoft.com/en-us/windows/win32/seccrypto/signtool) e seguir a [configuração oficial do Tauri](https://v2.tauri.app/distribute/sign/windows/). Os pacotes publicados ainda não usam Authenticode.
