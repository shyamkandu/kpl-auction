// AAC for the stream. Chrome on Android, Windows and Mac can encode it. Where a browser cannot, a silent track keeps the stream valid. SPDX-License-Identifier: GPL-3.0-only
export const SILENCE = new Uint8Array([0x21, 0x00, 0x49, 0x90, 0x02, 0x19, 0x00, 0x23, 0x80]), RATE = 48000;
const cfg = { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 128000 };
export async function canEncodeAac() { try { return !!globalThis.AudioEncoder && (await AudioEncoder.isConfigSupported(cfg)).supported; } catch { return false; } }
/** Feed 16-bit stereo PCM with its capture time. Emits raw AAC frames with steady timestamps. */
export class AacTrack {
  constructor(out, real) { this.out = out; this.real = real; this.base = null; this.n = 0; this.frames = 0; if (real) this.open(); }
  open() { this.enc = new AudioEncoder({ output: c => { const d = new Uint8Array(c.byteLength); c.copyTo(d); this.out(d, c.timestamp); }, error: () => { this.real = false; this.frames = Math.floor(this.n / 1024); this.onfail?.(); } }); this.enc.configure(cfg); }
  pcm(int16, us) {
    const count = int16.length / 2, want = this.base == null ? null : this.base + this.n / RATE * 1e6; if (want == null || Math.abs(us - want) > 120000) { this.base = us; this.n = 0; this.frames = 0; } const ts = this.base + this.n / RATE * 1e6; this.n += count;
    if (this.real) { if (this.enc.state === 'configured') { const a = new AudioData({ format: 's16', sampleRate: RATE, numberOfFrames: count, numberOfChannels: 2, timestamp: Math.round(ts), data: int16 }); this.enc.encode(a); a.close(); } return; }
    while ((this.frames + 1) * 1024 <= this.n) this.out(SILENCE, Math.round(this.base + this.frames++ * 1024 / RATE * 1e6));
  }
  close() { try { this.enc?.close(); } catch { /* already closed */ } }
}
