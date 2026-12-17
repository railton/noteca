use crate::database::{Error, Result};
use base64::{engine::general_purpose::STANDARD, Engine};
use regex::Regex;
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::LazyLock,
};

pub type Images = BTreeMap<String, String>;
const LIMIT: usize = 10 * 1024 * 1024;
static LINKS: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"\]\((images/(?:[0-9a-f]{64}|img-(?:[0-9a-f]{8}){1,8})\.(?:png|jpg|webp|gif))(?:\s|\))",
    )
    .unwrap()
});

pub fn links(text: &str) -> impl Iterator<Item = &str> {
    LINKS
        .captures_iter(text)
        .map(|c| c.get(1).unwrap().as_str())
}

fn kind(bytes: &[u8]) -> Result<&'static str> {
    if bytes.len() > LIMIT {
        return Err(Error::Invalid);
    }
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Ok("png")
    } else if bytes.starts_with(&[255, 216, 255]) {
        Ok("jpg")
    } else if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        Ok("gif")
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        Ok("webp")
    } else {
        Err(Error::Invalid)
    }
}
pub fn digest(bytes: &[u8]) -> String {
    use std::fmt::Write;
    let mut hash = String::with_capacity(64);
    for byte in Sha256::digest(bytes) {
        write!(hash, "{byte:02x}").unwrap();
    }
    hash
}
fn prefix(name: &str) -> Result<(&str, &str)> {
    let (file, ext) = name
        .strip_prefix("images/")
        .and_then(|s| s.split_once('.'))
        .ok_or(Error::Invalid)?;
    let hash = file.strip_prefix("img-").unwrap_or(file);
    if !(8..=64).contains(&hash.len())
        || hash.len() % 8 != 0
        || (!file.starts_with("img-") && hash.len() != 64)
        || !hash.bytes().all(|c| c.is_ascii_hexdigit())
        || !matches!(ext, "png" | "jpg" | "gif" | "webp")
    {
        return Err(Error::Invalid);
    }
    Ok((hash, ext))
}
pub fn managed(name: &str) -> bool {
    prefix(name).is_ok()
}
fn path(root: &Path, name: &str) -> Result<PathBuf> {
    prefix(name)?;
    let dir = root.join("images");
    if dir.symlink_metadata().is_ok_and(|m| !m.is_dir()) {
        return Err(Error::Invalid);
    }
    Ok(root.join(name))
}
fn checked(name: &str, bytes: &[u8]) -> Result<String> {
    let (short, ext) = prefix(name)?;
    let hash = digest(bytes);
    if !hash.starts_with(short) || kind(bytes)? != ext {
        return Err(Error::Invalid);
    }
    Ok(hash)
}
fn regular(file: &Path, max: usize) -> Result<Vec<u8>> {
    let meta = file.symlink_metadata()?;
    if !meta.is_file() || meta.len() > max as u64 {
        return Err(Error::Invalid);
    }
    Ok(fs::read(file)?)
}
pub fn read(root: &Path, name: &str) -> Result<Vec<u8>> {
    let file = path(root, name)?;
    let data = regular(&file, LIMIT)?;
    let hash = checked(name, &data)?;
    if name.starts_with("images/img-")
        && regular(&root.join(format!("{name}.sha256")), 64)? != hash.as_bytes()
    {
        return Err(Error::Invalid);
    }
    Ok(data)
}
pub fn remove_owned(root: &Path, name: &str) -> Result<()> {
    // Only delete verified application assets, never external or substituted files.
    read(root, name)?;
    fs::remove_file(path(root, name)?)?;
    if name.starts_with("images/img-") {
        fs::remove_file(root.join(format!("{name}.sha256")))?;
    }
    Ok(())
}
// Concurrent writers may only publish identical bytes at the same path.
fn publish(dest: &Path, bytes: &[u8]) -> Result<()> {
    if !dest.try_exists()? {
        let mut tmp = tempfile::NamedTempFile::new_in(dest.parent().ok_or(Error::Invalid)?)?;
        tmp.write_all(bytes)?;
        tmp.as_file().sync_all()?;
        if let Err(e) = tmp.persist_noclobber(dest) {
            if e.error.kind() != std::io::ErrorKind::AlreadyExists {
                return Err(Error::File(e.error));
            }
        } else {
            return Ok(());
        }
    }
    if regular(dest, bytes.len())? != bytes {
        return Err(Error::Invalid);
    }
    Ok(())
}
fn write_named(root: &Path, name: &str, data: &[u8]) -> Result<()> {
    let hash = checked(name, data)?;
    let dest = path(root, name)?;
    fs::create_dir_all(root.join("images"))?;
    if name.starts_with("images/img-") {
        if dest.try_exists()? && regular(&dest, data.len())? != data {
            return Err(Error::Invalid);
        }
        publish(&root.join(format!("{name}.sha256")), hash.as_bytes())?;
    }
    publish(&dest, data)
}
fn write(root: &Path, bytes: &[u8]) -> Result<String> {
    let ext = kind(bytes)?;
    let hash = digest(bytes);
    for len in (8..=64).step_by(8) {
        let name = format!("images/img-{}.{ext}", &hash[..len]);
        match write_named(root, &name, bytes) {
            Ok(()) => return Ok(name),
            Err(Error::Invalid) => continue,
            Err(e) => return Err(e),
        }
    }
    Err(Error::Invalid)
}
fn decode(value: &str) -> Result<Vec<u8>> {
    if value.len() > LIMIT.div_ceil(3) * 4 {
        return Err(Error::Invalid);
    }
    STANDARD.decode(value).map_err(|_| Error::Invalid)
}
pub fn store(root: &Path, url: &str) -> Result<String> {
    let (mime, payload) = url.split_once(";base64,").ok_or(Error::Invalid)?;
    let bytes = decode(payload)?;
    if mime != format!("data:{}", mime_type(&bytes)?)
        && !(mime == "data:image/jpg" && kind(&bytes)? == "jpg")
    {
        return Err(Error::Invalid);
    }
    write(root, &bytes)
}
pub fn mime_type(bytes: &[u8]) -> Result<&'static str> {
    Ok(match kind(bytes)? {
        "png" => "image/png",
        "jpg" => "image/jpeg",
        "gif" => "image/gif",
        _ => "image/webp",
    })
}
pub fn copy(text: &str, from: &Path, to: &Path) -> Result<()> {
    for name in links(text).collect::<BTreeSet<_>>() {
        write_named(to, name, &read(from, name)?)?;
    }
    Ok(())
}
pub fn encoded(data: &[u8]) -> String {
    STANDARD.encode(data)
}
pub fn verify<'a>(
    images: &Images,
    hashes: &Images,
    missing: &BTreeSet<String>,
    refs: impl Iterator<Item = &'a str>,
) -> Result<()> {
    let keys = refs.collect::<BTreeSet<_>>();
    if keys.len() != images.len() + missing.len()
        || !missing
            .iter()
            .all(|n| keys.contains(n.as_str()) && !images.contains_key(n))
        || hashes.len()
            != images
                .keys()
                .filter(|n| n.starts_with("images/img-"))
                .count()
    {
        return Err(Error::Invalid);
    }
    for (name, data) in images {
        let hash = checked(name, &decode(data)?)?;
        if !keys.contains(name.as_str())
            || (name.starts_with("images/img-") && hashes.get(name) != Some(&hash))
        {
            return Err(Error::Invalid);
        }
    }
    Ok(())
}
pub fn restore(root: &Path, images: &Images) -> Result<()> {
    for (name, data) in images {
        write_named(root, name, &decode(data)?)?;
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn collisions_and_legacy() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let root = dir.path();
        let bytes = b"GIF89a123";
        let hash = digest(bytes);
        let old = format!("images/{hash}.gif");
        write_named(root, &old, bytes)?;
        assert_eq!(read(root, &old)?, bytes);
        let first = format!("images/img-{}.gif", &hash[..8]);
        fs::write(root.join(&first), b"outro")?;
        let second = write(root, bytes)?;
        assert_eq!(second, format!("images/img-{}.gif", &hash[..16]));
        assert_eq!(fs::read(root.join(first))?, b"outro");
        assert_eq!(read(root, &second)?, bytes);
        fs::write(root.join(format!("{second}.sha256")), b"wrong")?;
        assert!(read(root, &second).is_err());
        Ok(())
    }
}
