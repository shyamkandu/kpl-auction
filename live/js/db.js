// Durable storage in this browser. The ball log is written to disk before it is acknowledged. SPDX-License-Identifier: GPL-3.0-only
// This site shares its origin with the auction app, so every name starts with "kplive" and nothing else is ever touched.
import { NS as NAME } from './mode.js';
const P = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); let dbp;
const conn = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('matches', { keyPath: 'id' }); d.createObjectStore('events', { keyPath: ['mid', 'seq'] }); d.createObjectStore('kv'); }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => { dbp = null; no(r.error); }; r.onblocked = () => no(new Error('Storage is busy in another tab')); });
async function tx(store, mode, f) { const d = await conn(); return new Promise((ok, no) => { const t = d.transaction(store, mode, mode === 'readwrite' ? { durability: 'strict' } : undefined); let out; Promise.resolve(f(t.objectStore(store), t)).then(v => { out = v; }, no); t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('Storage failed')); }); }
export const db = {
  match: id => tx('matches', 'readonly', s => P(s.get(id))), matches: () => tx('matches', 'readonly', s => P(s.getAll())), putMatch: m => tx('matches', 'readwrite', s => { s.put(m); }),
  events: mid => tx('events', 'readonly', s => P(s.getAll(IDBKeyRange.bound([mid, 0], [mid, Infinity])))).then(l => l.map(x => x.e)),
  addEvents: (mid, from, list) => tx('events', 'readwrite', s => { list.forEach((e, i) => s.add({ mid, seq: from + i, e })); }),
  async deleteMatch(id) { await tx('events', 'readwrite', s => { s.delete(IDBKeyRange.bound([id, 0], [id, Infinity])); }); await tx('matches', 'readwrite', s => { s.delete(id); }); for (const k of ['lease', 'session']) await db.del(`${k}:${id}`); },
  get: (k, d) => tx('kv', 'readonly', s => P(s.get(k))).then(v => v === undefined ? d : v), set: (k, v) => tx('kv', 'readwrite', s => { s.put(v, k); }), del: k => tx('kv', 'readwrite', s => { s.delete(k); }),
  /** Whole-database backup. Keys and tokens are left out unless asked for. */
  async backup(secrets) { const ms = await db.matches(), events = {}; for (const m of ms) events[m.id] = await db.events(m.id); const kv = {}; for (const k of ['draw', 'own', ...(secrets ? ['signer'] : [])]) { const v = await db.get(k); if (v !== undefined) kv[k] = v; } return { app: 'kpl-live', format: 1, at: new Date().toISOString(), matches: ms, events, kv }; },
  async restore(b) { if (b?.app !== 'kpl-live' || b.format !== 1 || !Array.isArray(b.matches)) throw new Error('This is not a KPL Live backup file'); if (b.matches.some(m => !/^[\w-]{6,64}$/.test(m?.id) || m.teams?.length !== 2 || !Array.isArray(b.events?.[m.id] || []))) throw new Error('The backup file is damaged'); for (const m of b.matches) { await db.deleteMatch(m.id); await db.putMatch(m); const ev = b.events?.[m.id] || []; if (ev.length) await db.addEvents(m.id, 1, ev); } for (const k of ['draw', 'own', 'signer']) if (b.kv?.[k] !== undefined) await db.set(k, b.kv[k]); return b.matches.length; },
  async wipe() { const d = await conn(); d.close(); dbp = null; await P(indexedDB.deleteDatabase(NAME)); },
};
