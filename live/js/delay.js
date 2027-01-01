// The safety delay: the finished stream waits a few seconds before it leaves this device, so that something that must not go out can still be cut out. SPDX-License-Identifier: GPL-3.0-only
import { SILENCE } from './audio.js';
export class DelaySink {
  /** sink is what really sends. slate(list, put) makes replacement pictures: list holds { us, key }, put(d, key, settings) takes them in order. */
  constructor(sink, seconds, slate) { Object.assign(this, { sink, wait: seconds * 1e6, slate, q: [], sub: null, cuts: 0, now: 0, needKey: false }); }
  config(c, hevc) { this.q.push({ k: 'c', c, hevc, us: this.now }); this.hevc = hevc; } audioConfig() {}
  video(d, key, us) { this.now = Math.max(this.now, us); if (this.needKey) { if (!key) return; this.needKey = false; } this.q.push({ k: 'v', d, key, us }); this.flow(); }
  audio(d, us) { this.q.push({ k: 'a', d, us }); }
  give(x) { if (x.k === 'a') return this.sink.audio(x.d, x.us); if (x.k === 'c') { this.main = x.c; return this.tell(x.c, x.hevc); } if (x.c) this.tell(x.c, this.hevc); this.sink.video(x.d, x.key, x.us); }
  tell(c, hevc) { if (this.told && this.told.length === c.length && this.told.every((v, i) => v === c[i])) return; this.told = c; this.sink.config(c, hevc); }
  /** Lets go of everything that has waited long enough. Replacements go first; nothing overtakes them. */
  flow(all = false) { const due = all ? Infinity : this.now - this.wait; for (;;) { if (this.sub) { const s = this.sub, x = s.list[0]; if (x) { if (x.us > due || !x.d) return; s.list.shift(); this.give(x); continue; } if (!s.done) return; this.sub = null; if (this.main) this.tell(this.main, this.hevc); } const x = this.q[0]; if (!x || x.us > due) return; this.q.shift(); this.give(x); } }
  /** Seconds that are still on this device. */
  get held() { const a = this.sub?.list[0] || this.q.find(x => x.k !== 'c'); return a ? Math.max(0, (this.now - a.us) / 1e6) : 0; }
  /** Throws away everything that has not left yet and puts a still picture without sound in its place. Returns how many seconds were saved. */
  cut() {
    const old = [...(this.sub?.list || []), ...this.q].filter(x => x.k !== 'c').sort((a, b) => a.us - b.us), pics = old.filter(x => x.k === 'v'); if (!pics.length) return 0; const n = this.held, list = []; let last = -1e12; for (const x of old) { if (x.k === 'a') list.push({ k: 'a', d: SILENCE, us: x.us }); else { const key = x.us - last >= 1.99e6; if (key) last = x.us; list.push({ k: 'v', d: null, key, us: x.us }); } }
    this.q = this.q.filter(x => x.k === 'c').map(x => ({ ...x, us: this.now })); this.needKey = true; this.cuts++; const sub = this.sub = { list, done: false }, V = list.filter(x => x.k === 'v'); let i = 0;
    Promise.resolve(this.slate(V.map(x => ({ us: x.us, key: x.key })), (d, key, cfg) => { const v = V[i++]; if (v) { v.d = d; v.key = key; if (cfg) v.c = cfg; } })).catch(() => {}).then(() => { sub.list = sub.list.filter(x => x.d); sub.done = true; this.flow(); }); return n;
  }
  stats() { return { ...this.sink.stats(), held: this.held, delay: this.wait / 1e6 }; }
  /** Sends the rest at once, for a normal end of the stream. */
  async drain(ms = 9000) { this.flow(true); this.q = []; await this.sink.drain?.(ms); }
  stop() { this.q = []; this.sub = null; this.sink.stop(); }
}
