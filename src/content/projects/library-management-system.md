---
title: Library Management System
short: Library MS
code: OP-05
order: 5
featured: true
drawer: software
date: "2024"
dateEnd: "2025"
status: DEPLOYED
classification: Desktop software · school operations
stack: [C#, .NET 8, WinForms, Firestore]
summary: >-
  A school library needed to track its books from more than one desk. I built a Windows app for the whole
  job: the catalogue, issuing and returning books to students and teachers, a daily overdue report and
  Excel export. Its data lives in Google Cloud Firestore, so every library computer sees the same books.
outcome: Runs a school library, with barcode scanners and a shared cloud catalogue.
line: Windows app that runs a school library, with barcode scanners, Firestore and Excel export.
links:
  github: https://github.com/agenth1tman/Library-Management-System
  download: https://github.com/agenth1tman/Library-Management-System/releases/latest
cover: ../../assets/projects/library-management-system/library.png
coverAlt: The library catalogue of 15 sample books, with search-as-you-type, loan status and filters for on the shelf, on loan and overdue.
media:
  - src: ../../assets/projects/library-management-system/today.png
    alt: The Today screen, listing books that are overdue or due soon.
  - src: ../../assets/projects/library-management-system/desk.png
    alt: The issue and return desk, issuing a scanned book to a student.
  - src: ../../assets/projects/library-management-system/report.png
    alt: The daily report of figures and books to chase, with Export to Excel.
---

## Brief

A school library needed to track its books, who has them and what is overdue, from more than one computer at the desk.

## Execution

A Windows desktop app in C# and WinForms on .NET 8.

- **Shared data.** The catalogue and loans live in Google Cloud Firestore, so every library computer sees the same books.
- **The desk.** Issue and return books to students and teachers. USB barcode scanners work out of the box, and search updates as you type.
- **Reports.** A daily report of what is overdue, and an Excel export.
- **Demo mode** with sample data, so anyone can try it without a Firestore account.
- The core logic has no UI, so it is unit-tested on its own.

## Outcome

The app runs a school library. It ships as a self-contained build, so the library computers do not need .NET installed.
