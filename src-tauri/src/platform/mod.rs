#[cfg(windows)]
mod windows;

#[cfg(windows)]
#[allow(unused_imports)]
pub use windows::{
    capture_foreground, foreground_app_name, restore_foreground, restore_previous, simulate_paste,
};

#[cfg(not(windows))]
pub fn foreground_app_name() -> Option<String> {
    None
}

#[cfg(not(windows))]
pub fn capture_foreground() -> Option<isize> {
    None
}

#[cfg(not(windows))]
pub fn restore_foreground(_hwnd: isize) {}

#[cfg(not(windows))]
pub fn restore_previous() {}

#[cfg(not(windows))]
pub fn simulate_paste() -> bool {
    false
}
