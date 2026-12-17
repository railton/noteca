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
    Regex::new(r"\]\((images/[0-9a-f]{64}\.(?:png|jpg|webp|gif))(?:\s|\))").unwrap()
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
fn key(bytes: &[u8]) -> Result<String> {
    use std::fmt::Write;
    let mut hash = String::with_capacity(64);
    for byte in Sha256::digest(bytes) {
        write!(hash, "{byte:02x}").unwrap();
    }
    Ok(format!("images/{hash}.{}", kind(bytes)?))
}
fn path(root: &Path, name: &str) -> Result<PathBuf> {
    let (hash, ext) = name
        .strip_prefix("images/")
        .and_then(|s| s.split_once('.'))
        .ok_or(Error::Invalid)?;
    if hash.len() != 64
        || !hash.bytes().all(|c| c.is_ascii_hexdigit())
        || !matches!(ext, "png" | "jpg" | "gif" | "webp")
    {
        return Err(Error::Invalid);
    }
    let dir = root.join("images");
    if dir.symlink_metadata().is_ok_and(|m| !m.is_dir()) {
        return Err(Error::Invalid);
    }
    Ok(root.join(name))
}
pub fn read(root: &Path, name: &str) -> Result<Vec<u8>> {
    let path = path(root, name)?;
    let meta = path.symlink_metadata()?;
    if !meta.is_file() || meta.len() > LIMIT as u64 {
        return Err(Error::Invalid);
    }
    let data = fs::read(path)?;
    if key(&data)? != name {
        return Err(Error::Invalid);
    }
    Ok(data)
}
fn write(root: &Path, bytes: &[u8]) -> Result<String> {
    let name = key(bytes)?;
    let dest = path(root, &name)?;
    fs::create_dir_all(root.join("images"))?;
    if !dest.try_exists()? {
        let mut tmp = tempfile::NamedTempFile::new_in(root.join("images"))?;
        tmp.write_all(bytes)?;
        tmp.as_file().sync_all()?;
        if let Err(e) = tmp.persist_noclobber(dest) {
            if e.error.kind() != std::io::ErrorKind::AlreadyExists {
                return Err(Error::File(e.error));
            }
        } else {
            return Ok(name);
        }
    }
    read(root, &name)?;
    Ok(name)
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
        write(to, &read(from, name)?)?;
    }
    Ok(())
}
pub fn collect<'a>(root: &Path, refs: impl Iterator<Item = &'a str>) -> Result<Images> {
    refs.collect::<BTreeSet<_>>()
        .into_iter()
        .map(|name| Ok((name.to_owned(), STANDARD.encode(read(root, name)?))))
        .collect()
}
pub fn verify<'a>(images: &Images, refs: impl Iterator<Item = &'a str>) -> Result<()> {
    let keys = refs.collect::<BTreeSet<_>>();
    if keys.len() != images.len() {
        return Err(Error::Invalid);
    }
    for (name, data) in images {
        if !keys.contains(name.as_str()) || key(&decode(data)?)? != *name {
            return Err(Error::Invalid);
        }
    }
    Ok(())
}
pub fn restore(root: &Path, images: &Images) -> Result<()> {
    for data in images.values() {
        write(root, &decode(data)?)?;
    }
    Ok(())
}
