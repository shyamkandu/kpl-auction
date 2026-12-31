// SPDX-License-Identifier: GPL-3.0-only
// Mixes the program picture and sound once, encodes once, and hands the result to an output (see hls.js).
import { drawBar, drawBanner, drawCard, cardData, drawSlate, drawReplayTag, drawStrap, drawTicker, drawDecision, drawChart, logo, loadFonts } from './overlay.js';
import { AacTrack, canEncodeAac } from './audio.js';
import { t } from './i18n.js';

const now = () => performance.now();
/** Stream sizes. kbps is a working default for 30 frames per second; see QUALITY and the 60 fps factor below. */
export const PROFILES = { 480: { width: 854, height: 480, kbps: 1500 }, 720: { width: 1280, height: 720, kbps: 4000 }, 1080: { width: 1920, height: 1080, kbps: 8000 }, 1440: { width: 2560, height: 1440, kbps: 15000 }, 2160: { width: 3840, height: 2160, kbps: 30000 } };
export const QUALITY = { low: .55, normal: 1, high: 1.4 };
export const bitrate = (size, fps = 30, q = 'normal', hevc = false) => Math.round(PROFILES[size].kbps * (fps > 30 ? 1.3 : 1) * QUALITY[q] * (hevc ? .65 : 1));
const H264 = { 480: ['42E01F', '42001F'], 720: ['4D401F', '42E01F', '42001F'], 1080: ['640028', '4D4028', '42E028'], 1440: ['640032', '4D4032'], 2160: ['640033', '4D4033'] }, H264_60 = { 480: ['4D401F', '42E01F'], 720: ['640020', '4D4020', '42E020'], 1080: ['64002A', '4D402A'], 1440: ['640033', '4D4033'], 2160: ['640034', '4D4034'] };
const HEVC = { 480: 90, 720: 93, 1080: 120, 1440: 150, 2160: 150 }, HEVC_60 = { 480: 93, 720: 120, 1080: 123, 1440: 153, 2160: 153 };

/** Finds an encoder setting this device supports, hardware first. */
export async function pickEncoder(size, kbps, fps, hevc = false) {
  if (!globalThis.VideoEncoder) return null; const p = PROFILES[size], hi = fps > 30, names = hevc ? [`hev1.1.6.L${(hi ? HEVC_60 : HEVC)[size]}.B0`, `hvc1.1.6.L${(hi ? HEVC_60 : HEVC)[size]}.B0`] : (hi ? H264_60 : H264)[size].map(x => 'avc1.' + x);
  for (const hardwareAcceleration of ['prefer-hardware', 'no-preference']) for (const bitrateMode of ['constant', 'variable']) for (const codec of names) {
    const c = { codec, width: p.width, height: p.height, bitrate: kbps * 1000, framerate: fps, latencyMode: 'realtime', bitrateMode, hardwareAcceleration, ...(hevc ? { hevc: { format: 'hevc' } } : { avc: { format: 'avc' } }) };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* try the next one */ }
  } return null;
}

/** Browsers pause a video that leaves the page, which would freeze the stream. Off-screen feeds wait here instead. */
export function park(v) { let p = document.getElementById('park'); if (!p) { p = document.createElement('div'); p.id = 'park'; p.setAttribute('aria-hidden', 'true'); document.body.append(p); } p.append(v); v.play().catch(() => {}); }

export class Compositor extends EventTarget {
  constructor(canvas) {
    super(); Object.assign(this, { canvas, size: 720, fps: 30, kbps: 3000, targetKbps: 3000, sources: new Map(), mics: new Map(), program: null, next: null, fade: null, snap: null, theme: 'night', bar: true, card: null, logo: null, banners: [], straps: [], mix: new Map(), ring: [], replay: null, stats: { state: 'off' }, encoding: false, frames: 0, slow: 0, good: 0, warned: false });
    this.g = canvas.getContext('2d', { alpha: false }); this.layer = new OffscreenCanvas(1280, 720); this.lg = this.layer.getContext('2d'); this.size = 0; this.setSize(720);
    logo.ready = () => { this.dirty = true; }; loadFonts().then(() => { this.dirty = true; });
    this.clock = new Worker('js/tick-worker.js'); this.clock.onmessage = () => this.tick(); this.clock.postMessage(this.fps); this.health = setInterval(() => this.checkSources(), 100);
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(type, f) { this.addEventListener(type, e => f(e.detail)); return this; }
  setSize(s) { if (this.size === s && this.canvas.width === PROFILES[s].width) return; this.size = s; const { width, height } = PROFILES[s]; this.canvas.width = this.layer.width = width; this.canvas.height = this.layer.height = height; this.dirty = true; }
  setFps(f) { this.fps = f; this.clock.postMessage(f); }

  // ---- sources ----
  setSource(id, stream, label) {
    if (!stream.getVideoTracks().length) return this.setMic(id, stream, label); let s = this.sources.get(id);
    if (!s) { const video = document.createElement('video'); Object.assign(video, { muted: true, autoplay: true, playsInline: true }); s = { id, video, frames: 0, at: now(), ok: false, since: 0, label }; this.sources.set(id, s); park(video); }
    if (label) s.label = label; if (s.video.srcObject !== stream) { s.video.srcObject = stream; s.video.play().catch(() => {}); s.at = now(); } this.wireAudio(s, stream); this.emit('sources'); return s;
  }
  dropSource(id) { const s = this.sources.get(id); if (!s) return; s.ok = false; s.video.srcObject = null; s.node?.disconnect(); s.gain?.disconnect(); s.video.remove(); this.sources.delete(id); this.mix.delete(id); if (this.next === id) this.next = null; if (this.program === id) this.failover(); this.emit('sources'); }
  /** A source is healthy while new frames arrive. A live camera that stops for 1 s is replaced, inside the 2 s limit. */
  checkSources() {
    const n = now(); let ch = false;
    for (const s of this.sources.values()) {
      const f = s.video.getVideoPlaybackQuality ? s.video.getVideoPlaybackQuality().totalVideoFrames : s.video.currentTime; if (f !== s.frames) { s.frames = f; s.at = n; }
      const ok = s.video.videoWidth > 0 && n - s.at < 1000; if (ok !== s.ok) { s.ok = ok; s.since = n; ch = true; }
    }
    if (this.program && !this.sources.get(this.program)?.ok) this.failover(); if (ch) this.emit('sources');
  }
  failover() {
    const best = [...this.sources.values()].filter(s => s.ok && s.id !== this.program).sort((a, b) => (b.id === this.next) - (a.id === this.next) || a.since - b.since)[0]; const lost = this.program, gap = Math.round(now() - (this.sources.get(lost)?.at ?? now()));
    if (best) { this.program = best.id; if (this.next === best.id) this.next = null; this.emit('failover', { lost, to: best.id, gap }); this.emit('switch'); } else if (this.program) { this.lostProgram = lost; this.program = null; this.emit('failover', { lost, to: null, gap }); this.emit('switch'); }
  }
  cut(id) { if (!this.sources.has(id) || id === this.program) return; this.fade = null; this.take(id); }
  fadeTo(id, ms = 500) { if (!this.sources.has(id) || id === this.program) return; this.fade = this.program ? { from: this.program, t0: now(), ms } : null; this.take(id); }
  take(id) { const old = this.program; this.program = id; this.next = old && this.sources.get(old)?.ok ? old : null; this.replay = null; this.switchAt = now(); this.emit('switch'); }
  setNext(id) { this.next = id === this.program ? null : id; this.emit('switch'); }

  // ---- sound: a mixer that does not follow the picture, so camera switches never change it ----
  async startAudio() {
    if (this.ac) { if (this.ac.state !== 'running') await this.ac.resume(); return; }
    const ac = this.ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ sampleRate: 48000, latencyHint: 'balanced' }); await ac.audioWorklet.addModule('js/pcm-worklet.js');
    this.bus = ac.createGain(); this.bus.gain.value = this.muted ? 0 : 1; const limit = ac.createDynamicsCompressor(); Object.assign(limit.threshold, { value: -6 }); limit.ratio.value = 12; this.tap = new AudioWorkletNode(ac, 'tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); this.bus.connect(limit); try { this.recOut = ac.createMediaStreamDestination(); limit.connect(this.recOut); } catch { /* recording without sound */ } const mute = ac.createGain(); mute.gain.value = 0;
    limit.connect(this.tap).connect(mute).connect(ac.destination); this.tap.port.onmessage = e => this.pcm(e.data); for (const s of this.sources.values()) this.wireAudio(s, s.video.srcObject); for (const m of this.mics.values()) this.wireAudio(m, m.stream); if (ac.state !== 'running') await ac.resume().catch(() => {});
  }
  wireAudio(s, stream) { const tr = stream && stream.getAudioTracks()[0]; if (!this.ac || !tr || s.track === tr) return; s.node?.disconnect(); s.track = tr; if (!s.video) { s.sink ||= Object.assign(document.createElement('audio'), { muted: true, autoplay: true }); s.sink.srcObject = stream; s.sink.play().catch(() => {}); } s.node = this.ac.createMediaStreamSource(new MediaStream([tr])); s.gain ||= this.ac.createGain(); s.meter ||= this.ac.createAnalyser(); s.meter.fftSize = 256; s.node.connect(s.meter); s.node.connect(s.gain).connect(this.bus); this.setLevel(s.id, this.mix.get(s.id) ?? 0); }
  /** level runs from 0 (off) to 1.5. */
  setLevel(id, level) { this.mix.set(id, level); const s = this.sources.get(id) || this.mics.get(id); if (s?.gain) s.gain.gain.setTargetAtTime(level, this.ac.currentTime, .03); this.emit('sources'); }
  levelOf(id) { const s = this.sources.get(id) || this.mics.get(id); if (!s?.meter) return 0; const d = new Uint8Array(s.meter.fftSize); s.meter.getByteTimeDomainData(d); return d.reduce((a, x) => Math.max(a, Math.abs(x - 128)), 0) / 128; }
  setMic(id, stream, label) { const m = this.mics.get(id) || { id, mic: true }; m.stream = stream; m.label = label; this.mics.set(id, m); if (!this.mix.has(id)) { this.mix.set(id, 1); for (const [k, v] of this.mix) if (k !== id && this.sources.has(k) && v > .4) this.setLevel(k, .4); } this.wireAudio(m, stream); this.emit('sources'); return m; }
  dropMic(id) { const m = this.mics.get(id); if (!m) return; m.node?.disconnect(); m.gain?.disconnect(); if (m.sink) m.sink.srcObject = null; this.mics.delete(id); this.mix.delete(id); this.emit('sources'); }
  /** Sources that viewers can hear now. */
  get heard() { return [...this.sources.values(), ...this.mics.values()].filter(s => s.track && s.track.readyState === 'live' && (this.mix.get(s.id) || 0) > 0); }
  setMuted(m) { this.muted = m; if (this.bus) this.bus.gain.value = m ? 0 : 1; }
  pcm({ pcm, peak }) { this.level = Math.max(peak, (this.level || 0) * .8); if (this.encoding) this.aac?.pcm(new Int16Array(pcm), Math.round((now() - pcm.byteLength / 4 / 48) * 1000)); }
  /** The clean program picture and sound, for a recording or a second screen. */
  programStream() { const v = this.canvas.captureStream(30); return new MediaStream([...v.getVideoTracks(), ...(this.recOut ? this.recOut.stream.getAudioTracks() : [])]); }

  // ---- graphics ----
  setSnapshot(snap) { this.snap = snap; this.dirty = true; }
  look(o) { Object.assign(this, o); this.dirty = true; }
  banner(g) { this.banners = this.banners.filter(b => b.eventId === g.eventId).concat({ ...g, t0: 0 }); }   // a newer ball replaces the graphic of an older one
  cancelBanner(eventId) { this.banners = this.banners.filter(b => b.eventId !== eventId); }
  /** Lower-third: new batter, new bowler, end of over, or the organiser's own text. */
  strap(g) { this.straps = [{ ...g, t0: 0 }]; } clearStrap() { this.straps = []; }
  paintLayer() {
    const c = this.lg, k = this.layer.width / 1280; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 1280, 720); this.dirty = false; if (!this.snap) return;
    if (this.card === 'worm' || this.card === 'manhattan') drawChart(c, this.card, this.snap, this.theme); else { const d = this.card && cardData(this.card, this.snap, this.league); if (d) drawCard(c, d, this.snap, this.theme); } if (this.bar) drawBar(c, this.snap, this.theme);
    if (this.logo) { const k = Math.min(160 / this.logo.width, 80 / this.logo.height); c.drawImage(this.logo, 1216 - this.logo.width * k, 36, this.logo.width * k, this.logo.height * k); }
  }

  // ---- picture ----
  cover(v) { const W = this.canvas.width, H = this.canvas.height, w = v.videoWidth || v.displayWidth, h = v.videoHeight || v.displayHeight; if (!w) return false; const k = Math.max(W / w, H / h); this.g.drawImage(v, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); return true; }
  tick() {
    const g = this.g, n = now(), W = this.canvas.width, k = W / 1280; let drawn = false;
    if (this.replay) drawn = this.drawReplay(n);
    if (!drawn) {
      const p = this.sources.get(this.program), f = this.fade; if (f) { const a = (n - f.t0) / f.ms; const s = this.sources.get(f.from); if (a >= 1 || !s) this.fade = null; else { this.cover(s.video); g.globalAlpha = Math.max(0, a); } }
      drawn = p ? this.cover(p.video) : false; g.globalAlpha = 1;
    }
    g.save(); g.scale(k, k);
    const slate = !drawn || this.slate; if (slate) drawSlate(g, this.snap, this.countdown ? '' : this.lostProgram && !this.slate ? t('Camera reconnecting') : '', this.countdown);
    if (this.dirty) this.paintLayer(); if (!slate || this.card) g.drawImage(this.layer, 0, 0, 1280, 720); if (this.ticker) drawTicker(g, this.ticker, this.theme, n); if (this.decision && !slate) drawDecision(g, this.decision, n);
    const b = this.banners[0]; if (b && this.snap) { if (!b.t0) b.t0 = n; const p = (n - b.t0) / 4500; if (p >= 1) this.banners.shift(); else drawBanner(g, b, this.snap, this.theme, p); } const w = this.straps[0]; if (!b && w && this.snap && !this.card && !slate) { if (!w.t0) w.t0 = n; const p = (n - w.t0) / (w.ms || 6000); if (p >= 1) this.straps.shift(); else drawStrap(g, w, this.snap, this.theme, p); }
    if (this.replay) drawReplayTag(g); g.restore(); if (this.program) this.lostProgram = null; this.frames++;
    if (this.switchAt) { this.switchMs = now() - this.switchAt; this.switchAt = 0; } this.encodeFrame(n);
  }

  // ---- encoder ----
  /** sink receives the encoded stream: config(avcC), video(data, key, us), audio(data, us), stats(), stop(). Without one this only measures speed. */
  async startEncoder({ size = 720, fps = 30, kbps, hevc = false, sink = null } = {}) {
    this.setSize(size); this.setFps(fps); this.targetKbps = this.kbps = kbps || bitrate(size, fps, 'normal', hevc); const c = await pickEncoder(size, this.kbps, fps, hevc) || (hevc ? await pickEncoder(size, this.kbps, fps) : null); if (!c) throw new Error(t('This browser cannot encode the stream at this size. Use Chrome or Edge, or choose a smaller size.'));
    this.config = c; await this.startAudio(); this.sink = sink; this.realSound = await canEncodeAac(); this.aac = new AacTrack((d, us) => this.sink?.audio(d, us), this.realSound); this.aac.onfail = () => { this.realSound = false; this.emit('soundlost'); }; this.avcC = null; this.skipped = 0;
    this.enc = new VideoEncoder({ output: (ch, m) => this.chunk(ch, m), error: e => { this.encoding = false; this.emit('error', e.message); } }); this.enc.configure(c); this.lastKey = 0; this.encoding = true; this.ring = []; this.ringBytes = 0; this.encoded = 0; this.slow = this.good = 0; clearInterval(this.st); if (sink) this.st = setInterval(() => { this.stats = sink.stats(); this.adapt(this.stats); this.emit('stats', this.stats); }, 1000);
  }
  stopEncoder() { this.encoding = false; clearInterval(this.st); try { this.enc?.close(); } catch { /* already closed */ } this.enc = null; this.aac?.close(); this.aac = null; this.sink?.stop(); this.sink = null; this.stats = { state: 'off' }; this.avcC = null; }
  encodeFrame(n) {
    if (!this.encoding || this.enc.state !== 'configured') return; if (this.enc.encodeQueueSize > 3) { this.skipped = (this.skipped || 0) + 1; return; }
    const key = this.forceKey || n - this.lastKey >= 2000; if (key) { this.lastKey = n; this.forceKey = false; } const f = new VideoFrame(this.canvas, { timestamp: Math.round(n * 1000) }); this.enc.encode(f, { keyFrame: key }); f.close();
  }
  chunk(ch, m) {
    if (m?.decoderConfig?.description) { const x = m.decoderConfig.description, d = new Uint8Array(x instanceof ArrayBuffer ? x.slice(0) : x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)); if (!this.avcC || this.avcC.length !== d.length || this.avcC.some((v, i) => v !== d[i])) { this.avcC = d; this.sink?.config(d, !/^avc/.test(this.config.codec)); } this.decConfig = { codec: m.decoderConfig.codec, codedWidth: m.decoderConfig.codedWidth, codedHeight: m.decoderConfig.codedHeight, description: d }; }
    const b = new Uint8Array(ch.byteLength), key = ch.type === 'key'; ch.copyTo(b); this.sink?.video(b, key, ch.timestamp); this.encoded++; this.ring.push({ ts: ch.timestamp, key, data: b, cfg: this.decConfig }); this.ringBytes = (this.ringBytes || 0) + b.length; const old = ch.timestamp - 32e6; let i = 0; while (i < this.ring.length && (this.ring[i].ts < old || this.ringBytes > 8e7)) this.ringBytes -= this.ring[i++].data.length; if (i) this.ring.splice(0, i);
  }
  /** Lower the bitrate when the upload falls behind, warning first. Raise it again after 30 good seconds. */
  adapt(m) {
    if (m.state !== 'live' || !this.encoding) return;
    if (m.queueMs > 5000) { this.good = 0; this.slow++; if (this.slow === 1) this.emit('netwarn', true); if (this.slow >= 4 && this.kbps > this.targetKbps * .15) { this.setBitrate(Math.max(400, this.targetKbps * .12, this.kbps * .7)); this.slow = 1; } }
    else if (m.queueMs < 2500) { if (this.slow) { this.slow = 0; this.emit('netwarn', false); } if (++this.good >= 30 && this.kbps < this.targetKbps) { this.setBitrate(Math.min(this.targetKbps, this.kbps * 1.2)); this.good = 0; } }
  }
  setBitrate(k) { this.kbps = Math.round(k); this.config = { ...this.config, bitrate: this.kbps * 1000 }; this.enc.configure(this.config); this.forceKey = true; this.emit('bitrate', this.kbps); }

  // ---- replay ----
  startReplay(seconds = 8, speed = .5) {
    if (this.replay || !this.ring.length) return false; const end = this.ring.at(-1).ts; let i = this.ring.findIndex(c => c.ts >= end - seconds * 1e6); while (i > 0 && !this.ring[i].key) i--; const list = this.ring.slice(Math.max(0, i)); if (!list[0]?.key || !list[0].cfg) return false;
    const r = { q: [], list, i: 0, t0: 0, base: list[0].ts, end, speed, cur: null }; r.dec = new VideoDecoder({ output: f => { if (this.replay !== r) f.close(); else r.q.push(f); }, error: () => this.endReplay(r) }); r.dec.configure({ ...list[0].cfg, optimizeForLatency: true }); this.replay = r; this.emit('replay', true); return true;
  }
  endReplay(r = this.replay) { if (!r) return; r.q.forEach(f => f.close()); r.cur?.close(); r.q = []; r.cur = null; try { r.dec.close(); } catch { /* closed */ } if (this.replay === r) { this.replay = null; this.emit('replay', false); } }
  drawReplay(n) {
    const r = this.replay; while (r.i < r.list.length && r.dec.state === 'configured' && r.dec.decodeQueueSize < 4 && r.q.length < 6) { const c = r.list[r.i++]; r.dec.decode(new EncodedVideoChunk({ type: c.key ? 'key' : 'delta', timestamp: c.ts, data: c.data })); if (r.i === r.list.length) r.dec.flush().catch(() => {}); }
    if (!r.t0) { if (!r.q.length) return false; r.t0 = n; } const at = r.base + (n - r.t0) * 1000 * r.speed; while (r.q.length && r.q[0].timestamp <= at) { r.cur?.close(); r.cur = r.q.shift(); } if (at > r.end + 1e5) { this.endReplay(r); return false; } return r.cur ? this.cover(r.cur) : false;
  }
  destroy() { clearInterval(this.health); this.clock.terminate(); this.endReplay(); this.stopEncoder(); this.ac?.close(); for (const s of this.sources.values()) s.video.srcObject = null; this.sources.clear(); }
}
