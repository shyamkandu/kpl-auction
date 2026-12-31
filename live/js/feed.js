// What viewers and the projector board show: auction data, saved results, and the live signed score. SPDX-License-Identifier: GPL-3.0-only
import { Emitter, verified } from './util.js'; import { loadLeague } from './kpl.js'; import { leagueState } from './league.js'; import { Bus } from './relay.js'; import { pubTopic } from './publish.js';
export async function loadConfig() { const d = { relays: [], auctionData: '', publisher: '', stun: [], googleClientId: '' }; try { const r = await fetch('data/config.json', { cache: 'no-cache' }); if (r.ok) return { ...d, ...await r.json() }; } catch { /* offline */ } return d; }
const getJson = async u => { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? r.json() : null; };
export class Feed extends Emitter {
  constructor({ key = '', follow = '' } = {}) { super(); Object.assign(this, { key, follow, L: null, saved: {}, pub: null, live: null, t: 0, own: {}, stats: [], online: true, via: '' }); }
  async start() {
    this.cfg = await loadConfig(); const l = globalThis.BroadcastChannel ? new BroadcastChannel('kplive') : null; if (l) { l.onmessage = e => { if (e.data?.t === 'pub') { this.localAt = Date.now(); this.take(e.data.state, 'local'); } }; l.postMessage({ t: 'ask' }); this.bc = l; }
    await this.refresh(); const official = this.cfg.publisher || this.saved.publisher || ''; this.id = this.cfg.publisher || this.key || official || this.follow; this.unofficial = !!official && this.id !== official;   /* a link can show another control room, but it is labelled and not remembered */ if (this.id && this.cfg.relays.length) { this.bus = new Bus(this.cfg.relays); this.bus.subscribe(pubTopic(this.id), b => verified(b, this.id).then(o => this.take(o, 'relay')).catch(() => { this.refused = (this.refused || 0) + 1; })); this.bus.on('state', () => this.emit('change')); }
    this.timer = setInterval(() => this.refresh(), 60000); return this;
  }
  async refresh() { try { const [L, s] = await Promise.all([loadLeague(this.cfg.auctionData), getJson('data/published.json').catch(() => null)]); this.L = L; if (s?.format === 1) this.saved = s; this.online = true; } catch { this.online = false; if (!this.L) this.fail = true; } this.merge(); }
  /** Newer beats older. A replayed old message is ignored. */
  take(o, via) { if (!o || !(o.t > this.t) || o.t > Date.now() + 3600e3) return; if (via === 'relay' && this.localAt && Date.now() - this.localAt < 60000) return; this.t = o.t; this.pub = o; this.live = o.live || null; this.via = via; this.at = Date.now(); this.merge(); }
  merge() { if (!this.L) return this.emit('change'); const newer = this.pub && this.pub.t > Date.parse(this.saved.updatedAt || 0); const src = newer ? this.pub : this.saved; this.own = { ...(this.saved.results || {}), ...(newer ? src.results || {} : {}) }; if (newer && src.removed) for (const k of src.removed) delete this.own[k]; this.stats = src.stats || []; this.st = leagueState(this.L, this.own, src.draw || []); this.emit('change'); }
  /** A live match is shown as live only while updates keep coming. */
  get fresh() { return !!this.live && this.at && Date.now() - this.at < 90000; }
  async card(no) { if (this.live && (this.live.fixture === no || this.live.code === no)) return this.live; return getJson(`data/m/${encodeURIComponent(no)}.json`).catch(() => null); }
  stop() { clearInterval(this.timer); this.bus?.close(); this.bc?.close(); }
}
