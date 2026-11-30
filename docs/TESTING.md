# JANUS — How to test

## 1. Fastest path: run the built app

No build needed — the verified binaries are already in the repo:

```powershell
# Release executable
& 'X:\janus\src-tauri\target\release\janus.exe'

# Or install one of the bundles (installs per-user, creates tray icon)
& 'X:\janus\src-tauri\target\release\bundle\nsis\JANUS_0.1.0_x64-setup.exe'
& 'X:\janus\src-tauri\target\release\bundle\msi\JANUS_0.1.0_x64_en-US.msi'
```

The app starts with a main window and a tray icon. Closing the main window hides it to
the tray; monitoring continues in the background.

## 2. Automated end-to-end smoke test

This starts JANUS, copies a unique marker string to the Windows clipboard, and verifies
the entry was written to SQLite. It **deletes the existing database first** so use a
throwaway profile or accept losing history.

```powershell
cd X:\janus
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\smoke-test.ps1
```

Expected output:

```
PASS: process alive, database created, clipboard entry persisted (JANUS-SMOKE-…)
```

To test a different binary (e.g. the debug build):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\smoke-test.ps1 -Exe 'X:\janus\src-tauri\target\debug\janus.exe'
```

## 3. Developer / rebuild workflow

MSVC build tools could not be installed on this machine, so set the GNU toolchain env
before any `cargo` or `tauri` command:

```powershell
$env:RUSTUP_HOME = 'X:\rustup'
$env:CARGO_HOME  = 'X:\cargo'
$env:Path        = 'X:\cargo\bin;C:\msys64\mingw64\bin;' + $env:Path
```

Then:

```powershell
npm run typecheck
npm run build
cd src-tauri; cargo test --features test-utils; cd ..
npm run tauri dev
npm run tauri build
```

`scripts/check-rust-gnu.ps1` runs the Rust checks with the env already set. The
`test-utils` feature excludes the native window/tray/dialog modules from test builds so the
unit tests link only the pure logic; it is required because the GNU test harness otherwise
loads `comctl32!TaskDialogIndirect` without a Windows activation manifest.

Live Windows checks already performed:
- `Ctrl+Shift+V` opens the quick palette (window list changes to "JANUS - Quick Paste")
- `Ctrl+Shift+P` pauses capture: a copied marker is not stored; pressing again resumes and
  the next marker is stored
- Copying text from Windows writes an entry to SQLite within ~1 second

## 4. Manual acceptance checklist

Do these with the app running and another window (e.g. Notepad) focused:

| # | Test | Expected |
| --- | --- | --- |
| 1 | Copy text in Notepad | Entry appears in All History within ~1 s |
| 2 | Copy several different items | All appear, grouped as Today / Yesterday / Earlier |
| 3 | Type part of copied text in JANUS search | Matching entries only, results update immediately |
| 4 | Select an entry, click Copy, paste into Notepad with Ctrl+V | Original text is pasted unchanged |
| 5 | Press Ctrl+Shift+V from Notepad | Centered quick palette opens, search focused |
| 6 | In quick palette: ↓/↑, Enter, Esc, Delete, Alt+F, Alt+P | Navigate, copy+close, close, delete, favorite, pin |
| 7 | Pin an entry; create a collection; move a pinned snippet into it | Both survive a history clear |
| 8 | Quit and relaunch JANUS | History, pins and collections are still there |
| 9 | Close the main window (X) | Window disappears but tray icon remains; copy still captured |
| 10 | Press Ctrl+Shift+P (or tray → pause/resume) | Status shows paused / resumed; capture stops / starts |
| 11 | Settings → Privacy → Clear ordinary history | Ordinary entries gone, pinned/favorites kept |
| 12 | Disable network / work offline | Everything still works — no network dependency |

Extra checks:

- Copy a URL, a code block and a screenshot; confirm type badges (link/code/image) and
  syntax-highlighted preview.
- Copy the same text twice: only one entry should exist (duplicate handling).
- Settings → Storage → Export / Import backup round-trip.
- Copy `password=hunter2secret` with sensitive filtering on: it should be skipped.

## 5. Useful locations and diagnostics

- Database: `%APPDATA%\com.janus.clipboard\janus.sqlite` (plus `-wal`/`-shm`)
- Captured images: `%APPDATA%\com.janus.clipboard\images\`
- Full reset: quit JANUS, delete `%APPDATA%\com.janus.clipboard`, relaunch — or use
  Settings → Storage → Delete everything.
- Logs: the **debug** executable has a console and prints tracing output. For more detail:
  ```powershell
  $env:RUST_LOG = 'janus=debug,tauri=warn'
  & 'X:\janus\src-tauri\target\debug\janus.exe'
  ```
  Release builds are windowless (`windows_subsystem = "windows"`), so use the debug exe
  when diagnosing startup or hotkey problems.
- Verify a hotkey conflict: debug log should say `registered quick shortcut Ctrl+Shift+V`.
  If another app owns that combination, change it in Settings → General and save.

## 6. Known caveats while testing

- `Enter` in the quick palette copies and restores focus — press your own `Ctrl+V`.
  `Ctrl+Enter` attempts a direct synthetic paste but may be blocked by Windows UIPI,
  especially in elevated apps.
- Source application is the foreground window at copy time (approximate).
- Sensitive-data filtering is heuristic; it can miss secrets or flag harmless text.
