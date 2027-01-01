// SPDX-License-Identifier: GPL-3.0-only
// Mixes the program picture and sound once, encodes once, and hands the result to an output (see hls.js).
import { drawBar, drawBanner, drawCard, cardData, drawReplayTag, drawStrap, drawTicker, drawDecision, drawChart, drawSponsor, drawShots, drawPause, drawMark, barTop, logo, loadFonts } from './overlay.js'; import { CamBuffer } from './replay.js'; import { Show, wipe, wanted } from './anim.js'; import { pauseText, score } from './cards.js'; import { drawBreak } from './breakshow.js'; import { chart3 } from './chartdata.js'; import { filterOf, match } from './grade.js'; import { Tape } from './tape.js'; import { S3, boardsOf } from './stage3d.js';
import { AacTrack, canEncodeAac } from './audio.js';
import { t } from './i18n.js'; import { turn } from './util.js';

const now = () => performance.now();
/** Stream sizes. kbps is a working default for 30 frames per second; see QUALITY and the 60 fps factor below. */
export const PROFILES = { 480: { width: 854, height: 480, kbps: 1500 }, 720: { width: 1280, height: 720, kbps: 4000 }, 1080: { width: 1920, height: 1080, kbps: 8000 }, 1440: { width: 2560, height: 1440, kbps: 15000 }, 2160: { width: 3840, height: 2160, kbps: 30000 } };
export const QUALITY = { low: .55, normal: 1, high: 1.4 };
/** Below these rates YouTube calls the stream bad: 30 and 60 pictures per second, H.264. */
export const FLOOR = { 480: [500, 600], 720: [3000, 3000], 1080: [5000, 6000], 1440: [7000, 8000], 2160: [11000, 14000] };
export const bitrate = (size, fps = 30, q = 'normal', hevc = false) => { const f = fps > 30 ? 1 : 0; return Math.round(Math.max(PROFILES[size].kbps * (f ? 1.3 : 1) * QUALITY[q], FLOOR[size][f] * 1.05) * (hevc ? .65 : 1)); };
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
    super(); Object.assign(this, { canvas, size: 720, fps: 30, kbps: 3000, targetKbps: 3000, sources: new Map(), mics: new Map(), program: null, next: null, fade: null, snap: null, theme: 'night', bar: true, card: null, logo: null, banners: [], straps: [], mix: new Map(), ring: [], replay: null, stats: { state: 'off' }, encoding: false, frames: 0, slow: 0, good: 0, warned: false, aring: [], buffers: new Map(), reach: 2, size2: 'phone', sponsors: [], sponOn: true, sponI: 0, sponN: 0, air: {}, breakMute: true, levelVoices: true, duck: true, even: true, guard: false, show: new Show(), anim: true, layout: 'full', second: null, layAt: 0, looks: new Map(), lags: new Map(), roll: { prev: '', at: 0 }, fast: true, song: 'lively', songLevel: .6 }); this.tape = new Tape(this);
    this.g = canvas.getContext('2d', { alpha: false }); this.layer = new OffscreenCanvas(1280, 720); this.lg = this.layer.getContext('2d'); this.size = 0; this.setSize(720);
    logo.ready = () => { this.dirty = true; }; S3.addEventListener('made', () => { this.dirty = true; }); loadFonts().then(() => { this.dirty = true; });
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
  dropSource(id) { const s = this.sources.get(id); if (!s) return; this.buffers.get(id)?.close(); this.buffers.delete(id); s.ok = false; s.video.srcObject = null; s.node?.disconnect(); s.gain?.disconnect(); s.lag?.disconnect(); s.video.remove(); this.sources.delete(id); this.mix.delete(id); if (this.next === id) this.next = null; if (this.program === id) this.failover(); this.emit('sources'); }
  /** A source is healthy while new frames arrive. A live camera that stops for 1 s is replaced, inside the 2 s limit. */
  checkSources() {
    const n = now(); let ch = false;
    for (const s of this.sources.values()) {
      const f = s.video.getVideoPlaybackQuality ? s.video.getVideoPlaybackQuality().totalVideoFrames : s.video.currentTime; if (f !== s.frames) { s.frames = f; s.at = n; }
      const ok = s.video.videoWidth > 0 && n - s.at < 1000; if (ok !== s.ok) { s.ok = ok; s.since = n; ch = true; }
    }
    if (this.layout !== 'full' && !this.sources.get(this.second)?.ok) this.setLayout('full'); if (this.program && !this.sources.get(this.program)?.ok) this.failover(); if (ch) this.emit('sources');
  }
  failover() {
    const best = [...this.sources.values()].filter(s => s.ok && s.id !== this.program).sort((a, b) => (b.id === this.next) - (a.id === this.next) || a.since - b.since)[0]; const lost = this.program, gap = Math.round(now() - (this.sources.get(lost)?.at ?? now()));
    if (best) { if (best.id === this.second) { this.layout = 'full'; this.second = null; } this.program = best.id; if (this.next === best.id) this.next = null; this.emit('failover', { lost, to: best.id, gap }); this.emit('switch'); } else if (this.program) { this.lostProgram = lost; this.program = null; this.emit('failover', { lost, to: null, gap }); this.emit('switch'); }
  }
  /** Colours of one camera: light, contrast, warmth, strength. null puts it back. */
  grade(id, o) { const l = o && { ...(this.looks.get(id) || {}), ...o }; l ? this.looks.set(id, { bright: 0, contrast: 0, warm: 0, sat: 0, gain: null, ...l }) : this.looks.delete(id); const s = this.sources.get(id); if (s) s.video.style.filter = filterOf(id, this.looks.get(id)); return this.looks.get(id) || null; }
  /** Gives this camera the colours of another one. */
  matchTo(id, other) { const a = this.sources.get(id), b = this.sources.get(other); if (!a?.ok || !b?.ok) return false; const gain = match(a.video, b.video, this.looks.get(other)); if (!gain) return false; this.grade(id, { bright: 0, warm: 0, gain }); return true; }
  cut(id) { if (!this.sources.has(id) || id === this.program) return; this.fade = null; this.take(id); }
  fadeTo(id, ms = 500) { if (!this.sources.has(id) || id === this.program) return; if (this.layout !== 'full') return this.cut(id); this.fade = this.program ? { from: this.program, t0: now(), ms } : null; this.take(id); }
  take(id) { const old = this.program; if (id === this.second) { if (this.sources.get(old)?.ok) this.second = old; else { this.layout = 'full'; this.second = null; } } this.program = id; this.next = old && this.sources.get(old)?.ok ? old : null; this.endReplay(); this.tape.drop(); this.wipe = null; this.switchAt = now(); this.emit('switch'); }
  // ---- two pictures at once ----
  /** split: two halves. inset: the second camera in a corner. full: one camera. */
  setLayout(mode, id = this.second) { if (mode !== 'full' && (!id || id === this.program || !this.sources.get(id)?.ok)) return false; this.layout = mode; this.second = mode === 'full' ? null : id; this.layAt = now(); this.fade = null; this.emit('switch'); return true; }
  /** Is this camera seen by viewers now? */
  airs(id) { return id === this.program || (this.layout !== 'full' && id === this.second); }
  pair(n) {
    const g = this.g, A = this.sources.get(this.program)?.video, B = this.sources.get(this.second)?.video, k = this.canvas.width / 1280, e = 1 - (1 - Math.min(1, (n - this.layAt) / 450)) ** 3; if (!A || !B) return; const put = (v, x, y, w, h) => { const vw = v.videoWidth, vh = v.videoHeight; if (!vw) return; const s = Math.max(w / vw, h / vh), id = v === A ? this.program : this.second, f = filterOf(id, this.looks.get(id)); if (f) g.filter = f; g.drawImage(v, x + (w - vw * s) / 2, y + (h - vh * s) / 2, vw * s, vh * s); if (f) g.filter = 'none'; }; g.save(); g.scale(k, k);
    if (this.layout === 'split') { const m = 1280 - 640 * e, sl = 34 * e, cut = (x0, x1, f) => { g.save(); g.beginPath(); f(); g.clip(); put(x0 ? B : A, x0, 0, x1 - x0, 720); g.restore(); }; cut(0, m + sl, () => { g.moveTo(0, 0); g.lineTo(m + sl, 0); g.lineTo(m - sl, 720); g.lineTo(0, 720); }); cut(Math.max(1, m - sl), 1280, () => { g.moveTo(m + sl, 0); g.lineTo(1281, 0); g.lineTo(1281, 720); g.lineTo(m - sl, 720); }); for (const [o, w, col] of [[-5, 5, '#2ee6ff'], [0, 5, '#ff2f7d']]) { g.fillStyle = col; g.beginPath(); g.moveTo(m + sl + o, 0); g.lineTo(m + sl + o + w, 0); g.lineTo(m - sl + o + w, 720); g.lineTo(m - sl + o, 720); g.fill(); } }
    else { const w = 372, h = 209, x = 64, y = 40 - (1 - e) * 290, r = g.createLinearGradient(x, y, x + w, y + h); r.addColorStop(0, '#2ee6ff'); r.addColorStop(1, '#ff2f7d'); g.fillStyle = r; g.beginPath(); g.roundRect(x - 5, y - 5, w + 10, h + 10, 15); g.fill(); g.beginPath(); g.roundRect(x, y, w, h, 11); g.clip(); put(B, x, y, w, h); }
    g.restore();
  }
  setNext(id) { this.next = id === this.program ? null : id; this.emit('switch'); }

  // ---- sound: a mixer that does not follow the picture, so camera switches never change it ----
  /** Builds the mixer once. Everybody who needs it waits for the same one. */
  async startAudio() { await (this.audioUp ||= this.buildAudio().catch(e => { this.audioUp = null; this.ac?.close().catch(() => {}); this.ac = null; throw e; })); if (this.ac && this.ac.state !== 'running') await this.ac.resume().catch(() => {}); }
  async buildAudio() {
    const ac = this.ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ sampleRate: 48000, latencyHint: 'balanced' }); await ac.audioWorklet.addModule('js/pcm-worklet.js?v=150');
    /* voices and ground go in separately: the master lowers the ground under a voice and stops the sum from distorting */ this.voices = ac.createGain(); this.ground = ac.createGain(); this.music = ac.createGain(); this.gates = [ac.createGain(), ac.createGain()]; this.talk = ac.createGain(); this.talk.gain.value = 0; this.crew = ac.createMediaStreamDestination(); this.talk.connect(this.crew); this.groundBack = ac.createGain(); this.groundBack.gain.value = .5; this.ground.connect(this.groundBack);
    this.master = new AudioWorkletNode(ac, 'master', { numberOfInputs: 3, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); this.voices.connect(this.gates[0]).connect(this.master, 0, 0); this.ground.connect(this.gates[1]).connect(this.master, 0, 1); this.music.connect(this.master, 0, 2); this.setSound({}); this.bus = ac.createGain(); this.closeMics(0); const limit = this.master.connect(this.bus); this.tap = new AudioWorkletNode(ac, 'tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); try { this.recOut = ac.createMediaStreamDestination(); limit.connect(this.recOut); } catch { /* recording without sound */ } const mute = ac.createGain(); mute.gain.value = 0;
    limit.connect(this.tap).connect(mute).connect(ac.destination); this.tap.port.onmessage = e => this.pcm(e.data); this.wired = true; for (const s of this.sources.values()) this.wireAudio(s, s.video.srcObject); for (const m of this.mics.values()) this.wireAudio(m, m.stream); ac.resume().catch(() => {});   /* a page without a tap yet stays silent until there is one */
  }
  wireAudio(s, stream) { const tr = stream && stream.getAudioTracks()[0]; if (!this.wired || !tr || s.track === tr) return; s.node?.disconnect(); s.track = tr; if (!s.video) { s.sink ||= Object.assign(document.createElement('audio'), { muted: true, autoplay: true }); s.sink.srcObject = stream; s.sink.play().catch(() => {}); } s.node = this.ac.createMediaStreamSource(new MediaStream([tr])); s.gain ||= this.ac.createGain(); s.meter ||= this.ac.createAnalyser(); s.meter.fftSize = 256; s.node.connect(s.meter); if (s.mic) { s.low ||= Object.assign(this.ac.createBiquadFilter(), { type: 'highpass' }); s.low.frequency.value = 90; s.even ||= new AudioWorkletNode(this.ac, 'voice'); s.even.port.postMessage(this.levelVoices); s.node.connect(s.low).connect(s.even).connect(s.gain); } else s.node.connect(s.gain); if (!s.lag) { s.lag = this.ac.createDelay(1.5); s.lag.delayTime.value = (this.lags.get(s.id) || 0) / 1000; } this.route(); this.setLevel(s.id, this.mix.get(s.id) ?? 0); }
  /** Holds a sound back so that it fits the picture, in milliseconds. A commentator hears the others without this delay. */
  setLag(id, ms) { ms = Math.max(0, Math.min(1400, Math.round(ms))); ms ? this.lags.set(id, ms) : this.lags.delete(id); const s = this.sources.get(id) || this.mics.get(id); s?.lag?.delayTime.setTargetAtTime(ms / 1000, this.ac.currentTime, .05); }
  /** level runs from 0 (off) to 1.5. */
  setLevel(id, level) { this.mix.set(id, level); const s = this.sources.get(id) || this.mics.get(id); if (s?.gain) s.gain.gain.setTargetAtTime(level, this.ac.currentTime, .03); this.emit('sources'); }
  levelOf(id) { const s = this.sources.get(id) || this.mics.get(id); if (!s?.meter) return 0; const d = new Uint8Array(s.meter.fftSize); s.meter.getByteTimeDomainData(d); return d.reduce((a, x) => Math.max(a, Math.abs(x - 128)), 0) / 128; }
  setMic(id, stream, label) { const m = this.mics.get(id) || { id, mic: true }; m.stream = stream; m.label = label; this.mics.set(id, m); if (!this.mix.has(id)) { this.mix.set(id, 1); for (const [k, v] of this.mix) if (k !== id && this.sources.has(k) && v > .7) this.setLevel(k, .7); } this.wireAudio(m, stream); this.emit('sources'); return m; }
  dropMic(id) { const m = this.mics.get(id); if (!m) return; m.node?.disconnect(); m.low?.disconnect(); m.even?.disconnect(); m.gain?.disconnect(); m.lag?.disconnect(); if (m.sink) m.sink.srcObject = null; this.mics.delete(id); this.mix.delete(id); this.route(); this.emit('sources'); }
  /** Who hears what. Viewers: everything, through the master. Each commentator: the ground, the director and the other commentators, never the own voice. */
  route() { if (!this.wired) return; const all = [...this.mics.values()], phones = all.filter(m => m.id !== 'ownmic'); for (const m of phones) if (!m.back) { m.back = this.ac.createMediaStreamDestination(); this.groundBack.connect(m.back); this.talk.connect(m.back); } for (const s of this.sources.values()) if (s.gain) s.gain.connect(s.lag).connect(this.ground); for (const m of all) { if (!m.gain) continue; m.gain.disconnect(); m.gain.connect(m.lag).connect(this.voices); for (const o of phones) if (o !== m) m.gain.connect(o.back); } }
  /** The sound that goes back to a phone's earphones. */
  backOf(id) { return (this.mics.get(id)?.back || this.crew)?.stream.getAudioTracks()[0] || null; }
  /** Push to talk. The director's own microphone leaves the stream while the button is held. */
  setTalk(stream, on) { if (!this.ac) return; if (stream && this.talkSrc !== stream) { this.talkNode?.disconnect(); this.talkSrc = stream; this.talkNode = this.ac.createMediaStreamSource(stream); this.talkNode.connect(this.talk); } this.talking = on; const at = this.ac.currentTime; this.talk.gain.setTargetAtTime(on ? 1 : 0, at, .02); this.groundBack.gain.setTargetAtTime(on ? .12 : .5, at, .05); for (const k of ['ownmic', 'own']) { const s = this.mics.get(k) || this.sources.get(k); if (s?.gain) s.gain.gain.setTargetAtTime(on ? 0 : this.mix.get(k) || 0, at, .02); } this.emit('talk', on); }
  setSound(o) { Object.assign(this, o); this.master?.port.postMessage({ duck: this.duck, guard: this.guard, even: this.even }); for (const m of this.mics.values()) m.even?.port.postMessage(this.levelVoices); }
  /** Sources that viewers can hear now. */
  get heard() { return [...this.sources.values(), ...this.mics.values()].filter(s => s.track && s.track.readyState === 'live' && (this.mix.get(s.id) || 0) > 0); }
  /** No microphone is heard while muted, and by default none during the break screen, so talk between overs stays private. Music and played clips go on. */
  get silent() { return !!this.muted || (!!this.slate && this.breakMute); }
  hush() { this.closeMics(); }
  /** While something recorded plays, the ground is quiet and the commentators may still talk over it. */
  closeMics(s = .015) { if (!this.bus) return; const at = this.ac.currentTime, set = (g, v) => s ? g.gain.setTargetAtTime(v, at, s) : g.gain.setValueAtTime(v, at); set(this.bus, this.muted ? 0 : 1); set(this.gates[0], this.silent ? 0 : 1); set(this.gates[1], this.silent || this.tape.on ? 0 : 1); }
  setMuted(m) { this.muted = m; this.hush(); }
  setBreak(on, until = null) { const was = this.slate; this.slate = !!on; this.countdown = on ? until : null; if (on) { this.banners = []; this.straps = []; this.show.clear(); this.endReplay(); if (!was) { this.breakAt = now(); if (this.song !== 'none') this.tape.sing(this.song, this.songLevel).then(ok => { if (!ok && this.slate) this.emit('nosong'); }).catch(() => {}); } } else { this.tape.drop(); this.tape.hush(); } this.dirty = true; this.hush(); this.emit('switch'); }
  /** Choice for the break music. It changes at once when a break is running. */
  setSong(kind, level = this.songLevel) { const other = kind !== this.song; this.song = kind; this.songLevel = level; if (this.slate && other) this.tape.sing(kind, level).then(ok => { if (!ok && kind !== 'none') this.emit('nosong'); }).catch(() => {}); else this.tape.loud(level); }
  pcm({ pcm, peak, lufs }) { if (lufs) { this.lufs = lufs; return; } this.level = Math.max(peak, (this.level || 0) * .8); this.peakHold = Math.max(peak, (this.peakHold || 0) * .97); if (this.encoding) this.aac?.pcm(new Int16Array(pcm), Math.round((now() - pcm.byteLength / 4 / 48) * 1000)); }
  /** The clean program picture and sound, for a recording or a second screen. */
  /** Pictures for a second screen. Frames are handed over one by one where the browser allows it, so they also flow while this tab is in the background. */
  screenStream() { if (this.tv) return this.tv.stream; if (globalThis.MediaStreamTrackGenerator) try { const g = new MediaStreamTrackGenerator({ kind: 'video' }), w = g.writable.getWriter(); this.tv = { stream: new MediaStream([g]), at: 0, send: n => { if (w.desiredSize <= 0) return; const f = new VideoFrame(this.canvas, { timestamp: Math.round(n * 1000) }); w.write(f).catch(() => f.close()); }, stop: () => { w.close().catch(() => {}); g.stop(); } }; return this.tv.stream; } catch { /* use the canvas */ } const s = new MediaStream(this.canvas.captureStream(30).getVideoTracks()); this.tv = { stream: s, stop: () => s.getTracks().forEach(x => x.stop()) }; return s; }
  endScreen() { this.tv?.stop(); this.tv = null; }
  programStream() { const v = this.canvas.captureStream(30); return new MediaStream([...v.getVideoTracks(), ...(this.recOut ? this.recOut.stream.getAudioTracks() : [])]); }

  // ---- graphics ----
  setSnapshot(snap) { const a = this.snap?.innings.at(-1), b = snap?.innings.at(-1); if (a && b && this.snap.id === snap.id && a.no === b.no && (a.runs !== b.runs || a.wickets !== b.wickets)) { this.popAt = now(); if (this.bar && score(a) !== score(b)) this.roll = { prev: score(a), at: now() }; } this.snap = snap; this.dirty = true; S3.plan(wanted(snap)); }
  /** Boards, nets and ball of this match for the 3D pictures. */
  scenery(ball = 'tennis') { if (this.snap) S3.ground({ ground: this.snap.ground, boards: boardsOf(this.snap, this.sponsors), ball }).then(() => S3.plan(wanted(this.snap)), () => {}); }
  look(o) { const old = this.card || null, card = 'card' in o ? o.card || null : old; Object.assign(this, o); if (card !== old) { this.cardFx = { t0: now(), kind: card || old, close: !card }; this.openDeck(card); } this.dirty = true; }
  /** Bars, lines and the shot map stand on the ground in 3D when that is ready within a second and a half. Otherwise they stay flat. */
  openDeck(kind) {
    const old = this.deck, id = this.deckN = (this.deckN || 0) + 1; if (old?.on && !old.going) { old.going = true; this.cardFx = null; this.swipe(() => { if (this.deck === old) this.deck = null; this.dirty = true; }); } else if (old) this.deck = null; if (!kind || !S3.on || !this.anim) return; const x = chart3(kind, this.snap); if (!x) return;
    const go = () => { S3.removeEventListener('made', go); clearTimeout(tm); if (this.deckN !== id || this.card !== kind) return; if (!S3.can(...x)) { this.wait3 = false; this.cardFx = { t0: now(), kind }; this.dirty = true; return; } const d = this.deck = { kind: x[0], d: x[1], t0: 0, on: false }; this.wait3 = false; this.swipe(() => { if (this.deck !== d) return; d.on = true; d.t0 = now(); this.dirty = true; }); }, look = () => { if (S3.can(...x)) go(); }, tm = setTimeout(go, 1500); this.wait3 = true; S3.addEventListener('made', look); setTimeout(() => S3.removeEventListener('made', look), 1600); S3.first(x); look();
  }
  /** The bowler starts to run: whatever could cover the ball leaves the picture now. */
  ballComing(n = now()) { this.show.away(n); this.banners = []; this.straps = []; this.spCard = null; if (this.card) this.look({ card: null }); this.stopReplay(); this.tape.stop(); if (this.slate) this.emit('lateback'); this.dirty = true; }
  paintCard(c, kind, q = 1) { const s = this.snap; if (kind === 'worm' || kind === 'manhattan') return drawChart(c, kind, s, this.theme, undefined, q); if (kind === 'shots' || kind === 'shotsall') { const I = s.innings.at(-1), all = I?.shots || [], id = I?.striker || I?.bat.at(-1)?.id, one = kind === 'shots', b = I?.bat.find(x => x.id === id), nm = s.teams.flatMap(x => x.players).find(p => p.id === id)?.name || ''; return I && drawShots(c, one ? all.filter(x => x[0] === id) : all, one ? nm : s.teams[I.batting].name, one && b ? `${t('Shot map')}: ${b.runs} (${b.balls})` : `${t('Shot map')}: ${I.runs}/${I.wickets}`, this.theme, undefined, q, s.ground); } const d = cardData(kind, s, this.league); if (d) drawCard(c, d, s, this.theme, q); }
  banner(g) { const sponsor = this.sponsors.find(s => s[g.kind]) || null; if (this.anim) return this.show.event(g, this.snap, sponsor); this.banners = this.banners.filter(b => b.eventId === g.eventId).concat({ ...g, sponsor, at: now(), t0: 0 }); }   // a newer ball replaces the graphic of an older one
  cancelBanner(eventId) { this.show.cancel(eventId); this.banners = this.banners.filter(b => b.eventId !== eventId); }
  /** Lower-third: new batter, new bowler, end of over, or the organiser's own text. */
  strap(g) { this.straps = [{ ...g, t0: 0 }]; } clearStrap() { this.straps = []; }
  /** The badge turns round once in a while when it is a solid one. */
  spin(n) { const a = n % 13000; return this.anim && S3.on && a < 1400 ? (a / 1400) ** 2 * (3 - 2 * a / 1400) : .015; }
  paintLayer(n) {
    const c = this.lg, k = this.layer.width / 1280, r = this.roll; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 1280, 720); this.dirty = false; this.painted = this.snap; if (!this.snap) return;
    if (this.card && !this.cardFx && !this.deck && !this.wait3) this.paintCard(c, this.card); if (this.bar && !this.layerSlate) { const p = r.prev ? Math.min(1, (n - r.at) / 560) : 1; drawBar(c, this.snap, this.theme, this.size2 === 'phone', { prev: r.prev, roll: p, turn: this.spin(n), tab: !this.low }); if (p < 1) this.dirty = true; else r.prev = ''; }
    const lg = this.layerSlate ? null : this.sponsorNow(); if (lg) { const k = Math.min(160 / lg.img.width, 80 / lg.img.height); c.drawImage(lg.img, 1216 - lg.img.width * k, 36, lg.img.width * k, lg.img.height * k); }
  }

  /** The sponsor logo on screen now, or null. */
  sponsorNow() { const l = this.sponOn ? this.sponsors.filter(s => s.logo && s.img) : []; return l.length ? l[this.sponI % l.length] : null; }
  /** Counts what sponsors really got on air. Nothing is counted while the stream is off. */
  count(id, k) { if (!this.encoding || !this.sink) return; const a = this.air[id] ||= {}; a[k] = (a[k] || 0) + 1; this.airNew = true; }
  /** A still card with both names, five seconds, as YouTube allows. */
  sponsorCard(id) { const s = this.sponsors.find(x => x.id === id); if (!s || this.slate) return false; this.spCard = { s, t0: now() }; this.straps = []; this.count(id, 'cards'); return true; }

  // ---- picture ----
  cover(v, id = null) { const W = this.canvas.width, H = this.canvas.height, w = v.videoWidth || v.displayWidth, h = v.videoHeight || v.displayHeight; if (!w) return false; const k = Math.max(W / w, H / h), f = id && filterOf(id, this.looks.get(id)); if (f) this.g.filter = f; this.g.drawImage(v, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); if (f) this.g.filter = 'none'; return true; }
  tick() { const n = now(); try { this.paint(n); } catch (e) { this.rescue(e, n); } }
  /** A graphic with a fault must never stop the stream: every graphic is taken off, and the camera or a plain page goes on. */
  rescue(e, n) {
    this.faults = (this.faults || 0) + 1; if (n - (this.faultAt ?? -1e9) > 5000) { this.faultAt = n; console.error('A graphic failed', e); setTimeout(() => this.emit('fault', e)); } const g = this.g, w = this.wipe; if (g.reset) g.reset(); else this.canvas.width = this.canvas.width; if (this.lg.reset) this.lg.reset(); else this.layer.width = this.layer.width; this.wipe = this.cardFx = this.deck = this.spCard = this.decision = null; this.wait3 = false; this.card = null; this.straps = []; this.banners = []; this.show.clear(); this.dirty = true; if (w && !w.done) try { w.mid(); } catch { /* the cut itself failed */ }
    try { const p = !this.slate && this.sources.get(this.program); if (!p || !this.cover(p.video, p.id)) { g.fillStyle = '#0a1030'; g.fillRect(0, 0, this.canvas.width, this.canvas.height); const l = logo('KPL'), h = this.canvas.height * .4; if (l) g.drawImage(l, (this.canvas.width - h) / 2, h * .75, h, h); } } catch { /* the last picture stays */ } try { this.done(n); } catch { /* the next picture comes in a moment */ }
  }
  paint(n) {
    const g = this.g, W = this.canvas.width, k = W / 1280; let drawn = false;
    if (this.encoding) this.film(n); const w0 = this.wipe; if (w0 && !w0.done && n - w0.t0 >= w0.ms / 2) { w0.done = true; w0.mid(); } const r = this.replay, tp = this.tape.on ? this.tape.cur : null; if (tp) drawn = this.cover(tp.v); else if (r?.on) drawn = this.drawReplay(n);
    if (n - (this.sponT || 0) >= 1000) { this.sponT = n; const s = this.sponsorNow(); if (this.slate) for (const x of this.sponsors.slice(0, 5)) this.count(x.id, 'sec'); else if (s && this.program) this.count(s.id, 'sec'); if (s && ++this.sponN >= (this.sponEvery || 20)) { this.sponN = 0; this.sponI++; this.dirty = true; } if (this.countdown && Date.now() > this.countdown && !this.over) { this.over = true; this.emit('breakover'); } else if (!this.countdown) this.over = false; }
    if (!drawn && !tp) {
      const p = this.sources.get(this.program), f = this.fade; if (f) { const a = (n - f.t0) / f.ms; const s = this.sources.get(f.from); if (a >= 1 || !s) this.fade = null; else { this.cover(s.video, s.id); g.globalAlpha = Math.max(0, a); } }
      drawn = p ? this.cover(p.video, p.id) : false; g.globalAlpha = 1; if (drawn && this.layout !== 'full' && !this.slate) this.pair(n);
    }
    g.save(); g.scale(k, k); if (tp) { this.drawWipe(g, n); g.restore(); return this.done(n); }
    const slate = !drawn || this.slate, big = this.size2 === 'phone', dk = this.deck?.on ? this.deck : null; if (slate) drawBreak(g, this.snap, { note: this.lostProgram && !this.slate ? t('Camera reconnecting') : pauseText(this.snap?.paused), until: this.slate ? this.countdown : null, sponsors: this.sponsors, lg: this.league, n: n - (this.breakAt || 0) }); else if (this.breakAt && !this.slate) this.breakAt = 0; if (slate && !this.breakAt) this.breakAt = n;
    if (!!slate !== !!this.layerSlate) { this.layerSlate = slate; this.dirty = true; } const low = this.show.low || !!this.banners[0]?.t0 || !!this.straps[0]?.t0; if (low !== this.low) { this.low = low; this.dirty = true; } if (!this.dirty && this.bar && !slate && this.anim && S3.on && n % 13000 < 1450) this.dirty = true;
    if (dk && !S3.draw(g, dk.kind, dk.d, n - dk.t0) && n - dk.t0 > 1500) { this.deck = null; this.cardFx = { t0: n, kind: this.card }; } if (dk) { this.drawWipe(g, n); g.restore(); return this.done(n); }
    if (this.dirty) this.paintLayer(n); if (!slate || this.card) g.drawImage(this.layer, 0, 0, 1280, 720); if (this.cardFx && this.snap && !this.wait3 && !this.deck) { const x = this.cardFx, a = n - x.t0; if (a >= (x.close ? 260 : 1200)) { this.cardFx = null; this.dirty = true; } else { g.save(); if (x.close) { g.globalAlpha = 1 - a / 260; g.translate(0, a / 260 * 40); } this.paintCard(g, x.kind, x.close ? 1 : a / 1200); g.restore(); } }
    const pq = this.popAt ? (n - this.popAt) / 620 : 1; if (pq >= 1) this.popAt = 0; else if (!slate && this.bar) { const y = barTop(this.theme, big), h = 684 - y; g.save(); g.beginPath(); g.roundRect(64, y, 1152, h, 14); g.clip(); const x = 64 + pq * 1500 - 200, l = g.createLinearGradient(x, 0, x + 200, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,.4)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(x + 60, y); g.lineTo(x + 260, y); g.lineTo(x + 200, y + h); g.lineTo(x, y + h); g.fill(); g.restore(); }
    if (this.snap?.paused && !slate && !r?.on) drawPause(g, this.snap.paused, Date.now()); if (this.ticker) drawTicker(g, this.ticker, this.theme, n); if (this.decision && !slate) drawDecision(g, this.decision, n);
    this.banners = this.banners.filter(b => b.t0 || n - b.at < 12000); const b = this.banners[0]; if (b && this.snap && !this.slate && !r?.on) { if (!b.t0) { b.t0 = n; if (b.sponsor) this.count(b.sponsor.id, b.kind); } const p = (n - b.t0) / 4500; if (p >= 1) this.banners.shift(); else drawBanner(g, b, this.snap, this.theme, p, big); } const w = this.straps[0]; if (!b && w && this.snap && !this.card && !slate && !r?.on && !this.spCard && !this.show.cur) { if (!w.t0) w.t0 = n; const p = (n - w.t0) / (w.ms || 6000); if (p >= 1) this.straps.shift(); else drawStrap(g, w, this.snap, this.theme, p, big); }
    if ((this.anim || this.show.busy) && this.snap && !this.slate && !r?.on) { const x = this.show.draw(g, n, { theme: this.theme, phone: big, bar: this.bar, card: !!this.card || !!this.spCard, banner: (c, b, p) => drawBanner(c, b, this.snap, this.theme, p, big) }); if (x?.kind === 'event' && x.d.sponsor) this.count(x.d.sponsor.id, x.d.g.kind); }
    if (this.spCard) { if (n - this.spCard.t0 >= 5000 || this.slate) this.spCard = null; else drawSponsor(g, this.spCard.s); } if (r?.on && this.replay) drawReplayTag(g); if (this.markAt) { if (n - this.markAt > 3000) this.markAt = 0; else drawMark(g, n - this.markAt); } this.drawWipe(g, n); g.restore(); if (this.program) this.lostProgram = null; this.done(n);
  }
  drawWipe(g, n) { const w = this.wipe; if (!w) return; const p = (n - w.t0) / w.ms; if (p >= 1) this.wipe = null; else wipe(g, p); }
  /** A gold sign in the corner for three seconds, to measure how late the video is on YouTube. */
  mark() { this.markAt = now(); }
  /** The picture is finished: to the big screen, then to the encoder. */
  done(n) { this.frames++; if (this.switchAt) { this.switchMs = now() - this.switchAt; this.switchAt = 0; } if (this.tv?.send && n - this.tv.at >= 32) { this.tv.at = n; try { this.tv.send(n); } catch { /* the big screen has just closed */ } } try { this.encodeFrame(n); } catch (e) { if (this.encoding) { this.encoding = false; this.emit('error', e.message); } } }

  // ---- encoder ----
  /** sink receives the encoded stream: config(avcC), video(data, key, us), audio(data, us), stats(), stop(). Without one this only measures speed. */
  async startEncoder({ size = 720, fps = 30, kbps, hevc = false, sink = null } = {}) {
    this.setSize(size); this.setFps(fps); this.targetKbps = this.kbps = kbps || bitrate(size, fps, 'normal', hevc); const c = await pickEncoder(size, this.kbps, fps, hevc) || (hevc ? await pickEncoder(size, this.kbps, fps) : null); if (!c) throw new Error(t('This browser cannot encode the stream at this size. Use Chrome or Edge, or choose a smaller size.'));
    this.config = c; await this.startAudio(); this.sink = sink; this.realSound = await canEncodeAac(); this.aac = new AacTrack((d, us) => { this.sink?.audio(d, us); this.copy?.audio(d, us); this.aring.push({ d, us }); if (this.aring.length > 1600) this.aring.splice(0, 100); }, this.realSound); this.aring = []; this.aac.onfail = () => { this.realSound = false; this.emit('soundlost'); }; this.avcC = null; this.skipped = 0;
    this.enc = new VideoEncoder({ output: (ch, m) => this.chunk(ch, m), error: e => { this.encoding = false; this.emit('error', e.message); } }); this.enc.configure(c); this.lastKey = 0; this.encoding = true; this.ring = []; this.ringBytes = 0; this.encoded = 0; this.slow = this.good = 0; clearInterval(this.st); if (sink) this.st = setInterval(() => { this.stats = sink.stats(); this.adapt(this.stats); this.emit('stats', this.stats); }, 1000);
  }
  /** A normal end: what was filmed until now still goes out. */
  async finish(ms) { if (!this.enc) return; this.encoding = false; try { await Promise.race([this.enc.flush(), new Promise(r => setTimeout(r, 2500))]); } catch { /* it had failed before */ }   /* a stuck encoder must not hold up the restart */ this.copy?.stop(); this.copy = null; try { await this.sink?.drain?.(ms); } catch { /* the line is down */ } this.stopEncoder(); }
  stopEncoder() { this.encoding = false; for (const b of this.buffers.values()) b.close(); this.buffers.clear(); this.copy?.stop(); this.copy = null; clearInterval(this.st); try { this.enc?.close(); } catch { /* already closed */ } this.enc = null; this.aac?.close(); this.aac = null; this.sink?.stop(); this.sink = null; this.stats = { state: 'off' }; this.avcC = null; }
  encodeFrame(n) {
    if (!this.encoding || this.enc.state !== 'configured') return; if (this.enc.encodeQueueSize > 3) { this.skipped = (this.skipped || 0) + 1; if (n - (this.fullAt ||= n) > 6000) { this.fullAt = 0; this.encoding = false; this.emit('error', t('The video encoder stopped answering.')); } return; } this.fullAt = 0;
    const key = this.forceKey || n - this.lastKey >= 2000; if (key) { this.lastKey = n; this.forceKey = false; } const f = new VideoFrame(this.canvas, { timestamp: Math.round(n * 1000) }); this.enc.encode(f, { keyFrame: key }); f.close();
  }
  chunk(ch, m) {
    if (m?.decoderConfig?.description) { const x = m.decoderConfig.description, d = new Uint8Array(x instanceof ArrayBuffer ? x.slice(0) : x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)); if (!this.avcC || this.avcC.length !== d.length || this.avcC.some((v, i) => v !== d[i])) { this.avcC = d; this.sink?.config(d, !/^avc/.test(this.config.codec)); this.copy?.config(this.format(d)); } this.decConfig = { codec: m.decoderConfig.codec, codedWidth: m.decoderConfig.codedWidth, codedHeight: m.decoderConfig.codedHeight, description: d }; }
    const b = new Uint8Array(ch.byteLength), key = ch.type === 'key'; ch.copyTo(b); this.sink?.video(b, key, ch.timestamp); this.copy?.video(b, key, ch.timestamp); this.encoded++; this.ring.push({ ts: ch.timestamp, key, data: b, cfg: this.decConfig }); this.ringBytes = (this.ringBytes || 0) + b.length; const old = ch.timestamp - 32e6; let i = 0; while (i < this.ring.length && (this.ring[i].ts < old || this.ringBytes > 8e7)) this.ringBytes -= this.ring[i++].data.length; if (i) this.ring.splice(0, i);
  }
  format(cfg = this.avcC) { return { cfg, hevc: !/^avc/.test(this.config.codec), w: this.canvas.width, h: this.canvas.height, codec: this.config.codec }; }
  /** The finished programme between two moments, graphics and sound included. Nothing is encoded again. */
  grab(from, to) { let i = this.ring.findIndex(c => c.ts >= from); if (i < 0 || !this.avcC) return null; while (i > 0 && !this.ring[i].key) i--; while (this.ring[i] && !this.ring[i].key) i++; const v = this.ring.slice(i).filter(c => c.ts <= to).map(c => ({ d: c.data, key: c.key, us: c.ts })); return v.length > 10 ? { f: this.format(), v, a: this.aring.filter(x => x.us >= v[0].us - 50000 && x.us <= to + 50000) } : null; }
  /** Lower the bitrate when the upload falls behind, warning first. Raise it again after 30 good seconds. */
  adapt(m) {
    if (m.state !== 'live' || !this.encoding) return;
    if (m.queueMs > 5000) { this.good = 0; this.slow++; if (this.slow === 1) this.emit('netwarn', true); if (this.slow >= 4 && this.kbps > this.targetKbps * .15) { this.setBitrate(Math.max(400, this.targetKbps * .12, this.kbps * .7)); this.slow = 1; } }
    else if (m.queueMs < 2500) { if (this.slow) { this.slow = 0; this.emit('netwarn', false); } if (++this.good >= 30 && this.kbps < this.targetKbps) { this.setBitrate(Math.min(this.targetKbps, this.kbps * 1.2)); this.good = 0; } }
  }
  setBitrate(k) { this.kbps = Math.round(k); this.config = { ...this.config, bitrate: this.kbps * 1000 }; this.enc.configure(this.config); this.forceKey = true; this.emit('bitrate', this.kbps); }

  /** Safety delay: takes everything out of the stream that has not left this device yet. Viewers see the break picture without sound instead. Returns the seconds. */
  dump() { const s = this.sink?.cut?.() || 0; this.forceKey = true; return s; }
  /** Encodes still pictures with the settings of the stream, for the seconds that were cut out. */
  async blanks(list, put) {
    const W = this.canvas.width, H = this.canvas.height, cv = new OffscreenCanvas(W, H), c = cv.getContext('2d', { alpha: false }); c.scale(W / 1280, W / 1280); drawBreak(c, this.snap, { note: t('We will be right back'), n: 0 }); let bad = null;
    const e = new VideoEncoder({ output: (ch, m) => { const x = m?.decoderConfig?.description, b = new Uint8Array(ch.byteLength); ch.copyTo(b); put(b, ch.type === 'key', x ? new Uint8Array(x instanceof ArrayBuffer ? x.slice(0) : x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)) : null); }, error: x => { bad = x; } }); e.configure(this.config);
    for (const x of list) { while (e.encodeQueueSize > 5 && !bad) await turn(); if (bad) break; const f = new VideoFrame(cv, { timestamp: Math.round(x.us) }); e.encode(f, { keyFrame: x.key }); f.close(); } if (bad) throw bad; await e.flush(); e.close();
  }

  // ---- replay ----
  /** Films every camera clean. When this device cannot keep up it keeps fewer angles, never a worse stream. */
  film(n) {
    if (!this.lagAt || n - this.lagAt > 5000) { const d = (this.skipped || 0) - (this.lag0 || 0), drawn = this.frames - (this.lagF || 0), late = this.lagAt && drawn < this.fps * (n - this.lagAt) / 1000 * .85; this.lag0 = this.skipped || 0; this.lagF = this.frames; if (this.lagAt && (d > this.fps || late)) { if (this.fast && [...this.buffers.values()].some(b => b.gap < 30)) { this.fast = false; for (const b of this.buffers.values()) b.slow(); } else if (this.reach > 1) { this.reach--; this.emit('reach', this.reach); } else if (this.anim && !this.animKeep) { this.anim = false; this.show.clear(); this.emit('calm'); } else if (this.reach > 0) { this.reach--; this.emit('reach', this.reach); } } this.lagAt = n; }
    for (const s of this.sources.values()) { const want = this.reach > 1 || this.airs(s.id) || (this.reach && s.id === this.next); let b = this.buffers.get(s.id); if (!want) continue; if (!b) { b = new CamBuffer(s, this.size >= 1080 && this.reach > 0 ? 1080 : 720, this.fast ? 60 : 30); this.buffers.set(s.id, b); } if (s.id === this.program) s.airAt = n; b.push(n); }
  }
  /** Cameras that can be shown again, the one on air first. */
  angles() { return [...this.sources.values()].filter(s => (this.buffers.get(s.id)?.ring.length || 0) > 15).sort((a, b) => (b.id === this.program) - (a.id === this.program) || (b.airAt || 0) - (a.airAt || 0)).map(s => s.id); }
  /** Plays the last seconds again, one angle after the other, with a wipe before, between and after. */
  startReplay(seconds = 8, speed = .5, cams = null) {
    if (this.replay) return false; const to = now() * 1000 - 100000, from = to - seconds * 1e6; let items = (cams || this.angles().slice(0, 1)).map(id => ({ id, label: this.sources.get(id)?.label, list: this.buffers.get(id)?.cut(from, to) })).filter(x => x.list);
    if (!items.length) { let i = this.ring.findIndex(c => c.ts >= from); while (i > 0 && !this.ring[i].key) i--; const list = this.ring.slice(Math.max(0, i)); if (!list[0]?.key || !list[0].cfg) return false; items = [{ list }]; }   // no camera buffer here: the programme itself
    const r = this.replay = { items, k: 0, speed, on: false, cur: null, q: [] }; this.load(r); this.swipe(() => { if (this.replay === r) r.on = true; }); this.emit('replay', true); return true;
  }
  swipe(mid, ms = 700) { this.wipe = { t0: now(), ms, mid, done: false }; }
  load(r) { const { list } = r.items[r.k]; r.q.forEach(f => f.close()); r.q = []; try { r.dec?.close(); } catch { /* closed */ } Object.assign(r, { list, i: 0, t0: 0, base: list[0].ts, end: list.at(-1).ts, going: false, cfg: list[0].cfg }); const d = r.dec = new VideoDecoder({ output: f => { if (this.replay !== r || r.dec !== d) f.close(); else r.q.push(f); }, error: () => this.endReplay(r) }); d.configure({ ...list[0].cfg, optimizeForLatency: true }); this.feed(r); }
  feed(r) { while (r.i < r.list.length && r.dec.state === 'configured' && r.dec.decodeQueueSize < 4 && r.q.length < 6) { const c = r.list[r.i]; if (c.cfg !== r.cfg) { if (!c.key) { r.i++; continue; } r.dec.configure({ ...c.cfg, optimizeForLatency: true }); r.cfg = c.cfg; } r.i++; r.dec.decode(new EncodedVideoChunk({ type: c.key ? 'key' : 'delta', timestamp: c.ts, data: c.data })); if (r.i === r.list.length) r.dec.flush().catch(() => {}); } }
  /** Back to the live picture with a wipe. Used by the button and at the end. */
  stopReplay() { const r = this.replay; if (!r || r.going) return; r.going = true; this.swipe(() => this.endReplay(r)); }
  endReplay(r = this.replay) { if (!r) return; r.q.forEach(f => f.close()); r.cur?.close(); r.q = []; r.cur = null; try { r.dec.close(); } catch { /* closed */ } if (this.replay === r) { this.replay = null; this.emit('replay', false); } }
  drawReplay(n) {
    const r = this.replay; this.feed(r); if (!r.t0 && r.q.length) r.t0 = n;
    if (r.t0) { const at = r.base + (n - r.t0) * 1000 * r.speed; while (r.q.length && r.q[0].timestamp <= at) { r.cur?.close(); r.cur = r.q.shift(); } if (at > r.end - 350000 * r.speed && !r.going) { r.going = true; this.swipe(() => { if (this.replay !== r) return; if (r.k + 1 < r.items.length) { r.k++; this.load(r); } else this.endReplay(r); }); } }
    return r.cur ? this.cover(r.cur, r.items[r.k]?.id) : false;
  }
  /** A new match: nothing of the old one may stay on screen. */
  fresh() { this.banners = []; this.straps = []; this.show.clear(); this.look({ card: null, decision: null }); this.cardFx = null; this.deck = null; this.wait3 = false; this.roll = { prev: '', at: 0 }; this.popAt = 0; this.dirty = true; }
  destroy() { this.tape.drop(); this.endScreen(); clearInterval(this.health); this.clock.terminate(); this.endReplay(); this.stopEncoder(); this.ac?.close(); for (const s of this.sources.values()) s.video.srcObject = null; this.sources.clear(); }
}
