---
title: Etosha Protection Simulator
code: OP-03
order: 3
featured: true
date: "2026-05"
status: CONCLUDED
classification: Mathematical model · conservation planning
role: Team leader and programmer
team: Team ISL. Model designed by Saad (@saadwaslost); I wrote the code and led the team.
stack: [Python, GeoPandas, Rasterio, NumPy, Matplotlib]
summary: >-
  The PMMC 2026 problem: how should Etosha National Park spend a $2M budget to cut poaching and wildfire?
  I led our team and wrote the code. It splits the park into 996 grid cells of 5 km by 5 km, scores each
  with satellite data, and spends the budget where it buys the most protection. We won the gold medal.
outcome: Gold Medal, Pakistan Mathematical Modelling Challenge 2026.
line: Splits Etosha National Park into 996 cells to spend a $2M conservation budget; PMMC 2026 gold.
links:
  github: https://github.com/agenth1tman/Pakistan-Mathematical-Modeling-Challenge
cover: ../../assets/projects/etosha-protection-simulator/master-biome-map.png
coverAlt: The model's map of Etosha National Park, divided into grid cells and coloured by biome.
coverKind: figure
media:
  - src: ../../assets/projects/etosha-protection-simulator/etosha-map-2025.jpg
    alt: A reference map of Etosha National Park in Namibia, with the Etosha Pan at its centre.
    kind: map
---

## Brief

The Pakistan Mathematical Modelling Challenge 2026 asked how Etosha National Park in Namibia should spend a $2M conservation budget. The money could go on anti-poaching patrols, drones, camera traps, firebreaks or habitat changes. The goal was to cut as much poaching and wildfire risk as possible for every dollar.

## Execution

The model was designed by my teammate Saad ([@saadwaslost](https://github.com/saadwaslost)). I led the team and wrote the code that runs it.

- **The grid.** The park is split into 996 cells of 5 km by 5 km, each with its own biome, risk and cost.
- **The data.** MODIS satellite data (NDVI for vegetation, NDMI for moisture) and GPS-collar sightings of animals set each cell's wildfire and poaching risk.
- **The optimiser.** A greedy benefit-cost optimisation spends the budget one step at a time, always on the intervention and cell that buys the most risk reduction per dollar.
- **Sensitivity analyses** test how much the plan changes when the inputs move.

Built with GeoPandas, Rasterio, NumPy and Matplotlib.

## Outcome

Our team from International School Lahore won the **Gold Medal** at PMMC 2026, run by Capstone Pakistan.
