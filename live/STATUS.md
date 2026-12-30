# Status, version 1.0.0 (31 December 2026)

## Tested, on a computer, with separate browsers standing in for phones

| What | Result |
|---|---|
| Scoring, KPL rules, table, playoffs, stream format, relays, encryption | 61 automated tests pass |
| Match day: control room, 2 cameras, scorer, commentator, viewer, projector | Pass |
| Tap on the scorer phone to graphic in the picture | under 0.3 s |
| Tap to the public page | about 0.4 s without video delay |
| Live camera disappears | next camera in 1.1 s |
| Scorer offline, relays down, upload down, control room reloaded while live | recovers, no ball lost or doubled |
| 8 minutes of streaming | 30 frames per second, no gap, sound and picture stay together, memory flat |
| 4K | 3840 x 2160 camera picture in, 3840 x 2160 H.264 stream out. HEVC 4K stream file decodes cleanly |
| Every page at 360, 768 and 1280 wide, both looks, automatic accessibility check | Pass |
| WebKit (the engine in every iPhone browser) | Pages, storage, scoring and phone-to-phone scores work |
| Auction data after wipe, restore and publish | unchanged |

## Not tested yet

- A real broadcast to YouTube. The upload was checked against a strict stand-in built from YouTube's HLS rules.
- The public relays (EMQX, HiveMQ, Mosquitto). All relay tests ran against local MQTT brokers. Check that the control room shows Online.
- Real phones, Android or iPhone: camera, heat, battery, 4K speed, sound.
- Sound encoding for YouTube. The test computer's browser has no AAC encoder, so its stream was silent.
- iPhone camera to control room video. The WebKit build used here has no WebRTC.
- Phones on different mobile networks. There is no TURN server.
- A real Google sign-in and a real GitHub token. Both were checked against stand-ins.

Do one full trial with an unlisted stream before a match that matters.

## Assumptions

Ten players a side, no free hit, wide and no-ball 1 run each, super over in playoffs only.
