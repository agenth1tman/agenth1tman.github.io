---
name: The File
description: A declassified file on one student, read through an old CRT.
source: context/PRD.md §4 (pinned by the brief), phase 0 spec; recorded from the shipped phase 1 build
tokens: src/styles/tokens.css
colors:
  ink: "#0a0b0a"
  ink-2: "#111311"
  ink-3: "#1a1d1a"
  line: "#2b2f2b"
  line-strong: "#454a45"
  bone: "#e8e6df"
  bone-dim: "#9e9b91"
  signal: "#e1251b"
  signal-hi: "#ff4a3d"
  signal-deep: "#b51a12"
  amber: "#d9a441"
  paper: "#e8e6df"
  paper-ink: "#0a0b0a"
  paper-dim: "#4a4943"
  flash: "#f4f3ef"
  cv-ground: "#d9d7cf"
  cv-sheet: "#ffffff"
typography:
  display:
    fontFamily: "Archivo Variable, Archivo, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(4rem, 17.2vw, 16.5rem)"
    fontWeight: 800
    lineHeight: 0.8
    letterSpacing: "-0.012em"
    fontVariation: "'wdth' 62"
  headline:
    fontFamily: "Archivo Variable, Archivo, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 8vw, 6.5rem)"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "-0.005em"
    fontVariation: "'wdth' 62"
  title:
    fontFamily: "Archivo Variable, Archivo, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 3.6vw, 2.75rem)"
    fontWeight: 750
    lineHeight: 1
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 75"
  lead:
    fontFamily: "Archivo Variable, Archivo, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(1.1875rem, 1.6vw, 1.375rem)"
    fontWeight: 400
    lineHeight: 1.45
  body:
    fontFamily: "Archivo Variable, Archivo, Arial Narrow, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  small:
    fontFamily: "Archivo Variable, Archivo, Arial Narrow, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Departure Mono, ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.04em"
  hud:
    fontFamily: "Departure Mono, ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.04em"
rounded:
  none: "0"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
  s-8: "64px"
  s-9: "96px"
  s-10: "128px"
  s-11: "192px"
  gutter: "clamp(16px, 4vw, 48px)"
  section-pad: "clamp(88px, 11vw, 160px)"
components:
  button-primary:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.signal-deep}"
    textColor: "{colors.bone}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 24px"
    height: "48px"
  button-secondary-hover:
    textColor: "{colors.signal-hi}"
  status-chip-active:
    textColor: "{colors.signal-hi}"
    typography: "{typography.hud}"
    padding: "2px 8px"
  status-chip-deployed:
    textColor: "{colors.bone}"
    typography: "{typography.hud}"
    padding: "2px 8px"
  status-chip-concluded:
    textColor: "{colors.bone-dim}"
    typography: "{typography.hud}"
    padding: "2px 8px"
  paper-slip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.none}"
    padding: "clamp(20px, 4vw, 56px)"
  nav-link:
    textColor: "{colors.bone-dim}"
    typography: "{typography.label}"
    padding: "0 12px"
    height: "44px"
  nav-link-current:
    textColor: "{colors.signal-hi}"
---

# DESIGN.md: "The File"

A classified file on Umer Shahid, seen through an old CRT. Ink-black ground, bone phosphor text, signal red for stamps and a few named states, a dim amber for small HUD readouts. Every section is a document in the file: dossier sheet, mission files, citation slip, service record, loadout, transmission terminal. The SUPERHOT interlude flips to a white field with red. Inspired by Black Ops dossiers and SUPERHOT; no logos, fonts, layouts, audio or copy from either.

`src/styles/tokens.css` is the code copy of the tokens below; component rules live in `src/styles/global.css` and each component's scoped style. Change a value there and here together. Status markers: everything is **shipped (phase 1)** unless marked **planned (phase 2+)**.

## 1. Colour

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--ink` | `#0A0B0A` | Page ground, terminal panel | |
| `--ink-2` | `#111311` | Raised band (contact) | |
| `--ink-3` | `#1A1D1A` | Image plates before load, CCTV screen | |
| `--line` | `#2B2F2B` | Hairlines, header rule, screen-capture outline | decorative |
| `--line-strong` | `#454A45` | Rules that carry structure (op dividers, terminal), secondary button border, scrollbar thumb | 3:1 UI on ink |
| `--bone` | `#E8E6DF` | Body text, display type, primary button fill | 15.8:1 on ink |
| `--bone-dim` | `#9E9B91` | Secondary text, metadata, link underlines, crop marks, nav at rest | 7.1:1 on ink |
| `--signal` | `#E1251B` | Stamps, seal, focus ring and brackets, interlude accent word, header mark dot | 4.2:1 on ink: large text and UI only |
| `--signal-hi` | `#FF4A3D` | Red text and borders under 24px on dark: ACTIVE chip, current nav item, secondary-button hover, CCTV REC dot | 5.9:1 on ink |
| `--signal-deep` | `#B51A12` | Primary button hover fill, selection, red marks on paper (Predicted flag) | 5.4:1 with bone |
| `--amber` | `#D9A441` | HUD readouts only | 8.8:1 on ink |
| `--paper` | `#E8E6DF` | Paper slips (dossier sheet, gold citation), intel mat | |
| `--paper-ink` | `#0A0B0A` | Text and 2px head rules on paper | 15.8:1 |
| `--paper-dim` | `#4A4943` | Secondary text on paper | 7.2:1 |
| `--flash` | `#F4F3EF` | The interlude's white field, ID-card stock, link hover text | |

Rules:

**The Red Is An Event Rule.** Red appears only on: stamps and the seal, the primary button's hover fill and the secondary's hover border, focus, the ACTIVE status chip and current nav item, the interlude's accent word, and the intel grid lines (14% `--signal` in the paper mat). Body links do not use red; they underline in `--bone-dim`. Never body copy.

**The Amber Readout Rule.** Amber is for HUD readouts only (the `.hud` role, the hero's SUBJECT/STATUS readout, the operations count). Never for content a visitor must read to understand the page; every amber element is aria-hidden chrome or duplicated in text.

- Text selection is `--signal-deep` with bone text (flash text on paper). Scrollbar thumb is `--line-strong` on `--ink`.
- On paper, red text and marks use `--signal-deep`; `--signal` on paper is reserved for inked stamps and the seal (multiplied).

## 2. Type

One family pairing, both self-hosted, both `font-display: swap`.

- **Archivo Variable** (`@fontsource-variable/archivo/wdth.css`, width axis 62–125%, weight 100–900). Display and h2 run at 62% width (`--wdth-display`), titles at 75% (`--wdth-title`), body at 100%.
- **Departure Mono** (OFL, `public/fonts/DepartureMono-Regular.woff2`, preloaded). HUD, labels, buttons, op codes, timecodes, terminal text. A pixel face drawn for 11px multiples: HUD sits on 11px, content labels and buttons on 13px.

| Role | Token | Size | Face and settings |
|---|---|---|---|
| Display (h1 hero) | `--fs-display` | `clamp(4rem, 17.2vw, 16.5rem)` | Archivo 62%, 800, lh 0.8, tracking -0.012em, uppercase, faint phosphor glow (`text-shadow 0 0 0.12em` bone at 18%). Under 760px the name breaks to two lines at `clamp(4.5rem, 30vw, 9rem)` |
| h2 (section) | `--fs-h2` | `clamp(2.75rem, 8vw, 6.5rem)` | Archivo 62%, 800, lh 0.88, tracking -0.005em, uppercase |
| h3 (file title) | `--fs-h3` | `clamp(1.75rem, 3.6vw, 2.75rem)` | Archivo 75%, 750, lh 1, tracking -0.01em |
| Lead | `--fs-lead` | `clamp(1.1875rem, 1.6vw, 1.375rem)` | Archivo 100%, 400, lh 1.45, max 44ch |
| Body | `--fs-body` | `1.0625rem` (17px) | Archivo 100%, 400, lh 1.6, measure 62ch |
| Small | `--fs-small` | `0.9375rem` (15px) | Archivo 100%, 400, lh 1.5 |
| Label | `--fs-label` | `0.8125rem` (13px) | Departure Mono, uppercase, tracking 0.04em (buttons and nav 0.06em) |
| HUD | `--fs-hud` | `0.6875rem` (11px) | Departure Mono, uppercase, amber, aria-hidden chrome only |

**The Big Number Rule.** Codes and results (op codes `OP-01`, the gold citation's placement, academic results) set in condensed Archivo 800 at 62–75% width, line-height 0.85, so figures read as stamped file numbers rather than body text.

Numbers in tables and readouts use `font-variant-numeric: tabular-nums`. Headings `text-wrap: balance`, paragraphs `pretty`.

## 3. Space, grid, shape

- Base unit 4px. `--s-1` 4 · `--s-2` 8 · `--s-3` 12 · `--s-4` 16 · `--s-5` 24 · `--s-6` 32 · `--s-7` 48 · `--s-8` 64 · `--s-9` 96 · `--s-10` 128 · `--s-11` 192.
- Gutter `--gutter: clamp(16px, 4vw, 48px)`. Content max width `--max: 1360px`. Reading column `--measure: 62ch`. Sticky header `--header-h: 56px`.
- 12-column `.grid` utility, gap `--s-5`. Feature layouts (operations, commendations) use a 5fr / 7fr split with `clamp(32px, 5vw, 80px)` gap, collapsing to one column at 900px (media first). Reflow breakpoints in use: 1100, 900, 860, 760, 560, 420px.
- Section rhythm: `--section-pad: clamp(88px, 11vw, 160px)` top and bottom. Section headings sit `--s-8` above their content; operations head `--s-9`.
- Radius: none (`--r-0: 0`). Paper, screens, panels, buttons and chips are square-cornered. The only round things are the seal, the CCTV REC dot, and the TV (its screen opening, glass and dials).
- Borders: 1px `--line` hairlines, 1px `--line-strong` structural rules, 2px `--paper-ink` head rules on paper, 2px `--signal` for focus.

## 4. Components and chrome

- **Crop marks:** 14px L-shaped corners, 1px `--bone-dim`, set 10px outside every media frame and the hero screen.
- **Exhibit (fig label + plate):** HUD label row above the plate, `EXHIBIT 03 — SHEAF` left, kind (`Capture` / `Figure` / `Map`) right, in `--bone-dim`. aria-hidden; the alt text carries meaning. Images go through `astro:assets` `<Picture>` (AVIF + WebP, widths 480–1600).
  - *Screen* captures: no padding, 1px `--line` outline, `--ink-3` plate.
  - *Intel* (figures and maps): the image sits on a paper mat (`--paper`, padding `clamp(14px, 2.4vw, 32px)`) with a 24px grid of 14% `--signal` lines. **The Grid Stays In The Mat Rule:** the grid lives only in the mat; the figure itself is opaque white with a 1px 25%-ink keyline, never overprinted.
- **Paper slip:** the file's documents on ink. `--paper` ground, `--paper-ink` text, square, a 2px `--paper-ink` head rule over a mono label row, and a deep drop shadow (see Elevation). Two instances: the dossier sheet (padding `clamp(20px, 4vw, 56px)`, ID card, field list, academic record table) and the gold citation (padding `clamp(24px, 3vw, 40px)`, seal, big placement number). Selection on paper is `--signal-deep` with flash text.
- **Stamp:** Archivo 62% 800 uppercase, `clamp(1.5rem, 3vw, 2.5rem)`, 3px double `--signal` border, `--signal` text, group rotated -6deg (-4deg under 900px, where it drops into flow), `mix-blend-mode: multiply`, roughened by the `#ink` SVG filter. `CLASSIFIED` struck through (a 3px `.stamp__strike` bar, so it can be drawn) at 75% opacity and smaller; `DECLASSIFIED` beside it.
- **Seal:** circular SVG, ring text on a path plus a centre word, `--signal`, rotated -8deg, multiplied, `#ink` filter.
- **#ink filter:** defined once in `BaseLayout.astro` (`feTurbulence` warp + `feDisplacementMap` scale 3.5, then a fine grain mask that knocks speckled holes). Every inked mark (stamps, seal) uses it; nothing else does.
- **ID card:** flash card stock, 12px padding, 1px 25%-ink border, rotated -1.5deg, drawn paperclip; photo grayscale, contrast 1.35, multiplied, with a 4px halftone dot screen.
- **Buttons:** square, Departure Mono 13px uppercase tracking 0.06em, 48px minimum, padding `0 --s-5`, 150ms linear colour transitions. Primary: bone fill, ink text; hover `--signal-deep` fill, bone text. Secondary: 1px `--line-strong` border, bone text; hover border and text `--signal-hi`. Active: translate 1px down. Optional 14px inline SVG icon.
- **Status chip:** mono 11px, tracking 0.08em, 1px `currentColor` border, 6px square dot. ACTIVE `--signal-hi`, DEPLOYED bone, CONCLUDED bone-dim.
- **Links in text:** bone, 1px underline in `--bone-dim` at 0.2em offset; hover thickens to 2px, underline turns bone, text turns flash. On paper: paper-ink text, paper-dim underline.
- **Focus:** 2px `--signal` outline at 4px offset everywhere; header mark and nav links (`.bracket`) swap the outline for four 10×2px red corner brackets 6px outside the box.
- **Header:** sticky, ink, 1px `--line` bottom rule, 56px. Mark: 8px red square + mono name. Nav in mono 13px, bone-dim, 44px targets, hover bone, current `--signal-hi` (set by the HUD as each section crosses the view). Right-hand amber readout hidden under 860px; name hidden under 420px; under 380px the nav tightens to 12px with 4px padding so the sound toggle fits.
- **Sound toggle:** in the header's right group, JS only. Mono 13px `SOUND ON / OFF` beside four 2×12px level bars; off, the bars are flat (scale 0.17) and bone-dim; on, they rise to staggered heights (240ms expo out, 30ms stagger) and the text turns bone. `aria-pressed`, accessible name "Sound" (the state word is aria-hidden). Under 560px the text is visually hidden and the button is a 44px square.
- **Terminal (contact):** ink panel with 1px `--line-strong` border, a mono title bar, rows of `8ch` key / value at 60px minimum, `--line` dividers.
- **CRT layer:** fixed, `pointer-events: none`, aria-hidden, z-index 50, hidden in print and on `/cv`. Static scanlines (repeating 3px gradient: 2px clear, 1px at 12% black) and a corner vignette (radial ellipse 120% × 90%, clear to 66%, 20% black at the edge). **The Corner Contrast Rule:** the vignette is capped at 20% so `--bone-dim` text in the corners still clears 4.5:1; any later CRT effect (noise, roll) must hold that floor. The interlude sits above it (z-index 51), the screen cutting to white.
- **HUD:** hero readout `SUBJECT / STATUS`, bottom strip (location, `CS → AI`, `ACTIVE SINCE`; its static `01 / 08` counter is hidden when JS runs), header readout, and the fixed HUD (phase 2): bottom-left counter `03 / 08 — OPERATIONS` (or a page label such as `OP-01 — DEBRIEF`), bottom-right `TC 00:01:22:07`. Ink chips with a 1px `--line` border on desktop, a full-width ink status bar under 760px. Hovering or focusing a loadout item swaps the counter label for `PYTHON — 3 OPS`.
- **Boot gate (phase 3):** full-screen ink over everything but the CRT layer (z-index 48), home page only, once per browser session, JS only. A 34rem column: amber HUD head (`INCOMING SIGNAL` / location), a dotted-leader log (first visit only), the title `THIS FILE HAS SOUND.` in Archivo 62% 800 uppercase `clamp(2.5rem, 7vw, 4rem)`, one line of bone-dim copy, `[ SOUND ON ]` and `[ SOUND OFF ]` as 56px buttons (the default, which is the remembered choice, else OFF under reduced motion, else ON, gets the primary fill and focus), and an amber `Last time: sound on` line on return visits. There is no skip button (removed in phase 5); Escape goes straight in once loaded. Opening: the panel fades (150ms), then the ink cover lifts (300ms) on the dark TV room, and the TV powers on (see Motion); reduced motion and skip use a 150ms fade.
- **CV page (`/cv`):** a separate light print document, outside the CRT world. `bare` layout (no CRT, header or footer), `#D9D7CF` ground, a white A4 sheet (210mm, 14mm padding, 9.4pt, lh 1.38, soft shadow on screen only), name in Archivo 62% 800 30pt, section labels in Departure Mono 8pt uppercase `#B51A12` over a `#BBB` hairline, link underlines `#B51A12`. Prints at A4 with zero margin.
- **TV set (phase 4, `src/scripts/stage/`):** the hero's opening shot, an original 1960s-style walnut CRT with chrome trim, knurled dials and speaker cloth on a chipped steel AV cart, case files on the lower shelf (the top one stamped CLASSIFIED in `--signal`), in a concrete room under one hanging enamel lamp, with moonlight through blinds on the back wall. Lit by the lamp (warm, the only shadows) and the screen (cold). Everything is built in code: geometry, and textures drawn in a worker (`textures.ts`), so nothing downloads but code. Seen through a lens (`post.ts`): bloom, edge colour fringing, a cold grade (green-grey shadows, warm highlights), vignette and grain. The screen shows `SUBJECT: UMER SHAHID / STATUS: BUILDING` in Departure Mono bone, `CH 01` and the location in amber, `FILE 0001 / EYES ONLY` under a rule; phosphor glow, scanlines, a faint ghost, dust on the glass and the lamp reflected in it. The power lamp is a small `--signal` jewel. Framing fits the set's width on phones and its height on wide screens, three-quarter view.
- **WebGL stage and poster:** one fixed canvas for every 3D set piece (z 39, under the header, HUD, gate and CRT layer), sized to `100lvh`, pixel ratio capped at 1.5 on phones and 2 elsewhere, drawn only while its piece is on screen and visible, stopped in background tabs. The poster (z 38) is the same shot as a still (`src/assets/tv/poster-wide.png` and `poster-tall.png`, rendered from the scene by `scripts/render-poster.mjs`, served as AVIF/WebP): the first frame before WebGL loads, and the whole set piece for reduced motion, no WebGL, data saving, weak devices and a lost GPU context. A `SCROLL TO ENTER ↓` cue (HUD mono, bone-dim) sits above the HUD bar until you scroll.
- **404 (no signal, phase 6):** a test card across the top (seven colour bars, a castellated strip, a six-step grey wedge) under live static and a rolling hold band, with an ink plate reading `CH 404 · NO CARRIER`; below, a one-line `NO SIGNAL` display title, `RETURN TO BASE` (primary) and a "Channels on air" list of every case study. The bar colours are a one-off native to that screen, not palette tokens. `noindex`.
- **Case study (debrief, phase 6, `src/pages/ops/[slug].astro`):** a mono file bar (back link, `FILE 0001 / OP-01 / DEBRIEF / 01 / 06`), the op code in bone-dim over the title at display size, the classification, then the lead and actions beside a *case summary* card (terminal-style rows: Date, Stack, Result). The cover on a **tube** (below), then the Markdown body as numbered sections: a sticky label column (big condensed `01` over a mono name, 3fr) beside the text (9fr, 62ch); stacked under 900px. **Outcome** is a paper slip headed `AFTER-ACTION REPORT — OP-01` with the status stamped at its bottom right (the stamp rules, in flow so it never covers text). Intel (a two-column grid of tubes and intel mats) and Links (a terminal) carry on the numbering. `NEXT OPERATION →` is a full-width row: code and title at h2 size (red on hover), the next file's `line`, its cover on a small dark tube; under it Previous and All operations.
- **Tube (`Tube.astro`):** a screen capture at its own ratio on a dark tube: a 8–18px `--ink-2` bezel with a `--line` outline, the glass with slightly rounded corners, 16% scanlines, dark corners and a faint glare; pointing at it thins the overlay to 35%. Crop marks and the EXHIBIT label row (`CH 02 · CAPTURE` on the right). Charts and maps keep the intel mat instead.
- **Exhibit viewer (scripted):** a full-screen `<dialog>` on 97% ink: label and `02 / 09` count with CLOSE at the top, the picture contained in the middle (largest source), the alt text as caption between PREV and NEXT. Arrow keys, swipe, Escape; page scroll held while open; focus returns to the exhibit.
- **Share cards (`src/pages/og-card/[slug].astro`, `scripts/og.mjs`):** 1200×630 PNGs made after each build in headless Chromium, one for home (the name at display size over the TV room still, readout, codename mark, `umers.dev`) and one per case study (file readout, op code, title fitted to two lines, `line`, status chip, the cover on a tube or intel mat with a DECLASSIFIED stamp). The card pages are deleted from `dist`.

## 5. Motion

Phase 2 shipped the motion system (`src/scripts/motion/`, wired in `src/scripts/main.ts`). Every effect is added by JS on top of the static build, which stays the no-JS and reduced-motion form. GSAP 3 + ScrollTrigger drive it; Lenis smooths wheel scrolling only.

| Token | Value | Use | Status |
|---|---|---|---|
| `--dur-tick` | `80ms` | Press feedback | planned |
| `--dur-fast` | `150ms` | Hover colour, reduced-motion fades | shipped |
| `--dur-ui` | `240ms` | Menus, toggles | shipped (phase 3) |
| `--dur-flick` | `120ms` | Channel-flick static burst | shipped |
| `--dur-stamp` | `180ms` | Stamp slam | shipped |
| `--dur-reveal` | `700ms` | Redaction wipe, decrypt settle | shipped |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entrances, wipes (expo out) | shipped |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Camera moves, scrubbed timelines | planned |
| `--ease-stamp` | `cubic-bezier(0.3, 1.4, 0.5, 1)` | Stamp overshoot (GSAP `back.out(2.2)`) | shipped |
| `--stagger` | `40ms` | Per-line stagger, capped at 8 items | planned |

Shipped (phase 2):

- **Decrypt** (`decrypt.ts`): the h1 and every section h2. Glyphs scramble for 6 frames at 30fps (the hero: 8), left to right, whole heading capped near 1s. While split, the glyph spans are aria-hidden and a visually-hidden copy of the heading is read; scramble glyphs are `content: attr(data-g) / ''`. The original markup returns when the text settles. `scrambleTo()` does the same for aria-hidden readouts (HUD label).
- **Redaction wipe** (`redact.ts`): dossier bio paragraphs. Ink bars measured from the line boxes (`Range.getClientRects`) sit in an aria-hidden layer and wipe right, line by line, scrubbed from `top 82%` to `bottom 58%`. The text is never touched.
- **Stamp slam** (`stamp.ts`): CLASSIFIED slams, its strike draws, DECLASSIFIED slams; the gold seal slams. Scale 1.7 → 1 in 180ms with overshoot, plus a 3px jolt on the paper.
- **Channel flick** (`flick.ts`): the hero screen's arrival hit, and the Operations monitor's still when it changes file (3D off). One 120ms static burst (opacity 0.55 → 0) with the picture jumping 7px. **Site-wide flash limiter** (`claimFlash()`, 500ms), shared with the 3D monitor's channel changes, so never more than 2 flashes a second.
- **Count-up** (`count.ts`): Service record scale numbers, 0.6–1.2s `power3.out`; screen readers get the final number from a hidden copy.
- **HUD** (`Hud.astro`, `hud.ts`): bottom-left section counter (`03 / 08 — OPERATIONS`, label re-scrambles on change, nav link of the current section turns red), bottom-right timecode since load, redrawn 12 times a second. Chips on desktop, a full-width status bar on phones (body gets 28px bottom padding). JS only.
- **CRT layer**: a 128px noise tile (about 7% of pixels lit, ≤13% alpha) jumped between 9 offsets at 12fps (`steps`), and a 2%-bright roll band drifting down every 11s (off on phones). Both transform-only and off under reduced motion.
- **Time bridge** (`scroll.ts`): `time.scale` is scroll speed / 1200px/s, clamped 0–2, fast attack and slow release. `runOnScroll(anim)` binds a GSAP animation's `timeScale`; `onScrollTime(tick)` advances any value by scroll time. Today it runs the CCTV clock (it stops when you stop); phase 5's interlude will use it.
- **TV power-on** (phase 4): the thunk and whine, a scan line drawn across the tube (160ms power2.in), the picture opening vertically out of it (550ms expo out) with one burst of static (0.85 → 0 in 350ms), then the readout typed in (28ms a character, a tick each) and a cursor blinking about once a second. The room's screen light follows the picture. Return visits run at 60% time; skip and a return in the same session start with the set on. The poster version draws the line and opens the whole still the same way.
- **Dive** (phase 4): scroll-scrubbed over the `--dive-h` track (120svh) above the hero. The camera swings from the three-quarter view to square-on and pushes through the glass on one curve (cubic in-out, done at 95% of the track, eased a little per frame so touch scrolling stays smooth); the shadow mask's RGB stripes come up as it nears, and the tube dims so the hand-off stays low contrast. The canvas crossfades to the hero over the last 14%; on arrival the hero screen takes its faint static hit and the name decodes. The poster version scales into the screen instead; reduced motion only crossfades.
- **Playing with the set** (phase 4): while the set is on screen and lit, the camera leans toward the pointer (Android phones: the tilt), and a sideways drag swings it up to ~30° round the set, following the hand closely and springing back softly on release (vertical swipes still scroll; `touch-action: pan-y`). Clickable: the top dial or the screen changes channel through a 300ms static burst, at most about twice a second (CH 01 the readout, CH 02 operations on file, CH 03 colour bars, CH 04 no signal); the lower dial slips the vertical hold (the frame rolls once, 900ms); the lamp rocks a few degrees on its cord (capped so the narrow beam never leaves the set) and its shadows with it; the dust drifts and rises in the beam and lights up wherever it passes; the stamped file lifts on hover and opens the Subject file; the field radio on the lower shelf (standby lamp breathing every 2s) switches on when hovered, with static, Quindar tones and real NASA Shuttle air-to-ground calls if sound is on, and a click goes to the Contact terminal (on touch: first tap switches it on for 6s, second tap goes). The set has no power button: it is never off when you dive in. Hovering names each part in the HUD label (`DIAL — CHANGE CHANNEL`), with a tick. The cue reads `SCROLL TO ENTER · OR CLICK THE SET` (`TOUCH` on phones). Reduced motion and the poster have none of this.
- **Tuning in** (phase 4): while the 3D set is still loading over the poster, faint snow and a slow rolling bar run over the still (no dimming) and the cue reads `ACQUIRING SIGNAL` with blinking dots (once a second); both go when the set takes over or the poster is final. If the set isn't ready in 12s, the poster is final.
- **Frame-rate probe** (phase 4): while the gate is open, the 3D set loads, compiles and runs for 1.2s behind it; a median frame over 22ms or a slowest-tenth over 40ms sends this page view to the poster. Sampling pauses while the tab is hidden. Only a pass is remembered for the session (`sessionStorage` `file.stage` = `3d`); a fail, a lost GPU context or a 12s load timeout is retried on the next page load. `html[data-stage]` records why the page chose what it did. `?stage=3d` or `?stage=poster` forces either.
- **Operations** (phase 5): one file at a time. Each file is about a screen tall and scrolls normally beside a monitor bay that stays in view (desktop: sticky right column; under 900px: pinned under the header, files scroll beneath it). The file crossing the reading line (50% of the view; on phones a third of the way down the space under the bay) is current: it goes to full opacity (others 40%, 450ms), its index link is marked and its red bar fills with reading progress, and the bay label re-scrambles. Op codes decrypt as they scroll in. The index links are real anchors (`#op-<slug>`).
- **The Operations monitor** (phase 5, set piece #3, `stage/ops.ts`): an original field terminal (painted steel, chrome carry handle, push keys, amber lamp) on a steel desk with the case file and a mug, in the TV's concrete room, through the same lens. Each file opens on its own wide three-quarter shot; the camera pushes in to the screen over the first 82% of the file (yaw and pitch easing to square-on so the screenshot reads), then pulls back and swings to the next file's shot over the last 16%. Up to three frames per file (cover first), changing at thirds of the file with a short static burst; a new file gets a stronger burst, the vertical hold catching (roll 0.3 → 1, 500ms power3.out), `OP-02 // TITLE` typed over the top band in ten steps, the folder's tab relabelled and the desk spill re-tinted to the picture's average colour. The picture drifts in 5% while a frame is up, scrubbed by scroll. Per-frame exposure: dark UIs are turned up, white pages and charts down. Figures and maps get an amber survey grid and corner marks. Snow until the first picture arrives. Reduced motion, weak devices and no WebGL show the file's cover as a clean still on a dark tube (scanlines, dark corners), changed with a flick or a 150ms fade; the same still shows while the 3D monitor loads. The canvas is moved into the bay while it is on screen, so it scrolls with the page.
- **Title card and lamp** (phase 5): the boot gate is a film title card between true-black letterbox bars (11vh; slate lines in the bars). On the choice the card dissolves upward (500ms, a 6px blur), the cover lifts on the dark moonlit room, the hanging lamp flickers on (relay click, two drop-outs, then a 500ms settle, with a matching buzz), the TV powers on, and the bars draw back after a beat (1.4s power3.inOut). The poster flickers up the same way. Skip and reduced motion fade in 150ms.
- **Operations monitor, play** (phase 5): the camera leans toward the pointer; four push keys step back and forward through frames, slip the vertical hold and throw a burst of static (through the flash limiter); the screen steps a frame; the case file opens the page; the mug rocks. HUD labels on hover.
- **Visitor file** (phase 5, the interlude): FILE 0002 on the reader, typed with scroll through a 240svh pinned track: Lahore time and the visitor's own clock, browser and screen, time on page and on the dossier, distance scrolled, an assessment, then CLEARED slams down (180ms, back.out). Beside it a fingerprint card: a whorl generated from a hash of the browser's details (unique per visitor), inked ridge by ridge from the core with scroll, and a case number. All read in the browser; nothing sent. Reduced motion shows it all, stamped.
- **Assignment matrix** (phase 5, the Loadout): items × operations, red squares where used. A crosshair lights the hovered row and column (7% red wash, 16% at the crossing), the HUD and a sticky readout name them; the squares scan on column by column (35ms stagger, back.out) the first time the matrix shows.
- **Reticle** (phase 5, mouse and trackpad only): a red 5px point on the pointer and corner brackets trailing it (28% per frame). Over anything pressable the brackets lock round it in red and the element leans up to 7px toward the pointer (22% of the offset), easing back when left. Over the 3D sets: larger brackets, and DRAG on the TV. System cursor for touch and reduced motion.
- **Finale** (phase 5): a pointer or a finger sliding across scatters the dots within ~13 cells into red glyphs, springing back slightly under-damped. The name as a dot-matrix board (cells 9/7/5px) that rains in left to right as red glyphs (1.4s across, 0.45s down each column) and settles to bone dots, the full stop in red; then a handful of cells flicker back to a glyph four times a second while on screen. Lahore clock beside RE-ENGAGE. Stacked on phones.
- **Location call** (phase 5): the LHR coordinates are a button; it scrambles to AGENT DEPLOYED, rings a ping from the pin and the ship's computer says "Agent deployed in… Lahore." (a processed speech render, `src/assets/audio/deployed.wav`, 2.5s, about 0.2s before "Lahore").
- **Boot intro** (phase 3): with the TV, the hero's static hit and name decode wait for the dive to arrive; the amber readout lines decode 120ms apart, then the name over ~0.9s.
- **Page cut** (phase 6, `motion/cut.ts`): links to another page of the site play the teleport's first half (shutters close 240ms power3.in, the red line draws, the destination's label decodes: `OP-02 — DEBRIEF`, `03 / 08 — OPERATIONS`), while the sound fades out (nothing is cut off mid-wave) and the 3D stage stops drawing; the next page is requested as the shutters meet (220ms, on a timer); it paints closed on the same line from its first frame (a head script reads `sessionStorage` `file.cut`, under 4s old) and opens (line flares 300ms, shutters 420ms expo out). Every page is still a full page load with a plain URL; pages are prefetched on hover. Not under the boot gate; reduced motion and no JS navigate normally; a back/forward-cache return reopens; a stopped navigation reopens after 6s.
- **Debrief** (phase 6, `debrief.ts`), lighter than home: the cover's monitor waits on standby (squashed to a line by CSS, shown anyway after 2.5s without the script) and powers on (line widens 160ms, opens 500ms expo out from 3× brightness, then a static flick); section labels decode and their text settles in (opacity and 14px, 700ms expo out, 40ms stagger) once; the after-action stamp slams (180ms overshoot) with a 3px jolt and the stamp sound; intel exhibits rise in and flick on (as the flash limit allows); the next file's screen flicks when pointed at. The HUD counts the debrief's sections (`03 / 07 — OP-01 OUTCOME`). Reduced motion: everything in place, stamp down, the viewer only.
- **No signal** (phase 6): static jumps 12 times a second (transform only, 32%, screen blend), a dark hold band rolls down every 5.5s; on load and on a click of the card the plate scans random channels for 2s (`SEARCHING…`) behind one flick, then settles on `CH 404 · NO CARRIER`. Reduced motion and no JS: a still frame with the final readout.
- **Flicker rule** (WCAG 2.3.1): no more than 3 flashes in any second, low contrast on large areas. `scripts/motion-check.mjs` measures it (and frame times) by scrolling the home page.

**Sound** (phase 3, `src/scripts/sound/`): every sound is synthesized with Web Audio (`voices.ts`) except the Loadout's MP5 rack and burst, which are trimmed CC0 recordings (`clips.ts`, `src/assets/audio/mp5-*.mp3` inlined into a chunk imported only once sound is on, so download managers never see an .mp3; the synth voices are only a fallback if decoding fails). Turning sound on sets `navigator.audioSession.type = 'playback'` so iOS plays it in silent mode; credits and the list live in `public/audio/CREDITS.md`. One AudioContext, master gain 0.8 → `ui` bus 0.55 and `ambience` bus 0.5. Nothing plays before a click. The choice is stored in `localStorage` (`file.sound`); pages without the gate resume it at the first click or key press. Hidden tabs duck to silence. Each voice has a minimum gap (ticks 45ms, typing 32ms, static 180ms, the Loadout rack 20s; the three-round burst plays once per visit, 1.15s after the rack so it follows the handle slap, only with sound on). Rendered peak levels: UI clicks about −30 to −34 dBFS, stamps and power-on about −16, MP5 rack −7.6 and burst −9.3 peak (louder on purpose: the Loadout's one big moment), room hum −42 dBFS RMS (−47 above 250 Hz, carried by a soft mains buzz under 600 Hz so small speakers play it without ringing), the radio about −29 dBFS RMS. No music.

**Reduced motion** (`prefers-reduced-motion: reduce`), binding on every later phase: TV dive becomes a crossfade, the interlude a still composed frame, no time-freeze, no scanline roll or noise, text appears without scramble, redactions already removed, stamps already down, numbers final, channel flicks become 150ms fades, no smooth scroll, the timecode ticks seconds only, the boot gate fades instead of powering on and defaults to SOUND OFF. The static build is this mode.

## 6. Imagery

- Repo screenshots and figures from the PRD media manifest live in `src/assets/projects/<slug>/` and go through `astro:assets` (AVIF + WebP, widths from 360px, so phones start small). Never stretched or cropped; frames keep each image's own ratio. Screenshots are *screen* exhibits; charts and maps are *intel* exhibits on the paper mat. Screenshots show as they are (the Library MS ink-and-red grade is gone); a 24px blurred WebP inlined in the HTML (`src/lib/placeholder.ts`) stands in until each one loads.
- Photos are graded into the world, never shown raw: `id-portrait.png` (dossier ID: grayscale, contrast 1.35, multiplied into the card, halftoned), `cctv-isl.jpg` (service record: grayscale, contrast 1.25, brightness 0.85, 4px scanlines at 25%, REC/timecode chrome), `contact-night.jpg` (contact backdrop: grayscale, contrast 1.4, brightness 0.55, 22% `--signal` cast, 4px scanlines at 35%, fading into `--ink-2` toward the terminal; cropped to remove the venue sign, bystanders and a number plate). All metadata, including GPS, is stripped before commit (`scripts/prep-images.mjs`).

## 7. Do's and Don'ts

### Do:
- **Do** treat every new section as a document in the file: a paper slip, an exhibit, a terminal, a ledger, with a mono head row and hairline rules.
- **Do** put crop marks and an EXHIBIT fig label on every media frame, and mount charts and maps on the gridded paper mat.
- **Do** run every inked mark (stamp, seal) through the `#ink` filter with `mix-blend-mode: multiply`.
- **Do** keep `--bone-dim` text at 4.5:1 or better under the CRT layer; cap new overlays accordingly.
- **Do** use `--signal-hi` for red text or borders under 24px on ink, and `--signal-deep` for red on paper or behind bone text.

### Don't:
- **Don't** round corners on panels, paper, buttons or chips (`--r-0`).
- **Don't** use red for body links, decoration, or body copy; links underline in `--bone-dim`.
- **Don't** use amber for anything outside HUD readouts.
- **Don't** overprint the intel grid on the figure itself; it lives in the mat.
- **Don't** carry the CRT world onto `/cv`: it is a plain light print document.
