// SPDX-License-Identifier: GPL-3.0-only
// One screen's view of the match: the control room's event log plus balls that are still waiting to be delivered.
import { fold, uuid, undoEvent, resolve } from './engine.js';
import { store } from './ui.js';

export class ScoreSession extends EventTarget {
  constructor(link) { super(); this.link = link; this.match = null; this.server = []; this.pending = []; this.lease = {}; this.me = null; this.devices = []; this.clock = 0; this.S = null;
    link.on('msg', m => this.receive(m)); link.on('up', up => { if (up) this.flush(); this.changed('link'); }); setInterval(() => (this.pending.length || this.old.length) && this.flush(), 4000); }   // sends again until acknowledged
  on(type, f) { this.addEventListener(type, e => f(e.detail)); return this; }
  emit(type, d) { this.dispatchEvent(new CustomEvent(type, { detail: d })); }
  changed(why, fresh) { if (this.match) this.S = fold(this.match, this.events); this.emit('change', { why, fresh }); }
  get events() { return this.pending.length ? this.server.concat(this.pending) : this.server; }
  get canScore() { return !!this.match && !!this.me && (this.lease.holder === this.me); }

  /** Restore the last known match so that scoring continues with no connection. */
  restore(matchId) { const c = store.get('match.' + matchId); if (!c) return false; Object.assign(this, { match: c.match, server: c.events, lease: c.lease, me: c.me, pending: store.get('pending.' + matchId, []) }); this.changed('restore'); return true; }
  save() { if (this.me === 'director' || !this.match) return; store.set('match.' + this.match.id, { match: this.match, events: this.server, lease: this.lease, me: this.me }); store.set('last', this.match.id); }
  savePending() { if (this.match) store.set('pending.' + this.match.id, this.pending.length ? this.pending : null); }

  receive(m) {
    if (m.t === 'state') {
      const switched = !this.match || !m.match || this.match.id !== m.match.id, before = this.server, L = m.events || [];
      /* A control room that took over may be a ball or two behind. The scorer's phone sends what is missing. */ const lost = !switched && m.lease?.holder === m.id && before.length > L.length && L.every((e, i) => e.eventId === before[i].eventId) ? before.slice(L.length).map(({ sequence, scorerDeviceId, ...e }) => (void sequence, void scorerDeviceId, e)) : [];
      this.clock = (m.now || Date.now()) - Date.now();
      Object.assign(this, { me: m.id, match: m.match, server: m.events || [], lease: m.lease, devices: m.devices || [], session: m.session });
      if (switched) this.pending = m.match ? store.get('pending.' + m.match.id, []) : [];
      const have = new Set(this.server.map(e => e.eventId)); if (lost.length) this.pending = [...lost, ...this.pending.filter(e => !lost.some(x => x.eventId === e.eventId))]; this.pending = this.pending.filter(e => !have.has(e.eventId));
      this.savePending(); this.save(); this.changed('state'); this.flush();
    } else if (m.t === 'fault') this.emit('fault');
    else if (m.t === 'ev') { this.merge(m.events); this.save(); this.changed('events', m.events); }
    else if (m.t === 'ack') {
      this.merge(m.events); const done = new Set([...m.ids, ...m.rejected]); this.pending = this.pending.filter(e => !done.has(e.eventId)); this.savePending(); this.save();
      if (m.rejected.length) this.emit('rejected', m.rejected.length); this.changed('ack', []);
    } else if (m.t === 'latedone') { store.set('pending.' + m.mid, null); this.emit('late', m); this.changed('late');
    } else if (m.t === 'lease') { this.lease = m.lease; this.save(); this.changed('lease'); }
    else if (m.t === 'match') { this.match = m.match; this.save(); this.changed('match'); }
    else if (m.t === 'devices') { this.devices = m.devices; this.changed('devices'); }
    else this.emit('msg', m);
  }
  merge(list) { const have = new Set(this.server.map(e => e.eventId)); for (const e of list) if (!have.has(e.eventId)) this.server.push(e); }
  flush() { if (this.pending.length && this.link.up) this.link.send({ t: 'ev', events: this.pending }); this.flushOld(); }
  /** Balls of an earlier match that never left this phone, for example because it was offline when the control room moved on. */
  get old() { if (this.me === 'director') return []; const now = this.match?.id, out = []; for (const k of store.keys('pending.')) { const id = k.slice(8), l = store.get(k, []); if (id !== now && Array.isArray(l) && l.length) out.push([id, l]); } return out; }
  flushOld() { if (this.link.up) for (const [mid, events] of this.old) this.link.send({ t: 'late', mid, events }); }

  /** Record one or more events. They show at once, are saved on this phone, and go to the Director when it is reachable. */
  add(...list) {
    if (!this.canScore) { this.emit('denied'); return false; }
    const now = Date.now() + this.clock; const ran = this.began && now - this.began < 90000 ? this.began : 0, made = list.map(e => ({ eventId: uuid(), matchId: this.match.id, createdAt: now, ...(e.type === 'ball' && ran && !e.replacesEventId ? { startedAt: ran } : {}), ...e })); if (made.some(e => e.type === 'ball')) this.began = 0;
    this.pending.push(...made); this.savePending(); if (this.link.up) this.link.send({ t: 'ev', events: made }); this.changed('events', made); return true;
  }
  /** Try events without recording them. Returns the new problems they would cause. */
  preview(...list) { const before = this.S.issues.length; const s = fold(this.match, this.events.concat(list.map((e, i) => ({ eventId: 'try' + i, ...e })))); return { S: s, issues: s.issues.slice(before), more: s.issues.length - before }; }
  /** The bowler starts to run. The control room clears the picture, and the next ball remembers when it began. */
  coming() { if (!this.canScore) return false; this.began = Date.now() + this.clock; this.emit('coming'); if (this.me !== 'director') this.link.send({ t: 'to', m: { k: 'coming' } }); return true; }
  undo() { const e = undoEvent(this.events); return e ? this.add(e) : false; }
  effective() { return resolve(this.events); }
  player(id) { for (const t of this.match.teams) { const p = t.players.find(x => x.id === id); if (p) return p.name; } return ''; }
}
