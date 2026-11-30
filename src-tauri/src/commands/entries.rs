use tauri::State;

use crate::{
    clipboard::formats,
    db::repo,
    error::{AppError, AppResult},
    models::{Entry, EntryPatch, EntryQuery, NewSnippet},
    state::{now_ms, AppState},
};

#[tauri::command]
pub fn list_entries(query: EntryQuery, state: State<'_, AppState>) -> AppResult<Vec<Entry>> {
    let db = state.db();
    repo::query_entries(&db, &query)
}

#[tauri::command]
pub fn get_entry(id: String, state: State<'_, AppState>) -> AppResult<Option<Entry>> {
    let db = state.db();
    repo::get_entry(&db, &id)
}

#[tauri::command]
pub fn create_snippet(input: NewSnippet, state: State<'_, AppState>) -> AppResult<Entry> {
    if input.content.trim().is_empty() {
        return Err(AppError::Invalid("snippet content is empty".into()));
    }
    let content = input.content;
    let (mut content_type, language) = formats::classify_text(&content);
    if let Some(requested) = input.content_type.as_deref() {
        content_type = match requested {
            "text" => "text",
            "code" => "code",
            "link" => "link",
            "rich" => "rich",
            "file" => "file",
            "image" => "image",
            _ => content_type,
        };
    }
    let entry = Entry {
        id: format!("e_{}", uuid::Uuid::new_v4().simple()),
        content_type: content_type.to_string(),
        content_hash: formats::hash_bytes(content.as_bytes()),
        preview: repo::make_preview(&content),
        title: input.title.filter(|title| !title.trim().is_empty()),
        source_app: None,
        is_pinned: true,
        is_favorite: false,
        collection_id: input.collection_id,
        language: input.language.or(language),
        char_count: content.chars().count() as i64,
        byte_size: content.len() as i64,
        created_at: now_ms(),
        updated_at: now_ms(),
        content,
    };
    let db = state.db();
    repo::insert_entry(&db, &entry)?;
    Ok(entry)
}

#[tauri::command]
pub fn update_entry(
    id: String,
    patch: EntryPatch,
    state: State<'_, AppState>,
) -> AppResult<Entry> {
    let db = state.db();
    repo::update_entry(&db, &id, &patch)
}

#[tauri::command]
pub fn delete_entries(ids: Vec<String>, state: State<'_, AppState>) -> AppResult<usize> {
    let db = state.db();
    repo::delete_entries(&db, &ids)
}

#[tauri::command]
pub fn restore_entry(entry: Entry, state: State<'_, AppState>) -> AppResult<()> {
    let db = state.db();
    repo::restore_entry(&db, &entry)
}

#[tauri::command]
pub fn clear_history(state: State<'_, AppState>) -> AppResult<usize> {
    let db = state.db();
    repo::clear_history(&db)
}

#[tauri::command]
pub fn clear_all_data(state: State<'_, AppState>) -> AppResult<usize> {
    let db = state.db();
    repo::clear_all(&db)
}

#[tauri::command]
pub fn copy_entry(id: String, state: State<'_, AppState>) -> AppResult<()> {
    let entry = {
        let db = state.db();
        repo::get_entry(&db, &id)?.ok_or_else(|| AppError::NotFound(id.clone()))?
    };
    write_entry_to_clipboard(&state, &entry)
}

/// Returns a data URL so image previews work without relying on file:// asset access.
#[tauri::command]
pub fn get_entry_image(id: String, state: State<'_, AppState>) -> AppResult<Option<String>> {
    use base64::Engine;

    let entry = {
        let db = state.db();
        repo::get_entry(&db, &id)?
    };
    let Some(entry) = entry else {
        return Ok(None);
    };
    if entry.content_type != "image" {
        return Ok(None);
    }
    let bytes = std::fs::read(&entry.content)?;
    let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
    Ok(Some(format!("data:image/png;base64,{encoded}")))
}

#[tauri::command]
pub fn copy_text(text: String, state: State<'_, AppState>) -> AppResult<()> {
    use clipboard_rs::{Clipboard, ClipboardContext};
    let mut guard = state.clipboard();
    if guard.is_none() {
        *guard = ClipboardContext::new().ok();
    }
    let ctx = guard
        .as_ref()
        .ok_or_else(|| AppError::Clipboard("clipboard is unavailable".into()))?;
    ctx.set_text(text)
        .map_err(|error| AppError::Clipboard(error.to_string()))?;
    state.mark_own_write();
    Ok(())
}

pub(crate) fn write_entry_to_clipboard(state: &AppState, entry: &Entry) -> AppResult<()> {
    use clipboard_rs::{common::RustImage, Clipboard, ClipboardContext, RustImageData};

    let mut guard = state.clipboard();
    if guard.is_none() {
        *guard = ClipboardContext::new().ok();
    }
    let ctx = guard
        .as_ref()
        .ok_or_else(|| AppError::Clipboard("clipboard is unavailable".into()))?;

    let result = match entry.content_type.as_str() {
        "image" => {
            let image = RustImageData::from_path(&entry.content)
                .map_err(|error| AppError::Clipboard(error.to_string()))?;
            ctx.set_image(image)
        }
        "file" => {
            let paths: Vec<String> = serde_json::from_str(&entry.content)?;
            ctx.set_files(paths)
        }
        _ => ctx.set_text(entry.content.clone()),
    };
    result.map_err(|error| AppError::Clipboard(error.to_string()))?;
    state.mark_own_write();
    Ok(())
}
