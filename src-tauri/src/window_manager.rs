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
        // Stale flag (window was closed without us knowing): reset and fall through.
        QUICK_WINDOW_OPEN.store(false, Ordering::SeqCst);
    }

    // Capture where the user was before our window takes focus.
    let previous = platform::capture_foreground();

    if let Some(window) = app.get_webview_window("quick") {
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }

    // Spawn on a dedicated thread with a larger stack. The global-shortcut
    // callback runs on a small OS thread; WebView2 initialisation can exceed
    // its stack depth and produce a STATUS_STACK_OVERFLOW (0xcfffffff) crash.
    let app = app.clone();
    let spawn_result = std::thread::Builder::new()
        .name("quick-window-spawn".into())
        .stack_size(8 * 1024 * 1024)
        .spawn(move || {
            let builder = WebviewWindowBuilder::new(
                &app,
                "quick",
                WebviewUrl::App("quick.html".into()),
            )
            .title("JANUS — Quick Paste")
            .inner_size(720.0, 520.0)
            .min_inner_size(560.0, 360.0)
            .resizable(true)
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .center()
            .visible(false); // Hidden until frontend signals ready, prevents flash.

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
        });

    if let Err(error) = spawn_result {
        QUICK_WINDOW_OPEN.store(false, Ordering::SeqCst);
        tracing::error!("failed to spawn quick-window thread: {error}");
    }
}

pub fn hide_quick(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("quick") {
        // Hide, don't destroy: closing fires a window-destroy path that can
        // disturb the previously focused (possibly fullscreen) window.
        let _ = window.hide();
    }
    QUICK_WINDOW_OPEN.store(false, Ordering::SeqCst);
    platform::restore_previous();
}

pub fn on_quick_destroyed() {
    QUICK_WINDOW_OPEN.store(false, Ordering::SeqCst);
}

pub fn quit(app: &AppHandle) {
    app.exit(0);
}
