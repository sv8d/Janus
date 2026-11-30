# JANUS — Development Status

Legend: `[ ]` not started · `[~]` in progress · `[x]` done & verified · `[!]` done but unverified/unreliable

## Verification results
- `npm run typecheck` — passes
- `npm run build` — passes (frontend)
- `cargo check --all-targets` — passes
- `cargo test` — 5/5 pass
- `tauri build --no-bundle` — release exe produced
- `scripts/smoke-test.ps1` (debug exe) — **PASS**: app starts, DB created, copied text persisted
- Startup bug found and fixed: Tauri state was managed as `Arc<AppState>` but requested as `AppState` (panic at startup). `AppState` is now cheaply cloneable.
- FTS5 bug found and fixed by unit tests: `MATCH` must use the table name, not a join alias.

## Phase 1 — Foundation
- [x] Environment inspected; architecture & risk docs written
- [x] Toolchain: Rust GNU installed on `X:` + MSYS2 MinGW GCC (MSVC installer blocked by disk/UAC)
- [x] Version compatibility checked; Tauri pinned to 2.12.7 (2.13 GTK conflict with plugins)
- [x] Tauri 2 + React 19 + TS 5 + Vite 7 scaffold, configs, migrations, visual system
- [x] All static checks pass

## Phase 2 — Clipboard Engine
- [x] Monitor, persistence, dedupe, restart-safe migrations
- [x] End-to-end clipboard capture verified (`scripts/smoke-test.ps1`)

## Phase 3 — Core Experience
- [x] FTS5 search, filters, previews, copy, keyboard nav, quick interface — typechecked/build verified
- [ ] Manual keyboard/GUI walkthrough of quick palette (interactive desktop not available here)

## Phase 4 — Organization
- [x] Favorites, snippets, collections, CRUD — typechecked/build verified

## Phase 5 — Windows Integration
- [x] Global shortcuts registered successfully (debug run log), tray, background, startup, focus
- [!] `Ctrl+Enter` direct paste is best-effort (documented)

## Phase 6 — Privacy & Polish
- [x] Sensitive filtering, retention, export/import — unit/type verified

## Phase 7 — Testing & Packaging
- [x] Release rebuild with startup fix; `scripts/smoke-test.ps1` **PASS** against release exe
- [x] Installer build succeeded with GNU toolchain:
  - `src-tauri/target/release/bundle/msi/JANUS_0.1.0_x64_en-US.msi` (5.49 MB)
  - `src-tauri/target/release/bundle/nsis/JANUS_0.1.0_x64-setup.exe` (4.22 MB)

## Image duplication bug fixed (user-reported)
- Cause: image entries were hashed by their generated UUID file path, so every re-read of
  the same clipboard image created a new entry. UI also printed the preview twice because
  the title fell back to the preview for image rows.
- Fix: hash actual image bytes for dedupe, delete the redundant saved file when an entry is
  skipped, use a type label as the fallback title, and run a one-time startup repair that
  groups existing image files by content hash, keeps the newest row and rewrites its hash.
- Verified against real data: 135 entries / 130 image rows / 3 distinct images →
  8 entries / 3 image rows / 0 duplicate groups. Copying the same image repeatedly adds
  no further entries (`scripts/test-image-dedupe.ps1`).

## UI/UX overhaul (Classical Marble × Modern Hellenic)
- Replaced the glass-console presentation with a bright marble design system: warm stone
  palette, Cormorant Garamond wordmark/titles, Inter interface, JetBrains Mono metadata,
  ruled editorial timeline, museum-label inspector, geometric two-arc JANUS mark.
- Added Overview and Saved Snippets screens; collections are a ruled library list;
  history rows have a right-click context menu; quick palette uses the marble surface.
- Default theme is Marble White; the existing dark/light/system setting still works.
- No backend, database or native integration rewritten.
- Verified: `npm run typecheck`, production build, MSI/NSIS release build, app restart and
  live clipboard capture (`captured=1`). Browser preview tooling was unavailable in this
  session, so no pixel-level visual review was possible.

## Earlier UI/UX overhaul (glass console)
- Replaced every screen and the entire visual system: floating navigation rail, atmospheric
  bokeh field, frosted glass surfaces with luminous hairline borders, restrained amber state,
  a flowing timeline of translucent history rows, a floating inspector, segmented settings,
  a new Collections manager, and a centered luminous quick command surface.
- Removed duplicated delete dialogs (one shared `ConfirmDialog`), dead `EntryRow` compact
  variant and unused image-path helpers.
- Verified with `npm run typecheck`, browser snapshots at wide/compact widths, and navigation
  through History → Collections → Settings → Quick palette.

## Native menu bar removed
- The Windows native menu bar (`app.set_menu`) duplicated rail/tray controls and overlapped
  the app header. It is removed. All actions remain available: New Snippet and Settings in
  the rail, Quick Clipboard via `Ctrl+Shift+V`, Pause via `Ctrl+Shift+P`, Clear History in
  the header More menu, Quit in the tray. `Ctrl+,` still opens Settings via the frontend.
- Verified `GetMenu(mainWindow) == 0` and that `Ctrl+,` opens the Settings view.

## Verification pass — bugs found and fixed
- **Unit tests could not run on GNU Windows:** the test harness loaded `comctl32!TaskDialogIndirect`
  without an activation manifest (`STATUS_ENTRYPOINT_NOT_FOUND`). Native app modules are now
  excluded from test builds via the `test-utils` feature; all 6 integration tests pass with
  `cargo test --features test-utils`.
- **Duplicate quick windows:** rapid `Ctrl+Shift+V` events could create two quick-paste windows.
  An atomic guard in `window_manager.rs` now ensures a single quick window; verified by
  pressing the shortcut twice and enumerating windows (one quick window remains).
- **Developer-mode setting was inert:** code previews now render plain (no highlighting) when
  developer mode is off.
- **Collection icons were cosmetic:** saved icon choices now render their corresponding icons.
- Live checks on the final release binary: startup, clipboard capture, pause/resume hotkey,
  quick palette open, Escape close. Final state: app running with only the main window open.

## Not interactively verified in this environment
Global hotkey while another app is focused, quick-palette keyboard navigation,
minimize-to-tray behaviour, focus restoration, tray menu, collection/snippet UI flows,
image/file clipboard formats, and offline operation. These are implemented and compile,
but require a human at the Windows desktop to confirm.
