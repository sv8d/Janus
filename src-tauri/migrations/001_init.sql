-- JANUS initial schema. Applied once, recorded in schema_migrations.

CREATE TABLE IF NOT EXISTS collections (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    icon        TEXT NOT NULL DEFAULT 'folder',
    color       TEXT,
    position    INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS entries (
    id              TEXT PRIMARY KEY,
    content_type    TEXT NOT NULL DEFAULT 'text',
    content         TEXT NOT NULL DEFAULT '',
    preview         TEXT NOT NULL DEFAULT '',
    content_hash    TEXT NOT NULL,
    title           TEXT,
    source_app      TEXT,
    is_pinned       INTEGER NOT NULL DEFAULT 0,
    is_favorite     INTEGER NOT NULL DEFAULT 0,
    collection_id   TEXT REFERENCES collections(id) ON DELETE SET NULL,
    language        TEXT,
    char_count      INTEGER NOT NULL DEFAULT 0,
    byte_size       INTEGER NOT NULL DEFAULT 0,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_entries_created_at ON entries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_entries_hash ON entries(content_hash);
CREATE INDEX IF NOT EXISTS idx_entries_pinned ON entries(is_pinned);
CREATE INDEX IF NOT EXISTS idx_entries_favorite ON entries(is_favorite);
CREATE INDEX IF NOT EXISTS idx_entries_collection ON entries(collection_id);
CREATE INDEX IF NOT EXISTS idx_entries_type ON entries(content_type);

CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
    content,
    title,
    source_app
);

CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

INSERT OR IGNORE INTO collections (id, name, icon, color, position, created_at) VALUES
    ('col_development', 'Development', 'code',   '#d99a4a', 0, 0),
    ('col_work',        'Work',        'briefcase', '#7fa6c4', 1, 0),
    ('col_personal',    'Personal',    'user',    '#8fae86', 2, 0),
    ('col_school',      'School',      'book',    '#b390c4', 3, 0),
    ('col_uncategorized', 'Uncategorized', 'folder', '#8b8f96', 4, 0);
