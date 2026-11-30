use std::path::Path;

use clipboard_rs::{common::RustImage, Clipboard, ClipboardContext, RustImageData};
use sha2::{Digest, Sha256};

use crate::models::Settings;

#[derive(Debug, Clone)]
pub enum Captured {
    Text { text: String },
    Files { paths: Vec<String> },
    Image {
        path: String,
        bytes: i64,
        width: u32,
        height: u32,
        /// Hash of the actual image bytes — never of the generated file path.
        hash: String,
    },
}

impl Captured {
    pub fn content(&self) -> String {
        match self {
            Captured::Text { text } => text.clone(),
            Captured::Files { paths } => serde_json::to_string(paths).unwrap_or_default(),
            Captured::Image { path, .. } => path.clone(),
        }
    }

    /// Stable identity used for deduplication.
    pub fn identity_hash(&self) -> String {
        match self {
            Captured::Image { hash, .. } => hash.clone(),
            other => hash_bytes(other.content().as_bytes()),
        }
    }

    /// Path of a freshly written image file, if this capture created one.
    pub fn saved_image_path(&self) -> Option<&str> {
        match self {
            Captured::Image { path, .. } => Some(path),
            _ => None,
        }
    }

    pub fn byte_size(&self) -> i64 {
        match self {
            Captured::Image { bytes, .. } => *bytes,
            other => other.content().len() as i64,
        }
    }

    pub fn preview(&self) -> String {
        match self {
            Captured::Text { text } => crate::db::repo::make_preview(text),
            Captured::Files { paths } => {
                let names: Vec<String> = paths
                    .iter()
                    .map(|p| Path::new(p).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| p.clone()))
                    .collect();
                let joined = names.join(", ");
                if joined.chars().count() > 180 {
                    format!("{}…", joined.chars().take(180).collect::<String>())
                } else {
                    joined
                }
            }
            Captured::Image { width, height, bytes, .. } => {
                format!("[Image] {width}×{height} · {bytes} bytes")
            }
        }
    }
}

pub fn hash_bytes(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

/// Reads the richest supported format. Unsupported or locked formats degrade gracefully.
pub fn capture(ctx: &ClipboardContext, settings: &Settings, images_dir: &Path) -> Option<Captured> {
    if let Ok(paths) = ctx.get_files() {
        let paths: Vec<String> = paths.into_iter().filter(|p| !p.trim().is_empty()).collect();
        if !paths.is_empty() {
            return Some(Captured::Files { paths });
        }
    }

    if settings.capture_images {
        if let Ok(image) = ctx.get_image() {
            if !image.is_empty() {
                return capture_image(image, settings, images_dir);
            }
        }
    }

    if let Ok(text) = ctx.get_text() {
        if !text.trim().is_empty() {
            return Some(Captured::Text { text });
        }
    }

    None
}

fn capture_image(image: RustImageData, settings: &Settings, images_dir: &Path) -> Option<Captured> {
    let (width, height) = image.get_size();
    let filename = format!("{}.png", uuid::Uuid::new_v4().simple());
    let path = images_dir.join(filename);
    image.save_to_path(path.to_string_lossy().as_ref()).ok()?;
    let byte_len = std::fs::metadata(&path).map(|m| m.len() as i64).unwrap_or(0);
    let max = settings.max_image_size_mb * 1024 * 1024;
    if settings.max_image_size_mb > 0 && byte_len > max {
        tracing::debug!("skipping oversized clipboard image ({byte_len} bytes)");
        let _ = std::fs::remove_file(&path);
        return None;
    }
    let image_bytes = std::fs::read(&path).unwrap_or_default();
    Some(Captured::Image {
        path: path.to_string_lossy().into_owned(),
        bytes: byte_len,
        width,
        height,
        hash: hash_bytes(&image_bytes),
    })
}

/// Returns (content_type, optional language).
pub fn classify_text(text: &str) -> (&'static str, Option<String>) {
    let trimmed = text.trim();
    let lowercase = trimmed.to_ascii_lowercase();

    if lowercase.starts_with("http://")
        || lowercase.starts_with("https://")
        || lowercase.starts_with("www.")
    {
        return ("link", None);
    }

    if looks_like_code(trimmed) {
        return ("code", detect_language(trimmed));
    }

    ("text", None)
}

fn looks_like_code(text: &str) -> bool {
    if text.lines().count() > 1
        && text.chars().any(|c| matches!(c, '{' | '}' | ';' | '=' | '(' | ')'))
    {
        return true;
    }
    let lower = text.to_ascii_lowercase();
    const MARKERS: &[&str] = &[
        "fn main", "fn ", "let mut", "pub struct", "impl ", "use std::", "const ", "import ",
        "export ", "function ", "=>", "def ", "class ", "print(", "select ", "insert into ",
        "create table", "#include", "package ", "public class", "git ", "npm ", "cargo ",
        "docker ", "kubectl ", "sudo ", "powershell ", "cd ", "ls -", "curl ",
    ];
    MARKERS.iter().any(|marker| lower.contains(marker))
}

pub fn detect_language(text: &str) -> Option<String> {
    let lower = text.to_ascii_lowercase();
    let language = if lower.contains("fn main") || lower.contains("let mut") || lower.contains("use std::") {
        "rust"
    } else if lower.contains("def ") || lower.contains("print(") && !lower.contains("console.") {
        "python"
    } else if lower.contains("interface ") || lower.contains("export ") || lower.contains("=>") {
        "typescript"
    } else if lower.contains("const ") || lower.contains("function ") || lower.contains("console.log") {
        "javascript"
    } else if lower.contains("select ") || lower.contains("insert into ") || lower.contains("create table") {
        "sql"
    } else if lower.contains("#include") || lower.contains("std::cout") {
        "cpp"
    } else if lower.contains("public class") || lower.contains("system.out.print") {
        "java"
    } else if trimmed_starts_json(text) {
        "json"
    } else if lower.contains("<html") || lower.contains("<div") {
        "html"
    } else if lower.contains("git ") || lower.contains("npm ") || lower.contains("cargo ")
        || lower.contains("sudo ") || lower.contains("docker ") || lower.contains("cd ")
    {
        "bash"
    } else {
        return None;
    };
    Some(language.to_string())
}

fn trimmed_starts_json(text: &str) -> bool {
    let trimmed = text.trim_start();
    trimmed.starts_with('{') || trimmed.starts_with('[')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_links_and_code() {
        assert_eq!(classify_text("https://example.com/a"), ("link", None));
        assert_eq!(classify_text("hello world"), ("text", None));
        let (kind, language) = classify_text("fn main() {\n    println!(\"hi\");\n}");
        assert_eq!(kind, "code");
        assert_eq!(language.as_deref(), Some("rust"));
        let (kind, _) = classify_text("git status --short");
        assert_eq!(kind, "code");
    }
}

