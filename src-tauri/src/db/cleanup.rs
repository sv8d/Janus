use std::collections::HashMap;
use std::path::Path;

use rusqlite::{params, Connection};

use crate::{clipboard::formats::hash_bytes, db::repo, error::AppResult};

#[derive(Clone)]
struct ImageRow {
    id: String,
    path: String,
    created_at: i64,
}

/// One-time repair for image entries that were deduplicated by their generated file path.
/// Groups by the SHA-256 of the actual image file, keeps the newest entry and removes the rest.
pub fn dedupe_images(conn: &Connection, images_dir: &Path) -> AppResult<usize> {
    let _ = images_dir; // kept for API symmetry with other maintenance helpers
    let mut stmt = conn.prepare(
        "SELECT id, content, created_at FROM entries WHERE content_type = 'image'",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(ImageRow {
            id: row.get(0)?,
            path: row.get(1)?,
            created_at: row.get(2)?,
        })
    })?;

    let mut groups: HashMap<String, Vec<ImageRow>> = HashMap::new();
    for row in rows.flatten() {
        if let Ok(bytes) = std::fs::read(&row.path) {
            groups
                .entry(hash_bytes(&bytes))
                .or_default()
                .push(row);
        }
    }

    let mut removed = 0;
    for (hash, mut group) in groups {
        group.sort_by_key(|item| std::cmp::Reverse(item.created_at));
        let keeper = group.remove(0);

        // Rewrite the legacy path-based hash with the real content hash so future
        // captures are correctly recognised as duplicates.
        let byte_size = std::fs::metadata(&keeper.path)
            .map(|meta| meta.len() as i64)
            .unwrap_or(0);
        conn.execute(
            "UPDATE entries SET content_hash = ?1, byte_size = ?2 WHERE id = ?3",
            params![hash, byte_size, keeper.id],
        )?;

        for duplicate in group {
            removed += repo::delete_entries(conn, &[duplicate.id.clone()])?;
            if duplicate.path != keeper.path {
                let _ = std::fs::remove_file(&duplicate.path);
            }
        }
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{db, models::Entry};

    #[test]
    fn removes_duplicate_image_entries() {
        let mut conn = Connection::open_in_memory().unwrap();
        db::run_migrations(&mut conn).unwrap();

        let dir = std::env::temp_dir().join(format!("janus-dedupe-{}", uuid::Uuid::new_v4().simple()));
        std::fs::create_dir_all(&dir).unwrap();
        let bytes = b"not really a png but stable bytes";
        let mut paths = Vec::new();
        for index in 0..2 {
            let path = dir.join(format!("{index}.png"));
            std::fs::write(&path, bytes).unwrap();
            paths.push(path.to_string_lossy().into_owned());
        }

        for (index, path) in paths.iter().enumerate() {
            let entry = Entry {
                id: format!("img{index}"),
                content_type: "image".into(),
                content: path.clone(),
                preview: "[Image] 1×1".into(),
                content_hash: format!("path-hash-{index}"),
                title: None,
                source_app: None,
                is_pinned: false,
                is_favorite: false,
                collection_id: None,
                language: None,
                char_count: 0,
                byte_size: bytes.len() as i64,
                created_at: index as i64,
                updated_at: index as i64,
            };
            repo::insert_entry(&conn, &entry).unwrap();
        }

        let removed = dedupe_images(&conn, &dir).unwrap();
        assert_eq!(removed, 1);
        let remaining: i64 = conn
            .query_row("SELECT COUNT(*) FROM entries", [], |row| row.get(0))
            .unwrap();
        assert_eq!(remaining, 1);
        assert!(paths.iter().filter(|p| std::path::Path::new(p).exists()).count() == 1);

        let _ = std::fs::remove_dir_all(&dir);
    }
}
