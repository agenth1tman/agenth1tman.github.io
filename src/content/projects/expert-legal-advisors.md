---
title: The Expert Legal Advisors
short: Legal Advisors
code: OP-04
order: 4
featured: true
drawer: web
date: "2026-12"
status: DEPLOYED
classification: Website · law firm in Lahore
stack: [Astro, TypeScript, GSAP, Lenis, Cloudflare Pages]
summary: >-
  A firm of advocates beside the Lahore High Court had an old template website. I built its new one:
  seven practice-area pages and legal guides, set like an old law book, and written as an information
  listing to stay inside the Bar Council's rules on advertising. The consultation form goes through one
  small server function that checks for bots, emails the firm and stores nothing.
outcome: Live at expertlegaladvisors.com, with every published page approved by the firm's managing partner.
line: Website for a Lahore law firm, with practice pages, guides and a form that emails the firm and stores nothing.
links:
  site: https://www.expertlegaladvisors.com/
cover: ../../assets/projects/expert-legal-advisors/home.png
coverAlt: The firm's home page, with the headline "Advocates and counsel, beside the Lahore High Court." beside a photo of a lamp on a desk.
media:
  - src: ../../assets/projects/expert-legal-advisors/practice.png
    alt: The property and real estate practice page, with the matters the firm handles listed under "What we handle".
  - src: ../../assets/projects/expert-legal-advisors/contents.png
    alt: The site's contents drawer, open over the page, listing every section like a book's contents page.
  - src: ../../assets/projects/expert-legal-advisors/phone.png
    alt: The home page on a phone.
---

## Brief

The Expert Legal Advisors are advocates at 7/C Turner Road, behind the Lahore High Court. Their old site was a template with filler text. They needed one that reads as a serious firm in the first few seconds, ranks in Lahore for the work they do, and sends enquiries straight to them.

Advocates in Pakistan may not advertise for work, so the site had to inform, not sell: no "best", no promised results, no testimonials.

## Execution

A static Astro site on Cloudflare Pages, styled as a bound law book: green cloth, gilt rules, a contents page and Caslon type.

- **The pages.** One page for each of the seven practice areas, the firm, its managing partner and plain-English guides, all from Markdown files so the firm's content can grow.
- **The rules.** Every page is written as information. A build check refuses to publish any page the managing partner has not reviewed.
- **The form.** One Cloudflare Pages Function takes the consultation request, checks it with Turnstile, rate-limits it and emails it to the firm through Resend. Nothing is stored.
- **Search.** Structured data for the firm and each page, a share card drawn per page at build time, and 301 redirects from the old site's addresses.
- **Moving it live.** The domain's DNS moved to Cloudflare first, with the firm's email records checked one by one, so mail never stopped.

## Outcome

Live at expertlegaladvisors.com. The managing partner reviewed and approved every published page before launch, and enquiries from the form reach the firm's inbox.
