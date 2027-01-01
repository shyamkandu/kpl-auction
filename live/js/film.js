// The highlights film of a match: opener, the best moments in order, scorecard and winner. Made on this device from the saved clips, wide for YouTube or tall for WhatsApp and Reels. SPDX-License-Identifier: GPL-3.0-only
import { t } from './i18n.js'; import { turn } from './util.js'; import { SILENCE } from './audio.js'; import { pack, movie } from './mp4.js'; import { scene, drawFull, stage, WD } from './anim.js'; import { cardData, drawCard, drawWipe, text, box, grad, crest, loadFonts, guarded } from './overlay.js'; import { word, rank, AFTER } from './clips.js'; import { S3 } from './stage3d.js'; import { resultText } from './cards.js';
const FPS = 30, AF = 1024 / 48000 * 1000;
/** A wicket counts more than a six, a six more than a four. A clip that somebody saved by hand is there for a reason. */
const WORTH = k => k === 'CLIP' ? 4 : k === 'HATTRICK' ? 12 : k === 'WICKET' ? 7 : /^\d+W$/.test(k) ? 9 : k === 'SIX' ? 5 : k === 'FOUR' ? 3 : /^\d+$/.test(k) ? 5 + +k / 25 : Math.max(1, rank(k));
const codecOf = f => f.codec || (f.hevc ? null : 'avc1.' + [1, 2, 3].map(i => f.cfg[i].toString(16).padStart(2, '0')).join(''));
/** Which clips fit into the time, best first, then put back into the order of play. */
export function choose(clips, seconds, len, snap) {
  const last = snap.innings.filter(i => !i.isSuper).at(-1), close = snap.result?.type === 'won' && (snap.result.unit === 'wickets' ? (snap.result.ballsLeft ?? 9) <= 6 : snap.result.by <= 10) || snap.result?.type === 'tie', end = Math.max(...clips.map(c => c.at)), worth = c => WORTH(c.kind) + (close && c.inn === last?.no && end - c.at < 150000 ? 4 : 0) + (c.at === end ? 2 : 0);
  const n = Math.max(1, Math.floor(seconds / len)); return [...clips].sort((a, b) => worth(b) - worth(a) || b.at - a.at).slice(0, n).sort((a, b) => a.at - b.at);
}
/** What the film shows, one part after the other. */
export function plan(clips, snap, minutes) {
  const len = minutes <= 1 ? 7000 : 10000, tail = minutes <= 1 ? 1500 : 2500, cards = [['versus', 4600]], out = [], endCards = []; if (snap.result) endCards.push(['summary', 5200], ['result', 6500]); if (snap.potm && scene.potm(snap)) endCards.push(['potm', 5500]); const two = snap.innings.length > 1, spent = [...cards, ...endCards].reduce((a, c) => a + c[1], 0) + (two ? 4200 : 0);
  const pick = choose(clips, Math.max(14, minutes * 60 - spent / 1000), len / 1000, snap); out.push({ card: 'versus', ms: 4600 }); let inn = 0; for (const c of pick) { if ((c.inn || 1) > 1 && inn < 2 && two) { const s = { ...snap, result: null, innings: snap.innings.slice(0, 1).map(i => ({ ...i, closed: true })) }; out.push({ card: 'break', ms: 4200, snap: s }); inn = 2; } const tap = c.tap ?? Math.max(0, c.dur - (c.kind === 'CLIP' ? 0 : AFTER * 1000)), to = c.out ?? Math.min(c.dur, tap + tail), from = c.in ?? Math.max(0, c.ball != null ? Math.max(c.ball - 700, to - 15000) : to - len);   /* a start and an end that somebody set by hand always win */ out.push({ clip: c, from: Math.min(from, to - 500), ms: Math.max(500, to - from) }); }
  for (const [card, ms] of endCards) out.push({ card, ms }); return out;
}
/** Reads one clip picture by picture. */
class Reader {
  constructor(c) { this.c = c; this.q = []; this.cur = null; this.i = 0; }
  async open(from) {
    this.data = new Uint8Array(await this.c.data.arrayBuffer()); const V = [], A = []; let o = 0, ts = 0; for (const ch of this.c.chunks) { ch.v.forEach((n, i) => { V.push({ o, n, key: i === 0 && ch.k, ts }); ts += ch.d[i] / 90; o += n; }); for (const n of ch.a) { A.push([o, n]); o += n; } } this.V = V; this.A = A; this.i = 0; V.forEach((s, i) => { if (s.key && s.ts <= from) this.i = i; });
    const codec = codecOf(this.c.f); if (!codec) throw new Error('codec'); this.dec = new VideoDecoder({ output: f => { this.q.push(f); this.wake?.(); }, error: e => { this.bad = e; this.wake?.(); } }); this.dec.configure({ codec, codedWidth: this.c.f.w, codedHeight: this.c.f.h, description: this.c.f.cfg }); return this;
  }
  /** The picture that stands at this moment, or the last one there is. */
  async at(ms) { for (;;) { while (this.q.length && this.q[0].timestamp <= ms * 1000 + 500) { this.cur?.close(); this.cur = this.q.shift(); } if (this.bad) throw this.bad; if (this.q.length || this.done) return this.cur || this.q[0] || null; while (this.i < this.V.length && this.dec.decodeQueueSize < 6 && this.q.length < 4) { const s = this.V[this.i++]; this.dec.decode(new EncodedVideoChunk({ type: s.key ? 'key' : 'delta', timestamp: Math.round(s.ts * 1000), data: this.data.subarray(s.o, s.o + s.n) })); } if (this.i >= this.V.length && !this.fl) { this.fl = true; this.dec.flush().catch(() => {}).then(() => { this.done = true; this.wake?.(); }); } if (!this.q.length && !this.done && !this.bad) await new Promise(r => { this.wake = r; setTimeout(r, 4000); }); this.wake = null; } }
  sound(i) { const s = this.A[i]; return s ? this.data.slice(s[0], s[0] + s[1]) : SILENCE; }
  close() { this.q.forEach(f => f.close()); this.cur?.close(); this.q = []; this.cur = null; try { this.dec.close(); } catch { /* closed */ } }
}
/** One picture of a card in 3D, or false. */
async function solid(c, kind, d, n, o) { const img = await S3.still(kind, d, n, o).catch(() => null); if (!img) return false; const ok = guarded(c, () => { S3.under(c, kind, d, n, o); c.drawImage(img, 0, 0, 1280, 720); S3.over(c, kind, d, n, o); }); img.close(); return ok; }
async function wide(c, part, a, img, snap, lg, three) { if (part.clip) { if (img) { const k = Math.max(1280 / img.displayWidth, 720 / img.displayHeight), w = img.displayWidth * k, h = img.displayHeight * k; c.drawImage(img, (1280 - w) / 2, (720 - h) / 2, w, h); } return; } const s = part.snap || snap; if (part.card === 'summary') { if (!three || !await solid(c, 'slate', { teams: s.teams }, a)) stage(c, a, s.teams[0], s.teams[1]); else box(c, 0, 0, 1280, 720, 'rgba(4,7,26,.62)'); const d = cardData('summary', s, lg); if (d) { c.save(); c.translate(0, 70); drawCard(c, d, s, 'night', Math.min(1, a / 1400)); c.restore(); } } else { const d = scene[part.card]?.(s); if (d && !(three && await solid(c, part.card, d, a + 350))) drawFull(c, part.card, d, a + 350); } }
/** What has to be built in 3D before the film can begin. */
const needs = (parts, snap) => [['wipe', WD], ...parts.filter(p => p.card).map(p => p.card === 'summary' ? ['slate', { teams: snap.teams }] : [p.card, scene[p.card]?.(p.snap || snap)]).filter(x => x[1])];
let backdrop = null;
/** The part of the tall picture that never changes, drawn once. */
function back(snap) {
  const cv = new OffscreenCanvas(720, 1280), c = cv.getContext('2d', { alpha: false }); box(c, 0, 0, 720, 1280, grad(c, 0, 0, 720, 1280, ['#0a1030', '#1a2462', '#0a1030'])); const g = c.createRadialGradient(80, 120, 0, 80, 120, 620); g.addColorStop(0, (snap.teams[0].color || '#1d4ed8') + '99'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 720, 1280); const g2 = c.createRadialGradient(640, 1160, 0, 640, 1160, 620); g2.addColorStop(0, (snap.teams[1].color || '#dc2626') + '99'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(0, 0, 720, 1280);
  snap.teams.forEach((x, k) => { crest(c, x.id, k ? 450 : 110, 90, 160); text(c, x.name, k ? 530 : 190, 280, 26, '#fff', { w: 700, align: 'center', max: 310 }); }); text(c, 'VS', 360, 170, 46, '#ffd23d', { disp: true, align: 'center' }); text(c, snap.title || '', 360, 330, 24, '#c6d2f5', { w: 600, align: 'center', max: 660 }); crest(c, 'KPL', 300, 1120, 120); box(c, 0, 404, 720, 6, '#2ee6ff'); box(c, 0, 815, 720, 6, '#ff2f7d'); return { snap, cv };
}
/** Tall film: the wide picture in the middle, who plays above it, what happened below it. */
async function tall(c, part, a, img, snap, lg, three, inner) {
  if (backdrop?.snap !== snap) backdrop = back(snap); c.drawImage(backdrop.cv, 0, 0);
  const x = inner.getContext('2d'); if (img && part.clip) { const k = 720 / img.displayWidth, hh = Math.min(405, img.displayHeight * k); box(c, 0, 410, 720, 405, '#000'); c.drawImage(img, 0, 410 + (405 - hh) / 2, 720, hh); } else { x.clearRect(0, 0, 1280, 720); await wide(x, part, a, img, snap, lg, three); c.drawImage(inner, 0, 410, 720, 405); }
  if (part.clip) { const p = Math.min(1, a / 350), k = part.clip; c.save(); c.globalAlpha = p; c.translate((1 - p) * 60, 0); text(c, word(k.kind), 360, 912, 96, k.kind === 'WICKET' || k.kind === 'HATTRICK' ? '#ff5b7f' : '#ffd23d', { disp: true, align: 'center', max: 660 }); text(c, k.title || '', 360, 1000, 42, '#fff', { w: 700, align: 'center', max: 660 }); text(c, k.sub || '', 360, 1056, 30, '#c6d2f5', { w: 600, align: 'center', max: 660 }); c.restore(); } else if (snap.result && part.card !== 'versus' && part.card !== 'break') text(c, resultText(snap), 360, 930, 40, '#fff', { w: 700, align: 'center', max: 660 });
}
/** Makes the film. onstep hears 0 to 1. rest() is awaited now and then, so a running stream always comes first. */
/** solid3: use the 3D pictures when they are ready. They are left to the stream while one runs. */
export async function makeFilm({ clips, snap, lg, minutes = 3, isTall = false, solid3 = true, onstep, signal, rest }) {
  if (!globalThis.VideoEncoder || !globalThis.VideoDecoder) throw new Error(t('This browser cannot make films. Use Chrome or Edge.')); if (!clips.length) throw new Error(t('No clips yet. Press Record in the Studio, or SAVE CLIP for one moment.')); await loadFonts(); for (const T of snap.teams) crest({ drawImage() {} }, T.id, 0, 0, 1); crest({ drawImage() {} }, 'KPL', 0, 0, 1); await new Promise(r => setTimeout(r, 250));
  const parts = plan(clips, snap, minutes), W = isTall ? 720 : 1280, H = isTall ? 1280 : 720, cv = new OffscreenCanvas(W, H), c = cv.getContext('2d', { alpha: false }), inner = isTall ? new OffscreenCanvas(1280, 720) : null, total = parts.reduce((a, p) => a + p.ms, 0), three = solid3 && await S3.need(needs(parts, snap)), v = [], au = []; let f = null, bad = null;
  const cfg = async () => { for (const hardwareAcceleration of ['prefer-hardware', 'no-preference']) for (const codec of ['avc1.640020', 'avc1.4D4020', 'avc1.42E020']) { const x = { codec, width: W, height: H, bitrate: 5e6, framerate: FPS, latencyMode: 'realtime', hardwareAcceleration, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(x)).supported) return x; } catch { /* next */ } } return null; }, conf = await cfg(); if (!conf) throw new Error(t('This browser cannot make films. Use Chrome or Edge.'));
  const enc = new VideoEncoder({ output: (ch, m) => { const d = m?.decoderConfig?.description; if (d && !f) f = { cfg: new Uint8Array(d instanceof ArrayBuffer ? d.slice(0) : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)), hevc: false, w: W, h: H, codec: conf.codec }; const b = new Uint8Array(ch.byteLength); ch.copyTo(b); v.push({ d: b, key: ch.type === 'key', dur: 90000 / FPS }); }, error: e => { bad = e; } }); enc.configure(conf); let n = 0, base = 0;
  try {
    for (let k = 0; k < parts.length; k++) {
      const p = parts[k], frames = Math.round(p.ms * FPS / 1000), rd = p.clip ? await new Reader(p.clip).open(p.from) : null; const a0 = Math.round(p.from / AF) || 0, had = au.length;
      try { for (let i = 0; i < frames; i++) { if (signal?.aborted) throw Object.assign(new Error('stop'), { name: 'AbortError' }); if (bad) throw bad; const a = i * 1000 / FPS, img = rd ? await rd.at(p.from + a) : null; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; await (isTall ? tall : wide)(c, p, a, img, snap, lg, three, inner); const left = p.ms - a, w = isTall ? 0 : k && a < 350 ? .5 + a / 700 : k < parts.length - 1 && left < 350 ? .5 - left / 700 : 0; if (w && !(three && await solid(c, 'wipe', WD, w * 700, { p: w }))) drawWipe(c, w);
        while (enc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 4)); const fr = new VideoFrame(cv, { timestamp: Math.round(n * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(fr, { keyFrame: n % 60 === 0 || i === 0 }); fr.close(); n++; if (n % 6 === 0) { onstep?.((base + a) / total * .98); await (rest?.() || turn()); } }
      const want = Math.round(n * 1000 / FPS / AF); for (let i = 0; au.length < want; i++) au.push(rd ? rd.sound(a0 + i) : SILENCE); void had; } finally { rd?.close(); } base += p.ms;
    }
    await enc.flush(); if (bad) throw bad;
  } finally { backdrop = null; try { enc.close(); } catch { /* closed */ } }
  const { chunks, data } = pack({ v, a: au }), blob = movie([{ f, chunks, data }]); onstep?.(1); return { blob, dur: Math.round(n * 1000 / FPS), size: blob.size, w: W, h: H, n: parts.filter(p => p.clip).length };
}
