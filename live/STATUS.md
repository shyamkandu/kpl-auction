# Status, version 1.6.1 (1 January 2027)

## Tested, on a computer, with separate browsers standing in for phones

| What | Result |
|---|---|
| Scoring, KPL rules, table, playoffs, stream format, delay, relays, encryption, downloads | 110 automated tests pass |
| 6,800 real T20 matches (1.57 million balls, Cricsheet) through the scoring engine, with 132 overs in which the umpire miscounted | 6,745 end with the same scorecard and result. Of the other 55, 43 were decided by DLS, which the app does not calculate. In 12 the source data does not fit together |
| Match day: control room, 2 cameras, scorer, commentator, viewer, projector | Pass |
| Tap on the scorer phone to graphic in the picture | 0.2 s on a small test computer that also runs all the phones |
| Tap to the public page | 0.5 to 1 s without video delay |
| Live camera disappears | next camera in 1.1 s |
| Scorer offline, relays down, upload down, control room reloaded while live | recovers, no ball lost or doubled |
| 5 minutes of streaming (8 minutes with 1.3) | 30 frames per second, no gap, sound and picture stay together, memory flat |
| Stream with 5 s safety delay and a cut | 688 pictures in order, no gap, exactly those 5 s replaced by the break picture, and the seconds that are still waiting go out at the end |
| Video encoder stops answering or fails during the stream | a new one runs after about 10 s (stuck) or 2 s (fails), the stream goes on |
| Graphics card is reset while 3D runs | flat graphics at once, 3D comes back by itself |
| Every graphic, flat and in 3D, at every moment of two whole matches, English and Hindi | No fault. 1,480 pictures of the 3D scenes, 181 charts |
| A graphic fails on purpose during the stream | Only that graphic disappears. Camera and stream go on |
| 3D graphics in the mixer: six, bar chart, shot map, break screen, toss, result | Seen by eye. Drawn without a graphics card, so at slowed time. Speed on a real card is not measured |
| Control room tab in the background while YouTube Studio is open | stream keeps 30 frames per second |
| Next match on the same day | joined phones stay connected, no new QR code |
| 4K | 3840 x 2160 camera picture in, 3840 x 2160 H.264 stream out. HEVC 4K stream file decodes cleanly |
| Every page at 360, 768 and 1280 wide, both looks, automatic accessibility check | Pass |
| Text visibility measured on the picture itself: every public page, the board, every tab of the auction page, both looks | Pass |
| No link from a public page to the control room or the auction admin | Pass |
| Sound chain: ceiling, even voices, ground steps back, music guard | Pass, measured |
| Director's voice reaches a camera phone and a commentator, not the stream; own voice does not come back | Pass, measured |
| Clean replay from two cameras, clips, reel, chapters, match copy | Pass, files decode cleanly |
| Standby: first laptop dies in the middle of an over, second takes over, scorer phone and viewers follow, no ball lost, first laptop stays quiet when it returns | Pass |
| The stream address never leaves the first laptop | Pass |
| Nothing is recorded before Record is pressed | Pass |
| Every TV graphic plays at 30 frames per second in the studio (480p, one camera, 2 core computer without a graphics chip) | Pass |
| Practice: demo match, demo cameras, stream to nowhere, real data untouched | Pass |
| WebKit (the engine in every iPhone browser) | Pages, storage, scoring and phone-to-phone scores work |
| Next match prepared during the running one, its toss, late balls of an offline scorer phone | Pass |
| One video for the day: the stream goes on without a gap, one recording for each match. One video for each match: the stream ends first | Pass |
| Pause from the scorer phone: break screen, board and public page show the reason, play goes on | Pass |
| Recording without a stream, clips of threes and corrected balls, highlights film wide and tall | Pass, files decode cleanly, sound and picture equally long |
| Live picture on the board, same browser and another laptop | Pass, on one network |
| Black screen on a camera phone keeps filming | Pass with a browser standing in for the phone |
| Passcode: secrets encrypted, page opens only with it, stream goes on while locked | Pass |
| Excel, CSV, PDF and JSON files opened by other programs, totals equal to the scorecard | Pass |
| Recovery key: new passcode, old key used up, wrong keys refused, passcodes of 1.4 get a key | Pass |
| Practice reset: again, with new toss, all matches, everything | Pass, real matches untouched |
| Operators: graphics at once, replay after a yes, nothing else possible with their code | Pass |
| Loudness | voices about -16 LUFS from quiet to loud, ground alone -19 to -23, break music about -21 |
| About 20,000 random button presses on every page (4,000 with 1.5) | no error left |
| Auction data after wipe, restore and publish | unchanged |

## Changed in 1.6.0

- Awards page: 15 season awards with suggestions from the numbers, sponsor and prize, a ceremony on the stream, pictures, a PDF list and a switch for the public page. Tested in the browser with practice players. The 3D version was drawn without a graphics card.
- Best batsman and best bowler of a match. The leading run scorer and wicket taker get a gold plate beside their name.
- Fixed: a page of the control room could miss an update when two changes came in the same moment.

## Changed in 1.5.4

- When 3D does not start, the Graphics panel says why.

## Changed in 1.5.3

- Score bar: more room between badge and team name. Names that do not fit in the "TV" size become H Yadav for both batters instead of being cut off.
- 3D: the player of the match lifts the trophy beside his head, it no longer hides his face. In the innings graphic the badge stands over the team name.

## Changed in 1.5.2

- Who works with the keyboard keeps his place when a button is drawn again. The + Camera button no longer changes under a finger.

## Changed in 1.5.1

- Windows: slim scroll bars in the colours of the page. The Graphics panel of the Studio no longer scrolls sideways, and the tables on the Stats page are no longer cut off.

## Changed in 1.5.0

Fixed:
- LIVE was shown although nobody knew whether YouTube had the picture. Now SENDING until it is seen.
- Net run rate in a shortened match: an all-out side was charged the full four overs.
- Five-ball and seven-ball overs could not be entered. The umpire can now call over early or let one more ball be bowled.
- A non-striker run out before the ball counted as a ball.
- The two batters changed places in the score bar after every single. They now keep their side.
- In "Phone" size the score bar hid the bowler, the target and the first balls of the over.
- Graphics covered up to half of the picture for up to 5.8 s, also when the next ball was bowled. They are smaller and shorter, and leave when the bowler starts.
- 60 pictures per second were kept as 30 for replays.
- "Low" data use was below YouTube's minimum for the size.
- The start of the mixer could fail when a microphone joined in the same moment.
- A stuck video encoder was not noticed.

New: 3D graphics, backup copy to YouTube's second entrance, safety delay with CUT OUT, clips, film and music on air, graphics and replay operators, camera colours, 25 and 50 pictures per second, a delay for each microphone, loudness meter, even ground sound, recovery key, practice reset, new downloads with pictures to share, TURN server, trimmed clips, more short-format moments.

Was a guess, now a setting or labelled: rules of a match, points for the best performers, public score delay (measured), shot map ("Placed by the scorer"), clip length (starts when the bowler starts), height of the nets and size of the turf. The review graphic is off, because KPL has no reviews.

Left out on purpose: player photos, jersey numbers, a second scorer.

## Changed in 1.4.0

Fixed:
- Batters and bowler chosen in Start innings went back to the first names when a phone joined.
- Setting up the next match during a running one moved every phone to it.
- Balls on an offline scorer phone were left out when the next match was opened.
- The next match could not be prepared while the stream was running.
- Overs taken off the first innings were not taken off the second.
- Recording without a stream made no clips.
- A ball corrected to four, six or wicket had no clip and no graphic. A ball corrected twice and then deleted kept its clip.
- The player of the match stayed after the result was undone.
- Half typed GitHub details could disappear on the Share page.
- Runs with a no-ball or wide were hidden behind a long press.
- SAVE CLIP said nothing when no stream was running.
- Buttons under TV graphics did nothing on a weak computer, where the animations are off. They, and the toss, now play there too.

New: toss graphic, pause, next match, batting order, wicketkeeper and bowlers, fresh bowlers first, rectangular turf, net runs, highlights film, big screen with live picture, black screen for phones, downloads, passcode, approval of phones, activity log, player pages.

## Changed in 1.3.0

- Recording starts only with the Record button. Clips are made only while recording.
- Moving TV graphics in KPL's own design, on the stream, the scoreboard and the OBS layer.
- Season stats in introductions, season leaders, fall of wickets, player of the match.
- Split screen and small window. Shot map. Standby control room.
- Fixed: the public page called the first over "Over 0".
- Weak or overloaded computers fall back to the small graphics, so that the stream never suffers.

## Changed in 1.2.0

Fixed:
- Microphones stayed open during the break screen.
- Replays carried the old score and event graphics under the new ones.
- FOUR, SIX and WICKET graphics covered the break screen.
- Loud sound distorted. The old compressor did not limit it.
- No copy of the match was kept unless somebody pressed Record.
- The score bar was too small on a phone held upright.

New: highlights with reel and chapters, replay from every camera, talkback and messages to the crew, sponsors with a report, music guard.

## Changed in 1.1.0

- Public pages no longer link to the control room or the auction admin.
- Scoreboard: points table and next matches were white text on cream when the Classic look was chosen. The board now always uses the dark look, with larger text.
- Auction public page: pale grey text in the Classic look and the practice link in the Neon look are now readable.
- Practice mode for the public page, the scoreboard and the control room (`?practice`), with its own storage.
- Buttons redrawn while a finger was still on them could lose the tap. Redraws now wait until the tap is finished.
- An update never mixes old and new files on a phone that opened the page before.

## Fixed in the code review (1.0.1)

- A removed scorer phone with a direct link was not told, and could go on scoring for nobody.
- Starting a second recording could delete the first while the browser was still copying it.
- A shared `?k=` link stayed remembered, so a phone could follow an unofficial score for good. Such scores are now labelled.
- Every new match needed new QR codes on all phones.
- Scorer phones could not be removed. All phones are now listed on the Match desk.
- A one-time YouTube address replaced the saved one.
- A failing sound encoder sent a burst of old sound. A failing video encoder restarted without end.
- A camera joining during a 4K stream stayed at 1080p.
- Only YouTube addresses are accepted for the stream.

## Tested on real phones

Shyam Kandu tested KPL Live with 3 mobile devices, both iPhone and Android. He confirmed on 2 January 2027 that these worked well:

- Real phones with the control room
- A real stream to YouTube
- The live score on the public page of another phone, which travels over the public relays
- An iPhone as a camera, with its picture in the control room
- Phones on mobile data, not all on the same Wi-Fi
- A full match: phone heat and battery

## Not tested yet

- The backup copy and the safety delay on YouTube itself. They were checked against a strict stand-in built from YouTube's HLS rules.
- The automatic proof through the YouTube player. YouTube refused the test browser, so confirm the picture by hand with "Yes, I see the picture".
- 3D graphics on a real graphics card: speed, heat, and how long the first start takes.
- How the break music sounds to people. Only its loudness was measured.
- A real TURN server. Exposure and white balance on real phones.
- Each public relay (EMQX, HiveMQ, Mosquitto) on its own. One working relay is enough. Check that the control room shows Online.
- On real phones, in detail: 4K speed, sound, earphones for talkback.
- The moving graphics at 1080p or 4K on a real laptop.
- The highlights film, the toss and the live board picture on a real laptop and a real projector. The film took about as long as it runs on a computer without a graphics chip.
- How much battery the black screen saves. It depends on the phone.
- One YouTube video for a whole day on YouTube itself.
- Standby with two real laptops and a real YouTube stream.
- Replay from every camera on a real laptop with four or more phones. If the laptop falls behind it keeps fewer angles by itself.
- Sound encoding for YouTube. The test computer's browser has no AAC encoder, so its stream was silent.
- A real Google sign-in and a real GitHub token. Both were checked against stand-ins.

Do one full trial with an unlisted stream before a match that matters.

## Assumptions

Ten players a side. Turf 100 x 60 feet, nets 20 feet high, until you change them under Ground. Where the KPL rules page is silent: wide and no-ball 1 run each and bowled again, no free hit, super over in playoffs only, a wicket on any other wide or no-ball does not count as a ball. All of this can be changed under Rules. The auction app was not changed.
