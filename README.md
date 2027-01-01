<div align="center">

<img src="docs/images/cover.webp" alt="Krishna Nagar Premier League: player auction, league and live cricket broadcast. Created by Shyam Kandu" width="100%">

<br><br>

<img src="https://img.shields.io/badge/KPL_Live-1.6.1-ff2e7e?style=for-the-badge" alt="KPL Live: 1.6.1"> <img src="https://img.shields.io/badge/Runs_in-the_browser-19c8ff?style=for-the-badge" alt="Runs in: the browser"> <img src="https://img.shields.io/badge/Languages-English_and_Hindi-f5a300?style=for-the-badge" alt="Languages: English and Hindi"> <img src="https://img.shields.io/badge/Made_by-Shyam_Kandu-7c3aed?style=for-the-badge" alt="Made by: Shyam Kandu">

**[Watch a demo match](https://shyamkandu.github.io/kpl-auction/live/?practice)** · **[Live score](https://shyamkandu.github.io/kpl-auction/live/)** · **[Auction and teams](https://shyamkandu.github.io/kpl-auction/view.html)** · **[How it works](docs/how-it-works.md)**

</div>

# KPL: auction, league and live cricket

KPL is a complete cricket league in a website. Sell the players in an auction, run the league table, then score the matches and broadcast them with phones as cameras. It was made for the Krishna Nagar Premier League, Season 3.

There is no server to rent and no app to install. Everything runs in the browser and is hosted on GitHub Pages.

| Product | What it does | For |
|---|---|---|
| **[KPL Auction](#kpl-auction)** | Player auction, purses, squads, fixtures, points table | Organiser, team owners |
| **[KPL Live](#kpl-live)** | Scoring, cameras, graphics, YouTube stream, scoreboard, awards | Organiser, scorer, camera crew, viewers |

**Contents:** [KPL Auction](#kpl-auction) · [KPL Live](#kpl-live) · [How it works](#how-it-works) · [Try it now](#try-it-now) · [What you need](#what-you-need) · [Guides](#guides) · [Testing](#testing) · [For developers](#for-developers) · [Author](#author)

---

## KPL Auction

<img src="docs/images/cover-auction.webp" alt="KPL Auction by Shyam Kandu: projector board and team purses" width="100%">

Runs the whole auction from one laptop, while the room follows on the projector and team owners follow on their phones.

| Feature | Details |
|---|---|
| **Auction console** | Open a player, raise the bid, pick the team, press SOLD. Every step also has a keyboard key |
| **Purse protection** | Shows the highest bid each team can afford and always keeps enough points for its compulsory players |
| **Sets and base prices** | Owner, Icon, A, B, C and D, each with its own base price and places per team |
| **Passed players** | Come back at the end of their set. After that: a draw in Sets A to C, unsold in Set D |
| **Projector board** | Player, current bid, leading team and all purses in large type, with a countdown before the start |
| **Owners' page** | Live sales, squads, purses, fixtures, points table and match rules. Updates 1 to 2 minutes after each change |
| **Undo and corrections** | Undo the last sale, or reverse an older one with the Admin PIN and a reason |
| **Ledger** | Every change is recorded in a chain that shows if anything was altered |
| **League** | 21 matches, net run rate, tie-breaks and playoffs that fill themselves in |
| **Exports** | Squads, captains, sales and points as Excel and PDF |
| **Your own season** | Upload teams, players and fixtures with Excel templates |
| **Practice mode** | A separate copy for a trial run. The real season is not touched |

**The console**

<img src="docs/images/auction-console.webp" alt="Auction console with the current bid, team purses and last sales" width="100%">

| Projector board | Teams and purses |
|---|---|
| <img src="docs/images/auction-bid.webp" alt="Projector board with a player, the current bid and all purses" width="100%"> | <img src="docs/images/teams.webp" alt="Every team with its purse, places and highest bid" width="100%"> |
| **Owners: the result** | **Owners: the squads** |
| <img src="docs/images/owners-page.webp" alt="Owners page after the auction with sales and sets" width="100%"> | <img src="docs/images/squads.webp" alt="Squads with set and price of every player" width="100%"> |

*Console, board and teams show a practice auction. The owners' pages show Season 3.*

---

## KPL Live

<img src="docs/images/cover-live.webp" alt="KPL Live by Shyam Kandu: 3D graphics and the public page on a phone" width="100%">

A television control room in a browser tab. Teams, squads and fixtures come from the auction by themselves.

### Scoring

- Ball by ball, with undo and correction of any earlier ball
- KPL rules built in: 4 overs, one over for each bowler, buttons for net runs
- Super over in the playoffs, overs the umpire miscounted, rain and other pauses
- Shot map: tap where the ball went
- Works without internet and sends the balls later

### Cameras and broadcast

- Phones become cameras with a QR code. A webcam or capture card works too
- CUT, FADE, split screen, and slow motion replays from several cameras
- YouTube stream from 480p up to 4K, at 25, 30, 50 or 60 pictures per second
- Safety delay with CUT OUT, and a backup copy of the stream
- Break screen with score, table, next matches, sponsors and music
- One video for each match, or one for the whole day
- Records only after you press Record

<img src="docs/images/studio.webp" alt="Studio with cameras, graphics and scoring keys" width="100%">

*The studio in practice mode, with demo cameras.*

### 3D graphics

Six, four, wicket, hat-trick, fifty, toss, team against team, innings, target, result, player of the match, bar chart, run worm and shot map. A computer without a fast graphics card shows flat versions.

<img src="docs/images/3d-graphics.webp" alt="Six 3D graphics: six, toss winner, team against team, shot map, winners, player of the match" width="100%">

*Names and scores are samples.*

### Public page and big screen

- Live score, scorecards, overs, commentary, points table, fixtures, squads and player stats, in English and Hindi
- The video on the same page
- Scoreboard for a projector or TV, with the live picture if you want it
- A graphic layer with a clear background for OBS and vMix

| On a phone | On the projector |
|---|---|
| <img src="docs/images/public-page.webp" alt="Live score and points table on a phone" width="420"> | <img src="docs/images/scoreboard.webp" alt="Scoreboard with score, batters and bowler" width="420"> |

### Crew

| Person | Uses |
|---|---|
| Director | The control room on a laptop |
| Scorer | Own phone, can be passed to somebody else |
| Camera | Phone with live light, messages and talkback |
| Commentator | Phone as microphone, with the live score |
| Graphics and replay operators | Own phone or laptop, with only their buttons |
| Standby | A second laptop that can take over |

### Awards, highlights and downloads

- **15 season awards** with a ceremony on the stream: Man of the Series, best batsman, bowler, fielder, owner and catch, most sixes, highest score, best figures, strike rate and economy, emerging player, fair play team, champions and runners-up
- **For each match:** player of the match, best batsman and best bowler
- **Highlights:** clips of threes, fours, sixes and wickets while you record, and a film after the match, wide or tall
- **Downloads:** pictures to share, PDF, Excel, CSV and video, by match, team, player, round or season

| Scoring | Awards |
|---|---|
| <img src="docs/images/scoring.webp" alt="Scoring keys with the live score" width="420"> | <img src="docs/images/awards.webp" alt="Awards page with decided winners" width="420"> |

### Security

- Passcode for the control room, with a recovery key if you forget it
- Each phone joins with a code that works once, for 30 minutes, and only for its own job
- Links to the phones are encrypted, and every public score is signed
- The YouTube stream address never leaves the control room laptop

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
3. **Join:** each phone scans its QR code once.
4. **Play:** every ball updates the graphics, the public page and the scoreboard.
5. **Result:** the points table, stats, playoffs and awards follow.

All rules, limits and formulas are in **[How it works](docs/how-it-works.md)**.

## Try it now

Practice pages are safe to play with. They never touch the real season.

| Page | What you can do |
|---|---|
| [Demo match](https://shyamkandu.github.io/kpl-auction/live/?practice) | Watch a match that plays by itself |
| [Practice control room](https://shyamkandu.github.io/kpl-auction/live/control.html?practice) | Score, add demo cameras, play the graphics |
| [Practice scoreboard](https://shyamkandu.github.io/kpl-auction/live/board.html?practice) | See the board for a projector or TV |
| [Practice auction](https://shyamkandu.github.io/kpl-auction/?ns=practice) | Create a season and run a trial auction |
| [Practice owners' page](https://shyamkandu.github.io/kpl-auction/view.html?practice) | See what team owners see |

## What you need

| Job | Device and browser |
|---|---|
| Auction | Laptop with Chrome or Edge, and a projector for the board |
| Control room with stream | Windows or Mac laptop or Android phone with Chrome or Edge, or Safari 26 or later |
| Camera, scorer, commentator | Android with Chrome, Edge or Samsung Internet. iPhone with Safari |
| Viewers | Any current browser |

4K also needs a camera phone whose browser gives 4K, strong Wi-Fi, a laptop with a recent graphics chip and about 45 Mbps of upload.

## Guides

| Guide | Read it for |
|---|---|
| [How it works](docs/how-it-works.md) | Rules, formulas and flowcharts of both products |
| [Auction guide](docs/auction-guide.md) | Set-up, auction day, exports, corrections |
| [KPL Live guide](live/README.md) | Match day, YouTube set-up, every control room part |
| [Status](live/STATUS.md) | Test results, what is still to be confirmed, assumptions |

## Testing

**On real phones:** tested by Shyam Kandu with 3 mobile devices, both iPhone and Android, through a full match: iPhone as a camera, phones on mobile data, the stream to YouTube and the live score on the public page. It worked well.

**Automatic checks:** KPL Live has 110 automated tests. Its scoring engine was also checked with 6,800 real T20 matches: 6,745 gave the same scorecard and result, and [Status](live/STATUS.md) explains the other 55.

**Before a big match:** do a short trial with your own phones, laptop and internet. [Status](live/STATUS.md) lists what is still to be confirmed.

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

**Licences:** `live/` is under [GPL-3.0](live/LICENSE). Other tools keep their own licences, found in `assets/vendor/` and `live/vendor/`. Team and league logos belong to KPL and its teams.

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
