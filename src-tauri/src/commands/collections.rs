use tauri::State;

use crate::{
    db::repo,
    error::{AppError, AppResult},
    models::Collection,
    state::{now_ms, AppState},
};

#[tauri::command]
pub fn list_collections(state: State<'_, AppState>) -> AppResult<Vec<Collection>> {
    let db = state.db();
    repo::list_collections(&db)
}

#[tauri::command]
pub fn create_collection(
    name: String,
    icon: Option<String>,
    color: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<Collection> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err(AppError::Invalid("collection name is empty".into()));
    }
    let db = state.db();
    let position: i64 = repo::list_collections(&db)?.len() as i64;
    let collection = Collection {
        id: format!("col_{}", uuid::Uuid::new_v4().simple()),
        name,
        icon: icon.unwrap_or_else(|| "folder".into()),
        color,
        position,
        created_at: now_ms(),
    };
    repo::create_collection(&db, &collection)?;
    Ok(collection)
}

#[tauri::command]
pub fn rename_collection(
    id: String,
    name: String,
    icon: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err(AppError::Invalid("collection name is empty".into()));
    }
    let db = state.db();
    repo::rename_collection(&db, &id, &name, icon.as_deref())
}

#[tauri::command]
pub fn delete_collection(id: String, state: State<'_, AppState>) -> AppResult<()> {
    let db = state.db();
    repo::delete_collection(&db, &id)
}

#[tauri::command]
pub fn move_entries(
    ids: Vec<String>,
    collection_id: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<usize> {
    let db = state.db();
    repo::move_entries_to_collection(&db, &ids, collection_id.as_deref())
}
