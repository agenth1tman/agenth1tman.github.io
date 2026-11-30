---
title: Housekeeper
code: AR-01
order: 6
featured: false
page: true
date: "2026-11"
status: DEPLOYED
classification: Desktop utility · Windows tray app
role: Solo developer
stack: [C#, .NET 10, Windows]
summary: >-
  A small Windows tray app that cleans the temp folder on a schedule, skipping files that are in use or
  were changed recently, and logs everything it does. It can also shut down or sleep the PC once your
  downloads finish.
outcome: Released as one self-contained exe under the MIT License.
line: Tray app that cleans the temp folder on a schedule and can shut the PC down after downloads finish.
links:
  github: https://github.com/agenth1tman/Housekeeper
  download: https://github.com/agenth1tman/Housekeeper/releases/latest
cover: ../../assets/projects/housekeeper/temp-cleaner.png
coverAlt: Housekeeper's temp cleaner screen with its schedule and the last clean-up.
media:
  - src: ../../assets/projects/housekeeper/auto-shutdown.png
    alt: Housekeeper's auto-shutdown screen, waiting for downloads to finish.
  - src: ../../assets/projects/housekeeper/settings.png
    alt: Housekeeper's settings screen.
---

## Brief

Windows' temp folder fills up quietly, and leaving a PC on all night just to finish a download wastes power.

## Execution

A C# tray app published as one self-contained exe, so .NET does not need to be installed.

- **Temp cleaner.** Cleans the temp folder on a schedule. It skips files that are in use or were changed recently, and logs every file it removes.
- **Auto-shutdown.** Shuts down or sleeps the PC once your downloads finish.

## Outcome

Released on GitHub under the MIT License.
