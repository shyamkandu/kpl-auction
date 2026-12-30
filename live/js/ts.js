// MPEG transport stream writer for one H.264 or HEVC track and one AAC track. Each call returns a self-contained HLS segment. SPDX-License-Identifier: GPL-3.0-only
const VID = 0x100, AUD = 0x101, PMT = 0x1000, OFFSET = 126000;   // 1.4 s head start keeps the clock reference positive
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i << 24; for (let k = 0; k < 8; k++) c = c & 0x80000000 ? (c << 1) ^ 0x04C11DB7 : c << 1; t[i] = c >>> 0; } return b => { let c = 0xFFFFFFFF; for (const x of b) c = ((c << 8) ^ t[((c >>> 24) ^ x) & 255]) >>> 0; return c; }; })();
const SC = [0, 0, 0, 1], RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000];
const join = (parts, n) => { const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
export class TsMuxer {
  constructor({ rate = 48000, channels = 2 } = {}) { this.cc = {}; this.base = null; this.sr = RATES.indexOf(rate); this.ch = channels; this.pps = null; }
  /** avcC box: keeps the parameter sets so that every segment can start on its own. */
  config(c, hevc = false) { this.hevc = hevc; if (hevc) { const out = []; let i = 23; for (let a = c[22]; a--;) { i++; let n = c[i] << 8 | c[i + 1]; i += 2; while (n--) { const l = c[i] << 8 | c[i + 1]; out.push(c.slice(i + 2, i + 2 + l)); i += 2 + l; } } this.lenSize = (c[21] & 3) + 1; this.pps = out; return; } const out = []; let i = 6; for (let n = c[5] & 31; n--;) { const l = c[i] << 8 | c[i + 1]; out.push(c.slice(i + 2, i + 2 + l)); i += 2 + l; } for (let n = c[i++]; n--;) { const l = c[i] << 8 | c[i + 1]; out.push(c.slice(i + 2, i + 2 + l)); i += 2 + l; } this.lenSize = (c[4] & 3) + 1; this.pps = out; }
  ts90(us) { if (this.base == null) this.base = us; return Math.max(0, Math.round((us - this.base) * .09)) + OFFSET; }
  packets(out, pid, data, { pcr = null, key = false, unit = true } = {}) {
    let o = 0, first = true; while (o < data.length || first) {
      const p = new Uint8Array(188).fill(255); p[0] = 0x47; p[1] = (first && unit ? 0x40 : 0) | pid >> 8 & 31; p[2] = pid & 255; const cc = this.cc[pid] = ((this.cc[pid] ?? -1) + 1) & 15; let a = first && (pcr != null || key) ? (pcr != null ? 8 : 2) : 0; const room = 184 - a, left = data.length - o; if (left < room) a = 184 - left;
      p[3] = (a ? 0x30 : 0x10) | cc; if (a) { p[4] = a - 1; if (a > 1) { p[5] = 0; if (first && key) p[5] |= 0x40; if (first && pcr != null) { p[5] |= 0x10; const b = Math.floor(pcr); p[6] = b / 33554432 & 255; p[7] = b / 131072 & 255; p[8] = b / 512 & 255; p[9] = b / 2 & 255; p[10] = (b % 2) << 7 | 0x7E; p[11] = 0; } } }
      const n = 184 - a; p.set(data.subarray(o, o + n), 4 + a); o += n; first = false; out.push(p);
    }
  }
  table(out, pid, body) { const n = body.length + 4, s = [body[0], 0xB0 | (n - 3) >> 8, (n - 3) & 255, ...body.slice(3)], c = CRC(s); this.packets(out, pid, Uint8Array.from([0, ...s, c >>> 24, c >>> 16 & 255, c >>> 8 & 255, c & 255, ...new Array(Math.max(0, 183 - s.length - 4)).fill(255)])); }
  pes(id, t, body) { const n = body.length + 8, h = [0, 0, 1, id, ...(id === 0xE0 ? [0, 0] : [n >> 8, n & 255]), 0x80, 0x80, 5, 0x21 | Math.floor(t / 1073741824) << 1 & 14, t / 4194304 & 255, (t / 16384 & 254) | 1, t / 128 & 255, (t * 2 & 254) | 1]; const o = new Uint8Array(h.length + body.length); o.set(h); o.set(body, h.length); return o; }
  annexB(d, key) { const aud = this.hevc ? [0x46, 1, 0x50] : [9, 0xF0], parts = [SC, aud]; let n = 4 + aud.length; const add = u => { parts.push(SC, u); n += 4 + u.length; }; if (key) this.pps.forEach(add); for (let i = 0; i + this.lenSize <= d.length;) { let l = 0; for (let k = 0; k < this.lenSize; k++) l = l * 256 + d[i++]; const u = d.subarray(i, i + l); i += l; const t = this.hevc ? u[0] >> 1 & 63 : u[0] & 31, skip = this.hevc ? t === 35 || (key && t >= 32 && t <= 34) : t === 9 || (key && (t === 7 || t === 8)); if (l && !skip) add(u); } return join(parts, n); }
  adts(f) { const n = f.length + 7, o = new Uint8Array(n); o.set([0xFF, 0xF1, 1 << 6 | this.sr << 2 | this.ch >> 2, (this.ch & 3) << 6 | n >> 11, n >> 3 & 255, (n & 7) << 5 | 31, 0xFC]); o.set(f, 7); return o; }
  /** video: [{ d, key, us }], audio: [{ d, us }], both in time order. */
  segment(video, audio) {
    const out = []; this.table(out, 0, [0, 0, 0, 0, 1, 0xC1, 0, 0, 0, 1, 0xE0 | PMT >> 8, PMT & 255]); this.table(out, PMT, [2, 0, 0, 0, 1, 0xC1, 0, 0, 0xE0 | VID >> 8, VID & 255, 0xF0, 0, ...(this.hevc ? [0x24, 0xE0 | VID >> 8, VID & 255, 0xF0, 6, 5, 4, 0x48, 0x45, 0x56, 0x43] : [0x1B, 0xE0 | VID >> 8, VID & 255, 0xF0, 0]), 0x0F, 0xE0 | AUD >> 8, AUD & 255, 0xF0, 0]);
    if (this.base == null) this.base = Math.min(video[0]?.us ?? Infinity, audio[0]?.us ?? Infinity); let a = 0; const sound = until => { while (a < audio.length && audio[a].us < until) { const g = []; let n = 0; const us = audio[a].us; while (a < audio.length && g.length < 6 && audio[a].us < until) { const x = this.adts(audio[a++].d); g.push(x); n += x.length; } this.packets(out, AUD, this.pes(0xC0, this.ts90(us), join(g, n))); } };
    for (const f of video) { sound(f.us); const t = this.ts90(f.us); this.packets(out, VID, this.pes(0xE0, t, this.annexB(f.d, f.key)), { pcr: t - 63000, key: f.key }); } sound(Infinity); return join(out, out.length * 188);
  }
}
