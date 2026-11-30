# JANUS

> *He who faces both directions sees everything that has passed and everything yet to come.*

---

In Roman myth, Janus is the god of thresholds — of doorways, transitions, and the moment between what was and what will be. He alone among the gods looks in two directions simultaneously: backward into memory, forward into action. Every passage you make, every boundary you cross, he stands at the gate and watches.

Your clipboard is a threshold.

Every fragment of text, every URL, every block of code you copy is a moment of intention — something pulled from one context and carried toward another. But the moment you copy something new, the old is gone. The threshold closes. That thought, that password, that carefully crafted sentence: vanished, as if it never passed through your hands.

**JANUS gives the threshold a memory.**

---

## What it is

A local-first, keyboard-driven clipboard manager for Windows. Every piece of text, code, link, or image that crosses your clipboard is captured, indexed, and held — instantly searchable, organized by type, grouped by time, and yours alone.

Built with Tauri 2, React, TypeScript, Rust, and SQLite. No account. No cloud. No telemetry. No mandatory AI. Works entirely offline. The god of doorways does not report to anyone.

## What it remembers

- **Everything that passed through** — automatic capture with duplicate detection and source-application metadata
- **What it was** — developer-friendly code detection, syntax highlighting, JSON pretty-printing, type classification across text, code, links, images, and files
- **When and where** — timestamps, source application, editorial timeline grouped by date
- **What you marked as important** — pinned entries, favorites, custom titles, and five organizing collections
- **Your saved incantations** — snippet storage for text you summon again and again

## The two faces

Like Janus himself, the app presents two faces depending on how you approach it:

**The Archive** — the full main window. A three-column temple: a narrow pilaster sidebar leads through Overview, History, Favorites, Collections, Snippets, and Settings. The center column is a ruled editorial timeline of everything that has passed. The right column is an inspector that reads like a museum label — every detail of the selected entry, calm and precise.

**The Oracle** — the quick-paste palette (`Ctrl+Shift+V` by default). A bright, frameless surface that rises from nothing, centers itself on your screen, and waits. Search, arrow, Enter — the entry is in your clipboard and focus has already returned to the window you came from. Then it is gone. The threshold closes. You never had to leave.

## The visual language

JANUS speaks in warm marble and restrained gold. Marble White surfaces. Limestone hairline rules. A single Antique Gold accent that marks what is active, selected, alive. Cormorant Garamond for titles and names — the serif of inscriptions. Inter for the living interface. JetBrains Mono for the technical record.

It is a modern desktop utility that knows where it came from.

---

## Requirements

- Windows 10/11 with WebView2 Runtime
- Node.js 20+ and npm
- Rust toolchain **plus** either:
  - MSVC C++ build tools + Windows SDK (recommended), or
  - MSYS2 MinGW-w64 GCC with the Rust GNU toolchain (fallback)

## Development

```powershell
npm install
npm run typecheck      # TypeScript
npm run build          # production frontend bundle
npm run tauri dev      # full desktop app
```

To verify only the Rust side:

```powershell
cd src-tauri
cargo check
```

To produce a Windows installer:

```powershell
npm run tauri build
```

Build outputs:
- `src-tauri/target/release/janus.exe`
- `src-tauri/target/release/bundle/msi/JANUS_0.1.0_x64_en-US.msi`
- `src-tauri/target/release/bundle/nsis/JANUS_0.1.0_x64-setup.exe`

Create Desktop and Start menu shortcuts:

```powershell
powershell -File scripts\create-shortcuts.ps1
```

End-to-end smoke test (starts the app, copies text, checks SQLite):

```powershell
powershell -File scripts\smoke-test.ps1
```

App data (SQLite database, FTS index, captured images) is stored in `%APPDATA%\com.janus.clipboard`.

---

## Important limitations (by design)

- **Paste behaviour:** selecting an entry copies it to the clipboard and restores focus to the previous window. JANUS does not synthesize `Ctrl+V` by default — Windows foreground-lock rules and UIPI make that unreliable, especially for elevated apps. Press your own `Ctrl+V` to paste. In the quick palette, `Ctrl+Enter` attempts a best-effort direct paste.
- **Sensitive-data detection** is heuristic. It will miss some secrets and may flag harmless text. Never rely on it as a security boundary.
- **Source-application detection** uses the foreground window at copy time and is approximate.
- Clipboard data is stored locally in plain form (no encryption at rest in v1).

## Privacy

Everything stays on your machine. There are no network calls at runtime. Use **Settings → Privacy** to exclude applications, filter likely secrets, and clear history. Pinned and favorited entries survive ordinary history cleanup. **Settings → Storage → Delete everything** removes all data.

The god of thresholds is discreet. He remembers what you ask him to remember, and forgets what you ask him to forget.

---

*Current status, architecture notes, and risk documentation live in [`docs/`](docs/).*
