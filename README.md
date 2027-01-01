<div align="center">

<img src="assets/logos/KPL.webp" alt="KPL logo" width="130">

# KPL: Krishna Nagar Premier League

**Player auction, league and live cricket broadcast in the browser. No server, no app to install.**

Created by **[Shyam Kandu](https://github.com/shyamkandu)**

[Live score](https://shyamkandu.github.io/kpl-auction/live/) · [Auction and teams](https://shyamkandu.github.io/kpl-auction/view.html) · [Scoreboard](https://shyamkandu.github.io/kpl-auction/live/board.html) · [Try it in practice mode](#try-it-now)

<img src="docs/images/auction-board.webp" alt="Projector board of the KPL Season 3 auction with the seven team logos" width="900">

</div>

## What it is

Two apps in one website, hosted free on GitHub Pages:

1. **KPL Auction** runs the player auction: bidding, purses, squads, fixtures and the points table.
2. **KPL Live** covers the matches: ball by ball scoring, several phones as cameras, 3D graphics, a YouTube stream, a scoreboard and awards.

KPL Live reads teams and fixtures from the auction and never changes them.

## KPL Live

<img src="docs/images/studio.webp" alt="Studio with two cameras, score bar and scoring keys, in practice mode" width="900">

*Studio in practice mode: cameras, graphics and scoring on one screen.*

| Area | What it does |
|---|---|
| **Scoring** | Ball by ball with undo and edits, overs the umpire miscounted, super over, shot map. Works offline |
| **Cameras** | Phones join with a QR code. A webcam or capture card works too |
| **Stream** | YouTube up to 4K, slow motion replays, split screen, break screen, safety delay with CUT OUT, backup copy |
| **3D graphics** | Six, four, wicket, toss, innings, result, charts. Flat graphics where there is no graphics card |
| **Crew** | Scorer, commentator, graphics and replay operators on their own phones, and a standby laptop |
| **Highlights** | Clips of boundaries and wickets, and a film after the match |
| **Awards** | 15 season awards with a ceremony, and best batsman and bowler of each match |
| **Downloads** | Pictures to share, PDF, Excel and video |
| **Security** | Passcode with recovery key, encrypted phone links, signed scores |
| **Languages** | English and Hindi |

<img src="docs/images/3d-graphics.webp" alt="Six 3D graphics: six, toss winner, team against team, shot map, winners and player of the match" width="900">

*3D graphics with sample scores.*

| Public page on a phone | Scoreboard for the projector |
|---|---|
| <img src="docs/images/public-page.webp" alt="Live score and points table on a phone" width="420"> | <img src="docs/images/scoreboard.webp" alt="Scoreboard with score, batters and bowler" width="420"> |

| Scoring | Awards |
|---|---|
| <img src="docs/images/scoring.webp" alt="Scoring keys" width="420"> | <img src="docs/images/awards.webp" alt="Awards page with decided winners" width="420"> |

*Practice matches, not real results.*

## KPL Auction

| Owners' page | Squads |
|---|---|
| <img src="docs/images/owners-page.webp" alt="Owners' page after the auction with sales and purses" width="420"> | <img src="docs/images/squads.webp" alt="Squads with set and price of every player" width="420"> |

- Auction console with keyboard keys, purse checks, undo and a ledger of every change
- Projector board and a public page that updates by itself
- 7 teams, 21 league matches and automatic playoffs
- Squads and captains as Excel and PDF
- Practice mode that never touches the real season

## Try it now

Open a link and use it straight away. Nothing to install, and practice data never touches the real season.

| Practice page | What you can do |
|---|---|
| [Demo match](https://shyamkandu.github.io/kpl-auction/live/?practice) | Watch a match that plays by itself |
| [Practice control room](https://shyamkandu.github.io/kpl-auction/live/control.html?practice) | Score, add demo cameras and play the graphics |
| [Practice scoreboard](https://shyamkandu.github.io/kpl-auction/live/board.html?practice) | See the board for a projector or TV |
| [Practice auction](https://shyamkandu.github.io/kpl-auction/?ns=practice) | Run a trial auction |
| [Practice owners' page](https://shyamkandu.github.io/kpl-auction/view.html?practice) | See the page team owners use |

## Public pages

| Page | For |
|---|---|
| [Live cricket](https://shyamkandu.github.io/kpl-auction/live/) | Everyone: score, video, scorecards, table, stats |
| [Auction and teams](https://shyamkandu.github.io/kpl-auction/view.html) | Team owners and the public |
| [Scoreboard](https://shyamkandu.github.io/kpl-auction/live/board.html) | Projector or TV during a match |

## Start here

- **The logic in brief:** [How it works](docs/how-it-works.md): bidding rules, purse limits, points table, playoffs, scoring, stream and awards
- **Running an auction:** [Auction guide](docs/auction-guide.md)
- **Covering a match:** [KPL Live guide](live/README.md)
- **What is tested and what is not:** [Status](live/STATUS.md). A full broadcast with real phones and YouTube has not been tested yet

## How the repository is organised

```
index.html, view.html   auction admin app, and the public auction page
live/                   KPL Live: pages, code, tests, guide and status
assets/                 logos, fonts and PDF tools
data/                   data published by the auction app, do not edit by hand
docs/                   how it works, auction guide and the pictures on this page
```

| Branch | Use |
|---|---|
| `gh-pages` | The website. GitHub Pages serves this branch, and the auction app publishes to it |
| `main` | The same files, shown on the front page of the repository. Publishing from the auction app can put `gh-pages` ahead |
| `live-cricket` | Development of KPL Live |

## Built with

HTML, CSS and JavaScript without a framework or build step. Three.js for 3D, WebRTC for phone cameras, WebCodecs for video, MQTT for live scores, jsPDF for PDF files.

## Author

**Shyam Kandu**, creator and owner of the KPL apps. GitHub: [@shyamkandu](https://github.com/shyamkandu)

## Licences

`live/` is under [GPL-3.0](live/LICENSE). Other tools keep their own licences, found beside them in `assets/vendor/` and `live/vendor/`. Team and league logos belong to KPL and its teams.
