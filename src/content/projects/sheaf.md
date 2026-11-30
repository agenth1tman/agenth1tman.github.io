---
title: Sheaf
code: OP-01
order: 1
featured: true
date: "2026-11"
dateEnd: present
status: ACTIVE
classification: Desktop software · PDF and image workshop
role: Solo developer
stack: [C#, .NET 10, Windows]
summary: >-
  PDF tools either live in a browser that uploads your files or cost a subscription. I built Sheaf, one
  offline exe that edits, signs, redacts, scans and organises PDFs, keeps handwritten notebooks you can
  search, and edits images. It is free and MIT licensed.
outcome: One self-contained exe, no account and nothing uploaded. Released on GitHub under the MIT License.
line: Offline PDF and image workshop in one exe, with searchable handwritten notebooks and real redaction.
links:
  github: https://github.com/agenth1tman/Sheaf
  download: https://github.com/agenth1tman/Sheaf/releases/latest
cover: ../../assets/projects/sheaf/home.png
coverAlt: Sheaf's home screen, listing recent PDFs and notebooks beside the tools for editing, signing, redacting and scanning.
media:
  - src: ../../assets/projects/sheaf/notebook.png
    alt: A handwritten notebook page in Sheaf on lined paper.
  - src: ../../assets/projects/sheaf/redact.png
    alt: Marking words for redaction in a PDF in Sheaf.
  - src: ../../assets/projects/sheaf/edit.png
    alt: Editing a PDF's text and annotations in Sheaf.
  - src: ../../assets/projects/sheaf/fill-and-sign.png
    alt: Filling in and signing a PDF form in Sheaf.
  - src: ../../assets/projects/sheaf/notebook-tools.png
    alt: Sheaf's notebook tools, with pens, the lasso and paper types.
  - src: ../../assets/projects/sheaf/scan.png
    alt: Scanning paper pages into a PDF in Sheaf, with corner adjustment.
  - src: ../../assets/projects/sheaf/pages.png
    alt: Reordering and organising PDF pages in Sheaf.
  - src: ../../assets/projects/sheaf/image.png
    alt: Sheaf's image editor with export options for PNG, JPEG and PDF.
---

## Brief

Most free PDF tools run in a browser and upload your files to someone else's server. The ones that stay on your computer usually cost a subscription, cap how much you can do a day or stamp a watermark on the result. I wanted one program that does the whole job offline: edit, sign, redact, scan and organise PDFs, take handwritten notes, and touch up images.

## Execution

Sheaf is a C# app for Windows 10 and 11, published as one self-contained exe. There is nothing to install and .NET does not need to be on the machine.

- **Handwritten notebooks.** Lined, grid, dotted, Cornell and music paper. Drawing tablets write with pressure. Sheaf reads your handwriting with the recogniser built into Windows, offline, and saves the words under the ink as hidden text, so the search box finds handwriting across every notebook. Each notebook is an ordinary PDF.
- **Real redaction.** Marked words are removed from the PDF's text, not just covered with a black box that can be lifted off.
- **Annotations stay editable** after you save, close and reopen the file.
- **Images.** Open a picture or start a blank one, edit it, and export it as PNG, JPEG or PDF.
- **Batch tools.** Convert, compress, password-protect and OCR files in batches.

The rule for every feature was the same: no account, and nothing leaves the computer.

## Outcome

Sheaf is released on GitHub under the MIT License, with builds for 64-bit and 32-bit Windows. It is still in active development.
