// The control room's match server, running inside the browser tab: event log, who may score, join codes and message routing. SPDX-License-Identifier: GPL-3.0-only
import { Emitter, randomId, pairCode } from './util.js'; import { Channel } from './channel.js';
export const DIRECTOR = 'director'; const canScore = p => p.role === 'scorer' || p.role === DIRECTOR, blind = p => p.role === 'camera' || p.role === 'screen';   // blind: gets no ball log
const ROLES = ['camera', 'scorer', 'mic', 'standby', 'screen', 'gfx', 'replay'];
export class Hub extends Emitter {
  constructor(db, bus) { super(); Object.assign(this, { db, bus, match: null, events: [], ids: new Set(), tokens: {}, lease: { holder: DIRECTOR, n: 1 }, session: {}, peers: new Map(), ends: new Map(), q: Promise.resolve() }); this.timer = setInterval(() => this.sweep(), 3000); }
  /** Screens on this device use the hub through this object, exactly like a phone uses its link. */
  local() { const l = new Emitter(); l.up = true; l.path = 'direct'; l.send = m => { this.handle(DIRECTOR, structuredClone(m)); return true; }; this.peers.set(DIRECTOR, { id: DIRECTOR, role: DIRECTOR, name: 'Control room', send: m => queueMicrotask(() => l.emit('msg', m)) }); this.link = l; return l; }
  /** Joined phones stay connected when the organiser moves on to the next match. */
  async open(id) { const m = await this.db.match(id); if (!m) throw new Error('Match not found'); if (!this.loaded) { this.loaded = true; const T = await this.db.get('tokens', {}), n = Date.now(); for (const [k, v] of Object.entries(T)) if (v.dev ? n - (v.seen || n) > 60 * 864e5 : v.expires < n) delete T[k]; this.tokens = { ...T, ...this.tokens }; } const [events, lease, session] = await Promise.all([this.db.events(id), this.db.get('lease:' + id, { holder: DIRECTOR, n: 1 }), this.db.get('session:' + id, {})]); Object.assign(this, { match: m, events, lease, session }); this.ids = new Set(events.map(e => e.eventId)); for (const tid of Object.keys(this.tokens)) this.listen(tid); const s = [...this.peers.values()].find(p => p.role === 'scorer'); if (s && this.lease.holder === DIRECTOR && !this.lease.manual && !this.lease.auto) { this.lease = { holder: s.id, n: this.lease.n + 1, manual: false, auto: true }; this.db.set('lease:' + id, this.lease).catch(() => this.fault()); } for (const p of this.peers.values()) p.send({ ...this.state(p.id), keep: true }); }
  async create(m) { await this.db.putMatch(m); await this.open(m.id); }
  devices() { return [...this.peers.values()].map(p => ({ id: p.id, role: p.role, name: p.name })); }
  state(id) { const p = this.peers.get(id), cam = !!p && blind(p); return { t: 'state', now: Date.now(), id, role: p?.role, match: cam ? null : this.match, events: cam ? null : this.events, lease: this.lease, devices: this.devices(), session: id === DIRECTOR ? this.session : null, ...(this.turn && id !== DIRECTOR ? { turn: this.turn } : {}) }; }
  tell(id, m) { this.peers.get(id)?.send(m); }
  cast(m, except, scoring) { for (const p of this.peers.values()) if (p.id !== except && (!scoring || !blind(p))) p.send(m); }

  // ---- join codes ----
  async invite(role, label, minutes = 30) { if (!this.match) throw new Error('Open a match first'); if (!ROLES.includes(role)) throw new Error('Unknown role'); const tid = randomId(12), secret = randomId(32); this.tokens[tid] = { secret, role, label, expires: Date.now() + minutes * 60000 }; await this.saveTokens(); this.listen(tid); return { tid, secret, role }; }
  saveTokens() { this.emit('tokens'); return this.db.set('tokens', this.tokens); }
  listen(tid) { if (this.ends.has(tid)) return; const ch = new Channel(this.bus, tid, this.tokens[tid].secret, 'hub'), end = { ch, dev: null, alive: 0, hello: new Map() }; this.ends.set(tid, end); ch.on('raw', o => this.raw(tid, end, o)); ch.on('path', () => this.emit('path')); }
  raw(tid, end, { s, n, m, known }) {
    const T = this.tokens[tid]; if (!T) return; const ch = end.ch;
    if (m.t === 'hello') {
      if (typeof s !== 'string' || !(n > (end.hello.get(s) || 0))) return; end.hello.set(s, n); if (end.hello.size > 200) end.hello.delete(end.hello.keys().next().value);   // once per relay, and never again when somebody replays it
      const no = why => ch.send({ t: 'refused', why }, { relay: true, to: s }); if (typeof m.dev !== 'string' || !/^[\w-]{8,40}$/.test(m.dev)) return; if (T.dev && T.dev !== m.dev) return no('used'); if (!T.dev && T.expires < Date.now()) return no('expired');
      if (!T.dev && this.askFor(T.role) && !end.yes?.has(m.dev)) { if (end.nay?.has(m.dev)) return no('declined'); ch.send({ t: 'wait' }, { relay: true, to: s }); if (end.knock !== m.dev) { end.knock = m.dev; pairCode(T.secret, m.dev).then(code => this.emit('knock', { tid, dev: m.dev, role: T.role, name: String(m.name || T.label || '').slice(0, 40), code })); } return; }
      if (!T.dev) this.emit('joined', { role: T.role, name: String(m.name || T.label || '').slice(0, 40) }); if (!T.dev || Date.now() - (T.seen || 0) > 864e5) { T.dev = m.dev; T.seen = Date.now(); this.saveTokens().catch(() => this.fault()); } if (ch.peer !== s) { ch.pair(s); ch.me = randomId(9); } const name = String(m.name || T.label || '').slice(0, 40); end.dev = m.dev; end.alive = Date.now(); const fresh = this.peers.get(m.dev)?.session !== s;
      this.peers.set(m.dev, { id: m.dev, role: T.role, name, session: s, tid, ch, send: x => ch.send(x) }); if (T.role === 'scorer' && !this.lease.manual && this.lease.holder === DIRECTOR && !this.lease.auto) this.grant(m.dev, false);
      ch.send({ t: 'welcome', state: this.state(m.dev) }, { relay: true }); if (fresh) this.cast({ t: 'devices', devices: this.devices() }, m.dev); return;
    }
    if (!known) { if (Date.now() - (end.asked || 0) > 1500) { end.asked = Date.now(); ch.send({ t: 'who' }, { relay: true, to: s }); } return; } end.alive = Date.now(); if (m.t === 'ka') { ch.send({ t: 'ka' }); if (!this.peers.has(end.dev)) ch.send({ t: 'who' }); return; } this.handle(end.dev, m);
  }
  /** Roles that need a yes from the organiser. The standby laptop always does, because it can run the whole match. */
  askFor(role) { return role === 'standby'; }
  answer(tid, dev, yes) { const end = this.ends.get(tid), T = this.tokens[tid]; if (!end || !T || T.dev) return; (end[yes ? 'yes' : 'nay'] ||= new Set()).add(dev); if (yes) T.expires = Math.max(T.expires, Date.now() + 120000); }
  sweep() { for (const e of this.ends.values()) if (e.dev && this.peers.has(e.dev) && Date.now() - e.alive > 16000) { this.peers.delete(e.dev); this.cast({ t: 'devices', devices: this.devices() }); } }
  async remove(dev) { for (const [tid, t] of Object.entries(this.tokens)) if (t.dev === dev) { const e = this.ends.get(tid); e?.ch.send({ t: 'removed' }); e?.ch.send({ t: 'removed' }, { relay: true }); delete this.tokens[tid]; this.ends.delete(tid); setTimeout(() => e?.ch.close(), 800); } this.peers.delete(dev); await this.saveTokens(); if (this.lease.holder === dev) this.grant(DIRECTOR, true); this.cast({ t: 'devices', devices: this.devices() }); }

  // ---- routing ----
  grant(to, manual) { this.lease = { holder: to, n: this.lease.n + 1, manual: manual || !!this.lease.manual, auto: true }; if (this.match) this.db.set('lease:' + this.match.id, this.lease).catch(() => this.fault()); this.cast({ t: 'lease', lease: this.lease }, null, true); }
  fault() { this.tell(DIRECTOR, { t: 'fault', code: 'storage' }); }
  handle(from, m) {
    const p = this.peers.get(from); if (!p || !m || typeof m.t !== 'string') return; const dir = from === DIRECTOR;
    if (m.t === 'ev') { this.q = this.q.then(() => this.add(from, m.events)).catch(() => this.fault()); return; } if (m.t === 'late' && p.role === 'scorer') { this.q = this.q.then(() => this.late(from, m)).catch(() => this.fault()); return; } if (m.t === 'sync') return this.tell(from, this.state(from));
    if (m.t === 'askLease' && p.role === 'scorer') return this.tell(DIRECTOR, { t: 'askLease', from, name: p.name }); if (m.t === 'give' && from === this.lease.holder) { const q = this.peers.get(m.to); if (q && canScore(q)) this.grant(m.to, true); return; }
    if (dir) {
      if (m.t === 'lease') { const q = this.peers.get(m.to); if (q && canScore(q)) this.grant(m.to, true); } else if (m.t === 'match' && m.match?.id === this.match?.id) { this.match = m.match; this.db.putMatch(m.match).catch(() => this.fault()); this.cast({ t: 'match', match: m.match }, from, true); }
      else if (m.t === 'to') this.tell(m.to, m.m); else if (m.t === 'session') { this.session = m.session; this.db.set('session:' + this.match.id, m.session).catch(() => this.fault()); }
    } else if (m.t === 'to') this.tell(DIRECTOR, { t: 'from', from, m: m.m });
  }
  /** Only the phone that holds scoring may add balls. A resent ball is acknowledged and stored once. */
  async add(from, list) {
    if (!Array.isArray(list) || !this.match) return; const mid = this.match.id, ok = [], no = [], fresh = [];
    for (const e of list.slice(0, 500)) { if (!e || typeof e.eventId !== 'string' || e.eventId.length > 64 || (e.matchId && e.matchId !== mid)) continue;   /* a ball of another match stays on that phone */ if (this.ids.has(e.eventId)) { ok.push(e.eventId); continue; } if (from !== this.lease.holder || JSON.stringify(e).length > 4000) { no.push(e.eventId); continue; } fresh.push({ ...e, scorerDeviceId: from, createdAt: +e.createdAt || Date.now(), sequence: this.events.length + fresh.length + 1 }); this.ids.add(e.eventId); }
    if (fresh.length) { try { await this.db.addEvents(mid, this.events.length + 1, fresh); } catch (x) { fresh.forEach(e => this.ids.delete(e.eventId)); throw x; } if (this.match.id !== mid) return; this.events.push(...fresh); ok.push(...fresh.map(e => e.eventId)); }
    this.tell(from, { t: 'ack', ids: ok, rejected: no, events: fresh }); if (fresh.length) this.cast({ t: 'ev', events: fresh }, from, true);
  }
  /** Balls of an earlier match from the phone that scored it. They go to the end of that match's own log. Anybody else's are dropped. */
  async late(from, { mid, events }) {
    if (typeof mid !== 'string' || !Array.isArray(events) || mid === this.match?.id) return; const m = await this.db.match(mid), lease = m && await this.db.get('lease:' + mid, null); if (!m || lease?.holder !== from) return this.tell(from, { t: 'latedone', mid, n: 0, gone: !m });
    const have = await this.db.events(mid), ids = new Set(have.map(e => e.eventId)), add = []; for (const e of events.slice(0, 500)) { if (!e || typeof e.eventId !== 'string' || e.eventId.length > 64 || ids.has(e.eventId) || (e.matchId && e.matchId !== mid) || JSON.stringify(e).length > 4000) continue; ids.add(e.eventId); add.push({ ...e, scorerDeviceId: from, createdAt: +e.createdAt || Date.now(), sequence: have.length + add.length + 1 }); }
    if (mid === this.match?.id) return; if (add.length) await this.db.addEvents(mid, have.length + 1, add); if (mid === this.match?.id) await this.open(mid);   /* it was opened meanwhile */ this.tell(from, { t: 'latedone', mid, n: add.length }); if (add.length) this.emit('late', { match: m, n: add.length });
  }
  close() { clearInterval(this.timer); for (const e of this.ends.values()) e.ch.close(); }
}
