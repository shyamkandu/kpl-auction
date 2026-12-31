# Status, version 1.4.0 (31 December 2026)

## Tested, on a computer, with separate browsers standing in for phones

| What | Result |
|---|---|
| Scoring, KPL rules, table, playoffs, stream format, relays, encryption, downloads | 88 automated tests pass |
| Match day: control room, 2 cameras, scorer, commentator, viewer, projector | Pass |
| Tap on the scorer phone to graphic in the picture | under 0.45 s on a small test computer that also runs all the phones |
| Tap to the public page | about 0.4 s without video delay |
| Live camera disappears | next camera in 1.1 s |
| Scorer offline, relays down, upload down, control room reloaded while live | recovers, no ball lost or doubled |
| 3 minutes of streaming (8 minutes with 1.3) | 30 frames per second, no gap, sound and picture stay together, memory flat |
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
| About 20,000 random button presses on every page | no error left |
| Auction data after wipe, restore and publish | unchanged |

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

## Not tested yet

- A real broadcast to YouTube. The upload was checked against a strict stand-in built from YouTube's HLS rules.
- The public relays (EMQX, HiveMQ, Mosquitto). All relay tests ran against local MQTT brokers. Check that the control room shows Online.
- Real phones, Android or iPhone: camera, heat, battery, 4K speed, sound, earphones for talkback.
- The moving graphics at 1080p or 4K on a real laptop.
- The highlights film, the toss and the live board picture on a real laptop and a real projector. The film took about as long as it runs on a computer without a graphics chip.
- How much battery the black screen saves. It depends on the phone.
- One YouTube video for a whole day on YouTube itself.
- Standby with two real laptops and a real YouTube stream.
- Replay from every camera on a real laptop with four or more phones. If the laptop falls behind it keeps fewer angles by itself.
- Sound encoding for YouTube. The test computer's browser has no AAC encoder, so its stream was silent.
- iPhone camera to control room video. The WebKit build used here has no WebRTC.
- Phones on different mobile networks. There is no TURN server.
- A real Google sign-in and a real GitHub token. Both were checked against stand-ins.

Do one full trial with an unlisted stream before a match that matters.

## Assumptions

Ten players a side, no free hit, wide and no-ball 1 run each, super over in playoffs only.
