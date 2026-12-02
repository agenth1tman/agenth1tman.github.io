# umers.dev

The portfolio of Umer Shahid (agenth1tman), a student developer in Lahore. It's live at **[umers.dev](https://umers.dev)**.

The site is built as a classified file on its subject, seen through an old CRT. You open it on a loading globe, power on a 3D television in a dark interrogation room, and dive through its screen into the dossier. From there it runs through a manifesto, the operations (projects) on a field monitor, commendations, a service record, a loadout and a file on the visitor, and ends at a contact terminal. Each project has its own debrief page, and there's a one-page CV at [/cv](https://umers.dev/cv/).

## Stack

- [Astro](https://astro.build) with static output, hosted on GitHub Pages
- [GSAP](https://gsap.com) and ScrollTrigger for motion, [Lenis](https://lenis.darkroom.engineering) for smooth scrolling on wheel and trackpad
- [Three.js](https://threejs.org) for the TV room and the Operations monitor, loaded lazily onto one shared WebGL stage. Every model and texture is generated in code, so there are no model or image files for the 3D.
- A small Web Audio engine. Almost every sound is synthesized in the browser; the few recordings are credited in [`public/audio/CREDITS.md`](public/audio/CREDITS.md).
- Archivo and Departure Mono, both self-hosted

The site still works without its effects:
- **Reduced motion:** the site switches to a designed still version.
- **Weak devices and no WebGL:** a poster of the TV replaces the 3D room.
- **No JavaScript:** every section is plain, readable HTML.

## Running it

Needs Node 24.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static site in dist/, plus share cards in dist/og/
npm run preview    # serve the build
npm run cv         # build, then print the CV to PDF
```

The share cards and the CV PDF are photographed by headless Chromium after the build. If Chromium isn't installed (`npx playwright install chromium`), the build skips them with a warning.

## Layout

| Path | What's there |
|---|---|
| `src/content/` | Projects, awards and roles as Markdown. The home page, the debriefs and the CV are all generated from these files. |
| `src/data/` | Site facts, the academic record and the loadout grouping |
| `src/components/` | The page sections (`home/`) and shared pieces |
| `src/pages/` | Home, `ops/[slug]` debriefs, `/cv`, the 404, the share-card template and the sitemap |
| `src/scripts/` | Motion (`motion/`), sound (`sound/`), the WebGL stage (`stage/`) and each section's script |
| `scripts/` | Build and asset tools: share cards, CV print, image prep, the poster render, a scroll-smoothness check |
| `DESIGN.md` | Colour, type, spacing and motion tokens, and how each part of the site behaves |
| `docs/adding-content.md` | How to add a project, award or role |

## Deploying

Every push to `main` builds and publishes the site through GitHub Actions (`.github/workflows/deploy.yml`).

## Credits

The writing, the photographs and the design belong to Umer Shahid. The recordings and the voice model are credited in [`public/audio/CREDITS.md`](public/audio/CREDITS.md).
