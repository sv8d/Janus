use tauri::{AppHandle, Emitter, Manager};

use crate::{
    hotkeys,
    platform,
    state::AppState,
    window_manager,
};

#[tauri::command]
pub fn get_monitor_status(state: tauri::State<'_, AppState>) -> bool {
    state.is_paused()
}

#[tauri::command]
pub fn pause_monitoring(app: AppHandle, state: tauri::State<'_, AppState>) -> bool {
    state.pause();
    let _ = app.emit("monitor://status", true);
    true
}

#[tauri::command]
pub fn resume_monitoring(app: AppHandle, state: tauri::State<'_, AppState>) -> bool {
    state.resume();
    let _ = app.emit("monitor://status", false);
    false
}

#[tauri::command]
pub fn toggle_monitoring(app: AppHandle, state: tauri::State<'_, AppState>) -> bool {
    let paused = state.toggle_paused();
    let _ = app.emit("monitor://status", paused);
    paused
}

#[tauri::command]
pub fn reregister_shortcuts(app: AppHandle) {
    hotkeys::register(&app);
}

#[tauri::command]
pub fn open_main_window(app: AppHandle) {
    window_manager::show_main(&app);
}

#[tauri::command]
pub fn open_quick_window(app: AppHandle) {
    window_manager::open_quick(&app);
}

#[tauri::command]
pub fn show_quick_window(app: AppHandle) {
    if let Some(window) = app.get_webview_window("quick") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[tauri::command]
pub fn close_quick_window(app: AppHandle) {
    window_manager::hide_quick(&app);
}

#[tauri::command]
pub fn restore_previous_window() {
    platform::restore_previous();
}

/// Best-effort Ctrl+V into the window that was focused before the quick palette opened.
/// Returns false when Windows blocks synthetic input (e.g. elevated target apps).
#[tauri::command]
pub fn simulate_paste_into_previous_window() -> bool {
    let sent = platform::simulate_paste();
    platform::restore_previous();
    sent
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    window_manager::quit(&app);
}

#[tauri::command]
pub fn get_app_info(app: AppHandle) -> serde_json::Value {
    serde_json::json!({
        "version": app.package_info().version.to_string(),
        "name": app.package_info().name,
    })
}
