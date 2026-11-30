# JANUS — Technical Risks & Mitigations

## 1. Toolchain (blocking for verification)
Tauri 2 on Windows needs Rust (MSVC toolchain), Visual Studio C++ build tools, and the
WebView2 runtime. None of the first two were installed initially. Installing via winget:
`Rustlang.Rust.MSVC`, `Microsoft.VisualStudio.2022.BuildTools` (VCTools + Win11 SDK).
Session is non-admin. The first attempt failed with 0x80070070 (C: disk full), a retry
targeting `X:` failed with 1602 (UAC cancellation). Fallback adopted: MSYS2 MinGW-w64 GCC
plus the standalone Rust GNU toolchain. Tauri 2 supports this target (tauri-build copies
WebView2Loader.dll for GNU targets); it is less battle-tested than MSVC, so packaging on
MSVC remains the recommended production path. A GNU-only build also needed
`crate-type = ["rlib"]` (the cdylib DLL hit GNU ld's "export ordinal too large" limit).
Both the debug and release executables were smoke-tested: startup, DB creation and
clipboard capture into SQLite all passed.

## 2. Clipboard monitoring
- Windows clipboard is global and lock-contended. `clipboard-rs` reads can transiently
  fail; the monitor retries and never panics on read errors.
- Polling (~400 ms) is used because Windows has no reliable "clipboard changed" event.
  This is cheap but must be tuned. Adaptive idle polling is a later optimization.
- JANUS's own writes must not be re-captured. Mitigation: a suppression timestamp set
  before every programmatic clipboard write, plus hash comparison.
- Images/files need format negotiation; unsupported formats are skipped gracefully.
  Content type degrades to `unknown` rather than crashing.

## 3. Reliable paste into the previous application
True "paste into the app I was using" requires: remember foreground HWND on copy,
hide our window, `SetForegroundWindow(previousHwnd)`, then synthesize Ctrl+V via
`SendInput`. This is unreliable because of foreground-lock rules, UIPI/integrity
levels (e.g. elevated apps), and apps that don't accept synthetic input.
**Decision:** the dependable primary behaviour is *copy to clipboard + restore focus*;
the user pastes with their own Ctrl+V. An optional "simulate paste" setting is planned
but off by default and documented as best-effort.

## 4. Focus restoration for the quick interface
A frameless always-on-top webview can steal focus and fail to give it back. We capture
the previous foreground window before showing quick UI and attempt restoration on hide.
If restoration fails, the clipboard fallback still works. `SetForegroundWindow` is
called from the same thread that received the hotkey where possible.

## 5. Source application detection
`GetForegroundWindow` + `GetWindowThreadProcessId` gives the app that was foreground
when the copy happened — a good approximation, not a guarantee (background copies by
an app won't be attributed correctly). Documented in the UI.

## 6. Sensitive data detection
Regex/heuristic only (private keys, tokens, `password=`, API key shapes, etc.). It will
have false positives and false negatives. Never advertised as perfect; users get an
on/off setting and excluded-app list. Clear-history is always available.

## 7. Performance at scale
Search over thousands of entries uses FTS5 and indexed filters; the list is virtualized
or windowed via pagination. Images are stored on disk and referenced by path, not as
huge BLOBs fetched into the UI list.

## 8. Security of local storage
DB file created under `%APPDATA%\janus` with user-only ACL where feasible. Contents are
plain local data (not encrypted at rest in v1) — documented honestly. No telemetry,
no network calls at runtime.
