// Encrypted link between the control room and one phone. Uses the direct phone-to-phone channel when it is open, otherwise the relays.
// Every message is AES-256-GCM, bound to both sessions and numbered, so copies and replays from a relay are ignored. SPDX-License-Identifier: GPL-3.0-only
import { Emitter, deriveKeys, seal, open, randomId } from './util.js';
const topic = (id, d) => `kplive/1/${id}/${d}`; const MAX_DC = 180000;
export class Channel extends Emitter {
  constructor(bus, id, secret, side) { super(); Object.assign(this, { bus, id, side, me: randomId(9), peer: null, n: 0, seen: new Set(), dc: null, chain: Promise.resolve(), rx: Promise.resolve() }); this.ready = deriveKeys(secret, id).then(k => { this.out = side === 'hub' ? k.down : k.up; this.in = side === 'hub' ? k.up : k.down; this.off = bus.subscribe(topic(id, side === 'hub' ? 'u' : 'd'), b => this.receive(b, 'relay')); }); }
  get path() { return this.dc?.readyState === 'open' ? 'direct' : this.bus.up ? 'relay' : 'off'; }
  /** relay: true forces the relays, used while the two sides are still finding each other. */
  send(m, { relay = false, to = this.peer } = {}) {
    const body = { s: this.me, p: to, n: ++this.n, m }; this.chain = this.chain.then(async () => { await this.ready; if (this.closed) return; const b = await seal(this.out, body); if (!relay && this.dc?.readyState === 'open' && b.length < MAX_DC && this.dc.bufferedAmount < 4e6) { try { this.dc.send(b); return; } catch { /* use the relays */ } } this.bus.publish(topic(this.id, this.side === 'hub' ? 'd' : 'u'), b); }).catch(() => {}); return this.path !== 'off';
  }
  receive(b, via) {
    this.rx = this.rx.then(async () => { await this.ready; if (this.closed) return; let o; try { o = await open(this.in, b instanceof Uint8Array ? b : new Uint8Array(b)); } catch { return; } if (!o || typeof o.s !== 'string' || !o.m) return;
      const known = o.s === this.peer && o.p === this.me; if (known) { if (this.seen.has(o.n)) return; this.seen.add(o.n); if (this.seen.size > 600) this.seen.delete(this.seen.values().next().value); } this.emit('raw', { ...o, known, via }); }).catch(e => console.warn('channel', e.message));
  }
  pair(peer) { this.peer = peer; this.seen.clear(); }
  attach(dc) { dc.binaryType = 'arraybuffer'; const up = () => { this.dc = dc; this.emit('path', this.path); }; dc.onopen = up; if (dc.readyState === 'open') up(); dc.onmessage = e => this.receive(e.data, 'direct'); dc.onclose = () => { if (this.dc === dc) { this.dc = null; this.emit('path', this.path); } }; }
  close() { this.closed = true; this.off?.(); this.dc = null; }
}

/** Phone side: finds the control room, keeps the link alive, and looks like one steady connection to the screens above it. */
export class DeviceLink extends Emitter {
  constructor(bus, join, name) { super(); this.join = join; this.name = name; this.up = false; this.ch = new Channel(bus, join.tid, join.secret, 'dev'); this.ch.on('raw', o => this.raw(o)); this.ch.on('path', p => this.emit('path', p)); this.alive = 0; this.timer = setInterval(() => this.tick(), 1000); this.count = 0; this.off = () => {}; bus.on('state', () => { if (!this.up && !this.closed) this.hello(); }); this.ch.ready.then(() => this.hello()); }
  hello() { if (!this.closed) this.ch.send({ t: 'hello', dev: this.join.dev, name: this.name }, { relay: true, to: null }); }
  tick() { this.count++; if (this.up) { if (Date.now() - this.alive > 13000) { this.ch.dc = null; this.state(false); this.hello(); } else if (this.count % 4 === 0) this.ch.send({ t: 'ka' }); } else if (this.count % 3 === 0) this.hello(); }
  state(up) { if (up !== this.up) { this.up = up; this.emit('up', up); } }
  raw({ s, p, m, known }) {
    if (m.t === 'welcome' && p === this.ch.me) { this.alive = Date.now(); if (this.ch.peer !== s) this.ch.pair(s); this.state(true); this.emit('msg', m.state); return; }
    if (m.t === 'wait' && p === this.ch.me) { this.emit('wait'); return; } if (m.t === 'refused' && p === this.ch.me) { this.close(); this.emit('refused', m.why); return; } if (m.t === 'who') { if (this.up) { this.state(false); } this.hello(); return; }
    if (!known) return; this.alive = Date.now(); if (m.t === 'ka') return; if (m.t === 'removed') { this.close(); this.emit('refused', 'removed'); return; } this.emit('msg', m);
  }
  send(m) { if (!this.up) return false; this.ch.send(m); return true; } get path() { return this.up ? this.ch.path : 'off'; }
  close() { if (this.closed) return; this.closed = true; clearInterval(this.timer); this.state(false); setTimeout(() => this.ch.close(), 300); }
}
