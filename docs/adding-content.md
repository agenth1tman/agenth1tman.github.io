# Adding content

Everything on the site (home page, case studies, `/cv`) is generated from content files. Adding a project, award or role is one new file; no layout edits.

## Add a project ("add project X")

1. Get the repo URL and any screenshots, figures or video from Umer. Copy images into `src/assets/projects/<slug>/` (PNG or JPEG; Astro converts them to AVIF/WebP). For phone photos, run `node scripts/prep-images.mjs <file>` first: it strips EXIF (including GPS) and caps the size.
2. Create `src/content/projects/<slug>.md`. The slug becomes the URL `/ops/<slug>`.

```yaml
---
title: Sheaf
code: OP-06            # OP-xx for featured files, AR-xx for archive rows
order: 6               # position on the home page (lower = earlier)
featured: true         # true = mission file on the home page + case study; false = archive row
page: true             # optional: give an archive project a case study anyway
date: "2026-12"        # "YYYY-MM" or "YYYY", quoted
dateEnd: present       # optional: "YYYY-MM", "YYYY" or present
status: ACTIVE         # DEPLOYED | ACTIVE | CONCLUDED
classification: Desktop software · PDF and image workshop
role: Solo developer
team: "Optional. Name teammates and credit their part."
stack: [C#, .NET 10]
summary: >-
  One paragraph: the problem, what I built, the outcome.
outcome: One line with the result, numbers if any.
line: One line for the archive list and the CV.
links:
  github: https://github.com/agenth1tman/<repo>
  download: https://github.com/agenth1tman/<repo>/releases/latest   # optional
  demo: https://...                                                    # optional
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

3. Renumber `order` (and `code` if it should slot between existing files). The Operations count, the archive list, the Loadout links, `NEXT OPERATION` and the CV all update themselves.
4. If the project shows a new skill, add it or its slug to `src/data/loadout.ts`.

## Add an award or a role

- Awards: `src/content/awards/<slug>.md` with `title`, `placement`, `issuer`, `detail`, `order`, `tier` (`gold` | `silver` | `citation`), and optionally `date`, `figure: {value, suffix, label}`, `project` (a project slug) and `link`. The first award by `order` gets the large medal panel.
- Roles: `src/content/roles/<slug>.md` with `title`, `org`, `order`, `kind` (`main` | `minor` | `volunteer`), and optionally `scale: {value, suffix, label}`, `summary`, `dates`.

## Academics, identity, roadmap

- Academic record and dossier fields: `src/data/record.ts`.
- Loadout: `src/data/loadout.ts`.
- Next objective roadmap: the `steps` list at the top of `src/components/home/Objective.astro`.
- Name, links, email parts: `src/data/site.ts`.

## Rules

- Only claim what `context/assets-inbox/achievements.md` (or Umer) says. Credit teammates; mark predicted grades as predicted.
- Write in first person, plainly, with numbers where there are numbers.
- Check: `npm run build`, then `npm run cv` to re-print the CV and confirm it still fits one page.
