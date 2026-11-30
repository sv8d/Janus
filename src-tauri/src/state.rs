use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};

use clipboard_rs::ClipboardContext;
use rusqlite::Connection;

/// Cheap to clone so the same instance can be managed by Tauri and owned by the monitor thread.
#[derive(Clone)]
pub struct AppState {
    inner: Arc<AppStateInner>,
}

struct AppStateInner {
    db: Mutex<Connection>,
    images_dir: PathBuf,
    paused: AtomicBool,
    last_own_write_ms: AtomicU64,
    clipboard: Mutex<Option<ClipboardContext>>,
}

impl AppState {
    pub fn new(db: Connection, images_dir: PathBuf) -> Self {
        let clipboard = ClipboardContext::new().ok();
        Self {
            inner: Arc::new(AppStateInner {
                db: Mutex::new(db),
                images_dir,
                paused: AtomicBool::new(false),
                last_own_write_ms: AtomicU64::new(0),
                clipboard: Mutex::new(clipboard),
            }),
        }
    }

    pub fn db(&self) -> MutexGuard<'_, Connection> {
        self.inner
            .db
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub fn images_dir(&self) -> &Path {
        &self.inner.images_dir
    }

    pub fn settings(&self) -> crate::error::AppResult<crate::models::Settings> {
        crate::db::repo::get_settings(&self.db())
    }

    pub fn is_paused(&self) -> bool {
        self.inner.paused.load(Ordering::SeqCst)
            || !self.settings().map(|s| s.monitoring_enabled).unwrap_or(true)
    }

    pub fn toggle_paused(&self) -> bool {
        let next = !self.inner.paused.load(Ordering::SeqCst);
        self.inner.paused.store(next, Ordering::SeqCst);
        next
    }

    pub fn pause(&self) {
        self.inner.paused.store(true, Ordering::SeqCst);
    }

    pub fn resume(&self) {
        self.inner.paused.store(false, Ordering::SeqCst);
    }

    pub fn clipboard(&self) -> MutexGuard<'_, Option<ClipboardContext>> {
        self.inner
            .clipboard
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub fn mark_own_write(&self) {
        self.inner
            .last_own_write_ms
            .store(now_ms() as u64, Ordering::SeqCst);
    }

    pub fn is_own_write_recent(&self) -> bool {
        let last = self.inner.last_own_write_ms.load(Ordering::SeqCst);
        last != 0 && now_ms().saturating_sub(last as i64) < 1500
    }
}

pub fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}
