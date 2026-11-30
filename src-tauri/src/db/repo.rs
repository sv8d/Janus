use rusqlite::{params, params_from_iter, types::Value, Connection, OptionalExtension, Row};

use crate::{
    error::{AppError, AppResult},
    models::{Collection, Entry, EntryPatch, EntryQuery, Settings, StorageStats},
};

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

fn row_to_entry(row: &Row<'_>) -> rusqlite::Result<Entry> {
    Ok(Entry {
        id: row.get("id")?,
        content_type: row.get("content_type")?,
        content: row.get("content")?,
        preview: row.get("preview")?,
        content_hash: row.get("content_hash")?,
        title: row.get("title")?,
        source_app: row.get("source_app")?,
        is_pinned: row.get::<_, i64>("is_pinned")? != 0,
        is_favorite: row.get::<_, i64>("is_favorite")? != 0,
        collection_id: row.get("collection_id")?,
        language: row.get("language")?,
        char_count: row.get("char_count")?,
        byte_size: row.get("byte_size")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn row_to_collection(row: &Row<'_>) -> rusqlite::Result<Collection> {
    Ok(Collection {
        id: row.get("id")?,
        name: row.get("name")?,
        icon: row.get("icon")?,
        color: row.get("color")?,
        position: row.get("position")?,
        created_at: row.get("created_at")?,
    })
}

fn fts_search_query(input: &str) -> String {
    input
        .split_whitespace()
        .filter(|token| !token.is_empty())
        .map(|token| format!("\"{}\"*", token.replace('"', "\"\"")))
        .collect::<Vec<_>>()
        .join(" ")
}

fn refresh_fts(conn: &Connection, entry_id: &str) -> AppResult<()> {
    let rowid: i64 = conn.query_row(
        "SELECT rowid FROM entries WHERE id = ?1",
        params![entry_id],
        |row| row.get(0),
    )?;
    conn.execute("DELETE FROM entries_fts WHERE rowid = ?1", params![rowid])?;
    let content: String = conn.query_row(
        "SELECT content FROM entries WHERE id = ?1",
        params![entry_id],
        |row| row.get(0),
    )?;
    let title: Option<String> = conn.query_row(
        "SELECT title FROM entries WHERE id = ?1",
        params![entry_id],
        |row| row.get(0),
    )?;
    let source: Option<String> = conn.query_row(
        "SELECT source_app FROM entries WHERE id = ?1",
        params![entry_id],
        |row| row.get(0),
    )?;
    conn.execute(
        "INSERT INTO entries_fts(rowid, content, title, source_app) VALUES (?1, ?2, ?3, ?4)",
        params![rowid, content, title, source],
    )?;
    Ok(())
}

pub fn insert_entry(conn: &Connection, entry: &Entry) -> AppResult<()> {
    conn.execute(
        "INSERT INTO entries (
            id, content_type, content, preview, content_hash, title, source_app,
            is_pinned, is_favorite, collection_id, language, char_count, byte_size,
            created_at, updated_at
        ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)",
        params![
            entry.id,
            entry.content_type,
            entry.content,
            entry.preview,
            entry.content_hash,
            entry.title,
            entry.source_app,
            entry.is_pinned as i64,
            entry.is_favorite as i64,
            entry.collection_id,
            entry.language,
            entry.char_count,
            entry.byte_size,
            entry.created_at,
            entry.updated_at,
        ],
    )?;
    let rowid = conn.last_insert_rowid();
    conn.execute(
        "INSERT INTO entries_fts(rowid, content, title, source_app) VALUES (?1,?2,?3,?4)",
        params![rowid, entry.content, entry.title, entry.source_app],
    )?;
    Ok(())
}

pub fn query_entries(conn: &Connection, query: &EntryQuery) -> AppResult<Vec<Entry>> {
    let search = query.search.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let mut clauses: Vec<String> = Vec::new();
    let mut values: Vec<Value> = Vec::new();

    let mut from = "FROM entries e".to_string();

    if let Some(term) = search {
        let fts = fts_search_query(term);
        if fts.is_empty() {
            return Ok(Vec::new());
        }
        from = "FROM entries_fts f JOIN entries e ON e.rowid = f.rowid".to_string();
        // FTS5 MATCH must reference the table name, not the join alias.
        clauses.push("entries_fts MATCH ?1".to_string());
        values.push(Value::Text(fts));
    }

    if let Some(filter) = query.filter.as_deref().filter(|f| *f != "all") {
        match filter {
            "favorites" => clauses.push("e.is_favorite = 1".to_string()),
            "text" => {
                clauses.push("e.content_type = 'text'".to_string());
            }
            "code" => clauses.push("e.content_type = 'code'".to_string()),
            "link" | "links" => clauses.push("e.content_type = 'link'".to_string()),
            "image" | "images" => clauses.push("e.content_type = 'image'".to_string()),
            "file" | "files" => clauses.push("e.content_type = 'file'".to_string()),
            "rich" => clauses.push("e.content_type = 'rich'".to_string()),
            _ => {}
        }
    }

    if let Some(collection_id) = query.collection_id.as_deref() {
        if collection_id != "all" {
            clauses.push("e.collection_id = ?".to_string());
            values.push(Value::Text(collection_id.to_string()));
        }
    }

    if query.favorites_only.unwrap_or(false) {
        clauses.push("e.is_favorite = 1".to_string());
    }

    let placeholder_start = values.len() + 1;
    let limit = query.limit.unwrap_or(300).clamp(1, 2000);
    let offset = query.offset.unwrap_or(0).max(0);

    let where_sql = if clauses.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", clauses.join(" AND "))
    };

    let sql = format!(
        "SELECT e.* {from} {where_sql} ORDER BY e.is_pinned DESC, e.created_at DESC LIMIT ?{a} OFFSET ?{b}",
        a = placeholder_start,
        b = placeholder_start + 1,
    );
    values.push(Value::Integer(limit));
    values.push(Value::Integer(offset));

    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params_from_iter(values.iter()), row_to_entry)?;
    let mut result = Vec::new();
    for row in rows {
        result.push(row?);
    }
    Ok(result)
}

pub fn get_entry(conn: &Connection, id: &str) -> AppResult<Option<Entry>> {
    Ok(conn
        .query_row("SELECT * FROM entries WHERE id = ?1", params![id], row_to_entry)
        .optional()?)
}

pub fn find_by_hash(conn: &Connection, hash: &str) -> AppResult<Option<Entry>> {
    Ok(conn
        .query_row(
            "SELECT * FROM entries WHERE content_hash = ?1 ORDER BY created_at DESC LIMIT 1",
            params![hash],
            row_to_entry,
        )
        .optional()?)
}

pub fn update_entry(conn: &Connection, id: &str, patch: &EntryPatch) -> AppResult<Entry> {
    let mut assignments: Vec<String> = Vec::new();
    let mut values: Vec<Value> = Vec::new();
    let mut next_index = 1usize;

    macro_rules! push_value {
        ($column:literal, $value:expr) => {{
            assignments.push(format!("{} = ?{}", $column, next_index));
            values.push($value);
            next_index += 1;
        }};
    }

    if let Some(title) = &patch.title {
        push_value!("title", title.clone().map(Value::Text).unwrap_or(Value::Null));
    }
    if let Some(content) = &patch.content {
        push_value!("content", Value::Text(content.clone()));
        push_value!("preview", Value::Text(make_preview(content)));
        push_value!("char_count", Value::Integer(content.chars().count() as i64));
        push_value!("byte_size", Value::Integer(content.len() as i64));
    }
    if let Some(content_type) = &patch.content_type {
        push_value!("content_type", Value::Text(content_type.clone()));
    }
    if let Some(language) = &patch.language {
        push_value!(
            "language",
            language.clone().map(Value::Text).unwrap_or(Value::Null)
        );
    }
    if let Some(collection_id) = &patch.collection_id {
        push_value!(
            "collection_id",
            collection_id.clone().map(Value::Text).unwrap_or(Value::Null)
        );
    }
    if let Some(pinned) = patch.is_pinned {
        push_value!("is_pinned", Value::Integer(pinned as i64));
    }
    if let Some(favorite) = patch.is_favorite {
        push_value!("is_favorite", Value::Integer(favorite as i64));
    }

    if assignments.is_empty() {
        return get_entry(conn, id)?.ok_or_else(|| AppError::NotFound(id.to_string()));
    }

    push_value!("updated_at", Value::Integer(now_ms()));
    let id_index = next_index;
    values.push(Value::Text(id.to_string()));

    let sql = format!(
        "UPDATE entries SET {} WHERE id = ?{}",
        assignments.join(", "),
        id_index
    );
    conn.execute(&sql, params_from_iter(values.iter()))?;
    refresh_fts(conn, id)?;

    get_entry(conn, id)?.ok_or_else(|| AppError::NotFound(id.to_string()))
}

pub fn make_preview(content: &str) -> String {
    let single_line = content.replace('\r', " ").replace('\n', " ");
    let mut preview: String = single_line.chars().take(220).collect();
    if single_line.chars().count() > 220 {
        preview.push('…');
    }
    preview
}

pub fn delete_entries(conn: &Connection, ids: &[String]) -> AppResult<usize> {
    if ids.is_empty() {
        return Ok(0);
    }
    let mut deleted = 0;
    let tx = conn.unchecked_transaction()?;
    for id in ids {
        let rowid: Option<i64> = tx
            .query_row(
                "SELECT rowid FROM entries WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(rowid) = rowid {
            tx.execute("DELETE FROM entries_fts WHERE rowid = ?1", params![rowid])?;
            deleted += tx.execute("DELETE FROM entries WHERE id = ?1", params![id])?;
        }
    }
    tx.commit()?;
    Ok(deleted)
}

pub fn restore_entry(conn: &Connection, entry: &Entry) -> AppResult<()> {
    insert_entry(conn, entry)?;
    refresh_fts(conn, &entry.id)
}

pub fn clear_history(conn: &Connection) -> AppResult<usize> {
    let ids: Vec<String> = conn
        .prepare("SELECT id FROM entries WHERE is_pinned = 0 AND is_favorite = 0")?
        .query_map([], |row| row.get(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    delete_entries(conn, &ids)
}

pub fn clear_all(conn: &Connection) -> AppResult<usize> {
    let ids: Vec<String> = conn
        .prepare("SELECT id FROM entries")?
        .query_map([], |row| row.get(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    delete_entries(conn, &ids)
}

pub fn enforce_retention(conn: &Connection, settings: &Settings) -> AppResult<usize> {
    let mut ids: Vec<String> = Vec::new();

    if settings.retention_days > 0 {
        let cutoff = now_ms() - settings.retention_days * 86_400_000;
        let mut stmt = conn.prepare(
            "SELECT id FROM entries
             WHERE is_pinned = 0 AND is_favorite = 0 AND created_at < ?1",
        )?;
        let rows = stmt.query_map(params![cutoff], |row| row.get(0))?;
        for row in rows {
            ids.push(row?);
        }
    }

    if settings.max_entries > 0 {
        let total: i64 = conn.query_row("SELECT COUNT(*) FROM entries", [], |row| row.get(0))?;
        let protected: i64 = conn.query_row(
            "SELECT COUNT(*) FROM entries WHERE is_pinned = 1 OR is_favorite = 1",
            [],
            |row| row.get(0),
        )?;
        let overflow = (total - protected - settings.max_entries).max(0) as usize;
        if overflow > 0 {
            let mut stmt = conn.prepare(
                "SELECT id FROM entries WHERE is_pinned = 0 AND is_favorite = 0
                 ORDER BY created_at ASC LIMIT ?1",
            )?;
            let rows = stmt.query_map(params![overflow as i64], |row| row.get(0))?;
            for row in rows {
                let id: String = row?;
                if !ids.contains(&id) {
                    ids.push(id);
                }
            }
        }
    }

    delete_entries(conn, &ids)
}

// --- Collections ---

pub fn list_collections(conn: &Connection) -> AppResult<Vec<Collection>> {
    let mut stmt = conn.prepare("SELECT * FROM collections ORDER BY position ASC, name ASC")?;
    let rows = stmt.query_map([], row_to_collection)?;
    rows.collect::<rusqlite::Result<Vec<_>>>().map_err(Into::into)
}

pub fn create_collection(conn: &Connection, collection: &Collection) -> AppResult<()> {
    conn.execute(
        "INSERT INTO collections (id, name, icon, color, position, created_at)
         VALUES (?1,?2,?3,?4,?5,?6)",
        params![
            collection.id,
            collection.name,
            collection.icon,
            collection.color,
            collection.position,
            collection.created_at,
        ],
    )?;
    Ok(())
}

pub fn rename_collection(conn: &Connection, id: &str, name: &str, icon: Option<&str>) -> AppResult<()> {
    match icon {
        Some(icon) => conn.execute(
            "UPDATE collections SET name = ?1, icon = ?2 WHERE id = ?3",
            params![name, icon, id],
        )?,
        None => conn.execute(
            "UPDATE collections SET name = ?1 WHERE id = ?2",
            params![name, id],
        )?,
    };
    Ok(())
}

pub fn delete_collection(conn: &Connection, id: &str) -> AppResult<()> {
    conn.execute("DELETE FROM collections WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn move_entries_to_collection(
    conn: &Connection,
    ids: &[String],
    collection_id: Option<&str>,
) -> AppResult<usize> {
    let mut count = 0;
    let tx = conn.unchecked_transaction()?;
    for id in ids {
        count += tx.execute(
            "UPDATE entries SET collection_id = ?1, updated_at = ?2 WHERE id = ?3",
            params![collection_id, now_ms(), id],
        )?;
    }
    tx.commit()?;
    Ok(count)
}

// --- Settings ---

pub fn get_settings(conn: &Connection) -> AppResult<Settings> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'app'",
            [],
            |row| row.get(0),
        )
        .optional()?;
    match raw {
        Some(json) => Ok(serde_json::from_str(&json)?),
        None => Ok(Settings::default()),
    }
}

pub fn save_settings(conn: &Connection, settings: &Settings) -> AppResult<()> {
    let json = serde_json::to_string(settings)?;
    conn.execute(
        "INSERT INTO settings (key, value) VALUES ('app', ?1)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![json],
    )?;
    Ok(())
}

// --- Storage ---

pub fn storage_stats(conn: &Connection, images_dir: &std::path::Path) -> AppResult<StorageStats> {
    let total_entries: i64 = conn.query_row("SELECT COUNT(*) FROM entries", [], |row| row.get(0))?;
    let pinned_entries: i64 = conn.query_row(
        "SELECT COUNT(*) FROM entries WHERE is_pinned = 1",
        [],
        |row| row.get(0),
    )?;
    let favorite_entries: i64 = conn.query_row(
        "SELECT COUNT(*) FROM entries WHERE is_favorite = 1",
        [],
        |row| row.get(0),
    )?;
    let database_bytes = conn
        .path()
        .and_then(|path| std::fs::metadata(path).ok())
        .map(|meta| meta.len() as i64)
        .unwrap_or(0);
    let mut image_files = 0;
    let mut image_bytes = 0;
    if let Ok(entries) = std::fs::read_dir(images_dir) {
        for entry in entries.flatten() {
            if let Ok(meta) = entry.metadata() {
                if meta.is_file() {
                    image_files += 1;
                    image_bytes += meta.len() as i64;
                }
            }
        }
    }
    Ok(StorageStats {
        total_entries,
        pinned_entries,
        favorite_entries,
        database_bytes,
        image_files,
        image_bytes,
    })
}

pub fn export_entries(conn: &Connection) -> AppResult<Vec<Entry>> {
    let mut stmt = conn.prepare("SELECT * FROM entries ORDER BY created_at ASC")?;
    let rows = stmt.query_map([], row_to_entry)?;
    rows.collect::<rusqlite::Result<Vec<_>>>().map_err(Into::into)
}

pub fn import_entries(conn: &Connection, entries: &[Entry]) -> AppResult<usize> {
    let mut imported = 0;

    let tx = conn.unchecked_transaction()?;
    for entry in entries {
        let exists: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM entries WHERE content_hash = ?1)",
            params![entry.content_hash],
            |row| row.get(0),
        )?;
        if exists {
            continue;
        }
        tx.execute(
            "INSERT INTO entries (
                id, content_type, content, preview, content_hash, title, source_app,
                is_pinned, is_favorite, collection_id, language, char_count, byte_size,
                created_at, updated_at
            ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)",
            params![
                entry.id,
                entry.content_type,
                entry.content,
                entry.preview,
                entry.content_hash,
                entry.title,
                entry.source_app,
                entry.is_pinned as i64,
                entry.is_favorite as i64,
                entry.collection_id,
                entry.language,
                entry.char_count,
                entry.byte_size,
                entry.created_at,
                entry.updated_at,
            ],
        )?;
        let rowid = tx.last_insert_rowid();
        tx.execute(
            "INSERT INTO entries_fts(rowid, content, title, source_app) VALUES (?1,?2,?3,?4)",
            params![rowid, entry.content, entry.title, entry.source_app],
        )?;
        imported += 1;
    }
    tx.commit()?;
    Ok(imported)
}

#[cfg(test)]
mod tests {
    use super::*;
    use sha2::Digest;

    fn test_db() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        crate::db::run_migrations(&mut conn).unwrap();
        conn
    }

    fn entry(id: &str, content: &str) -> Entry {
        let now = now_ms();
        Entry {
            id: id.to_string(),
            content_type: "text".into(),
            content: content.into(),
            preview: make_preview(content),
            content_hash: hash_for_test(content),
            title: None,
            source_app: Some("TestApp.exe".into()),
            is_pinned: false,
            is_favorite: false,
            collection_id: None,
            language: None,
            char_count: content.chars().count() as i64,
            byte_size: content.len() as i64,
            created_at: now,
            updated_at: now,
        }
    }

    fn hash_for_test(content: &str) -> String {
        format!("{:x}", sha2::Sha256::digest(content.as_bytes()))
    }

    #[test]
    fn migrations_create_default_collections() {
        let conn = test_db();
        assert_eq!(list_collections(&conn).unwrap().len(), 5);
    }

    #[test]
    fn search_and_retention_keep_pinned_entries() {
        let conn = test_db();
        insert_entry(&conn, &entry("one", "alpha beta gamma")).unwrap();
        let mut pinned = entry("two", "alpha pinned");
        pinned.is_pinned = true;
        insert_entry(&conn, &pinned).unwrap();
        insert_entry(&conn, &entry("three", "alpha third")).unwrap();

        let found = query_entries(
            &conn,
            &EntryQuery {
                search: Some("beta".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].id, "one");

        let settings = Settings {
            retention_days: 1,
            max_entries: 1,
            ..Settings::default()
        };
        let removed = enforce_retention(&conn, &settings).unwrap();
        assert_eq!(removed, 1);
        let remaining = query_entries(&conn, &EntryQuery::default()).unwrap();
        assert_eq!(remaining.len(), 2);
        assert!(remaining.iter().any(|item| item.is_pinned));
    }

    #[test]
    fn update_entry_edits_content_and_flags() {
        let conn = test_db();
        insert_entry(&conn, &entry("one", "original text")).unwrap();
        let patch = EntryPatch {
            title: Some(Some("Renamed".into())),
            content: Some("new searchable text".into()),
            is_pinned: Some(true),
            ..Default::default()
        };
        let updated = update_entry(&conn, "one", &patch).unwrap();
        assert_eq!(updated.title.as_deref(), Some("Renamed"));
        assert!(updated.is_pinned);
        let found = query_entries(
            &conn,
            &EntryQuery {
                search: Some("searchable".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(found.len(), 1);
    }
}
