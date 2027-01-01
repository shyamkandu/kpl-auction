// The page side of the 3D graphics. Pictures come from a thread of their own (3d/worker.js), so a slow graphics card can never hold up the stream: when a picture is late the last one stays,
// and when 3D is not possible at all the flat graphics play instead. SPDX-License-Identifier: GPL-3.0-only
import { store } from './ui.js'; import { logo, guarded } from './overlay.js'; import { under, over } from './3d/over.js';
const SIZES = [[1920, 1080], [1280, 720], [960, 540]], wait = ms => new Promise(r => setTimeout(r, ms)), lite = x => x && { id: x.id, short: x.short, name: x.name, color: x.color };
/** Only what the 3D thread needs: no player lists. */
export const slim = d => { if (d?.max) return d;   /* a chart is all numbers */ const o = {}; for (const [k, v] of Object.entries(d || {})) o[k] = k === 'teams' ? v.map(lite) : k === 'team' || k === 'opp' ? lite(v) : v; return o; };
class Stage extends EventTarget {
  constructor() { super(); this.state = 'off'; this.why = ''; this.made = new Set(); this.bad = new Set(); this.badges = new Map(); this.n = 0; this.calls = new Map(); this.ms = 0; this.size = SIZES[1]; this.lead = 33; this.todo = []; this.sent = new Set(); this.slots = new Map(); }
  get on() { return this.state === 'ready'; }
  set(s, why = '') { this.state = s; this.why = why; this.dispatchEvent(new Event('state')); }
  ask(k, m, tr = []) { return new Promise((ok, no) => { if (!this.w) return no(new Error('no 3D')); const id = ++this.n; this.calls.set(id, { ok, no }); this.w.postMessage({ id, k, m }, tr); }); }
  /** mode: auto measures the graphics card first, on takes 3D in any case, off never starts it. */
  start(mode = store.get('g3d', 'auto'), { force = false } = {}) { return this.starting ||= this.begin(mode, force).catch(e => { this.stop(); this.set('none', String(e?.message || e)); return false; }); }
  async begin(mode, force) {
    if (mode === 'off') { this.set('off'); return false; } if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') { this.set('none', 'browser'); return false; } if (mode !== 'on' && !force && (navigator.deviceMemory || 8) < 4) { this.set('none', 'slow'); return false; } this.set('loading'); this.w = new Worker(new URL('./3d/worker.js', import.meta.url), { type: 'module' }); this.w.onmessage = ({ data: { id, r, e, lost } }) => { if (lost) { this.stop(); this.set('none', 'lost'); if ((this.losses = (this.losses || 0) + 1) < 4) setTimeout(() => { if (this.state === 'none' && this.why === 'lost') this.start(); }, 4000); return; }   /* the graphics card was reset: flat graphics until it is back */ const c = this.calls.get(id); this.calls.delete(id); if (!c) return void r?.img?.close?.(); e ? c.no(new Error(e)) : c.ok(r); }; this.w.onerror = e => { e.preventDefault?.(); for (const c of this.calls.values()) c.no(new Error('3D stopped')); this.calls.clear(); if (this.state !== 'off') this.set('none', e.message || 'worker'); };
    const a = await this.ask('start', { base: new URL('..', import.meta.url).href, width: SIZES[1][0], height: SIZES[1][1], force: force || mode === 'on' }); this.card = a.name; if (!a.ok) { this.stop(); this.set('none', a.why); return false; }
    await this.logo('KPL'); const T = [{ id: 'KPL', short: 'KPL', name: 'KPL', color: '#1d4ed8' }, { id: '', short: 'A', name: 'A', color: '#c8432b' }]; await this.ask('setup', {}); const probe = { teams: T }; await this.ask('warm', { kind: 'versus', d: probe }); this.ms = await this.ask('speed', { kind: 'versus', d: probe, n: 2000 });
    if (mode !== 'on' && !force) { if (this.ms > 26) { await this.resize(2); this.ms = await this.ask('speed', { kind: 'versus', d: probe, n: 2000 }); if (this.ms > 30) { this.stop(); this.set('none', 'slow'); return false; } } else if (this.ms < 9) { await this.resize(0); const ms = await this.ask('speed', { kind: 'versus', d: probe, n: 2000 }); if (ms < 13) this.ms = ms; else await this.resize(1); } } this.set('ready'); this.pump(); return true;
  }
  async resize(i) { this.size = SIZES[i]; await this.ask('size', { width: SIZES[i][0], height: SIZES[i][1] }); }
  stop() { this.w?.terminate(); this.w = null; for (const c of this.calls.values()) c.no(new Error('stopped')); this.calls.clear(); for (const s of this.slots.values()) s.img?.close(); this.slots.clear(); this.made.clear(); this.bad.clear(); this.sent.clear(); this.badges.clear(); this.todo = []; this.starting = null; this.gk = ''; }
  async restart(mode) { this.stop(); this.set('off'); return this.start(mode); }
  /** Hands a team logo to the 3D thread. Waits a little for the picture to load. */
  async logo(id) { if (!id || this.sent.has(id)) return; for (let i = 0; i < 40; i++) { const l = logo(id); if (l) { if (this.sent.has(id) || !this.w) return; this.sent.add(id); const img = await createImageBitmap(l); await this.ask('logo', { id, img }, [img]); return; } await wait(100); } }
  key(kind, d) { const s = slim(d); return kind + JSON.stringify([s.teams?.map(x => x.id + x.color), s.team?.id, s.opp?.id, kind === 'moment' ? [s.k, s.word] : 0, kind === 'toss' ? [s.win, s.choice, s.caps] : 0, kind === 'potm' ? s.name : 0, kind === 'result' ? !!s.final : 0, kind === 'innings' ? !!s.target : 0, kind === 'shots' ? s.list : 0, s.max ? [s.max, s.overs, s.line, s.teams.map(x => [x.short, x.score])] : 0]); }
  /** Can this graphic be shown in 3D right now, without anything having to be built first? */
  can(kind, d) { return this.on && !!d && this.made.has(this.key(kind, d)); }
  /** It is not there yet, but it is being built. */
  soon(kind, d) { const k = this.key(kind, d); return this.on && !this.made.has(k) && !this.bad.has(k); }
  /** The ground of this match. Everything is built again when it changes. */
  async ground(o) { if (!this.on) return; const k = JSON.stringify([o.ground, o.boards?.map(b => [b.t, b.a, b.id]), o.ball]); if (k === this.gk) return; this.gk = k; this.made.clear(); this.bad.clear(); this.todo = this.todo.filter(x => x.force); if (this.w) await this.ask('setup', o); }
  /** Puts graphics on the list of things to build. The first in the list is built first. */
  plan(list) { for (const [kind, d] of list) if (d && !this.made.has(this.key(kind, d)) && !this.bad.has(this.key(kind, d)) && !this.todo.some(x => x.key === this.key(kind, d))) this.todo.push({ kind, d: slim(d), key: this.key(kind, d) }); this.pump(); }
  /** Something was asked for right now: it is built before everything else. */
  first([kind, d]) { const key = this.key(kind, d); if (this.made.has(key) || this.bad.has(key)) return; this.todo = [{ kind, d: slim(d), key, now: true }, ...this.todo.filter(x => x.key !== key)]; this.pump(); }
  async pump() { if (this.pumping || !this.on) return; this.pumping = true; try { while (this.todo.length && this.on) { if (this.asked && !this.todo[0].now) { await wait(120); continue; }   /* something is on the air: building waits */ const x = this.todo.shift(), ids = [...(x.d.teams || []), x.d.team, x.d.opp].map(t => t?.id).filter(Boolean); for (const id of ids) await this.logo(id); const ok = await this.ask('warm', { kind: x.kind, d: x.d }).catch(e => { console.warn('3D', x.kind, e.message); return false; }); if (this.on) this[ok ? 'made' : 'bad'].add(x.key); this.dispatchEvent(new Event('made')); } } catch { /* the flat graphics stay */ } this.pumping = false; }
  /** Asks for the picture at time n and returns the newest one that is there. Every graphic has its own place, so that two can run at once. */
  frame(kind, d, n, o) {
    if (!this.on) return null; const key = this.key(kind, d), now = performance.now(); this.asked = now; clearTimeout(this.quiet); this.quiet = setTimeout(() => { this.asked = 0; for (const [k, s] of this.slots) if (performance.now() - s.used > 1500) { s.img?.close(); this.slots.delete(k); } }, 1700);
    let s = this.slots.get(key); if (!s) this.slots.set(key, s = { img: null, at: 0, busy: false, last: -1e9 }); if (now - s.used > 1500 || n < s.last - 200) { s.img?.close(); s.img = null; } s.used = now; s.last = n;   /* played again from the start: no old picture */
    if (!s.busy) { s.busy = true; this.ask('frame', { kind, d: slim(d), n: n + Math.min(80, this.lead), o }).then(r => { this.lead += (Math.min(200, performance.now() - now) - this.lead) * .2; if (!r?.img) return; if (this.slots.get(key) !== s || s.last < n - 200) return r.img.close(); s.img?.close(); s.img = r.img; s.at = performance.now(); }, () => {}).finally(() => { s.busy = false; }); }
    return s.img && now - s.at < 1500 ? s.img : null;
  }
  under(...a) { under(...a); } over(...a) { over(...a); }
  /** Builds these graphics now and says whether all of them are there. For work that may take its time, such as the film. */
  async need(list, ms = 60000) { if (!this.on) return false; const end = Date.now() + ms; for (const x of list) { this.first(x); while (this.on && !this.can(...x) && Date.now() < end) await wait(50); if (!this.can(...x)) return false; } return true; }
  /** Draws a graphic with its words. false: nothing there yet, the caller shows something else. */
  draw(c, kind, d, n, o) { const img = this.frame(kind, d, n, o); if (!img) return false; if (guarded(c, () => { under(c, kind, d, n, o); c.drawImage(img, 0, 0, 1280, 720); over(c, kind, d, n, o); })) return true; const key = this.key(kind, d); this.made.delete(key); this.bad.add(key); return false; }
  /** One exact picture, for the film. The caller closes it. */
  async still(kind, d, n, o) { const r = await this.ask('frame', { kind, d: slim(d), n, o }); return r?.img || null; }
  /** The badge of a team as a small solid that can turn. angle in turns. */
  badge(c, team, x, y, s, angle = 0) { if (!this.on || !team) return false; const k = team.id + team.color + team.short, b = this.badges.get(k); if (!b) { this.badges.set(k, 'wait'); this.logo(team.id).then(() => this.ask('sprites', { team: lite(team), size: 220 })).then(r => { this.badges.set(k, r.list); this.dispatchEvent(new Event('made')); }, () => this.badges.delete(k)); return false; } if (b === 'wait') return false; /* both sides of a badge carry the picture, so writing is never seen from behind */ const a = angle - Math.round(angle * 2) / 2, i = (Math.round(a * b.length) + b.length) % b.length; c.drawImage(b[i], x - s * .06, y - s * .06, s * 1.12, s * 1.12); return true; }
}
/** One stage for each page. */
export const S3 = new Stage(); globalThis.kpl3 = S3;
/** Boards along the nets: the league, both teams, the sponsors. */
export const boardsOf = (snap, sponsors = []) => [{ t: 'KRISHNA NAGAR PREMIER LEAGUE' }, ...(snap?.teams || []).map(x => ({ t: x.name.toUpperCase(), a: x.color || '#1d4ed8', b: '#0a1030' })), ...sponsors.filter(s => s.name).slice(0, 4).map(s => ({ t: s.name.toUpperCase(), a: '#ffffff', b: '#dfe6ff', c: '#10142a' }))];
