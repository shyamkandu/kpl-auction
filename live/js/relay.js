// Message bus over several independent public relays at once. One working relay is enough. SPDX-License-Identifier: GPL-3.0-only
import { Emitter } from './util.js'; import { Mqtt } from './mqtt.js';
export class Bus extends Emitter {
  constructor(urls) { super(); this.subs = new Map(); this.nodes = urls.map(url => new Mqtt(url, { onmessage: (t, b, r) => this.subs.get(t)?.forEach(f => f(b, r)), onstate: () => this.emit('state', this.up) })); }
  get up() { return this.nodes.some(n => n.up); } get count() { return this.nodes.filter(n => n.up).length; }
  subscribe(topic, f) { if (!this.subs.has(topic)) { this.subs.set(topic, new Set()); this.nodes.forEach(n => n.subscribe(topic)); } this.subs.get(topic).add(f); return () => { const s = this.subs.get(topic); if (!s) return; s.delete(f); if (!s.size) { this.subs.delete(topic); this.nodes.forEach(n => n.unsubscribe(topic)); } }; }
  publish(topic, bytes, retain = false) { let ok = false; for (const n of this.nodes) ok = n.publish(topic, bytes, retain) || ok; return ok; }
  close() { this.nodes.forEach(n => n.close()); }
}
