// Everything the control room runs behind its screens: match server, cameras, tally, graphics, stream and public scores. SPDX-License-Identifier: GPL-3.0-only
import { Emitter, randomId } from './util.js'; import { db } from './db.js'; import { Bus } from './relay.js'; import { Hub, DIRECTOR } from './hub.js'; import { ScoreSession } from './session.js'; import { Publisher } from './publish.js';
import { Compositor, bitrate } from './compositor.js'; import { CameraReceiver, openCamera, net } from './rtc.js'; import { HlsSink, ingestUrl } from './hls.js'; import * as yt from './youtube.js';
import { fold, snapshot } from './engine.js'; import { loadLeague, buildMatch } from './kpl.js'; import { leagueState, playerStats, toResult, fixtureByNo } from './league.js'; import { loadConfig } from './feed.js'; import { t } from './i18n.js'; import { store, toast, device } from './ui.js'; import { Recorder } from './recorder.js'; import { overs } from './cards.js';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; const code = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => ABC[b % ABC.length]).join('');

export class Production extends Emitter {
  constructor() { super(); this.cams = new Map(); this.voices = new Map(); this.rx = new Map(); this.status = {}; this.yt = {}; this.cards = new Map(); this.draw = []; this.saved = {}; }
  async start() {
    this.cfg = await loadConfig(); net.ice = this.cfg.stun || []; const relays = store.get('relays') || this.cfg.relays; this.bus = new Bus(relays); this.bus.on('state', () => this.emit('net')); this.hub = new Hub(db, this.bus); this.link = this.hub.local(); this.ses = new ScoreSession(this.link); this.ses.on('change', d => this.scoreChanged(d)).on('msg', m => this.message(m)).on('fault', () => this.emit('fault')); this.hub.on('path', () => this.emit('cams'));
    this.bc = globalThis.BroadcastChannel ? new BroadcastChannel('kplive') : null; if (this.bc) this.bc.onmessage = e => { if (e.data?.t === 'ask') this.publish(); }; this.pub = new Publisher(this.bus, db, this.bc); this.pub.on('state', () => this.emit('net')); this.draw = await db.get('draw', []);
    await this.loadLeague(); await this.loadCards(); setInterval(() => this.poll(), 5000); this.poll(); return this;
  }
  async loadLeague() { this.L = await loadLeague(this.cfg.auctionData); try { const r = await fetch('data/published.json', { cache: 'no-cache' }); if (r.ok) this.saved = await r.json(); } catch { /* offline */ } this.recount(); }
  /** Finished and running matches on this device. Scores are always rebuilt from the ball log, never stored on their own. */
  async loadCards() { for (const m of await db.matches()) if (!this.cards.has(m.id)) this.cards.set(m.id, snapshot(m, fold(m, await db.events(m.id)))); this.recount(); }
  recount() {
    if (!this.L) return; const own = { ...(this.saved.results || {}) }, best = {}; for (const s of this.cards.values()) if (s.fixture) { const r = toResult(s); if (r) { if (!best[s.fixture] || best[s.fixture].updatedAt < s.updatedAt) best[s.fixture] = s; } } for (const [no, s] of Object.entries(best)) own[no] = toResult(s); this.res = own; this.st = leagueState(this.L, own, this.draw); this.best = best; const here = Object.values(best); this.stats = here.length ? playerStats(here) : this.saved.stats || []; this.emit('league');
  }
  get match() { return this.ses?.match; } get session() { return this.ses?.session || {}; } get live() { return !!this.comp?.encoding && !!this.session.live; } get onAir() { return this.live && this.comp.sink; }
  saveSession(s) { this.ses.session = { ...this.session, ...s }; this.link.send({ t: 'session', session: this.ses.session }); this.emit('stream'); }
  saveMatch(m) { this.ses.match = m; this.link.send({ t: 'match', match: m }); this.ses.changed('match'); }
  async openMatch(id) { if (this.match?.id === id) return; if (this.live) throw new Error(t('End the stream before you open another match')); await this.hub.open(id); await this.settled(id); store.set('open', id); }
  async createMatch(m) { if (this.live) throw new Error(t('End the stream before you open another match')); m = { ...m, id: randomId(12), code: code(), createdAt: Date.now() }; await this.hub.create(m); await this.settled(m.id); store.set('open', m.id); return m; }
  settled(id) { return new Promise(ok => { const f = () => { if (this.match?.id === id) { this.ses.removeEventListener('change', f); ok(); } }; this.ses.addEventListener('change', f); f(); }); }
  fromFixture(no, ids, extra) { const fx = fixtureByNo(this.L, this.st, no); return this.createMatch(buildMatch(this.L, fx, ids, extra)); }
  async deleteMatch(id) { if (this.match?.id === id) { if (this.live) throw new Error(t('End the stream first')); this.hub.match = null; this.ses.match = null; this.ses.S = null; this.snap = null; store.set('open', null); } await db.deleteMatch(id); this.cards.delete(id); this.recount(); this.publish(); }
  async setDraw(ids) { this.draw = ids; await db.set('draw', ids); this.recount(); this.publish(); }

  // ---- score to graphics and to the public ----
  scoreChanged({ why, fresh }) {
    if (!this.match) return; const s = this.session, was = this.snap; this.snap = snapshot(this.match, this.ses.S, { videoId: s.videoId, streamStart: s.startedAt }); this.cards.set(this.match.id, this.snap); this.comp?.setSnapshot(this.snap);
    this.feedComp(); if (this.comp && why === 'events' && fresh) { this.autoStrap(was, fresh); for (const e of fresh) { if (e.type === 'void') this.comp.cancelBanner(e.replacesEventId); else if (!e.replacesEventId) for (const g of this.ses.S.highlights.filter(x => x.eventId === e.eventId)) this.comp.banner(g); } }
    if (why === 'devices' || why === 'state') this.syncCams(); const before = was?.id === this.snap.id ? was.status : null; if (before && before !== this.snap.status) { this.recount(); if (['completed', 'break'].includes(this.snap.status)) this.saveOnline(); } this.publish(); this.emit('score');
  }
  feedComp() { if (!this.comp || !this.L) return; const nm = id => id ? this.L.teams.find(x => x.id === id)?.name || id : '?', all = [...this.st.fixtures, ...this.st.playoffs.rows]; this.comp.league = { L: this.L, st: this.st, next: all.filter(f => !f.result && f.no !== this.match?.fixture).slice(0, 6).map(f => [f.stage ? f.stage : '#' + f.no, `${nm(f.t1)}  v  ${nm(f.t2)}`]) }; }
  /** Lower thirds that a TV crew would put up on its own: new batter, new bowler, end of over. */
  autoStrap(was, fresh) {
    if (store.get('straps', true) === false || !was) return; const a = was.innings.at(-1), I = this.snap.innings.at(-1); if (!I || I.closed) return; const P = id => this.ses.player(id), e = fresh.at(-1); if (!e || e.type === 'void' || e.replacesEventId) return; const same = a && a.no === I.no, big = this.comp.banners.length;
    const runs = id => { let n = 0, b = 0, hi = 0; if (!this.match.fixture) return ''; const s = (this.stats || []).find(x => x.id === id); if (s) { n = s.runs; b = s.balls; hi = s.hs; } return n ? t('{n} runs this season, best {h}', { n, h: hi }) : ''; void b; };
    if (e.type === 'batter') return this.comp.strap({ title: P(e.playerId), sub: runs(e.playerId) || t('New batter'), team: I.batting, right: '' }); if (e.type === 'bowler') { const b = I.bowl.find(x => x.id === e.playerId); return this.comp.strap({ title: P(e.playerId), sub: t('Bowling'), team: 1 - I.batting, right: b?.balls ? `${b.wickets}-${b.runs}` : '' }); }
    if (same && I.overLog.length && I.legal > a.legal && I.legal % this.snap.rules.ballsPerOver === 0 && !big) { const o = I.overLog.filter(x => x.balls.length).at(-1); if (o) this.comp.strap({ title: t('End of over {n}', { n: overs(this.snap, I.legal).split('.')[0] }), sub: o.balls.map(x => x === '0' ? '•' : x).join('  '), team: I.batting, right: t('{n} runs', { n: o.runs }) }); }
  }
  publicState() { const live = this.snap && this.match && (this.snap.innings.length || this.live) && !(this.snap.status === 'completed' && Date.now() - this.snap.updatedAt > 30 * 60000) ? this.snap : null; return { live, results: this.res || {}, stats: this.stats || [], draw: this.draw }; }
  publish() { if (this.pub && this.L) this.pub.set(this.publicState()); }
  async saveOnline() { const cfg = store.get('github'); if (!cfg?.token) return; this.pub.state = this.publicState(); const cards = Object.values(this.best || {}); const ok = await this.pub.toGitHub(cfg, cards); if (!ok) toast(t('Results were not saved to GitHub: {m}', { m: this.pub.gh.message }), 'bad'); }

  // ---- phones ----
  ensureComp(canvas) {
    if (this.comp) return this.comp; const c = this.comp = new Compositor(canvas); c.look(store.get('look', {})); if (this.snap) c.setSnapshot(this.snap); const lg = store.get('logo'); if (lg) this.setLogo(lg);
    c.on('switch', () => this.tally()); c.on('sources', () => { this.keepAudio(); if (!c.program) { const f = [...c.sources.values()].find(s => s.ok); if (f) { c.program = f.id; c.lostProgram = null; this.tally(); } } this.emit('cams'); });
    c.on('failover', d => { device.haptic(120); toast(d.to ? t('{a} dropped out. Switched to {b}.', { a: this.label(d.lost), b: this.label(d.to) }) : t('No camera available. Showing the score.'), 'bad'); });
    c.on('netwarn', bad => { this.netwarn = bad; if (bad) toast(t('Upload is falling behind. Picture quality will drop if it continues.'), 'bad'); this.emit('stream'); }); c.on('error', m => { toast(m, 'bad'); this.recover(); }); c.on('stats', s => { if (s.seq && s.seq !== this.seqSaved) { this.seqSaved = s.seq; store.set('seq', { id: this.match.id, seq: s.seq + 10 }); } this.emit('stats'); });
    for (const k of this.cams.values()) if (k.stream) c.setSource(k.id, k.stream, k.name); for (const k of this.voices.values()) if (k.stream) c.setMic(k.id, k.stream, k.name); this.feedComp(); return c;
  }
  async recover() { if (!this.session.live || this.rec) return; this.rec = true; try { this.comp.stopEncoder(); await this.startEncoder(true); } catch (e) { toast(e.message, 'bad'); } this.rec = false; }
  setLogo(url) { store.set('logo', url); if (!url) return this.comp?.look({ logo: null }); const i = new Image(); i.onload = () => this.comp?.look({ logo: i }); i.src = url; }
  look(o) { this.comp.look(o); store.set('look', { theme: this.comp.theme, bar: this.comp.bar }); this.emit('cams'); }
  label(id) { return id === 'own' ? t('This device') : id === 'ownmic' ? t('Microphone here') : this.cams.get(id)?.name || this.voices.get(id)?.name || t('Camera'); }
  receiver(id) { let r = this.rx.get(id); if (!r) { r = new CameraReceiver(m => this.to(id, m), s => { const v = this.voices.get(id); if (v) { v.stream = s; this.comp?.setMic(id, s, v.name); this.tally(); return; } const c = this.cams.get(id); if (!c) return; c.stream = s; this.comp?.setSource(id, s, c.name); this.tally(); }, dc => { const p = this.hub.peers.get(id); p?.ch?.attach(dc); }); this.rx.set(id, r); } return r; }
  syncCams() { const list = this.ses.devices.filter(d => d.role === 'camera'); for (const d of list) { let c = this.cams.get(d.id); if (!c) { c = { id: d.id, stat: {} }; this.cams.set(d.id, c); } c.name = d.name; c.online = true; } for (const c of this.cams.values()) if (!list.some(d => d.id === c.id)) c.online = false; const mics = this.ses.devices.filter(d => d.role === 'mic'); for (const d of mics) { const v = this.voices.get(d.id) || { id: d.id, stat: {} }; v.name = d.name; v.online = true; this.voices.set(d.id, v); } for (const v of this.voices.values()) if (!mics.some(d => d.id === v.id)) v.online = false; this.emit('cams'); }
  async forget(id) { this.rx.get(id)?.close(); this.rx.delete(id); this.cams.delete(id); this.voices.delete(id); this.comp?.dropSource(id); this.comp?.dropMic(id); await this.hub.remove(id); this.emit('cams'); }
  to(id, m) { this.link.send({ t: 'to', to: id, m }); }
  message(m) {
    if (m.t === 'askLease') return this.emit('ask', m); if (m.t !== 'from') return; const x = m.m, role = this.hub.peers.get(m.from)?.role, c = this.cams.get(m.from) || this.voices.get(m.from); if (!x || !role) return;
    if (x.k === 'offer' && role === 'camera') { const n = [...this.cams.values()].filter(k => k.stream && k.id !== m.from && k.online).length + (this.own ? 1 : 0); if (n >= 6) return toast(t('Six cameras are already connected.'), 'bad'); }
    if (x.k === 'offer' || x.k === 'ice') return this.receiver(m.from).receive(x).catch(e => console.warn('rtc', e.message)); if (!c) return;
    if (x.k === 'stat') { const old = c.stat; c.stat = x; if (!x.charging) for (const lim of [20, 10]) if (x.battery != null && x.battery <= lim && !(old.battery <= lim)) { toast(t('{a}: battery {n}%', { a: c.name, n: x.battery }), 'bad'); break; } if (x.hidden && !old.hidden) toast(t('{a}: the camera page is not on screen. The picture may freeze.', { a: c.name }), 'bad'); this.emit('cams'); }
    if (x.k === 'ctlfail') toast(t('{a} does not support this control', { a: c.name }), 'bad');
  }
  tally() { const c = this.comp; if (!c) return; for (const k of this.cams.values()) { if (!k.online) continue; const s = c.program === k.id ? 'live' : c.next === k.id ? 'next' : ''; if (k.sent !== s || Date.now() - (k.sentAt || 0) > 5000) { k.sent = s; k.sentAt = Date.now(); this.to(k.id, { k: 'tally', s }); this.to(k.id, { k: 'quality', q: s ? 'full' : 'low' }); } } for (const v of this.voices.values()) if (v.online) { const s = (c.mix.get(v.id) || 0) > 0 && !c.muted ? 'live' : ''; if (v.sent !== s || Date.now() - (v.sentAt || 0) > 5000) { v.sent = s; v.sentAt = Date.now(); this.to(v.id, { k: 'tally', s }); } } this.emit('cams'); }
  async useOwn(on, deviceId) { this.own?.getTracks().forEach(x => x.stop()); this.own = null; if (!on) { this.comp.dropSource('own'); this.emit('cams'); return; } this.own = await openCamera({ deviceId, size: this.session.size > 1080 ? this.session.size : 1080, fps: this.session.fps || 30 }); this.comp.setSource('own', this.own, t('This device')); this.emit('cams'); }
  /** A microphone on this device: commentary, a mixer or a USB interface. */
  async useMic(on, deviceId) { this.ownMic?.getTracks().forEach(x => x.stop()); this.ownMic = null; if (!on) { this.comp.dropMic('ownmic'); this.emit('cams'); return; } this.ownMic = await navigator.mediaDevices.getUserMedia({ audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); await this.comp.startAudio(); this.comp.setMic('ownmic', this.ownMic, t('Microphone here')); this.emit('cams'); }
  /** The stream never goes silent because one phone left: when nothing is audible the next healthy sound source is opened. */
  keepAudio() { const c = this.comp; if (c.heard.length) { this.hadSound = true; return; } const f = [...c.mics.values(), ...c.sources.values()].find(s => (s.video ? s.video.srcObject : s.stream)?.getAudioTracks().some(x => x.readyState === 'live') && !(this.silenced?.has(s.id))); if (!f || c.mix.get(f.id) > 0) return; if (this.hadSound) toast(t('Sound source lost. Now using {a}.', { a: this.label(f.id) }), 'bad'); c.mix.set(f.id, 1); if (f.gain) c.setLevel(f.id, 1); this.hadSound = true; }
  /** The organiser's own choice, so automatic recovery leaves a source at zero alone. */
  setLevel(id, v) { (this.silenced ||= new Set())[v > 0 ? 'delete' : 'add'](id); this.comp.setLevel(id, v); this.tally(); }
  /** Asks every camera phone to film at least at the stream size. A phone that cannot do it keeps its best size. */
  askSize(size, fps) { for (const k of this.cams.values()) if (k.online) this.to(k.id, { k: 'ctl', c: 'size', v: { size: Math.max(size, 1080), fps } }); }
  async record(on) { if (!on) { const r = this.rec2; this.rec2 = null; await r?.stop(); this.emit('stream'); return; } await this.comp.startAudio(); this.rec2 = new Recorder('KPL_match', () => { this.rec2 = null; this.emit('stream'); }); await this.rec2.start(this.comp.programStream(), Math.max(6000, Math.round((this.comp.targetKbps || 6000) * 1.2))); this.emit('stream'); }
  async poll() {
    const b = await device.battery(); if (b.battery != null && !b.charging) for (const lim of [20, 10]) if (b.battery <= lim && !(this.status.battery <= lim)) { toast(t('{a}: battery {n}%', { a: t('This device'), n: b.battery }), 'bad'); break; } this.status = b; if (this.comp) this.tally(); const s = this.session; if (this.live && s.mode === 'yt' && yt.signedIn() && !(this.pollN = ((this.pollN || 0) + 1) % 6)) this.yt = await yt.health(s.streamId, s.videoId).catch(() => this.yt); this.emit('health');
  }

  // ---- stream ----
  async startEncoder(again) { const s = this.session, url = store.get('ingest'); if (!url) throw new Error(t('Enter the YouTube stream address')); const q = store.get('seq'), sink = new HlsSink(url, { seq: again && q?.id === this.match.id ? q.seq : 0, needKey: () => { if (this.comp) this.comp.forceKey = true; }, onstate: () => this.emit('stream') }); await this.comp.startEncoder({ size: s.size || 720, fps: s.fps || 30, kbps: s.kbps, hevc: !!s.hevc, sink }); if (!this.comp.realSound) toast(t('This browser cannot encode sound for YouTube, so the stream is silent. Chrome or Edge on Windows, Mac or Android can, and Safari 26 or later.'), 'bad'); }
  async goLive(o) {
    if (this.live) return; let v = { videoId: o.videoId || null, streamId: null }; if (o.mode === 'yt') { v = await yt.createLive(o); store.set('ingest', ingestUrl(v.url)); } store.set('seq', null); this.saveSession({ mode: o.mode, size: o.size, fps: o.fps || 30, hevc: !!o.hevc, kbps: o.kbps || bitrate(o.size, o.fps, o.quality, o.hevc), videoId: v.videoId, streamId: v.streamId, live: false, ended: false }); await this.startEncoder(false); this.saveSession({ live: true, startedAt: Date.now() }); this.askSize(o.size, o.fps || 30); this.ses.changed('stream'); this.tally();
  }
  async resume() { await this.startEncoder(true); this.emit('stream'); this.tally(); }
  async end() { const s = this.session; this.comp?.stopEncoder(); this.saveSession({ live: false, ended: true, endedAt: Date.now() }); this.publish(); if (s.mode === 'yt') await yt.complete(s.videoId); }
}
export { db, DIRECTOR };
