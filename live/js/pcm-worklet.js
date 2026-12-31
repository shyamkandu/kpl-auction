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
/** One commentator: brings a quiet or a loud voice to the same level. Silence between sentences is not raised. */
class Voice extends AudioWorkletProcessor {
  constructor() { super(); this.g = 1; this.p = 0; this.on = true; this.port.onmessage = e => { this.on = !!e.data; }; }
  process([i], [o]) {
    const n = o[0].length, a = i[0]; if (!a) return true; let s = 0; for (const c of i) for (let k = 0; k < n; k++) s += c[k] * c[k]; s /= n * i.length;
    this.p += (s - this.p) * (s > this.p ? .08 : .008); const rms = Math.sqrt(this.p), want = !this.on ? 1 : rms > .0056 ? Math.min(8, Math.max(.3, .11 / rms)) : this.g, g0 = this.g; this.g += (want - this.g) * (want < this.g ? .03 : .0025);
    for (let c = 0; c < o.length; c++) { const x = i[c] || a, y = o[c]; for (let k = 0; k < n; k++) y[k] = x[k] * (g0 + (this.g - g0) * k / n); } return true;
  }
}
registerProcessor('voice', Voice);
/** The master: input 0 is voices, input 1 is the ground. Lowers the ground while somebody talks, closes it for music, and never lets the sum go over the ceiling. */
const D = 240, CEIL = .85;
class Master extends AudioWorkletProcessor {
  constructor() { super(); this.d = [new Float32Array(D), new Float32Array(D)]; this.need = new Float32Array(D).fill(1); this.box = new Float32Array(D).fill(1); this.sum = D; this.i = 0; this.q = []; this.t = 0; this.rel = 1; this.ground = 1; this.hold = 0; this.set = { duck: true, guard: false }; this.port.onmessage = e => { Object.assign(this.set, e.data); }; }
  process([v, g], [o]) {
    const n = o[0].length, vl = v[0], vr = v[1] || vl, gl = g[0], gr = g[1] || gl; let s = 0; if (vl) for (let k = 0; k < n; k++) s += vl[k] * vl[k]; if (Math.sqrt(s / n) > .02) this.hold = 150; else if (this.hold > 0) this.hold--;   // 150 blocks are 0.4 s
    const want = this.set.guard ? 0 : this.set.duck && this.hold ? .32 : 1, k1 = want < this.ground ? .0012 : .00004;
    for (let k = 0; k < n; k++) {
      this.ground += (want - this.ground) * k1; const L = (vl ? vl[k] : 0) + (gl ? gl[k] : 0) * this.ground, R = (vr ? vr[k] : 0) + (gr ? gr[k] : 0) * this.ground, pk = Math.max(Math.abs(L), Math.abs(R)), x = pk > CEIL ? CEIL / pk : 1, q = this.q, i = this.i;
      while (q.length && q[q.length - 1][1] >= x) q.pop(); q.push([this.t, x]); while (q[0][0] < this.t - D) q.shift(); this.t++; const m = q[0][1]; this.rel = m < this.rel ? m : this.rel + (m - this.rel) * .0002;   // the lowest gain needed in the next 5 ms, then a slow way back
      this.sum += this.rel - this.box[i]; this.box[i] = this.rel; const a = Math.min(1, this.sum / D), l = this.d[0][i], r = this.d[1][i]; this.d[0][i] = L; this.d[1][i] = R; o[0][k] = l * a; if (o[1]) o[1][k] = r * a; this.i = (i + 1) % D;
    } if (this.t % 48000 < n) { let z = 0; for (const b of this.box) z += b; this.sum = z; } return true;
  }
}
registerProcessor('master', Master);
