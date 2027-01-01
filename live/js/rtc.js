// SPDX-License-Identifier: GPL-3.0-only
// Direct phone-to-phone media and data (WebRTC). On one Wi-Fi the video stays on that Wi-Fi. STUN only helps phones on different networks find each other.
export const net = { ice: [], turn: null };   // ice comes from data/config.json, turn from the organiser's settings
const rtcConfig = () => ({ iceServers: [...(net.ice.length ? [{ urls: net.ice }] : []), ...(net.turn ? [net.turn] : [])], bundlePolicy: 'max-bundle' });
/** A server that passes the video on when two networks do not let phones talk directly. Accepts what providers show: address, user name, password. */
export function turnOf({ url, user, pass } = {}) { const l = String(url || '').split(/[\s,]+/).filter(Boolean).map(u => /^turns?:/i.test(u) ? u : 'turn:' + u).filter(u => /^turns?:[\w.[\]:-]+(\?transport=(udp|tcp))?$/i.test(u)).slice(0, 4); return l.length && user && pass ? { urls: l, username: String(user), credential: String(pass) } : null; }
/** Asks that server for a place. Says how long it took, or null when it did not answer or refused the password. */
export async function turnTest(s, ms = 9000) { const t0 = performance.now(), pc = new RTCPeerConnection({ iceServers: [s], iceTransportPolicy: 'relay' }); pc.createDataChannel('t'); try { return await new Promise(async ok => { setTimeout(() => ok(null), ms); pc.onicecandidate = e => { if (e.candidate && / typ relay /.test(e.candidate.candidate)) ok(Math.round(performance.now() - t0)); else if (!e.candidate) ok(null); }; await pc.setLocalDescription(await pc.createOffer()); }); } finally { pc.close(); } }
const dataChannel = pc => pc.createDataChannel('c', { negotiated: true, id: 1 });
export const SIZES = { 480: [854, 480], 720: [1280, 720], 1080: [1920, 1080], 1440: [2560, 1440], 2160: [3840, 2160] };
/** Asks for a size and takes the closest one the camera offers. The real size is read from the track afterwards. */
export async function openCamera({ facing = 'environment', size = 1080, fps = 30, audio = true, deviceId } = {}) {
  const [width, height] = SIZES[size] || SIZES[720];
  return navigator.mediaDevices.getUserMedia({ video: { ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: facing }), width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: fps } }, audio: audio ? { echoCancellation: false, noiseSuppression: false, autoGainControl: true } : false });
}
export function caps(track) { const c = track.getCapabilities?.() || {}; return { zoom: c.zoom ? { min: c.zoom.min, max: c.zoom.max, step: c.zoom.step || .1 } : null, torch: !!c.torch, exposure: !!c.exposureMode?.includes('manual'), focus: !!c.focusMode?.includes('manual'), ev: c.exposureCompensation?.max > c.exposureCompensation?.min ? { min: c.exposureCompensation.min, max: c.exposureCompensation.max, step: c.exposureCompensation.step || .1 } : null, wb: c.whiteBalanceMode?.includes('manual') && c.colorTemperature?.max > c.colorTemperature?.min ? { min: c.colorTemperature.min, max: c.colorTemperature.max, step: c.colorTemperature.step || 50 } : null }; }
export async function control(track, k, v) {
  const c = k === 'zoom' ? { zoom: v } : k === 'torch' ? { torch: v } : k === 'exposure' ? { exposureMode: v ? 'manual' : 'continuous' } : k === 'focus' ? { focusMode: v ? 'manual' : 'continuous' } : k === 'ev' ? { exposureCompensation: +v } : k === 'wb' ? v ? { whiteBalanceMode: 'manual', colorTemperature: +v } : { whiteBalanceMode: 'continuous' } : null; if (c) await track.applyConstraints({ advanced: [c] });
}
const rank = c => ({ 'video/H265': 0, 'video/H264': 1, 'video/VP9': 2 })[c.mimeType] ?? 3;   // large pictures need the most efficient hardware codec
/** Phone side: opens the direct link, with a camera stream when there is one. send() carries signalling to the control room. */
export class CameraSender {
  constructor(stream, send) { this.stream = stream; this.send = send; this.quality = 'low'; }
  async start() {
    this.stop(); const n = this.n = (this.n || 0) + 1; const pc = this.pc = new RTCPeerConnection(rtcConfig()); this.ondc?.(dataChannel(pc)); if (this.stream) { this.addMedia(pc); this.back = pc.addTransceiver('audio', { direction: 'recvonly' }); pc.ontrack = e => { if (this.pc === pc) this.onback?.(new MediaStream([e.track])); }; }
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.send({ k: 'ice', n, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (this.pc !== pc) return; this.onstate?.(pc.connectionState); if (pc.connectionState === 'failed') this.again(500); if (pc.connectionState === 'disconnected') this.again(2500); };
    await pc.setLocalDescription(await pc.createOffer()); if (this.pc === pc) { this.send({ k: 'offer', n, sdp: pc.localDescription.sdp, back: this.back?.mid ?? null }); this.again(7000); }   // tries again when the offer or answer was lost
  }
  addMedia(pc) {
    const v = this.stream.getVideoTracks()[0], a = this.stream.getAudioTracks()[0]; if (!v) { if (a) pc.addTransceiver(a, { direction: 'sendonly', streams: [this.stream] }); return; } v.contentHint = 'motion';
    this.v = pc.addTransceiver(v, { direction: 'sendonly', streams: [this.stream], sendEncodings: [this.encoding()] }); if (a) pc.addTransceiver(a, { direction: 'sendonly', streams: [this.stream] });
    const list = RTCRtpSender.getCapabilities('video').codecs; try { this.v.setCodecPreferences(this.height() >= 1400 ? [...list].sort((a, b) => rank(a) - rank(b)) : [...list.filter(c => c.mimeType === 'video/H264'), ...list.filter(c => c.mimeType !== 'video/H264')]); } catch { /* keep the browser order */ }
  }
  again(ms) { clearTimeout(this.rt); this.rt = setTimeout(() => { if (this.isUp && !this.isUp()) return;   // the Director is away; a new offer goes out when it returns
    if (this.pc && this.pc.connectionState !== 'connected') this.start().catch(() => this.again(2000)); }, ms); }
  encoding() { if (this.quality === 'mid') return { scaleResolutionDownBy: Math.max(1, this.height() / 720), maxBitrate: 3e6, maxFramerate: 30 };   /* good enough to be shown again as a second angle */ return this.quality === 'full' ? { scaleResolutionDownBy: 1, maxBitrate: this.rate(), maxFramerate: 60, priority: 'high' } : { scaleResolutionDownBy: Math.max(1, this.height() / 180), maxBitrate: 300e3, maxFramerate: 15 }; }
  height() { const s = this.stream?.getVideoTracks()[0]?.getSettings() || {}; return Math.min(s.width || 1280, s.height || 720); }
  rate() { const h = this.height(); return h >= 2000 ? 28e6 : h >= 1400 ? 16e6 : h >= 1000 ? 10e6 : h >= 700 ? 5e6 : 2.5e6; }
  async setQuality(q) { this.quality = q; const s = this.v?.sender; if (!s) return; const p = s.getParameters(); if (!p.encodings?.length) return; Object.assign(p.encodings[0], this.encoding()); await s.setParameters(p).catch(() => {}); }
  /** n numbers each attempt, so an answer to an older offer is never applied to a newer one. */
  async receive(m) { if (!this.pc || m.n !== this.n) return; if (m.k === 'answer') { if (this.pc.signalingState !== 'have-local-offer') return; await this.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); for (const c of this.iceq || []) await this.pc.addIceCandidate(c).catch(() => {}); this.iceq = null; } else if (m.k === 'ice') { if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.c).catch(() => {}); else (this.iceq ??= []).push(m.c); } }
  async replace(stream) { this.stream = stream; if (this.pc) for (const s of this.pc.getSenders()) { const tr = stream.getTracks().find(x => x.kind === s.track?.kind); if (tr) await s.replaceTrack(tr); } await this.setQuality(this.quality); }
  stop() { clearTimeout(this.rt); const p = this.pc; this.pc = null; this.iceq = null; if (p) p.close(); }
}
/** Director side, one per camera. */
export class CameraReceiver {
  constructor(send, onstream, ondc) { this.send = send; this.onstream = onstream; this.ondc = ondc; }
  async receive(m) {
    if (m.k === 'offer') {
      this.close(); const n = this.n = m.n; const pc = this.pc = new RTCPeerConnection(rtcConfig()); const early = (this.early || []).filter(x => x.n === n).map(x => x.c); this.early = null; this.ondc?.(dataChannel(pc));
      pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.send({ k: 'ice', n, c: e.candidate.toJSON() }); };
      pc.ontrack = e => { if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 60; const s = this.stream = e.streams[0] || new MediaStream([e.track]); this.onstream(s); };
      await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); for (const c of early.concat((this.early || []).filter(x => x.n === n).map(x => x.c))) await pc.addIceCandidate(c).catch(() => {}); this.early = null; const x = m.back != null && pc.getTransceivers().find(k => k.mid === String(m.back)); this.way = null; if (x) { x.direction = 'sendonly'; this.way = x.sender; await this.setReturn(this.ret); } await pc.setLocalDescription(await pc.createAnswer()); if (this.pc === pc) this.send({ k: 'answer', n, sdp: pc.localDescription.sdp });
    } else if (m.k === 'ice') { if (this.pc?.remoteDescription && this.n === m.n) await this.pc.addIceCandidate(m.c).catch(() => {}); else (this.early ??= []).push(m); }
  }
  /** Sound for the phone's earphones: the director, and for a commentator also the ground. */
  async setReturn(track) { this.ret = track || null; if (this.way && this.way.track !== this.ret) await this.way.replaceTrack(this.ret).catch(() => {}); }
  async delay() { if (!this.pc) return null; let rtt = null, jb = null; (await this.pc.getStats()).forEach(r => { if (r.type === 'candidate-pair' && r.nominated) rtt = r.currentRoundTripTime * 1000; if (r.type === 'inbound-rtp' && r.kind === 'video' && r.jitterBufferEmittedCount) jb = r.jitterBufferDelay / r.jitterBufferEmittedCount * 1000; }); return { rtt, jb }; }
  close() { const p = this.pc; this.pc = null; if (p) p.close(); }
}
