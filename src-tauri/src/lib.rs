#[cfg(not(feature = "test-utils"))]
mod app;
pub mod clipboard;
#[cfg(not(feature = "test-utils"))]
mod commands;
pub mod db;
pub mod error;
#[cfg(not(feature = "test-utils"))]
mod hotkeys;
pub mod models;
#[cfg(not(feature = "test-utils"))]
mod platform;
#[cfg(not(feature = "test-utils"))]
mod state;
#[cfg(not(feature = "test-utils"))]
mod tray;
#[cfg(not(feature = "test-utils"))]
mod window_manager;

#[cfg(not(feature = "test-utils"))]
pub use app::run;
