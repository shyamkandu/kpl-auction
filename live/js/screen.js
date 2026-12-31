// Live picture on the ground's big screen. The scoreboard gets the programme straight from the control room, with no YouTube delay and always without sound, so nothing echoes.
// The same browser is reached through a BroadcastChannel, another laptop or TV through its own join code. SPDX-License-Identifier: GPL-3.0-only
import { CameraSender, CameraReceiver } from './rtc.js'; import { randomId } from './util.js';
export const MODES = ['score', 'both', 'video'];

/** Control room side: one sender for each board that asks. */
export class Screens {
  constructor({ stream, onchange }) { this.stream = stream; this.onchange = onchange; this.list = new Map(); this.timer = setInterval(() => this.sweep(), 4000); }
  /** say(m) carries signalling to that board. */
  hear(id, m, say) {
    let b = this.list.get(id); if (m.k === 'bye') return this.drop(id); if (m.k === 'here') { if (b) b.at = Date.now(); return; }
    if (m.k === 'ask') {
      if (b && b.want === m.n) { b.at = Date.now(); return; } const s = this.stream(); if (!s) return say({ k: 'none' }); this.drop(id, true); b = { want: m.n, at: Date.now(), state: 'new', out: new CameraSender(s, x => say(x)) }; b.out.quality = b.out.height() > 1100 ? 'mid' : 'full'; b.out.isUp = () => this.list.get(id) === b; b.out.onstate = x => { b.state = x; this.onchange?.(); }; this.list.set(id, b); b.out.start().catch(() => {}); return;
    }
    if (b && (m.k === 'answer' || m.k === 'ice')) b.out.receive(m).catch(() => {});
  }
  get on() { return [...this.list.values()].filter(b => b.state === 'connected').length; }
  /** The picture has a new source, for example after the mixer was rebuilt. */
  swap() { const s = this.stream(); if (s) for (const b of this.list.values()) b.out.replace(s).catch(() => {}); }
  drop(id, quiet) { const b = this.list.get(id); if (!b) return; this.list.delete(id); b.out.stop(); if (!quiet) this.onchange?.(); }
  sweep() { for (const [id, b] of this.list) if (Date.now() - b.at > 15000) this.drop(id); }
  close() { clearInterval(this.timer); for (const id of [...this.list.keys()]) this.drop(id, true); }
}

/** Board side. Asks until a picture comes, and asks again when it stops. */
export class ScreenView {
  constructor(say, onchange) { this.say = say; this.onchange = onchange; this.on = false; this.ok = false; this.video = Object.assign(document.createElement('video'), { muted: true, autoplay: true, playsInline: true }); this.video.setAttribute('aria-hidden', 'true'); this.rx = new CameraReceiver(m => this.say(m), s => { this.video.srcObject = new MediaStream(s.getVideoTracks()); this.video.play().catch(() => {}); }); this.n = randomId(4); this.frames = 0; this.at = 0; this.asked = 0; this.timer = setInterval(() => this.tick(), 500); }
  want(on) { if (on === this.on) return; this.on = on; if (on) { this.asked = 0; this.tick(); } else { this.say({ k: 'bye' }); this.rx.close(); this.video.srcObject = null; this.set(false); } }
  hear(m) { if (!this.on) return; if (m.k === 'offer' || m.k === 'ice') this.rx.receive(m).catch(() => {}); }
  set(ok) { if (ok !== this.ok) { this.ok = ok; this.onchange?.(ok); } }
  tick() { if (!this.on) return; const n = Date.now(), f = this.video.getVideoPlaybackQuality?.().totalVideoFrames || this.video.currentTime; if (f !== this.frames) { this.frames = f; this.at = n; } this.set(this.video.videoWidth > 0 && n - this.at < 3000); if (this.ok ? n - this.asked > 4000 : n - this.asked > 2500) { this.asked = n; if (this.ok) this.say({ k: 'here' }); else { if (n - this.at > 9000 && this.at) { this.n = randomId(4); this.at = n; } this.say({ k: 'ask', n: this.n }); } } }
  close() { clearInterval(this.timer); this.want(false); }
}
