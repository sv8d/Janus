use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::platform;

/// Guards against two rapid hotkey events both creating the quick window before
/// Tauri has registered the first one.
static QUICK_WINDOW_OPEN: AtomicBool = AtomicBool::new(false);

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn open_quick(app: &AppHandle) {
    if QUICK_WINDOW_OPEN.swap(true, Ordering::SeqCst) {
        if let Some(window) = app.get_webview_window("quick") {
            let _ = window.show();
            let _ = window.set_focus();
            return;
        }
        // Stale flag (the window was closed): reset and create it again below.
        QUICK_WINDOW_OPEN.store(false, Ordering::SeqCst);
    }

    // Capture where the user was before our window takes focus.
    let previous = platform::capture_foreground();

    if let Some(window) = app.get_webview_window("quick") {
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }

    let builder = WebviewWindowBuilder::new(
        app,
        "quick",
        WebviewUrl::App("index.html?window=quick".into()),
    )
    .title("JANUS — Quick Paste")
    .inner_size(720.0, 520.0)
    .min_inner_size(560.0, 360.0)
    .resizable(true)
    .decorations(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .center()
    .visible(true);

    match builder.build() {
        Ok(window) => {
            let _ = window.set_focus();
            if previous.is_none() {
                tracing::debug!("quick window opened without a previous foreground window");
            }
        }
        Err(error) => {
            QUICK_WINDOW_OPEN.store(false, Ordering::SeqCst);
            tracing::error!("failed to create quick window: {error}");
            platform::restore_previous();
        }
    }
}

pub fn hide_quick(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("quick") {
        let _ = window.hide();
    }
    platform::restore_previous();
}

pub fn quit(app: &AppHandle) {
    app.exit(0);
}
