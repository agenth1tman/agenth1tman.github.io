---
title: This website
short: This site
code: OP-08
order: 8
drawer: web
date: "2026-12"
dateEnd: present
status: ACTIVE
classification: Website · 3D, motion and sound
stack: [Astro, TypeScript, Three.js, GLSL, GSAP, Lenis, Web Audio]
summary: >-
  The site you are on: a classified file you scroll through. It opens in a 3D interrogation room with a
  TV you can play with. Every 3D set and its textures are made in code, with no model or texture files,
  and most of the sound is synthesised in the browser. Mid-range phones get a lighter 3D version, and
  weak devices get stills.
outcome: Live at umers.dev, scoring 100 for performance in Lighthouse on mobile and desktop.
line: This site, a 3D case file built in code, with synthesised sound and a lighter 3D tier for mid-range phones.
links:
  github: https://github.com/agenth1tman/agenth1tman.github.io
cover: ../../assets/projects/portfolio-website/tv-room.png
coverAlt: >-
  The site's opening shot, a 3D room with a walnut TV on a steel cart under a hanging lamp, its screen
  reading "Subject: Umer Shahid, Status: Building".
media:
  - src: ../../assets/projects/portfolio-website/subject-file.png
    alt: The Subject file, a paper dossier with a halftone ID photo, a DECLASSIFIED stamp and redacted lines.
---

## Brief

A portfolio usually looks like everyone else's. I wanted mine to feel like opening a classified file on me, while still loading fast, working without JavaScript and reading well for anyone who only wants the facts.

## Execution

A static Astro site, deployed by GitHub Actions to GitHub Pages.

- **The 3D sets.** A TV room and an operations monitor in Three.js, built from geometry and textures drawn in a Web Worker: no model or texture files. A lens pass adds bloom, a cold grade and grain.
- **Three tiers.** A short frame-rate test picks the full set, a lighter one for mid-range phones (lower resolution that adjusts itself, cheaper lens and shadows) or still pictures.
- **Sound.** A small Web Audio engine synthesises most of the sound in the browser: the typing, stamps, static and room hum. The start screen asks before any of it plays.
- **Motion with a fallback.** GSAP and Lenis drive the scroll effects. Reduced motion and no JavaScript each get a complete static version of every section.
- **Content as files.** Projects, awards and roles are Markdown files, so the case studies, the Loadout and the one-page CV build themselves from them.

## Outcome

Live at umers.dev. Google's PageSpeed Insights scored it 100 for performance on mobile and desktop when it shipped.
