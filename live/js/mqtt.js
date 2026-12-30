// Minimal MQTT 3.1.1 client over secure WebSocket: connect, subscribe, publish (QoS 0) and keep-alive. SPDX-License-Identifier: GPL-3.0-only
import { utf8, text } from './util.js';
const str = s => { const b = utf8(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, ...parts) { const n = parts.reduce((a, p) => a + p.length, 0), len = []; let x = n; do { let b = x % 128; x = x >> 7; if (x) b |= 128; len.push(b); } while (x); const out = new Uint8Array(1 + len.length + n); out[0] = type; out.set(len, 1); let o = 1 + len.length; for (const p of parts) { out.set(p, o); o += p.length; } return out; }
export class Mqtt {
  constructor(url, { onmessage, onstate, keepAlive = 30 }) { Object.assign(this, { url, onmessage, onstate, keepAlive, up: false, tries: 0, topics: new Set(), pid: 0, closed: false }); this.open(); }
  open() {
    if (this.closed) return; let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return this.again(); } ws.binaryType = 'arraybuffer'; let buf = new Uint8Array(0);
    const giveUp = setTimeout(() => ws.close(), 10000); const lost = () => { clearTimeout(giveUp); if (ws !== this.ws) return; this.ws = null; clearInterval(this.ping); this.state(false); this.again(); }; this.lost = lost;
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, this.keepAlive >> 8, this.keepAlive & 255, ...str('kpl' + Math.random().toString(36).slice(2, 14))]));
    ws.onmessage = e => {
      const d = new Uint8Array(e.data); if (buf.length) { const j = new Uint8Array(buf.length + d.length); j.set(buf); j.set(d, buf.length); buf = j; } else buf = d;
      for (;;) { if (buf.length < 2) return; let n = 0, m = 1, i = 1, b; do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) * m; m *= 128; if (m > 128 ** 4) return ws.close(); } while (b & 128); if (n > 2e6) return ws.close(); if (buf.length < i + n) return; const type = buf[0] >> 4, flags = buf[0] & 15, p = buf.subarray(i, i + n); buf = buf.subarray(i + n); this.beat = Date.now();
        if (type === 2) { if (p[1]) return ws.close(); clearTimeout(giveUp); this.tries = 0; this.state(true); if (this.topics.size) this.sub([...this.topics]); clearInterval(this.ping); this.ping = setInterval(() => { if (Date.now() - this.beat > this.keepAlive * 1500) return lost(), ws.close(); ws.readyState === 1 && ws.send(packet(0xC0)); }, this.keepAlive * 500); }
        else if (type === 3) { const l = p[0] << 8 | p[1], topic = text(p.subarray(2, 2 + l)); let o = 2 + l; if (flags & 6) o += 2; this.onmessage?.(topic, p.slice(o), !!(flags & 1)); } }
    };
    ws.onclose = lost; ws.onerror = () => {};
  }
  state(up) { if (up !== this.up) { this.up = up; this.onstate?.(up); } }
  again() { if (this.closed) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), Math.min(20000, 700 * 2 ** Math.min(this.tries++, 5)) * (.7 + Math.random() * .6)); }
  sub(list) { if (this.up) this.ws.send(packet(0x82, [++this.pid >> 8 & 255, this.pid & 255 || 1], ...list.map(t => [...str(t), 0]))); }
  subscribe(t) { if (this.topics.has(t)) return; this.topics.add(t); this.sub([t]); }
  unsubscribe(t) { if (!this.topics.delete(t) || !this.up) return; this.ws.send(packet(0xA2, [++this.pid >> 8 & 255, this.pid & 255 || 1], str(t))); }
  publish(t, bytes, retain) { if (!this.up || this.ws.readyState !== 1) return false; this.ws.send(packet(0x30 | (retain ? 1 : 0), str(t), bytes)); return true; }
  close() { this.closed = true; clearTimeout(this.rt); clearInterval(this.ping); const w = this.ws; this.ws = null; w?.close(); this.state(false); }
}
