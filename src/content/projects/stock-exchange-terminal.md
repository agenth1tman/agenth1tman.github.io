---
title: Stock Exchange Terminal
short: Stock Exchange
code: OP-02
order: 2
featured: true
drawer: web
date: "2026-06"
dateEnd: "2026-10"
status: DEPLOYED
classification: Real-time web app · market simulator
stack: [Python, FastAPI, WebSockets, SQLite, JavaScript]
summary: >-
  My school needed a trading floor for a three-day inter-school fintech competition. I built a real-time
  market simulator that teams traded on from their own phones and laptops, while the admin moved prices
  and injected crises live. 80+ students used it every day of the event.
outcome: 80+ students traded on it daily across a 3-day inter-school competition.
line: Real-time market simulator for a 3-day inter-school fintech competition; 80+ daily users.
links:
  github: https://github.com/agenth1tman/Stock-Exchange-Terminal
cover: ../../assets/projects/stock-exchange-terminal/shot-2.png
coverAlt: A team's trading dashboard during a round, with cash, portfolio value, the market watch list, a trade form and holdings.
media:
  - src: ../../assets/projects/stock-exchange-terminal/shot-3.png
    alt: The admin console, with the market open and close control, round controls and the live activity log.
  - src: ../../assets/projects/stock-exchange-terminal/shot-1.png
    alt: The sign-in screen teams use to reach the terminal from any browser.
---

## Brief

My school was hosting an inter-school fintech competition: three days of teams buying and selling on a simulated market. It needed a trading floor that dozens of students could use at once, from whatever device they had, with an organiser able to steer the market as the rounds went on.

## Execution

I wrote the backend in Python with FastAPI and Uvicorn, pushing prices and trades to every screen over WebSockets, with SQLite (through aiosqlite) holding the state. The frontend is a single page of HTML, CSS and JavaScript, so teams trade in a browser with nothing to install.

- **Admin controls.** The admin opens and closes the market, moves prices, advances rounds and injects crisis scenarios live, mid-round.
- **Live leaderboard** and an activity log of every trade.
- **Devices tab** that shows every connected device, so the organisers could see who was on the floor.

## Outcome

The terminal ran the competition for all three days. 80+ students traded on it every day of the event.
