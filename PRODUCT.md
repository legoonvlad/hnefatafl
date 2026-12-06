# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Players of asymmetric abstract strategy and Nordic board games (solo against AI or two players sharing one screen) on desktop and mobile browsers, as well as offline via the standalone single-file HTML build.

## Product Purpose

Deliver a responsive, deeply tactical 11×11 Fetlar Hnefatafl experience («Лесное святилище») set directly on the author's hand-drawn forest clearing illustration, combining physical stone-piece interaction, strong explainable AI, full match chronology with shareable URLs, and atmospheric audio.

## Positioning

Unlike generic grid-only board games or static prototypes, Hnefatafl v2 integrates 1:1 physical pointer drag-and-drop, a live tactical threat radar, an iterative-deepening Zobrist AI with Russian move explanations («Совет мудреца»), and complete non-destructive move scrubbing directly atop the original hand-painted sanctuary artwork.

## Operating Context

- Runs in any modern desktop or mobile browser via Vite/Cloudflare Sites (`dist/client` + `worker/index.js`) and as a zero-dependency standalone offline file (`../Играть-v2.html`).
- Preserves existing `game/` and `Играть.html` untouched for side-by-side comparison.

## Capabilities and Constraints

- **Ruleset:** 11×11 Fetlar Hnefatafl (24 Raiders vs 12 Guards + 1 King on central Throne `F6`, 4 corner Refuges, custodial captures, 4-sided inland / 3-sided edge King capture, threefold repetition draw, blocked-player defeat).
- **Game Modes:** Solo vs 4-tier AI (`Разведчик`, `Воин`, `Ярл`, `Конунг`) and local 2-player pass-and-play (`Вдвоём за доской`).
- **Tactical Tools:** Live evaluation bar, optional King escape & vulnerability threat radar, AI move hint with tactical reasoning, full move chronicle with playback/branching, and `#saga=` URL sharing.
- **Offline Constraint:** All fonts, images, audio, polyfills, and AI Web Worker must bundle into a single standalone HTML file with zero external network requests.

## Brand Commitments

- **Original Board Art (Binding):** Strictly preserve the author's original `sanctuary.webp` clearing illustration and hand-drawn pieces (`raider.webp`, `guard.webp`, `king.webp`, `raider-portrait.webp`, `guard-portrait.webp`, `northern-march.webp`), plus the original 63.5s score `mountain-pass.ogg/.mp3`.
- **Stone Grid Calibration:** Maintain exact stone cell alignment (`left: 29.71%; top: 12.50%; width: 41.21%; height: 75.65%`) over the 16:9 `sanctuary.webp` scene.

## Evidence on Hand

- `public/assets/sanctuary.webp`, `northern-march.webp`, `raider.webp`, `guard.webp`, `king.webp`, `raider-portrait.webp`, `guard-portrait.webp`
- `public/assets/mountain-pass.ogg`, `mountain-pass.mp3`
- `public/author.json`, `public/third-party-notices.txt`

## Product Principles

1. **Board First:** Keep the 11×11 sanctuary clearing, turn state, and primary controls visible within a single desktop viewport without scrolling.
2. **Direct Physicality:** Pieces track the finger/cursor 1:1 during drag and settle with velocity-aware spring physics and layered stone acoustics.
3. **Transparent Tactics:** Never hide game state; make last moves, King escape corridors, and AI reasoning legible on demand without cluttering default play.
4. **Zero-Friction Portability:** Every feature works identically online and in the single-file offline `Играть-v2.html`.
