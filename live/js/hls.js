// Sends the program to YouTube over HTTPS as HLS, straight from the browser. YouTube's upload address does not let a web page read its replies,
// so this knows that a segment was delivered but not what YouTube thought of it. Check the preview in YouTube Studio. SPDX-License-Identifier: GPL-3.0-only
import { TsMuxer } from './ts.js';
const SEG_US = 1.9e6, MAX_LISTED = 5, MAX_WAIT = 3, KEEP = 2;
/** Accepts the full Stream URL from YouTube Studio, or only the stream key. */
export function ingestUrl(s) { s = String(s || '').trim(); if (/^[a-z0-9]{4}(-[a-z0-9]{4}){3,5}$/i.test(s)) return `https://a.upload.youtube.com/http_upload_hls?cid=${s}&copy=0&file=`; let u; try { u = new URL(s); } catch { return null; } if (/^rtmps?:$/.test(u.protocol)) return null; const local = ['127.0.0.1', 'localhost'].includes(u.hostname); if (!local && (u.protocol !== 'https:' || !/(^|\.)youtube\.com$/.test(u.hostname))) return null; if (!/file=$/.test(s)) s = s.replace(/&?file=[^&]*$/, '') + (s.includes('?') ? '&' : '?') + 'file='; return s; }
/** YouTube takes a second copy of the stream at another entrance. If one way fails, viewers get the other. */
export function backupUrl(s) { const u = ingestUrl(s); if (!u) return null; const b = u.replace('//a.upload.youtube.com', '//b.upload.youtube.com').replace(/([?&])copy=0/, '$1copy=1'); return b === u ? null : b; }
export class HlsSink {
  constructor(url, { seq = 0, onstate = () => {}, needKey = () => {}, timeout = 15000 } = {}) { Object.assign(this, { url, onstate, needKey, timeout, seq, run: Date.now().toString(36), mux: new TsMuxer(), v: [], a: [], listed: [], wait: [], active: 0, sent: 0, bytes: 0, dropped: 0, state: 'connecting', error: '', okAt: 0, startAt: Date.now(), marks: [], stopped: false, resumed: seq > 0 }); }
  config(c, hevc) { if (this.v.length > 1 && this.mux.pps) this.cut(this.v.at(-1).us + 33333);   /* pictures made with the old settings go out with them */ this.mux.config(c, hevc); } audioConfig() {}
  video(d, key, us) { if (!this.mux.pps || this.stopped) return; if (!this.v.length && !key) { this.needKey(); return; } if (key && this.v.length && us - this.v[0].us >= SEG_US) this.cut(us); this.v.push({ d, key, us }); }
  audio(d, us) { if (this.v.length && !this.stopped) this.a.push({ d, us }); }
  cut(end) { const v = this.v, a = this.a; this.v = []; this.a = []; const s = { name: '', dur: Math.min(5, (end - v[0].us) / 1e6), data: this.mux.segment(v, a), ok: false, at: Date.now() }; this.wait.push(s); while (this.wait.length > MAX_WAIT) { this.wait.shift(); this.dropped++; this.gap = true; } this.pump(); }
  pump() {
    if (this.stopped) return; const pending = () => this.listed.filter(s => !s.ok).length; while (this.wait.length && pending() < MAX_LISTED) { const s = this.wait.shift(); s.seq = this.seq++; s.name = `k${this.run}-${String(s.seq).padStart(6, '0')}.ts`; if (this.gap || (this.resumed && !this.sent && !this.listed.length)) { s.gap = true; this.gap = false; } this.listed.push(s); }
    for (const s of this.listed) if (!s.busy && !s.ok && this.active < 2) this.upload(s);
  }
  async post(name, body) { const c = new AbortController(), t = setTimeout(() => c.abort(), this.timeout); try { await fetch(this.url + name, { method: 'POST', mode: 'no-cors', body: new Blob([body]), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: c.signal }); } finally { clearTimeout(t); } }
  async upload(s) {
    s.busy = true; this.active++; let wait = 400; while (!this.stopped) { try { await this.post(s.name, s.data); break; } catch { this.error = 'network'; if (Date.now() - Math.max(this.okAt, this.startAt) > 4000) this.set('reconnecting'); if (Date.now() - s.at > 30000) { this.dropped++; s.lost = true; break; } await new Promise(r => setTimeout(r, wait)); wait = Math.min(4000, wait * 2); } }
    this.active--; if (this.stopped) return; if (!s.lost) { this.sent++; this.bytes += s.data.length; this.marks.push([Date.now(), s.data.length]); } s.ok = true; s.data = null; const done = this.listed.filter(x => x.ok); while (this.listed[0]?.ok && done.length > KEEP) { this.listed.shift(); done.shift(); }
    this.list(); this.pump();
  }
  playlist() { const l = this.listed.filter(s => !s.lost); return ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-TARGETDURATION:5', `#EXT-X-MEDIA-SEQUENCE:${l[0]?.seq ?? this.seq}`, ...l.flatMap(s => [...(s.gap ? ['#EXT-X-DISCONTINUITY'] : []), `#EXTINF:${s.dur.toFixed(3)},`, s.name]), ''].join('\n'); }
  /** The newest playlist wins, so an older one is never sent after it. */
  async list() { if (this.listing) { this.again = true; return; } this.listing = true; do { this.again = false; try { await this.post(`k${this.run}.m3u8`, this.playlist()); this.okAt = Date.now(); this.error = ''; this.set('live'); } catch { this.error = 'network'; if (!this.stopped) { await new Promise(r => setTimeout(r, 600)); this.again = true; } } } while (this.again && !this.stopped); this.listing = false; }
  set(s) { if (s !== this.state && !this.stopped) { this.state = s; this.onstate(s); } }
  stats() { const n = Date.now(); this.marks = this.marks.filter(m => n - m[0] < 10000); const q = [...this.listed.filter(s => !s.ok), ...this.wait]; return { state: this.state, error: this.error, queueMs: Math.round(Math.max(0, q.reduce((a, s) => a + s.dur, 0) - 2) * 1000), kbps: Math.round(this.marks.reduce((a, m) => a + m[1], 0) * 8 / 1000 / Math.min(10, Math.max(2, (n - this.startAt) / 1000))), dropped: this.dropped, sent: this.sent, seq: this.seq }; }
  /** Sends what is left, at most for some seconds. */
  async drain(ms = 9000) { if (this.v.length > 5) this.cut(this.v.at(-1).us + 33333); const end = Date.now() + ms; while (!this.stopped && Date.now() < end && (this.wait.length || this.listed.some(s => !s.ok))) await new Promise(r => setTimeout(r, 120)); if (!this.stopped) await this.list(); }
  stop() { this.stopped = true; this.state = 'stopped'; }
}
/** The same stream to two entrances. The second one is let go first when the line is too slow, and never holds up the first. */
export class TwinSink {
  constructor(a, b, onlost = () => {}) { Object.assign(this, { a, b, onlost, bad: 0, off: false }); }
  config(...x) { this.a.config(...x); this.b.config(...x); } audioConfig() {}
  video(...x) { this.a.video(...x); if (!this.off) this.b.video(...x); } audio(...x) { this.a.audio(...x); if (!this.off) this.b.audio(...x); }
  stats() { const a = this.a.stats(), b = this.off ? null : this.b.stats(); this.bad = a.queueMs > 4000 && b ? this.bad + 1 : 0; if (this.bad >= 3) { this.off = true; this.b.stop(); this.onlost(); } /* one way broken and the other fine: the stream is still on the air */ const up = a.state !== 'live' && b?.state === 'live'; return { ...a, ...(up ? { state: 'live', queueMs: b.queueMs, oneWay: true } : {}), kbps: a.kbps + (b?.kbps || 0), backup: this.off ? 'off' : b.state, seq: Math.max(a.seq, b?.seq || 0) }; }
  async drain(ms) { await Promise.all([this.a.drain(ms), this.off ? 0 : this.b.drain(ms)]); }
  stop() { this.a.stop(); this.b.stop(); }
}
/** Practice: takes the encoded stream like YouTube would and throws it away. */
export class TestSink { constructor() { this.marks = []; this.state = 'live'; this.startAt = Date.now(); } config() {} audioConfig() {} video(d) { this.marks.push([Date.now(), d.length]); } audio(d) { this.marks.push([Date.now(), d.length]); } stats() { const n = Date.now(); this.marks = this.marks.filter(m => n - m[0] < 5000); return { state: this.state, error: '', queueMs: 0, kbps: Math.round(this.marks.reduce((a, m) => a + m[1], 0) * 8 / 1000 / Math.min(5, Math.max(1, (n - this.startAt) / 1000))), dropped: 0, sent: 0, seq: 0 }; } async drain() {} stop() { this.state = 'stopped'; } }
