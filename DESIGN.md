---
name: The File
source: context/PRD.md §4 (pinned by the brief), finalised in phase 0
tokens: src/styles/tokens.css
---

# DESIGN.md: "The File"

A classified file on Umer Shahid, seen through an old CRT. Ink-black ground, bone phosphor text, signal red for stamps and the active state, a dim amber for small HUD readouts. The SUPERHOT interlude flips to a white field with red. Inspired by Black Ops dossiers and SUPERHOT; no logos, fonts, layouts, audio or copy from either.

`src/styles/tokens.css` is the code copy of everything below. Change a value there and here together.

## 1. Colour

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--ink` | `#0A0B0A` | Page ground | |
| `--ink-2` | `#111311` | Raised band (archive, contact terminal) | |
| `--ink-3` | `#1A1D1A` | Panels, table stripes | |
| `--line` | `#2B2F2B` | Hairlines, crop marks on ink | decorative |
| `--line-strong` | `#454A45` | Rules that carry structure, inputs | 3:1 UI on ink |
| `--bone` | `#E8E6DF` | Body text, display type | 15.8:1 on ink |
| `--bone-dim` | `#9E9B91` | Secondary text, metadata | 7.1:1 on ink, 6.1:1 on ink-3 |
| `--signal` | `#E1251B` | Stamps, fills, large type, rules, focus ring | 4.2:1 on ink: large text and UI only |
| `--signal-hi` | `#FF4A3D` | Red text under 24px on dark | 5.9:1 on ink |
| `--signal-deep` | `#B51A12` | Red fill behind bone text; red text on paper | 5.4:1 with bone |
| `--amber` | `#D9A441` | HUD readouts, phosphor screen text only | 8.8:1 on ink |
| `--paper` | `#E8E6DF` | Dossier sheet, CV page | |
| `--paper-ink` | `#0A0B0A` | Text on paper | 15.8:1 |
| `--paper-dim` | `#4A4943` | Secondary text on paper | 7.2:1 |
| `--flash` | `#F4F3EF` | The interlude's white field | |

Rules:
- Red is an event, not a decoration: stamps, the active nav item, the primary action, focus, the interlude. Never body copy.
- Amber is for HUD chrome and the TV screen text only, never for content a visitor must read to understand the page.
- Text selection is `--signal-deep` on bone text. Scrollbar thumb is `--line-strong` on `--ink`.

## 2. Type

One family pairing, both self-hosted, both `font-display: swap`.

- **Archivo Variable** (`@fontsource-variable/archivo`, width axis 62–125%, weight 100–900). Display is condensed; body is normal width.
- **Departure Mono** (OFL, `public/fonts/DepartureMono-Regular.woff2`). HUD, labels, op codes, timecodes, terminal text. A pixel face: it is drawn for 11px multiples, so HUD sizes sit on 11px and 22px; content labels use 13px.

| Role | Token | Size | Face and settings |
|---|---|---|---|
| Display (h1 hero) | `--fs-display` | `clamp(4rem, 15vw, 13rem)` | Archivo 62% width, 800, line-height 0.82, tracking -0.01em, uppercase |
| h2 (section) | `--fs-h2` | `clamp(2.75rem, 8vw, 6.5rem)` | Archivo 62% width, 800, lh 0.88, uppercase |
| h3 (file title) | `--fs-h3` | `clamp(1.75rem, 3.6vw, 2.75rem)` | Archivo 75% width, 750, lh 1 |
| Lead | `--fs-lead` | `clamp(1.1875rem, 1.6vw, 1.375rem)` | Archivo 100%, 400, lh 1.45 |
| Body | `--fs-body` | `1.0625rem` (17px) | Archivo 100%, 400, lh 1.6, measure 62ch |
| Small | `--fs-small` | `0.9375rem` (15px) | Archivo 100%, 400, lh 1.5 |
| Label | `--fs-label` | `0.8125rem` (13px) | Departure Mono, uppercase, tracking 0.04em |
| HUD | `--fs-hud` | `0.6875rem` (11px) | Departure Mono, uppercase, aria-hidden chrome only |

Numbers in tables and readouts use `font-variant-numeric: tabular-nums`.

## 3. Space, grid, shape

- Base unit 4px. `--s-1` 4 · `--s-2` 8 · `--s-3` 12 · `--s-4` 16 · `--s-5` 24 · `--s-6` 32 · `--s-7` 48 · `--s-8` 64 · `--s-9` 96 · `--s-10` 128 · `--s-11` 192.
- Gutter `--gutter: clamp(16px, 4vw, 48px)`. Content max width `--max: 1360px`. Reading column `--measure: 62ch`.
- 12-column grid on desktop, gap `--s-5`; single column under 760px.
- Section rhythm: `--section-pad: clamp(96px, 14vw, 192px)` top and bottom. More space above a heading than below it.
- Radius: none. Paper, screens and panels are square-cornered. `--r-0: 0`. The only round things are the stamp's ink edge and the TV glass (phase 4).
- Borders: 1px `--line` hairlines; 2px `--signal` for active and focus.

## 4. Components and chrome

- **Crop marks:** 14px L-shaped corners, 1px `--bone-dim`, on every media frame.
- **Fig label:** `EXHIBIT 03 — SHEAF` in HUD mono above a frame's top-left corner. aria-hidden; the image's alt text carries the meaning.
- **Stamp:** red, Archivo 62% width 800 uppercase, 3px red double border, rotated -6deg, `mix-blend-mode: multiply` on paper. `CLASSIFIED` struck through, `DECLASSIFIED` beside it.
- **Buttons:** square, mono label, 48px tall minimum. Primary: bone fill, ink text; hover `--signal-deep` fill, bone text. Secondary: 1px `--line-strong` border, bone text; hover border and text `--signal-hi`. Active: translate 1px down.
- **Links in text:** bone, underline 1px `--signal` at 0.2em offset; hover thickens to 2px.
- **Focus:** 2px `--signal` outline at 4px offset, plus red corner brackets on buttons and nav links (`.bracket`).
- **CRT layer:** fixed, `pointer-events: none`, aria-hidden. Static scanlines (repeating 3px gradient at 5% black), vignette (radial, 35% at the corners). Noise and roll arrive in phase 2. Must keep body text at 4.5:1 or better.
- **HUD:** timecode, section counter `03 / 08 — OPERATIONS`, location `LHR 31.52N 74.35E`, sound toggle, nav `FILE / OPS / LOADOUT / CONTACT`. Static in phase 1 (the counter is printed per section); live in phase 2.

## 5. Motion (values for phase 2 on; phase 1 ships none)

| Token | Value | Use |
|---|---|---|
| `--dur-tick` | `80ms` | Press feedback |
| `--dur-fast` | `150ms` | Hover colour, reduced-motion fades |
| `--dur-ui` | `240ms` | Menus, toggles |
| `--dur-flick` | `120ms` | Channel-flick static burst |
| `--dur-stamp` | `180ms` | Stamp slam |
| `--dur-reveal` | `700ms` | Redaction wipe, decrypt settle |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entrances, wipes (expo out) |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Camera moves, scrubbed timelines |
| `--ease-stamp` | `cubic-bezier(0.3, 1.4, 0.5, 1)` | Stamp overshoot |
| `--stagger` | `40ms` | Per-line stagger, capped at 8 items |

- Decrypt: 6 scramble frames per glyph at 30fps, left to right, final text in the DOM from the start (screen readers read it once).
- Noise canvas at 12fps. Static bursts and flicker: never more than 3 flashes a second, low contrast on large areas (WCAG 2.3.1).
- Scroll velocity drives `timeScale` (phase 2 bridge): 0 at rest, clamped to 2.
- Animate `transform` and `opacity` only (plus clip-path wipes and WebGL).
- **Reduced motion** (`prefers-reduced-motion: reduce`): TV dive becomes a crossfade, the interlude a still composed frame, no time-freeze, no scanline roll or noise, text appears without scramble, redactions already removed, channel flicks become 150ms fades. The phase 1 static build is this mode.

## 6. Imagery

- Repo screenshots and figures from the PRD media manifest live in `src/assets/projects/<slug>/` and go through `astro:assets` (AVIF + WebP, responsive widths). Never stretched; frames keep each image's own ratio.
- Photos: `id-portrait.png` (dossier ID, multiplied into the paper and halftoned in CSS), `cctv-isl.jpg` (service record, CCTV still), `contact-night.jpg` (contact backdrop, heavy CRT grade; cropped to remove the venue sign, bystanders and a number plate). All metadata, including GPS, is stripped before commit (`scripts/prep-images.mjs`).
