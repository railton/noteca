# Empacotamento Flatpak — Noteca

O manifesto [app.noteca.desktop.yml](app.noteca.desktop.yml) usa o runtime `org.gnome.Platform` 47 (que já fornece WebKitGTK 4.1 e GTK 3 compartilhados pelo sistema), mantendo o pacote do aplicativo enxuto (o binário tem cerca de 11 MiB descompactado, sem WebKitGTK ou GTK embutidos) e sem permissão de rede (`--share=network` omitido por padrão no MVP offline).

## Como gerar localmente

1. Compile o binário release Linux (`src-tauri/target/release/noteca`) com `pnpm tauri build --no-bundle` (ou extraia `usr/bin/noteca` do `.deb`/`.AppImage`).
2. Instale o runtime e o SDK do GNOME:
   ```sh
   flatpak install flathub org.gnome.Platform//47 org.gnome.Sdk//47
   ```
3. Compile e instale para o usuário atual:
   ```sh
   flatpak-builder --user --install --force-clean build/flatpak-build flatpak/app.noteca.desktop.yml
   ```
4. Opcionalmente gere um bundle `.flatpak` portátil:
   ```sh
   flatpak-builder --repo=build/flatpak-repo --force-clean build/flatpak-build flatpak/app.noteca.desktop.yml
   flatpak build-bundle build/flatpak-repo "build/linux/Noteca-$(python3 scripts/version.py)-x86_64.flatpak" app.noteca.desktop
   ```
