// Collects program audio as 16-bit stereo, reports the level and the loudness as broadcasters measure it (ITU-R BS.1770, LUFS).
class Biquad { constructor(b, a) { this.b = b; this.a = a; this.x1 = this.x2 = this.y1 = this.y2 = 0; } run(x) { const y = this.b[0] * x + this.b[1] * this.x1 + this.b[2] * this.x2 - this.a[0] * this.y1 - this.a[1] * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; } }
const shelf = () => new Biquad([1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, .73248077421585]), low = () => new Biquad([1, -2, 1], [-1.99004745483398, .99007225036621]), LU = p => p > 0 ? -.691 + 10 * Math.log10(p) : -99;
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Int16Array(4096); this.n = 0; this.peak = 0; this.f = [[shelf(), low()], [shelf(), low()]]; this.sum = 0; this.k = 0; this.last = []; this.hist = new Float64Array(700); this.cnt = new Uint32Array(700); this.port.onmessage = e => { if (e.data === 'reset') { this.hist.fill(0); this.cnt.fill(0); } }; }
  process(inputs) {
    const i = inputs[0], l = i[0], r = i[1] || l, F = this.f;
    for (let k = 0; k < 128; k++) { const a = l ? Math.max(-1, Math.min(1, l[k])) : 0, b = r ? Math.max(-1, Math.min(1, r[k])) : 0; this.peak = Math.max(this.peak, Math.abs(a), Math.abs(b)); this.buf[this.n++] = a * 32767; this.buf[this.n++] = b * 32767; const x = F[0][1].run(F[0][0].run(a)), y = F[1][1].run(F[1][0].run(b)); this.sum += x * x + y * y; }
    if ((this.k += 128) >= 4800) { this.last.push(this.sum / this.k); this.sum = 0; this.k = 0; if (this.last.length > 30) this.last.shift(); const mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), m = mean(this.last.slice(-4)), L = LU(m), h = Math.round((L + 70) * 10); if (this.last.length >= 4 && h >= 0 && h < 700) { this.hist[h] += m; this.cnt[h]++; } this.port.postMessage({ lufs: [L, LU(mean(this.last)), this.whole()] }); }
    if (this.n >= 4096) { this.port.postMessage({ pcm: this.buf.buffer, peak: this.peak }, [this.buf.buffer]); this.buf = new Int16Array(4096); this.n = 0; this.peak = 0; }
    return true;
  }
  /** Loudness of the whole programme: quiet moments do not count, 10 LU below the average at most. */
  whole() { let s = 0, n = 0; for (let i = 0; i < 700; i++) { s += this.hist[i]; n += this.cnt[i]; } if (!n) return -99; const from = Math.max(0, Math.round((LU(s / n) - 10 + 70) * 10)); s = n = 0; for (let i = from; i < 700; i++) { s += this.hist[i]; n += this.cnt[i]; } return n ? LU(s / n) : -99; }
}
registerProcessor('tap', Tap);
/** One commentator: brings a quiet or a loud voice to the same level. Silence between sentences is not raised. */
class Voice extends AudioWorkletProcessor {
  constructor() { super(); this.g = 1; this.p = 0; this.on = true; this.port.onmessage = e => { this.on = !!e.data; }; }
  process([i], [o]) {
    const n = o[0].length, a = i[0]; if (!a) return true; let s = 0; for (const c of i) for (let k = 0; k < n; k++) s += c[k] * c[k]; s /= n * i.length;
    this.p += (s - this.p) * (s > this.p ? .08 : .008); const rms = Math.sqrt(this.p), want = !this.on ? 1 : rms > .0056 ? Math.min(9, Math.max(.3, .138 / rms)) : this.g, g0 = this.g; this.g += (want - this.g) * (want < this.g ? .03 : .0025);
    for (let c = 0; c < o.length; c++) { const x = i[c] || a, y = o[c]; for (let k = 0; k < n; k++) y[k] = x[k] * (g0 + (this.g - g0) * k / n); } return true;
  }
}
registerProcessor('voice', Voice);
/** The master: input 0 is voices, input 1 is the ground, input 2 is music and played clips. Evens out the ground, lowers it and the music while somebody talks, closes the ground for music from loudspeakers, and never lets the sum go over the ceiling. */
const D = 240, CEIL = .85;
class Master extends AudioWorkletProcessor {
  constructor() { super(); this.d = [new Float32Array(D), new Float32Array(D)]; this.need = new Float32Array(D).fill(1); this.box = new Float32Array(D).fill(1); this.sum = D; this.i = 0; this.q = []; this.t = 0; this.rel = 1; this.ground = 1; this.music = 1; this.hold = 0; this.quiet = 0; this.gp = 0; this.gg = 1; this.set = { duck: true, guard: false, even: true }; this.port.onmessage = e => { Object.assign(this.set, e.data); }; }
  process([v, g, m], [o]) {
    const n = o[0].length, vl = v[0], vr = v[1] || vl, gl = g[0], gr = g[1] || gl, ml = m?.[0], mr = m?.[1] || ml; let s = 0; if (vl) for (let k = 0; k < n; k++) s += vl[k] * vl[k]; if (Math.sqrt(s / n) > .02) { this.hold = 150; this.quiet = 0; } else { if (this.hold > 0) this.hold--; this.quiet++; }   // 150 blocks are 0.4 s
    /* the ground on its own fills the silence when nobody has talked for six seconds; next to commentary it stays an atmosphere */ let e = 0; if (gl) for (let k = 0; k < n; k++) e += gl[k] * gl[k]; e /= n; this.gp += (e - this.gp) * (e > this.gp ? .004 : .0009); const gr0 = Math.sqrt(this.gp), aim = this.quiet > 2250 ? .1 : .055, gw = !this.set.even ? 1 : gr0 > .0012 ? Math.min(7, Math.max(.2, aim / gr0)) : this.gg, step = gw < this.gg ? .004 : .0008;
    const want = this.set.guard ? 0 : this.set.duck && this.hold ? .32 : 1, k1 = want < this.ground ? .0012 : .00004, mw = this.set.duck && this.hold ? .3 : 1, k2 = mw < this.music ? .0012 : .00005; this.gg += (gw - this.gg) * step;
    for (let k = 0; k < n; k++) {
      this.ground += (want - this.ground) * k1; this.music += (mw - this.music) * k2; const q0 = this.ground * this.gg, L = (vl ? vl[k] : 0) + (gl ? gl[k] : 0) * q0 + (ml ? ml[k] : 0) * this.music, R = (vr ? vr[k] : 0) + (gr ? gr[k] : 0) * q0 + (mr ? mr[k] : 0) * this.music, pk = Math.max(Math.abs(L), Math.abs(R)), x = pk > CEIL ? CEIL / pk : 1, q = this.q, i = this.i;
      while (q.length && q[q.length - 1][1] >= x) q.pop(); q.push([this.t, x]); while (q[0][0] < this.t - D) q.shift(); this.t++; const mn = q[0][1]; this.rel = mn < this.rel ? mn : this.rel + (mn - this.rel) * .0002;   // the lowest gain needed in the next 5 ms, then a slow way back
      this.sum += this.rel - this.box[i]; this.box[i] = this.rel; const a = Math.min(1, this.sum / D), l = this.d[0][i], r = this.d[1][i]; this.d[0][i] = L; this.d[1][i] = R; o[0][k] = l * a; if (o[1]) o[1][k] = r * a; this.i = (i + 1) % D;
    } if (this.t % 48000 < n) { let z = 0; for (const b of this.box) z += b; this.sum = z; } return true;
  }
}
registerProcessor('master', Master);
