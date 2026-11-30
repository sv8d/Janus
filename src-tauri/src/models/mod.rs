use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub id: String,
    pub content_type: String,
    pub content: String,
    pub preview: String,
    pub content_hash: String,
    pub title: Option<String>,
    pub source_app: Option<String>,
    pub is_pinned: bool,
    pub is_favorite: bool,
    pub collection_id: Option<String>,
    pub language: Option<String>,
    pub char_count: i64,
    pub byte_size: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Collection {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub color: Option<String>,
    pub position: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub launch_at_startup: bool,
    pub minimize_to_tray: bool,
    pub main_shortcut: String,
    pub pause_shortcut: String,
    pub theme: String,
    pub monitoring_enabled: bool,
    pub retention_days: i64,
    pub max_entries: i64,
    pub duplicate_handling: String,
    pub capture_images: bool,
    pub max_image_size_mb: i64,
    pub sensitive_filtering: bool,
    pub excluded_apps: Vec<String>,
    pub developer_mode: bool,
    pub line_wrap: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            launch_at_startup: false,
            minimize_to_tray: true,
            main_shortcut: "Ctrl+Shift+V".into(),
            pause_shortcut: "Ctrl+Shift+P".into(),
            theme: "light".into(),
            monitoring_enabled: true,
            retention_days: 30,
            max_entries: 5000,
            duplicate_handling: "skip".into(),
            capture_images: true,
            max_image_size_mb: 10,
            sensitive_filtering: true,
            excluded_apps: Vec::new(),
            developer_mode: true,
            line_wrap: false,
        }
    }
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EntryQuery {
    pub search: Option<String>,
    pub filter: Option<String>,
    pub collection_id: Option<String>,
    pub favorites_only: Option<bool>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewSnippet {
    pub title: Option<String>,
    pub content: String,
    pub content_type: Option<String>,
    pub collection_id: Option<String>,
    pub language: Option<String>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EntryPatch {
    /// `Some(Some(value))` sets the value, `Some(None)` clears it, `None` leaves it unchanged.
    pub title: Option<Option<String>>,
    pub content: Option<String>,
    pub content_type: Option<String>,
    pub language: Option<Option<String>>,
    pub collection_id: Option<Option<String>>,
    pub is_pinned: Option<bool>,
    pub is_favorite: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageStats {
    pub total_entries: i64,
    pub pinned_entries: i64,
    pub favorite_entries: i64,
    pub database_bytes: i64,
    pub image_files: i64,
    pub image_bytes: i64,
}
