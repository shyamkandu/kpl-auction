# KPL Auction: Krishna Nagar Premier League, Season 3

A player-auction and league app for KPL Season 3. It runs in a web browser, needs no server and is hosted free on GitHub Pages.

## Links

| What | Link | Who uses it |
|---|---|---|
| Admin app | https://shyamkandu.github.io/kpl-auction/ | Organiser only, on the auction laptop |
| Projector board | https://shyamkandu.github.io/kpl-auction/#board | Projector screen (same browser as the admin app) |
| Owners' page | https://shyamkandu.github.io/kpl-auction/view.html | Team owners and the public, on their phones |
| Live cricket | https://shyamkandu.github.io/kpl-auction/live/ | Everyone: live score, video, scorecards |
| Match control room | https://shyamkandu.github.io/kpl-auction/live/control.html | Organiser only, not linked from the public pages: scoring, cameras, live stream |
| Practice match | https://shyamkandu.github.io/kpl-auction/live/?practice | A demo match that plays by itself. Practice control room: `live/control.html?practice` |
| Scoreboard | https://shyamkandu.github.io/kpl-auction/live/board.html | Projector or TV during a match |
| Test owners' page | https://shyamkandu.github.io/kpl-auction/view.html?practice | For trying things out with practice data |

Repository: https://github.com/shyamkandu/kpl-auction (the site runs from the `gh-pages` branch, and `main` is kept the same).

## What is in this project

| File or folder | Purpose |
|---|---|
| `index.html` | The admin app: setup, auction console, projector board, squads, players, sales, fixtures, points table, records, data and help. Built-in data: 107 players, 7 teams, 6 sets, 21 fixtures, team logos. |
| `view.html` | Read-only owners' page: Live, Points table, Squads, Teams, Players and Fixtures tabs. Refreshes every 30 seconds. |
| `live/` | Live cricket: scoring, multi-phone studio, YouTube stream up to 4K, public scores and scoreboard. Reads the squads and fixtures from `data/snapshot.json` and never changes them. See `live/README.md`. |
| `assets/logos/` | KPL and team logos used by the owners' page. |
| `assets/fonts/` | Fonts used by the owners' page (Fira Sans, Anton). |
| `assets/vendor/` | PDF tools used by the final exports (jsPDF, jsPDF-AutoTable) with their licences. |
| `data/snapshot.json` | The latest data published by the admin app for the owners' page. Written automatically; do not edit by hand. |
| `data/practice.json` | Practice data for the test page (appears after you publish from Practice mode). |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are. |
| `templates/` (zip only) | Excel templates: a filled sample with the full KPL data and a blank one. |

## Season rules (built in)

- 7 teams, purse 10,000 points each, squad of 15 including the owner.
- Bid steps: 50 up to 1,000 points, then 100.
- Sets and slots per team: Owner 1 (fixed), Icon 1 (chit draw, base 0), Set A 1 (base 500), Set B 3 (base 400), Set C 4 (base 300), Set D up to 5 (base 200, no minimum).
- Set D has 37 players for 35 slots (2 spare, including Rahul Yadav (Rahul Biggi) and Pratik Sharma (Sharma G), both Batsmen). A team may take 0 to 5 Set D players, so squads are 10 to 15 players. Purse is only kept back for the sets with a minimum, so Set D is not reserved.
- Passed players come back at the end of their own set. In Sets A to C a second pass is not allowed (allot by draw). In Set D a player nobody picks in the re-auction is left **Unsold** (P key or the Leave unsold button). Once every team has 5 Set D players, the rest are not called and close as Unsold. An unsold player can still be opened later with Open a specific lot while a team has room.
- League: 21 matches, 4 overs per innings (playoffs too). Win 2 points; tie, no result or abandoned 1 point each; walkover 2 points to the winner. Ranked by points, then net run rate, then wins, then head-to-head.

Icon chits drawn before the auction:

| Team | Icon player |
|---|---|
| Marol Indians | Gaurav Gaur (I01) |
| M59 Yoddha's | Gopal Mali (I02) |
| Marol Master Blasters | Himanshu Yadav (I03) |
| Ranchi Lions | Prince Yadav (I04) |
| UP Warriors | Sanjay Yadav (I05) |
| DP Lover's | Shubham Gupta (I06) |
| APT Warriors | Yash Bhardwaj (I07) |

## Match rules and regulations

Shown on the **Rules** tab of the owners page (view.html#rules) and on **Match rules** in the admin app menu, in English and Hindi (switch at the top right of the page; the choice is remembered on each device). The page works even before any auction data is published. To change the wording, edit the `KPL_RULES` block in both index.html and view.html.

## Important: where the data lives

All auction data (season, sales, results, Admin PIN) is saved in the browser of the laptop you use for the admin app. It is not on GitHub and not on any server.

- Use the same laptop and the same browser (Chrome or Edge) every time.
- Do not clear browsing data for the site.
- Download a backup (Data page) before and during the auction, and copy it to a phone or pen drive.
- Only a read-only snapshot (no PIN, no ledger) is published to GitHub for the owners' page.

## One-time setup (already done unless you start again)

1. GitHub Pages is on, serving the `gh-pages` branch.
2. Create a GitHub fine-grained token: profile picture, Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token. Pick only the `kpl-auction` repository, add the permission Contents: Read and write, generate, and copy it. Never share it.
3. In the admin app: Setup, choose a 6 to 8 digit Admin PIN, type it twice, Create season.
4. Data page, Publish to GitHub: paste the token, keep auto-publish ticked, click Save and publish now.
5. Console page: click Record these 7 allotments in the Icon chits already drawn box. Every team then has its owner and icon (2 of 15).

## Auction day

1. Open the admin app on the auction laptop and press Ctrl + Shift + R to load the latest version.
2. Data page: Download backup.
3. Click Board window, drag it to the projector and press Full screen. Until the auction starts it shows the Krishna Nagar Premier League banner, the team logos and a countdown to Sunday 20 December 2026, 6:00 PM (Indian time). After that time it shows "Auction will start soon".
4. Setup page: Lock setup and start the auction (Admin PIN). The board switches to the auction screen.
5. Console page: run the auction.
6. Share the owners' page link on WhatsApp. It updates about 1 to 2 minutes after each change while the laptop is online.
7. Take a backup after every set and at the end. Close the auction from Records when all players are placed.

### Console keys

| Key | Action |
|---|---|
| N | Open next player |
| + / - | Raise or lower the bid by one step |
| B | Back to base price |
| 1 to 7 | Pick the bidding team |
| S | Sold (confirm with Enter) |
| P | Pass (unsold in round 1; comes back at the end of the same set, before the next set starts) |
| U | Undo the last sale |
| Esc | Close a dialog |

Round 2 players nobody buys are allotted by a draw (Admin PIN). When only one team still has a slot in a set, the player goes to that team at base price.

### After the auction

- Squads page: set Captain, Vice-Captain and jersey numbers.
- Fixtures page: Enter result for each match. Overs are written as overs.balls (3.4 means 3 overs and 4 balls). All out (10 wickets) counts as the full 4 overs.
- Points table updates by itself, on the admin app and the owners' page.
- Playoffs (IPL style) are set automatically from the final league table: Qualifier 1 (1st v 2nd) and Eliminator (3rd v 4th) once all 21 league results are in; Qualifier 2 (loser of Qualifier 1 v winner of the Eliminator) and the Final (winner of Qualifier 1 v winner of Qualifier 2) as those results come in. A playoff tie needs a super over; a no result or abandoned playoff sends the team higher in the league table through. If teams are level on everything for a playoff place, the Points table page asks you to record a draw.

## Final exports (Excel and PDF)

On the Squads page and the Records page, the Final exports box has:

| Button | What you get |
|---|---|
| Excel: all squads | One workbook: Summary (owner, icon, captain, vice-captain, spent, remaining per team), Captains, All Squads, one sheet per team, Sales, Points. |
| PDF: team-wise | One A4 page per team: logo, owner, captain, vice-captain, purse, and the full squad with set, points, role, jersey and how each player was acquired. |
| PDF: all squads | Landscape: a summary of all teams, then every squad in one list. |
| PDF: captains | Landscape: every team's captain and vice-captain, with owner, icon, players and purse left. |
| PDF (on each team card) | That one team's page, to send to its owner. |

Set captains, vice-captains and jersey numbers on the Squads page first. Files made before the auction is closed are marked provisional. The PDF tools are in `assets/vendor` (jsPDF and jsPDF-AutoTable, MIT licence) and work offline; if they cannot load, the printable report opens instead (choose Save as PDF).

## Correcting mistakes

| Problem | Fix |
|---|---|
| Wrong sale just now | Undo last sale (U). |
| Wrong older sale | Sales page, Reverse (Admin PIN and a reason). |
| Wrong name, nickname, skill or age | Players page, Edit (Admin PIN and a reason). Lot, set, team and price do not change. |
| Wrong match result | Fixtures page, Enter result again (the old version is kept). |
| Wrong setting (purse, steps) | Records page, Admin correction. The app refuses values that would break squads. |
| Everything went wrong | Data page, Restore from backup. |

Every change is kept in a tamper-evident ledger (Records page), with who did it and why.

## Practice and testing

- Click Switch to Practice mode at the bottom of the admin menu. It is a separate copy; nothing touches the real season.
- Practice publishes to the test page (`view.html?practice`), which has a yellow TEST PAGE banner. The real owners' page never shows practice data.
- Click Switch to live data to go back.

## Excel templates

The Data and Setup pages can download templates and upload filled ones.

| Sheet | Columns |
|---|---|
| Settings | Setting, Value (season name, purse, squad size, bid steps, threshold, overs) |
| Sets | Set, Base points, Quota per team, Allotted by (Owner, Chit, Auction) |
| Players | Lot (letter + 2 or 3 digits, e.g. B07), Name, Nickname, Skill (Batsman, Bowler, All Rounder, Team Owner), Age (10 to 70), Set |
| Teams | Team Name, Short Code (2 to 4 capitals), Owner Lot, Colour (hex, optional) |
| Fixtures | Match, Round, Team 1, Team 2 (short codes) |
| Results (reference) | Layout for result entry only; results are entered in the app, not uploaded |

Players in a set must equal teams x quota. Uploading replaces the whole season, so do it before the auction.

## Changing things later

These are in `index.html`. Ask for help if you are unsure.

- Countdown date and banner text: the line starting `var KPL_EVENT =`.
- Icon chits drawn before the auction: the line starting `var KPL_PREDRAWN =`.
- Built-in players, teams and fixtures: the line starting `var KPL_SEED =`. Uploading an Excel file is easier.

After changing a file, upload it to the repository on both branches (`main` and `gh-pages`).

## Troubleshooting

| What you see | What to do |
|---|---|
| Owners' page says "Nothing has been published yet" | Data page, Save and publish now. Wait a minute. |
| "Publish failed: GitHub said 401" | The token is wrong or expired. Make a new one and paste it in. |
| "Publish failed: GitHub said 403" or 404 | The token lacks Contents: Read and write on `kpl-auction`, or the repository name is wrong. |
| Owners' page not updating | The laptop must be online and the admin app open. Auto-publish checks every 20 seconds. |
| Old look after an update | Press Ctrl + Shift + R (phones: close and reopen the page). |
| "Saved data could not be read" | Click Use the last safe copy, or restore from your backup file. |
| Console says another window is running the auction | Close the other admin tab, or use Take control (Admin PIN). |
| Board does not change after starting | The board must be open in the same browser as the admin app. |
