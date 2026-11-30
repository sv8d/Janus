use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::Connection;
use janus_lib::clipboard::{formats, sensitive};
use janus_lib::db::{cleanup, repo, run_migrations};
use janus_lib::models::{Entry, EntryPatch, EntryQuery, Settings};

fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as i64
}

fn test_db() -> Connection {
    let mut conn = Connection::open_in_memory().unwrap();
    conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
    run_migrations(&mut conn).unwrap();
    conn
}

fn entry(id: &str, content: &str) -> Entry {
    let now = now_ms();
    Entry {
        id: id.to_string(),
        content_type: "text".into(),
        content: content.into(),
        preview: repo::make_preview(content),
        content_hash: formats::hash_bytes(content.as_bytes()),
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

#[test]
fn migrations_create_default_collections() {
    assert_eq!(repo::list_collections(&test_db()).unwrap().len(), 5);
}

#[test]
fn search_and_retention_keep_pinned_entries() {
    let conn = test_db();
    repo::insert_entry(&conn, &entry("one", "alpha beta gamma")).unwrap();
    let mut pinned = entry("two", "alpha pinned");
    pinned.is_pinned = true;
    repo::insert_entry(&conn, &pinned).unwrap();
    repo::insert_entry(&conn, &entry("three", "alpha third")).unwrap();

    let found = repo::query_entries(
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
    assert_eq!(repo::enforce_retention(&conn, &settings).unwrap(), 1);
    let remaining = repo::query_entries(&conn, &EntryQuery::default()).unwrap();
    assert_eq!(remaining.len(), 2);
    assert!(remaining.iter().any(|item| item.is_pinned));
}

#[test]
fn update_entry_edits_content_and_flags() {
    let conn = test_db();
    repo::insert_entry(&conn, &entry("one", "original text")).unwrap();
    let patch = EntryPatch {
        title: Some(Some("Renamed".into())),
        content: Some("new searchable text".into()),
        is_pinned: Some(true),
        ..Default::default()
    };
    let updated = repo::update_entry(&conn, "one", &patch).unwrap();
    assert_eq!(updated.title.as_deref(), Some("Renamed"));
    assert!(updated.is_pinned);
    let found = repo::query_entries(
        &conn,
        &EntryQuery {
            search: Some("searchable".into()),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(found.len(), 1);
}

#[test]
fn classifies_links_code_and_text() {
    assert_eq!(formats::classify_text("https://example.com/a"), ("link", None));
    assert_eq!(formats::classify_text("hello world"), ("text", None));
    let (kind, language) = formats::classify_text("fn main() {\n    println!(\"hi\");\n}");
    assert_eq!(kind, "code");
    assert_eq!(language.as_deref(), Some("rust"));
    assert_eq!(formats::classify_text("git status --short").0, "code");
}

#[test]
fn detects_common_secrets() {
    assert!(sensitive::contains_sensitive("-----BEGIN OPENSSH PRIVATE KEY-----"));
    assert!(sensitive::contains_sensitive("password=hunter2secret"));
    assert!(sensitive::contains_sensitive("api_key: abcdefghijklmnop"));
    assert!(sensitive::contains_sensitive("sk-abcdefghijklmnopqrstuvwxyz1234"));
    assert!(!sensitive::contains_sensitive("const greeting = 'hello world';"));
}

#[test]
fn removes_duplicate_image_entries() {
    let conn = test_db();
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
        repo::insert_entry(
            &conn,
            &Entry {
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
            },
        )
        .unwrap();
    }

    assert_eq!(cleanup::dedupe_images(&conn, &dir).unwrap(), 1);
    let remaining: i64 = conn
        .query_row("SELECT COUNT(*) FROM entries", [], |row| row.get(0))
        .unwrap();
    assert_eq!(remaining, 1);
    assert_eq!(paths.iter().filter(|p| std::path::Path::new(p).exists()).count(), 1);
    let _ = std::fs::remove_dir_all(&dir);
}
