// How players move: batting, bowling, throwing, celebrating. All movements are functions of time, so they can be drawn at any moment. SPDX-License-Identifier: GPL-3.0-only
import { T, cl, ease, TAU } from './engine.js'; import { stand, between } from './people.js';
const V = a => new T.Vector3(...a), N = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
/** Both hands on a bat. grip: middle of the handle, up: from the toe to the end of the handle, face: where the blade looks. Returns the hands and puts the bat there. */
export function hold(bat, grip, up, face) {
  const u = N(up), g = V(grip), y = V(u), z = V(face), x = new T.Vector3().crossVectors(y, z).normalize(), z2 = new T.Vector3().crossVectors(x, y).normalize(); if (bat) { bat.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z2)); bat.position.copy(g).addScaledVector(y, -.705); }
  const at = k => g.clone().addScaledVector(y, k); return { hL: at(.075).toArray(), hR: at(-.045).toArray() };
}
/** A right-handed batter seen from himself: the bowler is to his left (x), he stands sideways and looks over his shoulder. Times are around the moment the ball meets the bat (0). */
const KEYS = [
  { at: -9e9, grip: [.02, .84, .3], up: [.1, 1, .12], face: [1, .1, .25], chest: [.26, -.05, 0], head: [.08, 1.12, 0], hips: [0, -.075, 0], hipTurn: [.1, 0, 0], fL: [.24, 0, .04, 0, .25], fR: [-.2, 0, 0, 0, 0] },
  { at: -520, grip: [.02, .86, .3], up: [.12, 1, .12], face: [1, .1, .25], chest: [.27, -.05, 0], head: [.09, 1.15, 0], hips: [0, -.085, 0], hipTurn: [.1, 0, 0], fL: [.24, 0, .04, 0, .25], fR: [-.2, 0, 0, 0, 0] },
  { at: -210, grip: [-.2, 1.08, .28], up: [.55, -.72, .1], face: [.5, .7, .3], chest: [.2, -.3, .05], head: [.12, 1.05, 0], hips: [.03, -.11, 0], hipTurn: [.1, -.1, 0], fL: [.42, .05, .05, -.2, .4], fR: [-.2, 0, 0, 0, 0] },
  { at: 0, grip: [.24, .88, .36], up: [-.05, 1, -.1], face: [1, .3, .15], chest: [.26, .22, .05], head: [.22, .95, 0], hips: [.13, -.15, .02], hipTurn: [.12, .2, 0], fL: [.52, 0, .06, 0, .7], fR: [-.2, .02, 0, .35, .1] },
  { at: 170, grip: [.42, 1.28, .36], up: [-.55, -.45, -.35], face: [.4, .8, .2], chest: [.02, .8, .04], head: [-.1, 1.0, 0], hips: [.2, -.1, .03], hipTurn: [.05, .6, 0], fL: [.52, 0, .06, 0, .8], fR: [-.18, .06, .02, .7, .3] },
  { at: 430, grip: [.2, 1.55, .12], up: [.35, -.8, .5], face: [0, .3, 1], chest: [-.1, 1.15, .02], head: [-.25, 1.1, 0], hips: [.22, -.06, .04], hipTurn: [0, .85, 0], fL: [.52, 0, .06, 0, .9], fR: [-.16, .07, .04, .8, .5] },
  { at: 1300, grip: [.22, 1.5, .14], up: [.35, -.78, .5], face: [0, .3, 1], chest: [-.08, 1.12, .02], head: [-.22, 1.1, 0], hips: [.21, -.05, .04], hipTurn: [0, .82, 0], fL: [.52, 0, .06, 0, .9], fR: [-.16, .06, .04, .7, .5] },
  { at: 2300, grip: [.02, .86, .3], up: [.1, 1, .12], face: [1, .1, .25], chest: [.22, .1, 0], head: [.06, .9, 0], hips: [0, -.06, 0], hipTurn: [.08, .05, 0], fL: [.24, 0, .04, 0, .25], fR: [-.2, 0, 0, 0, 0] },
];
const key = (K, t) => { let i = 0; while (i < K.length - 1 && t >= K[i + 1].at) i++; const a = K[i], b = K[i + 1]; if (!b || a.at < -1e8) return a; const k = ease(cl(t, a.at, b.at)), o = {}; for (const n in a) if (n !== 'at') o[n] = mix(a[n], b[n], k); return o; };
export function bat(ms, blade, soft = 0) { const q = key(KEYS, ms), tap = ms < -520 ? Math.max(0, Math.sin(ms / 160)) * .02 : 0, h = hold(blade, [q.grip[0], q.grip[1] + tap, q.grip[2]], q.up, q.face); return { ...q, ...h, eL: [.6, -.1, -.6], eR: [-.7, -.5, -.5], curl: .95, kL: [.3, 0, 1], kR: [-.2, 0, 1], look: [0, .1], soft }; }
/** Runs with long steps. phase counts strides. */
export function run(phase, k = 1) { const leg = p => { p = ((p % 1) + 1) % 1; const st = .36; if (p < st) { const q = p / st; return [.5 - q * .98, q > .7 ? (q - .7) * .4 : 0, q > .6 ? (q - .6) * 2.2 : 0]; } const q = (p - st) / (1 - st), e = ease(q); return [-.48 + e * .98, .12 * (1 - q) + Math.sin(q * Math.PI) * .34, .88 * (1 - q)]; }, a = leg(phase), b = leg(phase + .5), w = phase * TAU, s = Math.cos(w); return { hips: [0, -.07 + Math.abs(Math.sin(w)) * .05, 0], hipTurn: [.12, -s * .16, 0], chest: [.2, s * .22, 0], head: [.02, 0, 0], fL: [.07, a[1] * k, a[0] * k, a[2]], fR: [-.07, b[1] * k, b[0] * k, b[2]], hL: [.22, 1.08 - s * .13, -s * .32 + .1], hR: [-.22, 1.08 + s * .13, s * .32 + .1], eL: [.3, -.5, -1], eR: [-.3, -.5, -1], curl: .7 }; }
/** Bowling with the right arm over. 0 is the moment the ball leaves the hand. Before the jump the bowler runs; the caller moves him forward. */
export function bowl(ms) {
  const arm = a => [-.24 - Math.sin(Math.abs(a)) * .02, 1.42 + Math.cos(a) * .6, Math.sin(a) * .56]; if (ms < -620) return run(ms / 640 + 4);
  const g = { at: -330, hips: [0, .1, 0], hipTurn: [0, -.95, 0], chest: [-.1, -1.15, .12], head: [.05, -.1, 0], fL: [.1, .42, .3, .2], fR: [-.1, .12, -.12, .4], hL: [.2, 1.86, .2], hR: [-.22, 1.2, .12] }, a = { at: -150, hips: [0, -.05, 0], hipTurn: [.02, -.8, 0], chest: [-.16, -1, .2], head: [.05, 0, 0], fL: [.12, .2, .72, -.35], fR: [-.12, 0, -.3, .1], hL: [.24, 1.78, .5], hR: [-.28, 1.0, -.45] }, b = { at: 0, hips: [0, -.1, .14], hipTurn: [.18, -.15, 0], chest: [.34, .1, .3], head: [.1, .05, 0], fL: [.1, 0, .66, 0], fR: [-.14, .1, -.5, .9], hL: [.2, .95, .28], hR: arm(.12) }, c = { at: 230, hips: [0, -.14, .42], hipTurn: [.4, .55, 0], chest: [.85, .7, .1], head: [.25, .3, 0], fL: [.08, 0, .6, 0], fR: [-.14, .3, .1, .7], hL: [.3, .95, -.35], hR: [.3, .62, .62] }, d = { at: 620, hips: [0, -.07, .9], hipTurn: [.18, .15, 0], chest: [.3, .15, 0], head: [.05, 0, 0], fL: [.1, .1, .6, .5], fR: [-.1, 0, 1.25, 0], hL: [.25, 1.0, .85], hR: [-.25, 1.0, 1.1] };
  const r = run(-620 / 640 + 4), K = [{ at: -620, hips: r.hips, hipTurn: r.hipTurn, chest: r.chest, head: r.head, fL: r.fL, fR: r.fR, hL: r.hL, hR: r.hR }, g, a, b, c, d], q = ms > 620 ? null : key(K, ms); if (!q) { const s = stand(ms), k = ease(cl(ms, 620, 1300)); return between({ ...d, curl: .5 }, { ...s, hips: [0, -.03, .9], fL: [.14, 0, .85], fR: [-.14, 0, 1.0], hL: [.2, 1.0, 1.15], hR: [-.2, 1.0, 1.15], chest: [.25, 0, 0] }, k); }
  if (ms > -150 && ms <= 0) { const w = -2.45 + cl(ms, -150, 0) * 2.57; q.hR = arm(w); } else if (ms > -330 && ms <= -150) q.hR = mix(g.hR, arm(-2.45), ease(cl(ms, -330, -150))); return { ...q, eL: [.6, -.4, -.4], eR: [-.6, 0, -.6], curl: ms < 0 ? .6 : .2 };
}
/** Both arms up, jumping. */
export function cheer(ms, seed = 0) { const p = ((ms / 640 + seed) % 1 + 1) % 1, j = Math.max(0, Math.sin(p * Math.PI * 2)) * .2, c = p > .5 ? Math.sin((p - .5) * TAU) * .07 : 0, w = Math.sin(ms / 170 + seed * 7) * .05; return { hips: [0, j - c - .02, 0], hipTurn: [0, Math.sin(seed * 9) * .1, 0], chest: [-.08, 0, w * .5], head: [-.2, Math.sin(ms / 700 + seed) * .2, 0], fL: [.13, j, -.02, j * 2.2, .2], fR: [-.13, j * .96, -.04, j * 2.4, -.2], hL: [.34 + w, 1.98 + j, .1], hR: [-.34 + w, 1.96 + j, .1], eL: [1, -.2, .2], eR: [-1, -.2, .2], curl: .75 }; }
/** One arm up with something in the hand, the other on the hip. */
export function raise(ms, seed = 0) { const s = Math.sin(ms / 420 + seed) * .03; return { ...stand(ms, seed), chest: [-.05, .05, 0], head: [-.12, .1, 0], hR: [-.3, 1.98 + s, .14], eR: [-1, -.2, .2], hL: [.24, 1.0, .06], eL: [1, .1, -.5], curlR: .9, curlL: .5 }; }
/** Arms folded in front of the chest. */
export function folded(ms, seed = 0) { return { ...stand(ms, seed), chest: [-.03, 0, 0], hL: [-.13, 1.2, .24], hR: [.13, 1.16, .27], eL: [.9, -.35, .1], eR: [-.9, -.35, .1], curl: .5, tL: 1, tR: 1 }; }
/** Hands on the hips. */
export function akimbo(ms, seed = 0) { return { ...stand(ms, seed), hL: [.2, 1.0, .05], hR: [-.2, 1.0, .05], eL: [1, .1, -.4], eR: [-1, .1, -.4], curl: .6 }; }
/** Applause. */
export function clap(ms, seed = 0) { const c = 1 + Math.sin(ms / 95 + seed); return { ...stand(ms, seed), head: [-.03, .15, 0], hL: [.045 + .06 * c, 1.24, .32], hR: [-.045 - .06 * c, 1.22, .32], eL: [.8, -.6, -.2], eR: [-.8, -.6, -.2], curl: .08, tL: -.2, tR: -.2 }; }
export { stand };
