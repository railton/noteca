//! Registro local de diagnóstico.
//!
//! Grava em `<pasta de dados>/logs/noteca.log`, que fica em `%LOCALAPPDATA%\app.noteca.desktop\logs` no
//! Windows e em `~/.local/share/app.noteca.desktop/logs` no Linux. O botão "Abrir pasta de dados" das
//! Configurações já leva até lá. Registra só eventos do app e do atualizador: nunca títulos, conteúdo de
//! notas ou valores lidos de backups. A pasta do usuário nos caminhos vira `%USERPROFILE%` (Windows) ou
//! `~` (Linux), para o arquivo não levar o nome de usuário quando for enviado ao suporte.

use crate::database::Error;
use log::{Level, LevelFilter, Metadata};
use regex::Regex;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    LazyLock,
};
use tauri::{plugin::TauriPlugin, Runtime};
use tauri_plugin_log::{RotationStrategy, Target, TargetKind, TimezoneStrategy};

/// Tamanho máximo de cada arquivo antes de girar. Com até três arquivos guardados, o registro ocupa no
/// máximo cerca de 3 MB.
const MAX_FILE_SIZE: u128 = 1_000_000;
const KEEP_FILES: usize = 3;

/// As mensagens de depuração do atualizador repetem o manifesto inteiro a cada verificação. Elas só
/// entram no registro durante uma instalação, quando mostram o caminho e os argumentos do instalador.
static UPDATE_DETAILS: AtomicBool = AtomicBool::new(false);

pub fn record_update_details() {
    UPDATE_DETAILS.store(true, Ordering::Relaxed);
}

/// Pasta de perfil do Windows em qualquer unidade, inclusive no formato curto (`NOME~1`) e com as barras
/// duplicadas das mensagens formatadas com `{:?}`.
static WINDOWS_PROFILE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r#"(?i)\b[a-z]:\\{1,2}(?:users|documents and settings)\\{1,2}[^\\"]+"#).unwrap()
});

static PROFILE: LazyLock<Option<Regex>> = LazyLock::new(|| {
    std::env::var("USERPROFILE")
        .ok()
        .and_then(|v| folder_pattern(&v))
});
static HOME: LazyLock<Option<Regex>> = LazyLock::new(|| {
    std::env::var("HOME")
        .ok()
        .filter(|v| v.starts_with('/'))
        .and_then(|v| folder_pattern(&v))
});

/// Expressão que encontra a pasta indicada, também com as barras duplicadas de `{:?}`, só quando ela
/// termina no limite de uma pasta (`/home/maria` não casa com `/home/mariana`).
fn folder_pattern(folder: &str) -> Option<Regex> {
    let folder = folder.trim_end_matches(['/', '\\']);
    if folder.len() <= 3 {
        return None;
    }
    let plain = regex::escape(folder);
    let doubled = regex::escape(&folder.replace('\\', "\\\\"));
    Regex::new(&format!(
        r#"(?i)(?:{doubled}|{plain})(?P<end>[\\/"'\s:,;)]|$)"#
    ))
    .ok()
}

/// Troca a pasta do usuário por `%USERPROFILE%` ou `~` em uma mensagem do registro.
fn redact(message: &str, profile: Option<&Regex>, home: Option<&Regex>) -> String {
    let mut text = message.to_owned();
    if let Some(profile) = profile {
        text = profile
            .replace_all(&text, "%USERPROFILE%${end}")
            .into_owned();
    }
    text = WINDOWS_PROFILE
        .replace_all(&text, "%USERPROFILE%")
        .into_owned();
    if let Some(home) = home {
        text = home.replace_all(&text, "~${end}").into_owned();
    }
    text
}

fn accept(metadata: &Metadata) -> bool {
    metadata.level() <= Level::Info
        || !metadata.target().starts_with("tauri_plugin_updater")
        || UPDATE_DETAILS.load(Ordering::Relaxed)
}

pub fn plugin<R: Runtime>() -> TauriPlugin<R> {
    let builder = tauri_plugin_log::Builder::new()
        .clear_targets()
        .target(Target::new(TargetKind::LogDir {
            file_name: Some("noteca".into()),
        }))
        .max_file_size(MAX_FILE_SIZE)
        .rotation_strategy(RotationStrategy::KeepSome(KEEP_FILES))
        // Fuso local também no nome dos arquivos girados; o formato abaixo substitui o deste método.
        .timezone_strategy(TimezoneStrategy::UseLocal)
        .format(|out, message, record| {
            let now = TimezoneStrategy::UseLocal.get_now();
            out.finish(format_args!(
                "[{:04}-{:02}-{:02}][{:02}:{:02}:{:02}][{}][{}] {}",
                now.year(),
                now.month() as u8,
                now.day(),
                now.hour(),
                now.minute(),
                now.second(),
                record.level(),
                record.target(),
                redact(&message.to_string(), PROFILE.as_ref(), HOME.as_ref())
            ))
        })
        .level(LevelFilter::Warn)
        .level_for("noteca", LevelFilter::Info)
        .level_for("tauri_plugin_updater", LevelFilter::Debug)
        .filter(accept);
    #[cfg(debug_assertions)]
    let builder = builder.target(Target::new(TargetKind::Stdout));
    builder.build()
}

/// Nome do tipo de pacote gravado no executável pelo empacotador (`msi`, `nsis`, `deb`...).
pub fn bundle_name() -> &'static str {
    use tauri::utils::{config::BundleType, platform::bundle_type};
    match bundle_type() {
        Some(BundleType::Msi) => "msi",
        Some(BundleType::Nsis) => "nsis",
        Some(BundleType::Deb) => "deb",
        Some(BundleType::Rpm) => "rpm",
        Some(BundleType::AppImage) => "appimage",
        Some(_) => "outro",
        None if std::env::var_os("APPIMAGE").is_some() => "appimage",
        None => "desconhecido",
    }
}

pub fn started(version: &str) {
    log::info!(
        "Noteca {version} iniciada (sistema {} {}, pacote {})",
        std::env::consts::OS,
        std::env::consts::ARCH,
        bundle_name()
    );
}

/// Detalhe técnico de um erro, sem dados do usuário. Os erros de JSON citam trechos do arquivo lido,
/// por isso deles só saem a categoria e a posição.
pub fn detail(error: &Error) -> String {
    match error {
        Error::Sql(e) => format!("banco: {e}"),
        Error::File(e) => format!("arquivo: {:?}: {e}", e.kind()),
        Error::Format(e) => format!(
            "formato: {:?} na linha {}, coluna {}",
            e.classify(),
            e.line(),
            e.column()
        ),
        Error::Invalid => "dados inválidos".to_owned(),
        Error::MissingImage => "imagem ausente".to_owned(),
    }
}

/// Registra pânicos antes de o processo abortar (`panic = "abort"` no perfil de release). Só a mensagem
/// fixa do código é gravada: mensagens formatadas podem conter valores e ficam de fora.
pub fn install_panic_hook() {
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let location = info
            .location()
            .map(|l| format!("{}:{}", l.file(), l.line()))
            .unwrap_or_else(|| "local desconhecido".to_owned());
        let message = info
            .payload()
            .downcast_ref::<&'static str>()
            .copied()
            .unwrap_or("mensagem omitida");
        log::error!("Falha interna em {location}: {message}");
        log::logger().flush();
        previous(info);
    }));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn json_detail_omits_file_contents() {
        let error: Error = serde_json::from_str::<Vec<u32>>("[\"segredo\"]")
            .unwrap_err()
            .into();
        let text = detail(&error);
        assert!(text.starts_with("formato: Data na linha 1"), "{text}");
        assert!(!text.contains("segredo"), "{text}");
    }

    #[test]
    fn updater_debug_only_while_installing() {
        let debug = Metadata::builder()
            .level(Level::Debug)
            .target("tauri_plugin_updater::updater")
            .build();
        let info = Metadata::builder()
            .level(Level::Info)
            .target("tauri_plugin_updater::updater")
            .build();
        assert!(accept(&info));
        assert!(!accept(&debug));
        record_update_details();
        assert!(accept(&debug));
        UPDATE_DETAILS.store(false, Ordering::Relaxed);
    }

    #[test]
    fn redacts_the_user_folder() {
        let profile = folder_pattern(r"C:\Users\Maria Souza");
        let profile = profile.as_ref();
        assert_eq!(
            redact(
                r#"Executing updater "C:\\Users\\Maria Souza\\AppData\\Local\\Temp\\x.msi" with parameters"#,
                profile,
                None
            ),
            r#"Executing updater "%USERPROFILE%\\AppData\\Local\\Temp\\x.msi" with parameters"#
        );
        assert_eq!(
            redact(r"C:\Users\Maria Souza\AppData\x.exe", profile, None),
            r"%USERPROFILE%\AppData\x.exe"
        );
        // Formato curto devolvido pela pasta temporária.
        assert_eq!(
            redact(r"c:\users\MARIAS~1\AppData\Local\Temp", profile, None),
            r"%USERPROFILE%\AppData\Local\Temp"
        );
        // Perfil fora de C:\Users.
        let other = folder_pattern(r"D:\Perfis\maria\");
        assert_eq!(
            redact(
                r"D:\Perfis\maria\Temp e D:\Perfis\mariana",
                other.as_ref(),
                None
            ),
            r"%USERPROFILE%\Temp e D:\Perfis\mariana"
        );
        let home = folder_pattern("/home/maria");
        assert_eq!(
            redact(
                "/home/maria/.local/share/x, /home/maria e /home/mariana",
                None,
                home.as_ref()
            ),
            "~/.local/share/x, ~ e /home/mariana"
        );
        assert_eq!(redact("sem caminho", profile, home.as_ref()), "sem caminho");
    }

    #[test]
    fn ignores_too_short_folders() {
        assert!(folder_pattern("/").is_none());
        assert!(folder_pattern(r"C:\").is_none());
    }

    #[test]
    fn detail_describes_other_errors() {
        assert_eq!(detail(&Error::Invalid), "dados inválidos");
        assert_eq!(detail(&Error::MissingImage), "imagem ausente");
        let io: Error = std::io::Error::from(std::io::ErrorKind::PermissionDenied).into();
        assert!(detail(&io).starts_with("arquivo: PermissionDenied"));
    }
}
