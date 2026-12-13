use std::ffi::c_void;
use std::path::Path;
use std::sync::atomic::{AtomicIsize, Ordering};

use windows::Win32::Foundation::{CloseHandle, HANDLE, HWND};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_FORMAT, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    SendInput, INPUT, INPUT_KEYBOARD, KEYBD_EVENT_FLAGS, KEYBDINPUT, KEYEVENTF_KEYUP, VK_CONTROL,
    VK_V, VIRTUAL_KEY,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, GetWindowThreadProcessId, SetForegroundWindow,
};

static PREVIOUS_FOREGROUND: AtomicIsize = AtomicIsize::new(0);

fn hwnd_value(hwnd: HWND) -> isize {
    hwnd.0 as isize
}

fn hwnd_from(value: isize) -> HWND {
    HWND(value as *mut c_void)
}

/// Name of the application that was foreground when a copy happened.
/// This is an approximation: background copies cannot be attributed reliably.
pub fn foreground_app_name() -> Option<String> {
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd_value(hwnd) == 0 {
            return None;
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == 0 {
            return None;
        }
        let process: HANDLE = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buffer = vec![0u16; 512];
        let mut size = buffer.len() as u32;
        let result = QueryFullProcessImageNameW(
            process,
            PROCESS_NAME_FORMAT(0),
            windows::core::PWSTR::from_raw(buffer.as_mut_ptr()),
            &mut size,
        );
        let _ = CloseHandle(process);
        result.ok()?;
        if size == 0 || size as usize > buffer.len() {
            return None;
        }
        let full = String::from_utf16_lossy(&buffer[..size as usize]);
        Path::new(&full)
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
    }
}

pub fn capture_foreground() -> Option<isize> {
    let value = hwnd_value(unsafe { GetForegroundWindow() });
    if value != 0 {
        PREVIOUS_FOREGROUND.store(value, Ordering::SeqCst);
        Some(value)
    } else {
        None
    }
}

pub fn restore_foreground(value: isize) {
    if value == 0 {
        return;
    }
    // Only restore focus. ShowWindow(SW_RESTORE) here can drop a
    // maximized/fullscreen window back to a normal size, which the user
    // perceives as the app being minimized.
    unsafe {
        let hwnd = hwnd_from(value);
        let _ = SetForegroundWindow(hwnd);
    }
}

pub fn restore_previous() {
    let hwnd = PREVIOUS_FOREGROUND.swap(0, Ordering::SeqCst);
    restore_foreground(hwnd);
}


/// Best-effort Ctrl+V synthesis. Returns true only if all events were queued.
/// This can fail against elevated applications due to UIPI.
pub fn simulate_paste() -> bool {
    unsafe {
        let inputs = [
            key_event(VK_CONTROL, KEYBD_EVENT_FLAGS::default()),
            key_event(VK_V, KEYBD_EVENT_FLAGS::default()),
            key_event(VK_V, KEYEVENTF_KEYUP),
            key_event(VK_CONTROL, KEYEVENTF_KEYUP),
        ];
        let sent = SendInput(&inputs, std::mem::size_of::<INPUT>() as i32);
        sent as usize == inputs.len()
    }
}

unsafe fn key_event(vk: VIRTUAL_KEY, flags: KEYBD_EVENT_FLAGS) -> INPUT {
    let mut input = INPUT::default();
    input.r#type = INPUT_KEYBOARD;
    input.Anonymous.ki = KEYBDINPUT {
        wVk: vk,
        wScan: 0,
        dwFlags: flags,
        time: 0,
        dwExtraInfo: 0,
    };
    input
}
