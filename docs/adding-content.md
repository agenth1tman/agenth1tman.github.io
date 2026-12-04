# Adding content

Everything on the site (home page, case studies, `/cv`) is generated from content files. Adding a project, award or role is one new file; no layout edits.

## Add a project ("add project X")

1. Get the repo URL and any screenshots, figures or video from Umer. Copy images into `src/assets/projects/<slug>/` (PNG or JPEG; Astro converts them to AVIF/WebP). For phone photos, run `node scripts/prep-images.mjs <file>` first: it strips EXIF (including GPS) and caps the size.
2. Create `src/content/projects/<slug>.md`. The slug becomes the URL `/ops/<slug>`.

```yaml
---
title: Sheaf
short: Sheaf            # optional: the tab name when the title is long ("Stock Exchange" → tab "Stock Exchange debrief")
code: OP-07            # op code, OP-xx
order: 7               # position on the home page (lower = earlier)
featured: true         # true = one of the top files on the home page (and the CV); every project is in the archive (/ops/) anyway
drawer: software       # the archive drawer it is filed in: an id from src/data/drawers.ts
date: "2026-12"        # "YYYY-MM" or "YYYY", quoted
dateEnd: present       # optional: "YYYY-MM", "YYYY" or present
status: ACTIVE         # DEPLOYED | ACTIVE | CONCLUDED
classification: Desktop software · PDF and image workshop
team: "Only for team projects. Name teammates and credit their part."
stack: [C#, .NET 10]
summary: >-
  One paragraph: the problem, what I built, the outcome.
outcome: One line with the result, numbers if any.
line: One line for the CV.
links:
  github: https://github.com/agenth1tman/<repo>
  download: https://github.com/agenth1tman/<repo>/releases/latest   # optional
  demo: https://...                                                    # optional
  site: https://...                                                    # optional: the live website, when the project is a site
cover: ../../assets/projects/<slug>/home.png
coverAlt: What the cover shows, in a sentence.
coverKind: screen      # screen | figure | map (figure/map get the paper mount and grid)
media:
  - src: ../../assets/projects/<slug>/detail.png
    alt: What this shows.
    kind: screen
---

## Brief

The problem.

## Execution

What I built and how, with the key decisions.

## Outcome

The result.
```

3. Renumber `order` (and `code` if it should slot between existing files). The Operations count, the Loadout, `NEXT OPERATION` and the CV all update themselves.
   The case study's share card (`og/<slug>.png`, 1200×630) is made at build time from the cover, title, `line` and status (`src/pages/og-card/[slug].astro`, `scripts/og.mjs`; needs `npx playwright install chromium` locally). `line` is also the page's meta description.
   Each `##` heading in the body becomes a numbered debrief section with its own HUD label (`src/lib/debrief.mjs`); a section named `Outcome` is set as the paper after-action report with the status stamped on it. Keep the three headings.
4. The Loadout is built from every project's `stack`, so new tools appear on their own (in Equipment). To file a new tool under a better group, merge spellings (`.NET 10` → `.NET`), or add a skill that isn't in any stack, edit `src/data/loadout.ts`.

## The archive desk (/ops/)

- Every project is filed in one of nine drawers listed in `src/data/drawers.ts` (`id`, optional `name`, `about` for the drawer's label). A drawer with nothing in it is locked; filing the first thing in it unlocks it, with no other change.
- To use a spare drawer, give it a `name` and an `about` line (and a clearer `id`). The desk has nine drawers; a tenth needs a second cabinet in `src/scripts/stage/desk.ts` and the cabinet layout in `src/pages/ops/index.astro`.
- Certifications: drawer 04 (`certifications`) is a blank spare kept for them; give it a `name` and `about` when the first one is filed. When the first one comes, add a `certs` collection (title, issuer, date, link, image) in `src/content.config.ts` and map its entries into the drawer's files in `src/lib/archive.ts` (`getArchive` and `deskData`) the same way projects are.
- Home shows the projects with `featured: true`, in `order`. Keep it to about five; the rest are one click away in the archive.

## Add an award or a role

- Awards: `src/content/awards/<slug>.md` with `title`, `placement`, `issuer`, `detail`, `order`, `tier` (`gold` | `silver` | `citation`), and optionally `date`, `figure: {value, suffix, label}`, `project` (a project slug) and `link`. The first award by `order` gets the paper citation with the inked seal.
- Roles: `src/content/roles/<slug>.md` with `title`, `org`, `order`, `kind` (`main` | `minor` | `volunteer`), and optionally `scale: {value, suffix, label}`, `summary`, `dates`.

## Academics, identity, roadmap

- Academic record and dossier fields: `src/data/record.ts`.
- Loadout grouping, aliases and extra skills: `src/data/loadout.ts` (the items themselves come from project stacks).
- Next objective roadmap: the `steps` list at the top of `src/components/home/Objective.astro`.
- Name, links, email parts: `src/data/site.ts`.

## Rules

- Only claim what `context/assets-inbox/achievements.md` (or Umer) says. Credit teammates; mark predicted grades as predicted.
- Write in first person, plainly, with numbers where there are numbers.
- Check: `npm run build`, then `npm run cv` to re-print the CV and confirm it still fits one page.
