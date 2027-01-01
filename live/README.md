# KPL Live

Created by [Shyam Kandu](https://github.com/shyamkandu). Back to the [project page](../README.md).

Live cricket for KPL inside the auction site. Static files only: no server, no build step, works on GitHub Pages.

| Page | For |
|---|---|
| `live/` | Everyone. Live score, video, scorecards, table, fixtures, squads, stats, rules. English and Hindi |
| `live/control.html` | The organiser. Match setup, scoring, studio, go live, sharing, backup |
| `live/join.html` | Camera, scorer, commentator, graphics operator and replay operator phones, and the standby laptop. Opened from a QR code |
| `live/board.html` | Projector or TV. Add `?overlay=1` for a clear-background graphic layer in OBS or vMix |

Teams, squads and fixtures are read from the auction app's `data/snapshot.json`. This module never writes to it. The only folder it writes to is `live/data/`.

## Practice

| Page | What happens |
|---|---|
| `live/?practice` | A demo match plays by itself: score, scorecard, table, stats. Also the link "See a demo match" at the bottom of the public page |
| `live/board.html?practice` | The same demo match on the scoreboard. Add `&overlay=1` for the graphic layer. `still` switches the moving graphics off, `film` forces them on |
| `live/control.html?practice` | A control room for training. **Play demo** scores a match, **Add camera** has demo cameras that show a moving 3D ground, and Go live can stream to nowhere. **Reset practice** starts the match again, with or without a new toss, clears all practice matches, or puts everything back to new |

Practice keeps its own storage. It never touches real matches, saved results or GitHub, and every practice page carries a yellow label.

## What the control room does like a TV crew

| Part | How |
|---|---|
| Replay | Studio, REPLAY. Tap the cameras in the order you want. Each plays clean, in slow motion, with a KPL wipe. A strong laptop keeps every camera ready. A weaker one keeps the camera on air and the next one. Change it under Cameras |
| Break | BREAK SCREEN turns pages by itself: score, batters, bowlers, table, next matches, sponsors, with a countdown. Microphones close and music plays. The music is made by the app itself, so nobody can claim it. Use your own file or switch it off under Media |
| Sound | Voices are evened out, every ground microphone is brought to the same level and steps back while somebody talks, and a limiter stops distortion. Under Sound: a loudness meter, a level and a delay for each microphone, so that lips and voice fit together |
| MUSIC GUARD | Closes the ground microphones while music plays, so YouTube does not cover the stream |
| HOLD TO TALK | The director speaks to phones that tapped "Listen with earphones". Viewers never hear it. Written messages are under Cameras |
| Record | Nothing is saved on the device before you press Record. While it records, with or without a stream, threes, fours, sixes and wickets become clips. A corrected ball corrects its clip. SAVE CLIP keeps the last 15 seconds |
| Clips and film on air | Media: play a clip, the highlights film, or a picture from your device into the stream, for example in the innings break |
| Camera colours | Cameras: brightness, contrast, warmth and colour for each camera, or one tap that matches it to the camera on air. Some phones also let you set exposure and white balance |
| 25 or 50 pictures | Go live: 25, 30, 50 or 60 per second. 25 and 50 stop flicker under floodlights in India |
| BOWLER STARTS | The scorer presses it when the bowler runs in. All graphics leave the picture, and the clip begins there. It can be hidden |
| Safety delay and CUT OUT | Go live, Safety delay: the stream waits 5, 10 or 20 seconds. CUT OUT then replaces what viewers have not seen yet with the break picture |
| Graphics operator, replay operator | Match desk: two more people with their own phone. Each sees only their own buttons. You choose whether they act at once or ask you first |
| Awards | Awards: Man of the Series, best batsman, bowler, fielder, owner and catch, most sixes, highest score, best figures, strike rate and economy, emerging player, fair play team, champions. The app suggests winners from matches scored here, you decide. Then start the ceremony. Best batsman and bowler of a match: Studio, Graphics |
| Highlights film | After the result a film is made from the clips: opener, best moments, scorecard, winner. 1, 3 or 5 minutes, wide for YouTube or tall for WhatsApp and Reels. Under Highlights it can be switched off or made again |
| Toss | When the toss is saved, both captains walk to the pitch, the coin has a team logo on each side, and the winner fills the screen. Also under Graphics |
| Pause | Scoring, PAUSE. Rain, drinks and bad light bring the break screen by themselves. Injury and lost ball keep the picture and show the reason. The board and the public page show it too |
| Big screen | Match desk or Graphics: Score, Score and video, or Video. The scoreboard then shows the live picture and the replays with no YouTube delay and no sound. Another laptop or TV joins with Add a big screen |
| Highlights | The clips, one reel, chapter times for the video description, and the recordings |
| 3D graphics | Four, six, wicket, hat-trick, fifty, toss, team against team, innings, target, result, player of the match, bar chart, run worm and shot map are real 3D scenes with a turf ground, players, lights and the team logos. They are drawn by the graphics card in a thread of its own. A computer without a fast card shows the flat versions by itself. Under Graphics, 3D graphics, you can switch them off or force them |
| TV graphics | New batter, new bowler, out, end of over, innings, target and result play by themselves. The same graphics can be played by hand under Graphics, also match opener and player of the match. Computers with fewer than 4 cores start with the small graphics, and any computer that falls behind changes to them by itself |
| Split screen | SPLIT SCREEN: two halves, or a small window in the corner. CUT swaps them |
| Ground | Match desk, Ground: a rectangular turf (100 x 60 feet until you change it) or a round field. The size can be corrected at any time |
| Shot map | After a scoring shot or a catch the scorer can tap where the ball went. It can always be skipped. Shown under Graphics and on the public page, Overs, with the words "Placed by the scorer" |
| Sponsors | Logos in turn, "Brought to you by" on fours, sixes or wickets, a five second still card, and a report of what went on air |
| Score bar | "Phone" size is readable when viewers hold the phone upright. "TV" size shows more numbers |

### Standby laptop

1. Match desk, Add standby laptop. Open the link on the second laptop in Chrome or Edge and press Start. Keep that page open.
2. Paste the YouTube stream address there. It is never copied between devices.
3. If the first laptop dies: press Take over now, wait for the cameras, press Resume stream.

Phones and viewers follow by themselves. When the first laptop comes back it sees that it was replaced and stays quiet. The link gives full control of the match, so send it only to yourself.

YouTube does not allow a sponsor's video advert inside a stream, so the app has none. When a sponsor pays, tick the paid promotion box in YouTube Studio.

Keys in the studio: 1 to 7 next camera, Space cut, F fade, R replay, S split screen, hold T talk, M music guard, C save a clip, B bowler starts.

### When is it LIVE?

YouTube does not answer a browser that uploads to a stream address. The control room therefore shows **SENDING** until somebody has seen the picture: tap the badge, open your YouTube page, and press "Yes, I see the picture". With YouTube sign-in the app asks YouTube itself. The same sheet measures how late YouTube is, and the public page then holds the score back by exactly that time.

**Backup copy** in Go live sends the stream a second time to YouTube's second entrance. It needs twice the upload. If the line gets too slow it stops by itself and the main stream goes on.

### Next match

Set up the next match while one is running: it is only saved, and nothing changes on the phones. Its toss can be recorded in the innings break. **Start next match** on the Match desk then moves every phone. In Go live choose one YouTube video for each match or one for the whole day. With one for the day the stream goes on. While you record, every match still gets its own file. Balls that were still on an offline scorer phone are added to their own match when it is back.

## Downloads

Three steps. 1, What do you need: a picture to share (square, tall or wide, for WhatsApp, Instagram and status), paper (PDF), numbers (Excel or CSV, every ball too), videos, or everything in one zip and the backup. 2, Of what: match, team, player, round or season. 3, one Download button. The Download buttons on the public page open the same screen for that match, team or player. Visitors get only what the page shows, and the organiser can switch their downloads off.

## Security

| Part | How |
|---|---|
| Passcode | Security, Set a passcode. The GitHub token, the YouTube stream address, the signing key and the phone keys are then encrypted on the device (PBKDF2, AES-256-GCM). The control room locks by itself after 5, 15 or 30 minutes. Stream, scores and phones go on. Five wrong tries bring a waiting time |
| Recovery key | Shown once when the passcode is made: 20 letters and digits. Copy, download or print it and keep it away from the computer. Passcode forgotten: "Forgot the passcode" on the lock screen, type the key, choose a new passcode. Nothing is lost, and a new key is shown, because the old one is used up. A passcode made with version 1.4 gets its key under Security. Without passcode and key matches stay, keys must be set up again |
| Phones | One code for one phone, once, 30 minutes. With "Ask me before a new phone joins" both screens show the same four digits. The standby laptop always asks. The key leaves the address bar at once |
| Public page | Read only. Every score is signed in the control room and checked in the visitor's browser. "Official score" explains it. A match can be hidden from the public |
| Activity | Who joined, who scored, streams, results, downloads and wrong passcodes, on this device |

What it does not protect against: somebody who sits at the unlocked control room, or a harmful browser extension on that computer.

## Match day

1. `live/control.html`: Matches, **Set up match**, pick both sides.
2. Match desk: Order and bowlers (batting order, wicketkeeper, bowlers), toss, scorer phone, camera phones, commentator. Each phone scans its own QR code once and stays joined for the next matches. Remove phones on the Match desk.
3. Studio: tap a camera to make it next, then CUT or FADE. Two quick taps cut straight away. Keys: 1 to 7, space, F, R.
4. **Go live**, paste the YouTube address, run the check, start. Look at the preview in YouTube Studio.
5. End the stream here and in YouTube Studio.

## One-time setup

- **YouTube address.** studio.youtube.com, Create, Go live, Stream. Create a new stream key with the protocol **HLS**. Copy its Stream URL (`https://a.upload.youtube.com/http_upload_hls?cid=...`). A browser cannot send RTMP. A channel that never streamed needs up to 24 hours first.
- **Results on the public page.** Share and publish: use the auction app's token, or a fine-grained token for this repository with Contents read and write. The first save makes that control room the official one. Until then use the link shown on that page (`?k=...`).
- **Optional: YouTube sign-in.** Make an OAuth client ID (Web, origin `https://shyamkandu.github.io`) with the YouTube Data API on, and enter it in Settings. The app then makes and ends the broadcast itself.

## Picture sizes

480p, 720p, 1080p, 1440p and 4K, at 30 or 60 frames per second. Above 720p, and at 60, the device must first pass the built-in check. Default upload: 1.5, 4, 8, 15 and 30 Mbps at 30 frames per second. "Data use" lowers or raises it. HEVC at 1440p and 4K needs about a third less.

4K needs all of these: a camera phone whose browser gives 4K, strong Wi-Fi between the phones, a control room that can encode 4K (a laptop with a recent graphics chip, or a recent top phone), and about 45 Mbps of upload. Each camera shows the size it really sends.

## Which device can do what

| | Camera, scorer, commentator, viewer | Control room with stream |
|---|---|---|
| Android | Chrome, Edge, Samsung Internet | Chrome or Edge |
| iPhone, iPad | Safari | Safari 26 or later |
| Windows, Mac | Chrome, Edge, Safari | Chrome or Edge, Safari 26 or later |
| Linux | Chrome | Picture only: no AAC sound encoder in the browser |

## How it works

- Phones find each other through public MQTT relays (`data/config.json`). Messages are AES-256-GCM encrypted with keys from the QR code. Then video and scores go phone to phone (WebRTC). If the relays fail, scoring continues over the direct link. If that fails too, balls are kept and sent later, once each.
- The control room mixes picture and sound once, encodes once and sends one stream. Camera phones never see the YouTube address.
- Public scores are signed (ECDSA P-256). Viewers drop anything not signed by the official control room.
- Every ball is written to disk before it counts. Closing the page loses nothing.
- Two phones on different strict mobile networks may not get a direct video link. Use one Wi-Fi or hotspot, or enter the data of a TURN server (rented, for example from Cloudflare, Metered or Twilio) in Settings, Phones on another network. "Test and save" tries it first.
- A phone with the graphics or replay code can only send requests from a fixed list. It never gets keys, the stream address or the score controls.

## KPL rules built in

4 overs, one over per bowler, ten a side, no free hit, no reviews. A stumping off a wide, and a stumping or run out off a no-ball, is out and that ball counts. Win 2 points, tie or no result 1. Super over only in playoffs. Straight net 6 and upper net to front net 4 have their own buttons. Overs taken off the first innings also hold for the second. The table and playoffs give the same result as the auction app's own code in 400 random seasons (`tests/league.test.mjs`).

Where the KPL rules page is silent, or your league decides differently: Match desk, Rules. Runs for a wide and a no-ball, whether they are bowled again, free hit, wicket on a wide or no-ball, overs of a bowler, super over, reviews. The score is counted again when a setting changes. For a single ball the scorer can overrule it: tap the ball under "This over", then "Counts as a ball of the over".

Net run rate: a side that is all out counts as having used all overs it was allowed, which are fewer in a shortened match. The auction app always takes the full 4. "Numbers for the auction app" gives the numbers that make its table right as well.

Best performers (player of the match list, break screen, result picture): the points for runs, fours, sixes, wickets, maidens and catches are our own formula, not an official one. Settings, Points for the best performers.

## Tests

```
npm i playwright-core aedes ws jsqr axe-core        # in any folder
export TEST_MODULES=/that/folder/x.js PLAYWRIGHT=/that/folder/node_modules/playwright-core/index.mjs CHROME=/usr/bin/google-chrome OUT=/tmp/k
sh tests/t.sh tests/*.test.mjs      # rules, league, stream format, relays, encryption
node tests/smoke.mjs                # every page, three widths, both looks
node tests/e2e.mjs                  # a match day with eight separate browsers
node tests/extra.mjs                # results without play, backup, GitHub, YouTube account, forged scores, offline, 4K, accessibility
node tests/new14.mjs                # next match, pause, film, big screen, passcode, downloads, toss
node tests/new15.mjs                # LIVE proof, delay, cut out, operators, music, umpire calls, recovery key, practice reset
node tests/scenes3d.mjs             # every 3D scene at every moment, and the charts after every ball, with a software renderer
node tests/awards.mjs                # awards: decisions, ceremony, public page, pictures, PDF
node tests/replay.mjs matches.jsonl # real matches from Cricsheet through the scoring engine
node tests/webkit.mjs               # the iPhone browser engine (needs webkit2gtk-driver and xvfb)
MIN=8 node tests/soak.mjs           # long run
python3 tests/check_i18n.py         # every text exists in Hindi
```

See `STATUS.md` for what has and has not been tested.

## Licences

This folder: GPL-3.0-only (`LICENSE`). In it: three.js (MIT, `vendor/three.LICENSE.txt`). The player figures in `assets3d/` were made with MakeHuman (CC0) by `tools/people.py`. All graphics, sounds and the break music are made by the app itself. No artwork of a broadcaster or league is used.
