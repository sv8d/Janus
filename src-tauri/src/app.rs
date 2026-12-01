use std::time::Duration;

use rusqlite::Connection;
use tauri::{App, AppHandle, Builder, Manager, WindowEvent};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

use crate::{
    clipboard, commands, db, hotkeys, state::AppState, tray, window_manager,
};

pub fn run() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("janus=info,tauri=warn")),
        )
        .without_time()
        .init();

    Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            window_manager::show_main(app);
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--autostart"]),
        ))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(setup)
        .on_window_event(|window, event| {
            match event {
                WindowEvent::CloseRequested { api, .. } => {
                    if window.label() == "main" {
                        let minimize = window
                            .state::<AppState>()
                            .settings()
                            .map(|settings| settings.minimize_to_tray)
                            .unwrap_or(true);
                        if minimize {
                            api.prevent_close();
                            let _ = window.hide();
                        }
                    }
                }
                WindowEvent::Destroyed => {
                    if window.label() == "quick" {
                        window_manager::on_quick_destroyed();
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::entries::list_entries,
            commands::entries::get_entry,
            commands::entries::create_snippet,
            commands::entries::update_entry,
            commands::entries::delete_entries,
            commands::entries::restore_entry,
            commands::entries::clear_history,
            commands::entries::clear_all_data,
            commands::entries::copy_entry,
            commands::entries::get_entry_image,
            commands::entries::copy_text,
            commands::collections::list_collections,
            commands::collections::create_collection,
            commands::collections::rename_collection,
            commands::collections::delete_collection,
            commands::collections::move_entries,
            commands::settings_cmd::get_settings,
            commands::settings_cmd::update_settings,
            commands::settings_cmd::get_storage_stats,
            commands::settings_cmd::export_history,
            commands::settings_cmd::import_history,
            commands::system::get_monitor_status,
            commands::system::pause_monitoring,
            commands::system::resume_monitoring,
            commands::system::toggle_monitoring,
            commands::system::reregister_shortcuts,
            commands::system::open_main_window,
            commands::system::open_quick_window,
            commands::system::show_quick_window,
            commands::system::close_quick_window,
            commands::system::restore_previous_window,
            commands::system::simulate_paste_into_previous_window,
            commands::system::quit_app,
            commands::system::get_app_info,
        ])
        .run(tauri::generate_context!())
        .expect("failed to launch JANUS");
}

fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let handle = app.handle().clone();
    let data_dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&data_dir)?;
    let images_dir = data_dir.join("images");
    std::fs::create_dir_all(&images_dir)?;

    let db_path = data_dir.join("janus.sqlite");
    let mut connection = Connection::open(&db_path)?;
    connection.busy_timeout(Duration::from_secs(5))?;
    connection.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;")?;
    db::run_migrations(&mut connection)?;

    let state = AppState::new(connection, images_dir);
    app.manage(state.clone());

    let settings = state.settings().unwrap_or_default();
    apply_autostart(app.handle(), settings.launch_at_startup);

    // Repair legacy image rows that were deduplicated by their generated file path.
    {
        let db = state.db();
        let removed = db::cleanup::dedupe_images(&db, state.images_dir()).unwrap_or(0);
        if removed > 0 {
            tracing::info!("removed {removed} duplicate image entries");
        }
    }

    // Enforce retention once at startup; the monitor keeps doing this periodically.
    {
        let db = state.db();
        let removed = db::repo::enforce_retention(&db, &settings).unwrap_or(0);
        if removed > 0 {
            tracing::info!("startup retention removed {removed} entries");
        }
    }

    tray::setup(app)?;
    hotkeys::register(&handle);
    clipboard::monitor::spawn(handle, state);

    tracing::info!("JANUS ready — data at {}", data_dir.display());
    Ok(())
}

fn apply_autostart(app: &AppHandle, enabled: bool) {
    let manager = app.autolaunch();
    let result = if enabled {
        manager.enable()
    } else {
        manager.disable()
    };
    if let Err(error) = result {
        tracing::warn!("could not update startup registration: {error}");
    }
}
