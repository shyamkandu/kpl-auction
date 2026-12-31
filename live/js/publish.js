// Public scores. The control room signs each update; viewers accept only its signature. Results are also saved to GitHub when a token is set. SPDX-License-Identifier: GPL-3.0-only
import { Emitter, randomId, newSigner, signerId, signed } from './util.js'; import { GitHub } from './github.js';
const ROOT = 'live/data/';   // the only folder this app ever writes to in the repository
export const pubTopic = id => `kplive/1/pub/${id}`;
export class Publisher extends Emitter {
  constructor(bus, db, local) { super(); Object.assign(this, { bus, db, local, id: '', epoch: 1, by: randomId(6), born: Date.now(), last: null, gh: { state: 'off' }, ghAt: 0 }); this.ready = this.init(); this.timer = setInterval(() => this.beat(), 5000); bus.on('state', up => { if (up && !this.upAt) this.upAt = Date.now(); if (!up) this.upAt = 0; if (up) this.send(); }); if (bus.up) this.upAt = Date.now(); }
  async init() { let k = await this.db.get('signer'); if (!k) { k = await newSigner(); await this.db.set('signer', k); } this.key = k; this.epoch = await this.db.get('epoch', 1); this.id = await signerId(k); }
  /** near is what boards in this browser may see, for example a match that is not public yet. */
  set(state, near = state) { this.state = state; this.local?.postMessage({ t: 'pub', state: { ...near, t: Date.now() } }); clearTimeout(this.st); this.st = setTimeout(() => this.send(), 250); }
  /** Listens for a moment after connecting, so a control room that was replaced meanwhile hears it before it speaks. */
  async send() { await this.ready; if (!this.state) return; const w = this.upAt ? this.upAt + 1200 - Date.now() : 0; if (w > 0) { clearTimeout(this.hold); this.hold = setTimeout(() => this.send(), w); return; } this.sentAt = Date.now(); try { this.ok = this.bus.publish(pubTopic(this.id), await signed(this.key, { ...this.state, t: Date.now(), ep: this.epoch, by: this.by }), true); } catch { this.ok = false; } this.emit('state'); }
  /** Stops without removing anything: another control room goes on with the same signature. */
  stop() { clearTimeout(this.hold); clearTimeout(this.st); clearInterval(this.timer); this.state = null; }
  /** Removes the last public score from the relays. */
  clear() { clearTimeout(this.hold); clearTimeout(this.st); clearInterval(this.timer); this.state = null; if (this.id) this.bus.publish(pubTopic(this.id), new Uint8Array(0), true); }
  /** Repeat now and then, so a relay that forgot the last message gets it again. */
  beat() { if (this.state && Date.now() - (this.sentAt || 0) > (this.state.live ? 20000 : 240000)) this.send(); }
  /** One commit for the results file and any finished scorecards. Pages allows about ten builds an hour, so this runs at breaks and results only. */
  async toGitHub(cfg, cards = []) { await this.ready; if (!cfg?.token) { this.gh = { state: 'off' }; return false; } this.gh = { state: 'busy' }; this.emit('state'); try { const { live, ...rest } = this.state; const file = { format: 1, publisher: this.id, updatedAt: new Date().toISOString(), ...rest, live: live ? { code: live.code } : null }; await new GitHub(cfg).commit([{ path: ROOT + 'published.json', content: JSON.stringify(file) }, ...cards.map(s => ({ path: `${ROOT}m/${s.fixture || s.code}.json`, content: JSON.stringify(s) }))], live ? 'Update live results' : 'Update results'); this.gh = { state: 'ok', at: Date.now() }; } catch (e) { this.gh = { state: 'error', message: e.message }; } this.emit('state'); return this.gh.state === 'ok'; }
}
