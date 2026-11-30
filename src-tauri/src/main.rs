// Prevents an additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(feature = "test-utils")]
fn main() {}

#[cfg(not(feature = "test-utils"))]
fn main() {
    janus_lib::run()
}
