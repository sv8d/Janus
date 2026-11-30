use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::{state::AppState, window_manager};

pub fn register(app: &AppHandle) {
    let settings = {
        let state = app.state::<AppState>();
        state.settings().unwrap_or_default()
    };

    let shortcuts = app.global_shortcut();
    if let Err(error) = shortcuts.unregister_all() {
        tracing::warn!("could not clear existing shortcuts: {error}");
    }

    match shortcuts.on_shortcut(settings.main_shortcut.as_str(), |app, _shortcut, event| {
        if event.state == ShortcutState::Pressed {
            window_manager::open_quick(app);
        }
    }) {
        Ok(()) => tracing::info!("registered quick shortcut {}", settings.main_shortcut),
        Err(error) => tracing::warn!(
            "could not register quick shortcut {}: {}",
            settings.main_shortcut,
            error
        ),
    }

    match shortcuts.on_shortcut(settings.pause_shortcut.as_str(), |app, _shortcut, event| {
        if event.state != ShortcutState::Pressed {
            return;
        }
        let paused = app.state::<AppState>().toggle_paused();
        let _ = app.emit("monitor://status", paused);
    }) {
        Ok(()) => tracing::info!("registered pause shortcut {}", settings.pause_shortcut),
        Err(error) => tracing::warn!(
            "could not register pause shortcut {}: {}",
            settings.pause_shortcut,
            error
        ),
    }
}
