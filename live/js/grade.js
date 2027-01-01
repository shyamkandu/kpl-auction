// Makes the cameras look alike: light, contrast, warmth and colour strength for each one, or matched to another camera with one tap. SPDX-License-Identifier: GPL-3.0-only
export const PLAIN = { bright: 0, contrast: 0, warm: 0, sat: 0, gain: null }, isPlain = l => !l || !(l.bright || l.contrast || l.warm || l.sat || l.gain);
const mul = (a, b) => { const o = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) o.push([0, 1, 2, 3].reduce((s, k) => s + a[r * 5 + k] * b[k * 5 + c], c === 4 ? a[r * 5 + 4] : 0)); return o; };
/** One colour matrix for everything. Every control runs from -1 to 1. */
export function matrix(l) {
  const b = 2 ** (l.bright * .9), w = l.warm, G = l.gain || [1, 1, 1], g = [b * (1 + .2 * w) * G[0], b * (1 + .02 * w) * G[1], b * (1 - .24 * w) * G[2]], s = 1 + l.sat * .7, c = 1 + l.contrast * .45, o = .5 * (1 - c), R = .2126, Y = .7152, B = .0722;
  const gains = [g[0], 0, 0, 0, 0, 0, g[1], 0, 0, 0, 0, 0, g[2], 0, 0, 0, 0, 0, 1, 0], sat = [R + (1 - R) * s, Y - Y * s, B - B * s, 0, 0, R - R * s, Y + (1 - Y) * s, B - B * s, 0, 0, R - R * s, Y - Y * s, B + (1 - B) * s, 0, 0, 0, 0, 0, 1, 0], con = [c, 0, 0, 0, o, 0, c, 0, 0, o, 0, 0, c, 0, o, 0, 0, 0, 1, 0]; return mul(con, mul(sat, gains));
}
const NS = 'http://www.w3.org/2000/svg'; let root = null, can;
/** Can this browser colour the stream? Safari cannot. */
export const canGrade = () => can ??= typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
/** Keeps the filter of one camera up to date. The same filter colours the stream and the small picture. Returns its name for CSS and canvas, or ''. */
export function filterOf(id, look) {
  if (isPlain(look) || !canGrade()) return ''; const key = 'grade-' + String(id).replace(/[^\w-]/g, ''); if (!root) { root = document.createElementNS(NS, 'svg'); root.setAttribute('width', 0); root.setAttribute('height', 0); root.setAttribute('aria-hidden', 'true'); root.style.position = 'absolute'; document.body.append(root); }
  let f = document.getElementById(key); if (!f) { f = document.createElementNS(NS, 'filter'); f.id = key; f.setAttribute('color-interpolation-filters', 'sRGB'); for (const [k, v] of [['x', 0], ['y', 0], ['width', '100%'], ['height', '100%']]) f.setAttribute(k, v); const m = document.createElementNS(NS, 'feColorMatrix'); m.setAttribute('type', 'matrix'); f.append(m); root.append(f); } const v = matrix(look).map(x => +x.toFixed(4)).join(' '); if (f.v !== v) { f.v = v; f.firstChild.setAttribute('values', v); } return `url(#${key})`;
}
let cv = null;
/** Mean colour of the middle tones: burnt-out sky and black shadows say nothing about the camera. */
export function mean(video) {
  cv ||= new OffscreenCanvas(64, 36); const g = cv.getContext('2d', { willReadFrequently: true }); try { g.drawImage(video, 0, 0, 64, 36); } catch { return null; } const d = g.getImageData(0, 0, 64, 36).data, L = []; for (let i = 0; i < d.length; i += 4) { const y = d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722; if (y > 14 && y < 242 && Math.max(d[i], d[i + 1], d[i + 2]) < 250) L.push([y, d[i], d[i + 1], d[i + 2]]); } if (L.length < 200) return null; L.sort((a, b) => a[0] - b[0]); const m = L.slice(Math.floor(L.length * .1), Math.ceil(L.length * .9)); return [1, 2, 3].map(k => m.reduce((s, x) => s + x[k], 0) / m.length);
}
/** What this camera needs to look like the other one. Both must see about the same thing, such as the turf. */
export function match(video, like, likeLook) { const a = mean(video), b = mean(like); if (!a || !b) return null; const G = likeLook?.gain || [1, 1, 1], k = likeLook ? 2 ** ((likeLook.bright || 0) * .9) : 1; return a.map((v, i) => +Math.max(.55, Math.min(1.8, b[i] * G[i] * k / v)).toFixed(3)); }
