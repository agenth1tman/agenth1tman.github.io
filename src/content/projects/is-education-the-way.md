---
title: Is Education the Way?
code: OP-04
order: 4
featured: true
date: "2026-10"
status: CONCLUDED
classification: Data analysis · census statistics
role: Team member, analysis and code
team: "ISL PA Team A: Umer, Saad, Inayah, Hania and Minahil."
stack: [Python, pandas, statsmodels, seaborn]
summary: >-
  Does more education raise the chance of earning over $50K? For the LUMS Science Symposium, our team
  analysed 48,842 adults in the 1994 US Census. Education explained 13.4% of the variation, more than
  occupation, age, hours, gender or race. We also showed the missing data was not random, and kept it.
outcome: "Education explains 13.4% of the variation (η²); missing occupation data shown non-random (z = −18.53)."
line: Team census analysis of 48,842 adults; education explains 13.4% of income variation (η²).
links:
  github: https://github.com/agenth1tman/LUMS-Science-Symposium
cover: ../../assets/projects/is-education-the-way/4_education_gradient.png
coverAlt: Chart of the share of adults earning over $50K rising with each step of education.
coverKind: figure
media:
  - src: ../../assets/projects/is-education-the-way/2_rate_by_education.png
    alt: Bar chart of the rate of earning over $50K at each education level, with confidence intervals.
    kind: figure
  - src: ../../assets/projects/is-education-the-way/3_rate_by_education_and_gender.png
    alt: Chart comparing the rate of earning over $50K by education level for men and women.
    kind: figure
  - src: ../../assets/projects/is-education-the-way/1_occupation_mix_by_education.png
    alt: Stacked chart of the mix of occupations at each education level.
    kind: figure
---

## Brief

The LUMS Science Symposium 2026, Data Science category. Our question: in the 1994 US Census "Adult" dataset of 48,842 adults, does more education raise the chance of earning over $50K a year, and by how much compared with everything else?

## Execution

This was a team project by ISL PA Team A: Umer, Saad, Inayah, Hania and Minahil.

- **How much education matters.** Education explains 13.4% of the variation in earning over $50K (η²), more than occupation, age, hours worked, gender or race.
- **Missing data.** Occupation is missing for some adults. We tested whether those gaps were random and found they were not (z = −18.53), so we kept those rows in the analysis instead of dropping them and skewing the result.
- **Methods.** Wilson confidence intervals for each rate, z-tests, regression, and Mantel–Haenszel stratification to check the education effect held within groups.

Built in Python with pandas, statsmodels and seaborn.

## Outcome

The analysis and its figures were presented at the LUMS Science Symposium 2026. The statistics and data work here is where my next objective, AI, starts.
