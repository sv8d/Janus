use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    App, Emitter, Manager,
};

use crate::window_manager;

pub fn setup(app: &App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open JANUS", true, None::<&str>)?;
    let quick = MenuItem::with_id(app, "quick", "Quick clipboard (Ctrl+Shift+V)", true, None::<&str>)?;
    let pause = MenuItem::with_id(app, "pause", "Pause / resume monitoring", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit JANUS", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &quick, &pause, &quit])?;

    let icon = app
        .default_window_icon()
        .cloned()
        .expect("JANUS icon must be bundled");

    TrayIconBuilder::with_id("main")
        .icon(icon)
        .tooltip("JANUS — Your clipboard has a memory")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => window_manager::show_main(app),
            "quick" => window_manager::open_quick(app),
            "pause" => {
                let paused = app.state::<crate::state::AppState>().toggle_paused();
                let _ = app.emit("monitor://status", paused);
            }
            "quit" => window_manager::quit(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                window_manager::show_main(tray.app_handle());
            }
        })
        .build(app)?;

    Ok(())
}
