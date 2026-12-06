# Design System — Hnefatafl v2 («Лесное святилище»)

## Visual Direction
An Operate-mode tactical board game set directly onto the author's original hand-painted forest clearing (`sanctuary.webp`). The dark obsidian-and-slate arena frames the 16:9 artwork inside a single desktop viewport so the player reads turn state, faction balance, and board geometry at a glance, while the lower parchment guide shifts into a warm light reading surface.

## Typography
- **Display Serif:** `Philosopher` (`@fontsource/philosopher`, weights `400`, `700`, Cyrillic + Latin) — chiseled Nordic-editorial character for titles, faction names, and section headings (`text-wrap: balance`).
- **UI & Tabular Sans:** `Golos Text` (`@fontsource/golos-text`, weights `400`, `500`, `600`, Cyrillic + Latin) — crisp legibility at 11–15px with `font-variant-numeric: tabular-nums` across coordinates, piece counts, evaluation percentages, and move chronicle plies.

## Color Roles
- **Arena Grounds:** Pine Obsidian `#0d151e`, Sanctuary Ink `#152231`, Floating Wing Panel `#162230ee` with `backdrop-filter: blur(8px)`.
- **Faction Accents:** Raider Cinnabar `#9b4034` / `#c05849`; Guard Fjord Steel `#3f6285` / `#8fc0e6`.
- **Accents & Highlights:** Aged Bronze `#b89762`, Sanctuary Gold `#dfc084` / `#f8deaa`, Focus Ring `#ffd584`, Hint Emerald `#9de3b0`.
- **Editorial Parchment:** `#e5d9bf` → `#d7c7a7` with Charcoal ink `#242c38`.

## Board Geometry & Medallions
- `.world` maintains `aspect-ratio: 16 / 9`, scaled on desktop (`>= 1120px`) via `width: min(100%, calc((100dvh - 96px) * 16 / 9))` so the entire board and floating tactical wings fit in one viewport.
- `.stone-field` sits at `left: 29.71%; top: 12.50%; width: 41.21%; height: 75.65%` to match the 121 drawn stones on `sanctuary.webp`.
- Tokens render inside `.medallion` frames with subtle bevels, contact shadows, and danger rings when threatened.

## Motion & Gestures
- **1:1 Drag:** `useBoardDrag` drives `.drag-ghost` via direct `translate3d(...)` writes during `pointermove`, with orthogonal rail damping and `setPointerCapture`.
- **Release & Flight:** `BoardMotion` settles drag-released moves from their exact `releaseOffset` and animates click/AI moves along stone paths via Web Animations API.
- **Top-Layer & Accordions:** `<dialog>` uses `closedby="any"` + `@starting-style` + `transition-behavior: allow-discrete` with JS fallbacks for unsupported browsers; `<details>` uses `::details-content` with `interpolate-size: allow-keywords`.
- **Reduced Motion:** Scoped per component with `@media (prefers-reduced-motion: no-preference)` and `@media (prefers-reduced-motion: reduce)`.
