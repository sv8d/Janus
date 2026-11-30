use tauri::State;

use crate::{
    db::repo,
    error::AppResult,
    models::{Settings, StorageStats},
    state::AppState,
};

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> AppResult<Settings> {
    let db = state.db();
    repo::get_settings(&db)
}

#[tauri::command]
pub fn update_settings(settings: Settings, state: State<'_, AppState>) -> AppResult<()> {
    let db = state.db();
    repo::save_settings(&db, &settings)
}

#[tauri::command]
pub fn get_storage_stats(state: State<'_, AppState>) -> AppResult<StorageStats> {
    let db = state.db();
    repo::storage_stats(&db, state.images_dir())
}

#[tauri::command]
pub fn export_history(path: String, state: State<'_, AppState>) -> AppResult<usize> {
    let db = state.db();
    let entries = repo::export_entries(&db)?;
    let json = serde_json::to_string_pretty(&entries)?;
    std::fs::write(&path, json)?;
    Ok(entries.len())
}

#[tauri::command]
pub fn import_history(path: String, state: State<'_, AppState>) -> AppResult<usize> {
    let raw = std::fs::read_to_string(&path)?;
    let entries: Vec<crate::models::Entry> = serde_json::from_str(&raw)?;
    let db = state.db();
    repo::import_entries(&db, &entries)
}
