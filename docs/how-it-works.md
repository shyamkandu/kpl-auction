# How it works

The logic of the KPL Auction and KPL Live apps in brief. Created by [Shyam Kandu](https://github.com/shyamkandu). Back to the [project page](../README.md).

Step by step instructions are in the [auction guide](auction-guide.md) and the [KPL Live guide](../live/README.md).

## The whole system

```mermaid
flowchart LR
  A[Auction admin app] -->|publishes a read-only copy| S[(data/snapshot.json)]
  S --> V[Auction and teams page]
  S --> C[Match control room]
  P[Camera, scorer and commentator phones] <-->|encrypted links| C
  C -->|signed score| L[Public live page and scoreboard]
  C -->|video| Y[YouTube]
  C -->|results| R[(live/data)]
  R --> L
  S --> L
```

There is no server. The auction lives in the browser of the auction laptop, the match lives in the browser of the control room laptop, and GitHub Pages serves the website. KPL Live reads the auction data and never changes it.

## Auction

### Flow

```mermaid
flowchart TD
  A[Create season: teams, sets, players] --> B[Record owners and icon chits]
  B --> C[Lock setup and start]
  C --> D[Open next player at base price]
  D --> E{Bids?}
  E -->|Yes| F[Raise bid, pick team]
  F --> G{All checks pass?}
  G -->|No| F
  G -->|Yes| H[Sold: squad and purse updated]
  E -->|No| I[Passed: called again at the end of the set]
  I --> J{Bought in the second call?}
  J -->|Yes| H
  J -->|No, Sets A to C| K[Allotted by draw]
  J -->|No, Set D| U[Unsold]
  H --> N{Players left?}
  K --> N
  U --> N
  N -->|Yes| D
  N -->|No| Z[Final checks, close auction]
```

### Season 3 settings

| Set | Players per team | Base price |
|---|---|---|
| Owner | 1, fixed | 0 |
| Icon | 1, chit draw | 0 |
| A | 1 | 500 |
| B | 3 | 400 |
| C | 4 | 300 |
| D | 0 to 5 | 200 |

Purse 10,000 points for each of 7 teams. Squad of 10 to 15 players.

### Rules in the code

| Rule | Logic |
|---|---|
| Bid step | 50 up to 1,000 points, then 100 |
| Reserve | Base price of every compulsory place a team still has to fill. Set D has no minimum, so nothing is kept for it |
| Highest bid | Purse left, minus the reserve, plus the base price of this set if the place being filled is compulsory |
| Set limit | A team whose places in a set are full cannot bid in that set |
| Calling order | Set by set. New players first, then the passed players of the same set, then the next set |
| Last team | In Sets A to C, when only one team still has a place, it can take the players left at base price. Set D is always auctioned |
| Undo | A sale is reversed, not erased. The player goes back to the queue, the points go back to the team, and the sale number is never used again |

**Example.** A team with only its owner and icon must still buy 1 A, 3 B and 4 C players. Reserve: 500 + 1,200 + 1,200 = 2,900. Its highest bid for a Set A player is 10,000 - 2,900 + 500 = **7,600**.

### How the data stays correct

- Every action is one entry in a ledger. Entries are only added, and squads, purses and sales are calculated from them.
- Each entry carries the fingerprint (hash) of the one before, so a changed or missing entry is found.
- Checks compare purses, set limits, squad sizes, sale numbers and the points table. Closing the auction also needs every required place filled.
- Sensitive actions need the Admin PIN.
- The published copy holds no PIN and no ledger.

## League

| Result | Points |
|---|---|
| Win or walkover | 2 to the winner |
| Tie, no result, abandoned | 1 each |

- **Order of the table:** points, net run rate, wins, head-to-head, then a recorded draw.
- **Net run rate:** runs scored per over faced, minus runs given per over bowled. A team that is all out is charged its full overs. Walkovers and matches without a result do not count.
- **Playoffs:** filled in by the app after all 21 league matches.

| Match | Teams | Next |
|---|---|---|
| Qualifier 1 | 1st v 2nd | Winner to the Final, loser to Qualifier 2 |
| Eliminator | 3rd v 4th | Winner to Qualifier 2, loser is out |
| Qualifier 2 | Loser of Qualifier 1 v winner of the Eliminator | Winner to the Final |
| Final | Winners of Qualifier 1 and Qualifier 2 | Champion |

If a playoff match has no result, the team higher in the league table goes through.

Both apps use the same rules. When a result is entered in both, the one from the auction app counts.

## KPL Live

### Flow of a match

```mermaid
flowchart TD
  A[Pick the fixture: teams and squads come from the auction] --> B[Playing sides and toss]
  B --> C[Phones join with a QR code]
  C --> D[Go live or record]
  D --> E[Scorer enters a ball]
  E --> F[Scoring engine works out the whole score again]
  F --> G[Graphics on the stream]
  F --> H[Public page and scoreboard]
  F --> I[Clip of a big moment, while recording]
  G --> J{Match over?}
  H --> J
  I --> J
  J -->|No| E
  J -->|Yes| K[Result, points table, stats, awards, film]
```

### Scoring

- Each ball is one entry in the match log. The score, batters, bowlers, extras, target and result are always calculated from the log. A correction therefore puts everything right at once.
- Only one person scores at a time. The organiser can pass scoring to another phone.
- Balls are saved on the phone first. Without internet, scoring goes on and the balls are sent later. The same ball is never counted twice.

Settings of a KPL match, which can be changed for each match:

| Setting | Value |
|---|---|
| Overs | 4 each side |
| Bowler limit | 1 over each |
| Wide, no-ball | 1 run and the ball is bowled again |
| Free hit | No |
| Nets | Straight net 6, upper net to front net 4 |
| Super over | Playoffs only. A league tie gives 1 point each |

### Cameras and stream

1. Each phone sends its picture to the control room. Phones never get the YouTube stream key.
2. The studio mixes the chosen camera with graphics and sound into one picture.
3. That one picture goes to YouTube. The same picture can be recorded.
4. The last half minute of the cameras is kept for replays. A weaker laptop keeps fewer cameras.
5. 3D graphics are drawn separately, so a slow graphics card does not stop the stream. Without 3D, flat graphics play.

### Public score

The control room signs every update. The visitor's browser checks the signature and ignores anything else. Updates travel over three public relays, and one working relay is enough. Finished results are saved to `live/data` when a GitHub token is set.

### Awards

| Award | Decided by |
|---|---|
| Man of the Series | Points: run 1, four 1 extra, six 2 extra, wicket 20, maiden 8, catch, stumping or run out 5 |
| Best batsman, best bowler | Most runs, most wickets |
| Best fielder | Most catches, stumpings and run outs |
| Highest score, best figures, most sixes | The numbers |
| Best strike rate | At least 30 balls faced |
| Best economy | At least 6 overs bowled |
| Best catch, emerging player, fair play team, best owner | Chosen by the organiser |
| Champions, runners-up | The Final |

The app suggests the winners and the organiser decides. Limits and points can be changed.

### Security

- Phones join with a code that works once, for 30 minutes, and only for its own role. Any phone can be removed.
- A passcode encrypts the keys and tokens on the laptop. A recovery key resets a forgotten passcode.
- The public page is read only.

## Practice mode

Both apps keep practice data apart from the real season. Practice never changes the real auction, matches or results.

## Where the logic is

| Logic | File |
|---|---|
| Auction rules, ledger, points table | `index.html` |
| Auction public page | `view.html` |
| Scoring engine | `live/js/engine.js` |
| KPL match settings, link to the auction data | `live/js/kpl.js` |
| Table, playoffs and player stats | `live/js/league.js` |
| Who may score, phones and codes | `live/js/hub.js` |
| Mixing and stream | `live/js/compositor.js`, `live/js/hls.js` |
| Signed public score | `live/js/publish.js`, `live/js/relay.js` |
| Awards | `live/js/awards.js` |
| 3D graphics | `live/js/3d/` |
