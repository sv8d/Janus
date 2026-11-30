use std::sync::OnceLock;

use regex::Regex;

static PATTERNS: OnceLock<Vec<Regex>> = OnceLock::new();

fn patterns() -> &'static Vec<Regex> {
    PATTERNS.get_or_init(|| {
        const RAW: &[&str] = &[
            r"(?i)-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----",
            r"(?i)\b(?:password|passwd|pwd)\s*[:=]\s*\S{4,}",
            r"(?i)\b(?:api[_-]?key|secret[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret)\s*[:=]\s*\S{8,}",
            r"\bsk-[A-Za-z0-9_-]{20,}\b",
            r"\bgh[pousr]_[A-Za-z0-9]{20,}\b",
            r"\bAKIA[0-9A-Z]{16}\b",
            r"(?i)\bbearer\s+[A-Za-z0-9._~-]{20,}",
            r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b",
            r"(?i)\b(?:credit[_-]?card|card[_-]?number)\s*[:=]\s*\d{12,19}",
        ];
        RAW.iter()
            .filter_map(|pattern| match Regex::new(pattern) {
                Ok(regex) => Some(regex),
                Err(error) => {
                    tracing::warn!("invalid sensitive pattern {pattern}: {error}");
                    None
                }
            })
            .collect()
    })
}

/// Heuristic only — false positives and false negatives are expected.
pub fn contains_sensitive(text: &str) -> bool {
    if text.len() > 200_000 {
        let head = &text[..20_000];
        return patterns().iter().any(|regex| regex.is_match(head));
    }
    patterns().iter().any(|regex| regex.is_match(text))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_common_secrets() {
        assert!(contains_sensitive("-----BEGIN OPENSSH PRIVATE KEY-----"));
        assert!(contains_sensitive("password=hunter2secret"));
        assert!(contains_sensitive("api_key: abcdefghijklmnop"));
        assert!(contains_sensitive("sk-abcdefghijklmnopqrstuvwxyz1234"));
        assert!(!contains_sensitive("const greeting = 'hello world';"));
    }
}
