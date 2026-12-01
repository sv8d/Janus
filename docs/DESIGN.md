# JANUS visual system — Classical Marble × Modern Hellenic

## Direction

Warm stone surfaces, ruled editorial structure, and one restrained gold marker. JANUS
should read as a modern desktop utility inspired by classical architecture, not as a
historical recreation or a generic white dashboard.

## Tokens

- **Marble White** `#F7F5F0` — application canvas
- **Pure White** `#FFFFFF` — elevated surfaces and inspector
- **Limestone** `#EAE5DA` — hairline rules
- **Sandstone** `#D4C8B3` — quiet structural fills
- **Antique Gold** `#B49A70` — active navigation, selection, focus, primary actions
- **Deep Charcoal** `#343630` — primary text
- **Muted Gray** `#898A83` — secondary text

`data-theme="dark"` is an evening-marble inversion (warm charcoal surfaces, same gold).
Default is Marble White.

## Type roles

- **Cormorant Garamond** — wordmark, page titles, collection/snippet names, inspector title
- **Inter** — navigation, buttons, labels, previews, body
- **JetBrains Mono** — timestamps, metadata, code, shortcuts

## Layout

```
┌──────────┬────────────────────────────────┬───────────────┐
│ JANUS    │ Overview / Clipboard history   │ Inspector     │
│ ───────  │ ──────────────────────────────  │ ─────────     │
│ Overview │ Search ruled into the page     │ Title (serif) │
│ History  │ Text Code Links Images Files   │ content       │
│ Favorites│ ──────────────────────────────  │               │
│ Collections 14:02 Text Preview Copy       │ Copy  Pin     │
│ Snippets │ ──────────────────────────────  │ metadata      │
│ Settings │ 13:57 Code …                   │               │
└──────────┴────────────────────────────────┴───────────────┘
```

Left-aligned editorial composition throughout. The quick palette is the only centered
surface, because it is a transient command moment.

The Overview is a dashboard, not a landing hero: a shallow painting masthead carries the
page title, live capture status and primary actions; a ruled four-cell metrics strip reads
as a single instrument panel; recent captures, kept-close entries and collections sit in
bordered panels with mono metadata and tabular numerals. The painting never animates on
its own — motion is reserved for state changes.

## Principles

1. Architecture is structure: rules, margins and baselines carry hierarchy. No decorative
   columns or Greek-key repeats.
2. Gold is a state, never a wash. One memorable mark: the two-arc doorway.
3. Serif appears at defined moments only; the interface stays contemporary and readable.
4. Motion answers an action (selection, opening, confirming). Nothing idles.
5. Sunlight is a soft shadow, not a gradient.

## Motion

- Focal moment: the quick command palette settles into place on open (10px rise, 0.985
  scale, 320ms `cubic-bezier(0.16, 1, 0.3, 1)`); the window closes and is recreated each time
  so the entrance replays.
- Continuity: switching rail views fades/rises the whole view as one group (320ms); the
  inspector slides in from the right when a different entry is selected (320ms).
- Feedback: buttons and icon buttons scale to 0.97/0.92 on press (120ms), the toggle knob
  travels with the same deceleration (320ms), and selection uses a soft outline transition.
- Budget: transform and opacity only; one scrim fade for palette and modals. No per-row
  entrance loops, no bounce, no layout-driving properties.
- Accessibility: `prefers-reduced-motion` removes spatial entrance movement while keeping
  short color/opacity feedback so actions still register.
