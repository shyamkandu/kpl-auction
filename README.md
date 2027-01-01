<div align="center">

<img src="docs/images/cover.webp" alt="Krishna Nagar Premier League: player auction, league and live cricket broadcast. Created by Shyam Kandu" width="100%">

<br><br>

<img src="https://img.shields.io/badge/KPL_Live-1.6.1-ff2e7e?style=for-the-badge" alt="KPL Live: 1.6.1"> <img src="https://img.shields.io/badge/Runs_in-the_browser-19c8ff?style=for-the-badge" alt="Runs in: the browser"> <img src="https://img.shields.io/badge/Languages-English_and_Hindi-f5a300?style=for-the-badge" alt="Languages: English and Hindi"> <img src="https://img.shields.io/badge/Made_by-Shyam_Kandu-7c3aed?style=for-the-badge" alt="Made by: Shyam Kandu">

**[Watch a demo match](https://shyamkandu.github.io/kpl-auction/live/?practice)** · **[Live score](https://shyamkandu.github.io/kpl-auction/live/)** · **[Auction and teams](https://shyamkandu.github.io/kpl-auction/view.html)** · **[How it works](docs/how-it-works.md)**

</div>

# KPL: auction, league and live cricket

**Run a whole cricket league from a browser.** Sell the players in an auction, keep the league table, score every ball and broadcast the matches with phones as cameras.

KPL was made for Season 3 of the Krishna Nagar Premier League. There is no server to rent and no app to install.

| | KPL Auction | KPL Live |
|---|---|---|
| **For** | Auction day and the league | Match day |
| **Does** | Bids, purses, squads, fixtures, points table | Scoring, cameras, 3D graphics, YouTube, awards |
| **Used by** | Organiser and team owners | Organiser, scorer, camera crew and viewers |
| **More** | [See KPL Auction](#kpl-auction) | [See KPL Live](#kpl-live) |

**On this page:** [Try it now](#try-it-now) · [KPL Auction](#kpl-auction) · [KPL Live](#kpl-live) · [How it works](#how-it-works) · [What you need](#what-you-need) · [Guides](#guides) · [Testing](#testing) · [For developers](#for-developers) · [Author](#author)

## Try it now

Practice pages are safe to play with. They never touch the real season.

| Open | What you can do |
|---|---|
| **[Demo match](https://shyamkandu.github.io/kpl-auction/live/?practice)** | Watch a match that plays by itself |
| **[Practice control room](https://shyamkandu.github.io/kpl-auction/live/control.html?practice)** | Score, add demo cameras, play the graphics |
| **[Practice scoreboard](https://shyamkandu.github.io/kpl-auction/live/board.html?practice)** | See the board for a projector or TV |
| **[Practice auction](https://shyamkandu.github.io/kpl-auction/?ns=practice)** | Create a season and run a trial auction |
| **[Practice owners' page](https://shyamkandu.github.io/kpl-auction/view.html?practice)** | See what team owners see |

---

## KPL Auction

<img src="docs/images/cover-auction.webp" alt="KPL Auction by Shyam Kandu: projector board and team purses" width="100%">

One laptop runs the auction. The room follows on the projector, and team owners follow on their phones.

<img src="docs/images/auction-console.webp" alt="Auction console with the current bid, team purses and last sales" width="100%">

| Feature | Details |
|---|---|
| **Auction console** | Open a player, raise the bid, pick the team, press SOLD. Every step also has a keyboard key |
| **Purse protection** | Shows the highest bid each team can afford, and keeps enough points for its compulsory players |
| **Sets and base prices** | Owner, Icon, A, B, C and D, each with its own base price and places per team |
| **Passed players** | Called again at the end of their set. Then a draw in Sets A to C, or unsold in Set D |
| **Projector board** | Player, current bid, leading team and all purses in large type |
| **Owners' page** | Sales, squads, purses, fixtures and points table, updated 1 to 2 minutes after each change |
| **Corrections** | Undo the last sale, or reverse an older one with the Admin PIN and a reason |
| **Ledger** | Every change is recorded in a chain that shows if anything was altered |
| **League** | 21 matches, net run rate, tie-breaks, and playoffs that fill themselves in |
| **Files** | Excel templates to set up a season. Squads, captains, sales and points as Excel or PDF |

| Projector board | Teams and purses |
|---|---|
| <img src="docs/images/auction-bid.webp" alt="Projector board with a player, the current bid and all purses" width="100%"> | <img src="docs/images/teams.webp" alt="Every team with its purse, places and highest bid" width="100%"> |
| **Owners' page: result** | **Owners' page: squads** |
| <img src="docs/images/owners-page.webp" alt="Owners page after the auction with sales and sets" width="100%"> | <img src="docs/images/squads.webp" alt="Squads with set and price of every player" width="100%"> |

*The console, board and teams show a practice auction. The owners' page shows Season 3.*

---

## KPL Live

<img src="docs/images/cover-live.webp" alt="KPL Live by Shyam Kandu: 3D graphics and the public page on a phone" width="100%">

A television control room in a browser tab. Teams, squads and fixtures come from the auction by themselves.

<img src="docs/images/studio.webp" alt="Studio with cameras, graphics and scoring keys" width="100%">

| Feature | Details |
|---|---|
| **Scoring** | Ball by ball, with KPL rules, super over, shot map and correction of any earlier ball. Works without internet |
| **Cameras** | Phones join with a QR code. A webcam or capture card works too |
| **Director** | CUT, FADE, split screen, and slow motion replays from several cameras |
| **YouTube stream** | 480p up to 4K. One video for each match, or one for the whole day |
| **Stream safety** | Delay with CUT OUT to hide a mistake, and a backup copy of the stream |
| **Break screen** | Score, points table, next matches, sponsors and music |
| **Public page** | Video, live score, scorecards, commentary, table, squads and player stats |
| **Big screen** | Scoreboard for a projector or TV, and a graphic layer for OBS and vMix |
| **Highlights** | Clips of boundaries and wickets while you record, and a film after the match |
| **Awards** | 15 season awards with a ceremony, and player of the match, best batsman and best bowler of each match |
| **Downloads** | Pictures to share, PDF, Excel, CSV and video, by match, team, player, round or season |
| **Security** | Passcode with a recovery key, encrypted phone links, signed scores |
| **Languages** | English and Hindi |

### 3D graphics

Six, four, wicket, hat-trick, fifty, toss, team against team, innings, result, player of the match, charts and shot map. A computer without a fast graphics card shows flat versions.

<img src="docs/images/3d-graphics.webp" alt="Six 3D graphics: six, toss winner, team against team, shot map, winners, player of the match" width="100%">

### More screens

| Public page on a phone | Scoreboard on the projector |
|---|---|
| <img src="docs/images/public-page.webp" alt="Live score and points table on a phone" width="100%"> | <img src="docs/images/scoreboard.webp" alt="Scoreboard with score, batters and bowler" width="100%"> |
| **Scoring** | **Awards** |
| <img src="docs/images/scoring.webp" alt="Scoring keys with the live score" width="100%"> | <img src="docs/images/awards.webp" alt="Awards page with decided winners" width="100%"> |

*KPL Live pictures show practice matches and sample scores.*

### Who does what on match day

| Person | Device | Job |
|---|---|---|
| **Director** | Laptop | Runs the control room, cameras and stream |
| **Scorer** | Phone | Enters every ball |
| **Camera** | Phone | Films, with a light that shows when it is live |
| **Commentator** | Phone | Speaks, with the live score on the screen |
| **Graphics or replay** | Phone or laptop | Plays graphics or replays. Optional |
| **Standby** | Second laptop | Takes over if the first one fails. Optional |

---

## How it works

```mermaid
flowchart LR
  A[Auction] -->|teams, squads, fixtures| C[Control room]
  P[Phones: cameras, scorer, commentator] <-->|encrypted| C
  C -->|video| Y[YouTube]
  C -->|signed score| V[Public page and scoreboard]
  C -->|results| T[Points table, stats, awards]
```

1. **Auction:** create the season, sell the players, close the auction.
2. **Match set-up:** pick the fixture, the playing sides and the toss.
3. **Join:** each phone scans its own QR code.
4. **Play:** every ball updates the graphics, the public page and the scoreboard.
5. **Result:** the points table, stats, playoffs and awards follow.

All rules, limits and formulas are in **[How it works](docs/how-it-works.md)**.

## What you need

| Job | Device and browser |
|---|---|
| **Auction** | Laptop with Chrome or Edge, and a projector for the board |
| **Control room with stream** | Windows or Mac laptop with Chrome or Edge, or Safari 26 or later. An Android phone with Chrome or Edge also works |
| **Camera, scorer, commentator** | Android with Chrome, Edge or Samsung Internet. iPhone with Safari |
| **Viewers** | Any current browser |

4K also needs a camera phone whose browser gives 4K, strong Wi-Fi, a laptop with a recent graphics chip and about 45 Mbps of upload.

## Guides

| Guide | Read it for |
|---|---|
| **[Auction guide](docs/auction-guide.md)** | Set-up, auction day, exports, corrections |
| **[KPL Live guide](live/README.md)** | YouTube set-up, match day, every part of the control room |
| **[How it works](docs/how-it-works.md)** | Rules, formulas and flowcharts of both products |
| **[Status](live/STATUS.md)** | Test results, and what is still to be confirmed |

## Testing

- **Real phones:** Shyam Kandu tested a full match with 3 mobile devices, both iPhone and Android. An iPhone as a camera, phones on mobile data, the stream to YouTube and the live score on the public page all worked well.
- **Automatic checks:** KPL Live has 110 automated tests.
- **Real matches:** the scoring engine was fed 6,800 real T20 matches. 6,745 gave the same scorecard and result, and [Status](live/STATUS.md#tested-on-a-computer-with-separate-browsers-standing-in-for-phones) explains the other 55.

Before a big match, do a short trial with your own phones, laptop and internet.

## For developers

```
index.html, view.html   auction app and its public page
live/                   KPL Live: pages, code, tests, guide, status
assets/                 logos, fonts and PDF tools
data/                   published by the auction app, do not edit by hand
docs/                   guides and pictures
```

| Branch | Use |
|---|---|
| `gh-pages` | The website. The auction app publishes here |
| `main` | The same files, shown on this page. The auction app can put `gh-pages` ahead |
| `live-cricket` | Development of KPL Live |

**Built with** HTML, CSS and JavaScript, without a framework or build step. Three.js for 3D, WebRTC for cameras, WebCodecs for video, HLS for YouTube, MQTT for live scores, jsPDF for PDF files.

**Licences:** `live/` is under [GPL-3.0](live/LICENSE). Other tools keep their own licences, found in `assets/vendor/`, `live/assets/vendor/` and `live/vendor/`. Team and league logos belong to KPL and its teams.

## Author

<div align="center">

<a href="https://github.com/shyamkandu"><img src="https://github.com/shyamkandu.png?size=240" alt="Shyam Kandu" width="120"></a>

### Shyam Kandu

**Creator and owner of KPL Auction and KPL Live**

I built KPL to give our local cricket league an auction, a league table and a live broadcast of its own, using only phones, a laptop and a browser.

[GitHub profile](https://github.com/shyamkandu) · [Watch a demo match](https://shyamkandu.github.io/kpl-auction/live/?practice)

Found a problem or have an idea? [Open an issue](https://github.com/shyamkandu/kpl-auction/issues/new).

---

**Made with love in India <img src="docs/images/india-flag.svg" alt="Flag of India" height="16">, for India <img src="docs/images/india-flag.svg" alt="Flag of India" height="16">, by [Shyam Kandu](https://github.com/shyamkandu)**

© 2027 Shyam Kandu

</div>
