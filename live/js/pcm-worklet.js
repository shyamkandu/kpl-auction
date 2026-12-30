// Collects program audio as 16-bit stereo and reports the level.
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Int16Array(4096); this.n = 0; this.peak = 0; }
  process(inputs) {
    const i = inputs[0], l = i[0], r = i[1] || l;
    for (let k = 0; k < 128; k++) { const a = l ? Math.max(-1, Math.min(1, l[k])) : 0, b = r ? Math.max(-1, Math.min(1, r[k])) : 0; this.peak = Math.max(this.peak, Math.abs(a), Math.abs(b)); this.buf[this.n++] = a * 32767; this.buf[this.n++] = b * 32767; }
    if (this.n >= 4096) { this.port.postMessage({ pcm: this.buf.buffer, peak: this.peak }, [this.buf.buffer]); this.buf = new Int16Array(4096); this.n = 0; this.peak = 0; }
    return true;
  }
}
registerProcessor('tap', Tap);
