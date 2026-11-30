use std::thread;
use std::time::Duration;

use clipboard_rs::ClipboardContext;
use tauri::Emitter;

use crate::{
    clipboard::{
        formats::{self, Captured},
        sensitive,
    },
    db::repo,
    models::Entry,
    platform,
    state::{now_ms, AppState},
};

/// Starts exactly one background clipboard polling thread.
pub fn spawn(app: tauri::AppHandle, state: AppState) {
    thread::Builder::new()
        .name("janus-clipboard".to_string())
        .spawn(move || run(app, state))
        .map_err(|error| tracing::error!("failed to start clipboard monitor: {error}"))
        .ok();
}

fn discard_image_file(captured: &Captured) {
    if let Some(path) = captured.saved_image_path() {
        if let Err(error) = std::fs::remove_file(path) {
            tracing::debug!("could not remove unused image file {path}: {error}");
        }
    }
}

fn run(app: tauri::AppHandle, state: AppState) {
    let ctx = match ClipboardContext::new() {
        Ok(ctx) => ctx,
        Err(error) => {
            tracing::error!("clipboard unavailable, monitor not started: {error}");
            return;
        }
    };

    let mut last_hash = String::new();
    tracing::info!("clipboard monitor started");

    loop {
        thread::sleep(Duration::from_millis(400));

        if state.is_paused() {
            continue;
        }
        if state.is_own_write_recent() {
            continue;
        }

        let settings = match state.settings() {
            Ok(settings) => settings,
            Err(error) => {
                tracing::warn!("cannot read settings: {error}");
                continue;
            }
        };

        let captured = match formats::capture(&ctx, &settings, state.images_dir()) {
            Some(captured) => captured,
            None => {
                last_hash.clear();
                continue;
            }
        };

        let content = captured.content();
        // Image identity is the hash of the image bytes, not of the unique file path.
        let hash = captured.identity_hash();
        if hash == last_hash {
            discard_image_file(&captured);
            continue;
        }
        last_hash = hash.clone();

        if let Captured::Text { text } = &captured {
            if settings.sensitive_filtering && sensitive::contains_sensitive(text) {
                tracing::debug!("skipped potentially sensitive clipboard content");
                discard_image_file(&captured);
                continue;
            }
        }

        let source_app = platform::foreground_app_name();
        if let Some(source) = &source_app {
            let lower = source.to_ascii_lowercase();
            if settings
                .excluded_apps
                .iter()
                .any(|excluded| !excluded.trim().is_empty() && lower.contains(&excluded.to_ascii_lowercase()))
            {
                tracing::debug!("skipped clipboard content from excluded app {source}");
                discard_image_file(&captured);
                continue;
            }
        }

        let (content_type, language) = match &captured {
            Captured::Text { text } => formats::classify_text(text),
            Captured::Files { .. } => ("file", None),
            Captured::Image { .. } => ("image", None),
        };

        let entry = Entry {
            id: format!("e_{}", uuid::Uuid::new_v4().simple()),
            content_type: content_type.to_string(),
            content: content.clone(),
            preview: captured.preview(),
            content_hash: hash,
            title: None,
            source_app,
            is_pinned: false,
            is_favorite: false,
            collection_id: None,
            language,
            char_count: content.chars().count() as i64,
            byte_size: captured.byte_size(),
            created_at: now_ms(),
            updated_at: now_ms(),
        };

        let result = {
            let db = state.db();
            match settings.duplicate_handling.as_str() {
                "reorder" => {
                    if let Some(existing) = repo::find_by_hash(&db, &entry.content_hash).ok().flatten() {
                        let old_path = existing.content.clone();
                        match repo::delete_entries(&db, &[existing.id]) {
                            Ok(_) => {
                                if captured.saved_image_path() != Some(old_path.as_str()) {
                                    let _ = std::fs::remove_file(&old_path);
                                }
                                repo::insert_entry(&db, &entry).map(|_| 1)
                            }
                            Err(error) => Err(error),
                        }
                    } else {
                        repo::insert_entry(&db, &entry).map(|_| 1)
                    }
                }
                _ => {
                    if repo::find_by_hash(&db, &entry.content_hash).ok().flatten().is_some() {
                        Ok(0)
                    } else {
                        repo::insert_entry(&db, &entry).map(|_| 1)
                    }
                }
            }
        };

        let inserted = result.as_ref().map(|count| *count > 0).unwrap_or(false);
        if !inserted {
            discard_image_file(&captured);
        }

        match result {
            Ok(_) if inserted => {
                if let Err(error) = app.emit("clipboard://changed", &entry) {
                    tracing::debug!("could not emit clipboard event: {error}");
                }
            }
            Ok(_) => {}
            Err(error) => tracing::warn!("could not persist clipboard entry: {error}"),
        }

        // Keep the database from growing unbounded without blocking the loop.
        let settings_snapshot = state.settings().ok();
        if let Some(settings) = settings_snapshot {
            let db = state.db();
            match repo::enforce_retention(&db, &settings) {
                Ok(removed) if removed > 0 => tracing::info!("retention removed {removed} entries"),
                Err(error) => tracing::warn!("retention failed: {error}"),
                _ => {}
            }
        }
    }
}
