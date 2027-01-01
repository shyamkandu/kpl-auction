// Recorded things on air: a clip, the film of the match, a sponsor's video, and music under the break screen. SPDX-License-Identifier: GPL-3.0-only
import { turn } from './util.js';
const now = () => performance.now();
export class Tape {
  /** C is the mixer. */
  constructor(C) { this.C = C; this.cur = null; this.song = null; this.made = new Map(); this.file = null; }
  get on() { return !!this.cur?.on; }
  /** Plays a video over everything else, with a wipe before and after. The graphics are off meanwhile, because clips carry their own. */
  async play({ blob, url, title = '', level = 1 }) {
    this.drop(); const v = Object.assign(document.createElement('video'), { playsInline: true, preload: 'auto' }), own = !url, x = this.cur = { v, title, own, url: url || URL.createObjectURL(blob), on: false, at: now() }; v.src = x.url; let p = document.getElementById('park'); if (!p) { p = document.createElement('div'); p.id = 'park'; p.setAttribute('aria-hidden', 'true'); document.body.append(p); } p.append(v);
    const ok = await new Promise(r => { const tm = setTimeout(() => r(false), 9000), end = k => { clearTimeout(tm); r(k); }; v.addEventListener('canplay', () => end(true), { once: true }); v.addEventListener('error', () => end(false), { once: true }); v.load(); }); if (this.cur !== x) return false; if (!ok || !v.videoWidth) { this.drop(); return false; }
    await this.C.startAudio(); if (this.cur !== x) return false; try { x.node = this.C.ac.createMediaElementSource(v); x.gain = this.C.ac.createGain(); x.gain.gain.value = level; x.node.connect(x.gain).connect(this.C.music); } catch { v.muted = true; }
    v.onended = () => this.stop(); this.C.endReplay(); this.C.swipe(() => { if (this.cur !== x) return; x.on = true; this.C.closeMics(); v.play().catch(() => this.stop()); }); this.C.emit('tape', true); return true;
  }
  /** Seconds left. */
  get left() { const v = this.cur?.v; return v && Number.isFinite(v.duration) ? Math.max(0, v.duration - v.currentTime) : 0; }
  stop() { const x = this.cur; if (!x || x.going) return; if (!x.on) return this.drop(); x.going = true; this.C.swipe(() => { if (this.cur === x) this.drop(); }); }
  drop() { const x = this.cur; if (!x) return; this.cur = null; x.v.onended = null; x.v.pause(); x.node?.disconnect(); x.gain?.disconnect(); x.v.removeAttribute('src'); x.v.load(); x.v.remove(); if (x.own) setTimeout(() => URL.revokeObjectURL(x.url), 1000); this.C.closeMics(); this.C.emit('tape', false); }

  // ---- music ----
  /** kind: lively or calm are our own, file is a sound file of the organiser. It goes round until it is stopped. */
  async sing(kind, level = .6) {
    if (this.song?.kind === kind && !this.song.out) { this.loud(level); return true; } this.hush(.6); if (!kind || kind === 'none') return true; const C = this.C; await C.startAudio(); const ac = C.ac, g = ac.createGain(), s = this.song = { kind, g, level }; g.gain.value = 0; g.connect(C.music);
    let buf = this.made.get(kind === 'file' ? this.file : kind); if (!buf) try { buf = kind === 'file' ? await ac.decodeAudioData(await this.file.arrayBuffer()) : await compose(kind); this.made.set(kind === 'file' ? this.file : kind, buf); } catch { if (this.song === s) this.song = null; C.emit('tape', false); return false; }
    if (this.song !== s) return false; s.src = ac.createBufferSource(); s.src.buffer = buf; s.src.loop = true; s.src.connect(g); s.src.start(); g.gain.setTargetAtTime(level, ac.currentTime, .5); C.emit('tape', !!this.cur); return true;
  }
  /** The built-in piece is calculated early, so that it starts at once. */
  async ready(kind) { if (['lively', 'calm'].includes(kind) && !this.made.has(kind)) this.made.set(kind, await compose(kind)); }
  loud(level) { if (!this.song) return; this.song.level = level; this.song.g.gain.setTargetAtTime(level, this.C.ac.currentTime, .08); }
  /** Fades out. */
  hush(s = 1.4) { const x = this.song; if (!x) return; this.song = null; x.out = true; const ac = this.C.ac; x.g.gain.cancelScheduledValues(ac.currentTime); x.g.gain.setTargetAtTime(0, ac.currentTime, s / 4); setTimeout(() => { try { x.src?.stop(); } catch { /* never started */ } x.g.disconnect(); }, s * 1000 + 400); this.C.emit('tape', !!this.cur); }
}
const hz = m => 440 * 2 ** ((m - 69) / 12), R = 48000;
/** Our own music, calculated here note by note, so nobody can claim it. Sixteen bars that join without a gap. The page breathes in between, because the stream runs on it. */
export async function compose(kind) {
  const live = kind !== 'calm', beat = 60 / (live ? 112 : 84), bars = 16, N = Math.round(bars * 4 * beat * R), out = [new Float32Array(N), new Float32Array(N)], send = [new Float32Array(N), new Float32Array(N)], made = new Map(), once = (k, f) => { let b = made.get(k); if (!b) made.set(k, b = f()); return b; }; let z = 1; const rnd = () => (z = (z * 16807) % 2147483647) / 1073741823 - 1;
  /** A tone out of its own overtones, so nothing has to be filtered away afterwards. */
  const tone = (type, f, d, cut, up = .008) => once([type, f, d, cut].join(), () => { const n = Math.round(d * R), b = new Float32Array(n), K = type === 'sine' ? 1 : Math.max(1, Math.min(24, Math.floor(cut / f))); for (let k = 1; k <= K; k++) { if (type === 'tri' && k % 2 === 0) continue; const amp = type === 'sine' ? 1 : type === 'tri' ? .81 * ((k >> 1) % 2 ? -1 : 1) / (k * k) : .64 / k / Math.sqrt(1 + (f * k / cut) ** 4), w = 2 * Math.PI * f * k / R, c = Math.cos(w), s = Math.sin(w); let x = 1, y = 0; for (let i = 0; i < n; i++) { b[i] += y * amp; const q = x * c - y * s; y = x * s + y * c; x = q; } } const a = up * R, dec = Math.exp(-7.1 / n); let e = 1; for (let i = 0; i < n; i++) { b[i] *= e * Math.min(1, i / a); e *= dec; } return b; });
  const drum = (f0, f1, d) => once(['d', f0, f1].join(), () => { const n = Math.round(d * R), b = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / n; p += 2 * Math.PI * f0 * (f1 / f0) ** Math.min(1, t * 2) / R; b[i] = Math.sin(p) * Math.exp(-6.9 * t); } return b; });
  const hiss = (hp, bp, d) => once(['h', hp, bp, d].join(), () => { const n = Math.round(d * R), b = new Float32Array(n), a = Math.exp(-2 * Math.PI * hp / R), c = 1 - Math.exp(-2 * Math.PI * bp / R); let l = 0, x0 = 0, h = 0; for (let i = 0; i < n; i++) { const x = rnd(); h = a * (h + x - x0); x0 = x; l += c * (h - l); b[i] = l * Math.exp(-6.9 * i / n); } return b; });
  /** Lays a sound into the piece. What rings over the end goes on at the beginning. */
  const lay = (b, at, v, pan = 0, echo = 0) => { const o = Math.round(at * R) % N, g = [Math.cos((pan + 1) * Math.PI / 4), Math.sin((pan + 1) * Math.PI / 4)]; for (const ch of [0, 1]) { const q = out[ch], e = send[ch], a = v * g[ch] * 1.41; for (let i = 0, j = o; i < b.length; i++) { q[j] += b[i] * a; if (echo) e[j] += b[i] * a * echo; if (++j === N) j = 0; } } };
  const CH = live ? [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]] : [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], S = beat / 4;
  for (let b = 0; b < bars; b++) {
    const t0 = b * 4 * beat, c = CH[b % 4], part = b >> 2; for (const m of c) for (const det of [-1, 1]) lay(tone('saw', hz(m + 12 + det * .07), 4 * beat + .4, live ? 1300 : 800, .25), t0, live ? .05 : .085, det * .5); await turn();
    if (live) {
      for (let i = 0; i < 16; i++) { const at = t0 + i * S; if (i % 4 === 0) lay(drum(150, 46, .3), at, .62); if (i === 4 || i === 12) { lay(hiss(900, 3200, .16), at, .5); lay(hiss(2600, 9000, .12), at + .012, .2); } if (part > 0 || i % 4 === 2) lay(hiss(8000, 16000, i % 4 === 2 ? .1 : .035), at, i % 4 === 2 ? .16 : .08, i % 2 ? .35 : -.35); if ([3, 6, 7, 10, 14, 15].includes(i) && part !== 2) lay(drum(i % 2 ? 330 : 220, i % 2 ? 210 : 130, .16), at, .2); if ([0, 3, 6, 8, 11, 14].includes(i)) lay(tone('saw', hz(c[0] - 24 + (i === 11 ? 7 : 0)), .28, 420), at, .42); }
      const A = [c[0], c[1], c[2], c[0] + 12, c[2], c[1], c[2] + 12, c[0] + 12], play = part === 0 ? [0, 3, 6, 10] : part === 2 ? [0, 2, 3, 6, 8, 10, 11, 14] : [0, 3, 6, 8, 11, 14]; play.forEach((i, k) => lay(tone('tri', hz(A[(k * 3 + b) % 8] + 12), .36, 4200), t0 + i * S, .2, k % 2 ? .35 : -.35, .5)); if (b % 4 === 3) for (let i = 12; i < 16; i++) lay(hiss(900, 3200, .16), t0 + i * S, .12 + (i - 12) * .08);
    } else { lay(drum(110, 44, .4), t0, .42); lay(drum(110, 44, .4), t0 + 2.5 * beat, .3); for (let i = 0; i < 8; i++) lay(hiss(7600, 16000, .05), t0 + i * beat / 2, i % 2 ? .08 : .04, i % 2 ? .4 : -.4); lay(tone('sine', hz(c[0] - 12), 3.6 * beat, 500, .04), t0, .26); [0, 1.5, 2, 3, 3.5].forEach((x, k) => { if (part || k % 2 === 0) lay(tone('tri', hz(c[(k + b) % 3] + 24), 1.1, 3000), t0 + x * beat, .15, k % 2 ? .4 : -.4, .6); }); }
    await turn();
  }
  const D = Math.round(beat * .75 * R); for (const ch of [0, 1]) { const e = send[ch], o = out[ch]; for (let r = 0; r < 2; r++) { for (let i = 0; i < N; i++) { const j = i + D; if (j < N) e[j] += r ? 0 : e[i] * .34; else e[j - N] += r ? 0 : e[i] * .34; } await turn(); } for (let i = 0; i < N; i++) o[(i + D) % N] += e[i] * .5; await turn(); }
  const buf = new AudioBuffer({ length: N, numberOfChannels: 2, sampleRate: R }); let peak = 0; for (const o of out) for (let i = 0; i < N; i++) { const x = o[i] = Math.tanh(o[i] * 1.15); if (x > peak) peak = x; else if (-x > peak) peak = -x; } for (const ch of [0, 1]) { const o = out[ch]; for (let i = 0; i < N; i++) o[i] *= .8 / peak; buf.copyToChannel(o, ch); await turn(); } return buf;
}
