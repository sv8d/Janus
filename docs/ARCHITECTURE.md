# JANUS — Architecture & Development Plan

Local-first Windows clipboard manager. No server, no account, no cloud, no mandatory AI.

## 1. Environment findings (verified 2026-11-29)

| Tool | Status |
| --- | --- |
| Windows 11 Pro (10.0.26300) | OK |
| Node.js 24.13.0 / npm 11.6.2 | OK |
| Git 2.51.0 | OK |
| pnpm / yarn / bun | not installed — **npm is the package manager** |
| Rust / cargo / rustup | **not installed** — installing `Rustlang.Rust.MSVC` |
| MSVC C++ build tools + Windows SDK | **not installed** — installing VS BuildTools 2022 |
| Network | reachable (rust-lang.org HTTP 200) |
| Disk | 418 GB free on `X:` |

Tauri 2 cannot compile on Windows without Rust + MSVC. Toolchain installation is in
progress; compilation verification is gated on it. See `docs/RISKS.md`.

## 2. Technology stack (chosen after compatibility check)

- **Tauri 2** + **React 19** + **TypeScript 5** + **Vite 7** (Node 24 supported).
- **Rust** backend: `tauri` 2, `rusqlite` (bundled SQLite — no system dependency),
  `clipboard-rs` (Windows clipboard incl. image/file formats), `tauri-plugin-global-shortcut`,
  `tauri-plugin-autostart`, `tauri-plugin-dialog`, `windows` crate (foreground window /
  process identification / optional paste simulation), `sha2`, `chrono`, `uuid`, `regex`, `tracing`.
- Plugins are pinned to versions compatible with the pinned Tauri 2 release.
- Frontend: `zustand` (state), `@tauri-apps/api`, `@fontsource/inter` +
  `@fontsource/jetbrains-mono` (offline fonts), `lucide-react` (icons), `highlight.js`
  (offline syntax highlighting). No component framework.

Rationale for `rusqlite` over `tauri-plugin-sql`: we need explicit schema migrations,
FTS5 indexes, retention enforcement, and privacy filtering in the native layer where
clipboard data first arrives. A thin command API keeps all DB access in one place.

## 3. Folder structure

```
janus/
├── docs/                      ARCHITECTURE.md, RISKS.md, STATUS.md
├── index.html
├── package.json  tsconfig.json  tsconfig.node.json  vite.config.ts
├── src/                       React frontend
│   ├── main.tsx  App.tsx
│   ├── styles/                tokens.css, global.css, components.css
│   ├── components/            Button, IconButton, EmptyState, Modal, Toast, etc.
│   ├── features/
│   │   ├── clipboard/         history list, entry card, previews, copy actions
│   │   ├── search/            search bar, filters, grouped results
│   │   ├── collections/       collection sidebar, manager
│   │   ├── settings/          general, clipboard, privacy, storage pages
│   │   ├── quick/             command-palette quick interface
│   │   └── details/           detail/preview panel
│   ├── hooks/                 useClipboardEvents, useHotkeys, useDebounce
│   ├── services/              typed invoke wrappers (tauri API boundary)
│   ├── stores/                zustand stores (entries, settings, ui)
│   ├── types/                 shared TS domain types
│   └── utils/                 format, date, language, sanitize helpers
└── src-tauri/
    ├── Cargo.toml  build.rs  tauri.conf.json
    ├── capabilities/default.json
    ├── icons/
    ├── migrations/001_init.sql
    └── src/
        ├── main.rs  lib.rs
        ├── app.rs                 setup, single-instance, lifecycle
        ├── state.rs               AppState (db pool, monitor control, settings cache)
        ├── db/{mod,migrations,repo}.rs
        ├── models/                Entry, Collection, Settings, enums
        ├── commands/{entries,collections,settings,clipboard,system}.rs
        ├── clipboard/{mod,monitor,formats,sensitive}.rs
        ├── platform/{windows,mod}.rs   foreground app, focus, optional paste
        ├── hotkeys.rs  tray.rs  windows.rs
        └── error.rs
```

## 4. Data model (SQLite, FTS5)

`entries`: id, content BLOB/TEXT, content_type, content_hash (unique-ish, indexed),
title, preview, source_app, is_pinned, is_favorite, collection_id, created_at,
updated_at, language, char_count, byte_size.
`collections`: id, name, icon, color, created_at.
`settings`: key/value JSON (single row or kv table).
`entries_fts`: FTS5 virtual table over text content/title/url for instant search.

Migrations are versioned SQL files applied in order at startup and recorded in
`schema_migrations`. Retention runs on startup and on a timer; pinned/favorite entries
are preserved.

## 5. Runtime behaviour

- One background clipboard monitor polls at ~400 ms, hashes content, skips identical
  repeats, skips writes originating from JANUS, applies sensitive-content and
  excluded-app filters, then inserts into SQLite.
- `tauri::emit("clipboard://changed", entry)` pushes new entries to open windows.
- Main window close → hide to tray (configurable). Tray: Open, Quick paste, Pause/Resume, Quit.
- Quick window: frameless, always-on-top, centered, ~720×480, search auto-focused,
  arrow navigation, Enter copy, Delete/F favorite, Esc hide.
- Paste strategy: primary = write selected content to clipboard + restore previous window
  focus; optional simulated Ctrl+V (setting, default off) because it is not reliable
  across privilege boundaries. See RISKS.md.

## 6. Phases

1. **Foundation** — scaffold, configs, migrations, DB layer, app shell + visual system.
2. **Clipboard engine** — monitor, persistence, dedupe, restart safety.
3. **Core experience** — search, filters, previews, copy, keyboard nav, quick UI.
4. **Organization** — favorites, snippets, collections, CRUD.
5. **Windows integration** — global shortcuts, tray, background, startup, focus.
6. **Privacy & polish** — sensitive filtering, retention, export/import, perf.
7. **Testing & packaging** — workflow tests, MSI/NSIS installer.

Each phase ends with `npm run typecheck`, `cargo check`, and a status update in
`docs/STATUS.md`.
