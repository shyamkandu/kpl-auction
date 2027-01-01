// Turns anything that can be drawn flat into a solid with depth and rounded edges: words in any script, team logos, plates, coins. SPDX-License-Identifier: GPL-3.0-only
import * as T from '../../vendor/three.kpl.min.js';
const FONT = 'Anton,"Noto Sans Devanagari","Arial Narrow",Impact,sans-serif';

/** Outlines of a picture, from its transparency. Returns closed loops with sub-pixel points, y upwards. */
export function trace(img, { level = 128, tol = .32 } = {}) {
  const { width: w, height: h, data } = img, a = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : data[(y * w + x) * 4 + 3], seg = new Map(), W = w + 3, mix = (p, q) => (level - p) / (q - p);
  /* marching squares: every cell between four pixels adds the piece of outline that crosses it, with the inside on the left */
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const p = a(x, y), q = a(x + 1, y), r = a(x + 1, y + 1), s = a(x, y + 1), c = (p >= level ? 8 : 0) | (q >= level ? 4 : 0) | (r >= level ? 2 : 0) | (s >= level ? 1 : 0); if (!c || c === 15) continue; const I = (y + 1) * W + x + 1, t = () => [x + mix(p, q), y, I * 2], R = () => [x + 1, y + mix(q, r), (I + 1) * 2 + 1], b = () => [x + mix(s, r), y + 1, (I + W) * 2], l = () => [x, y + mix(p, s), I * 2 + 1], go = (m, n) => seg.set(m[2], [m[0], m[1], n[2]]);   /* every crossing lies on its own grid edge, whose number joins the pieces */
    switch (c) { case 1: go(b(), l()); break; case 2: go(R(), b()); break; case 3: go(R(), l()); break; case 4: go(t(), R()); break; case 5: go(t(), l()); go(b(), R()); break; case 6: go(t(), b()); break; case 7: go(t(), l()); break; case 8: go(l(), t()); break; case 9: go(b(), t()); break; case 10: go(l(), b()); go(R(), t()); break; case 11: go(R(), t()); break; case 12: go(l(), R()); break; case 13: go(b(), R()); break; case 14: go(l(), b()); break; }
  }
  const loops = []; while (seg.size) { const [k0, s0] = seg.entries().next().value; let k = k0, s = s0; const l = []; while (s) { seg.delete(k); l.push([s[0], s[1]]); k = s[2]; s = seg.get(k); } if (l.length > 7) { const e = thin(l, tol); if (e.length > 3) loops.push(e.map(([x, y]) => [x, h - y])); } }
  return loops;
}
/** Leaves out points that lie on a straight line. */
function thin(l, tol) {
  const n = l.length; let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = (l[i][0] - l[0][0]) ** 2 + (l[i][1] - l[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const cut = p => { const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]]; while (st.length) { const [i, j] = st.pop(), [x0, y0] = p[i], dx = p[j][0] - x0, dy = p[j][1] - y0, L = Math.hypot(dx, dy) || 1; let m = -1, md = tol; for (let k = i + 1; k < j; k++) { const d = Math.abs((p[k][0] - x0) * dy - (p[k][1] - y0) * dx) / L; if (d > md) { md = d; m = k; } } if (m > 0) { keep[m] = 1; st.push([i, m], [m, j]); } } return p.filter((_, k) => keep[k]); };
  return corners([...cut(l.slice(0, far + 1)).slice(0, -1), ...cut([...l.slice(far), l[0]]).slice(0, -1)]);
}
/** The grid cuts every corner off a little. Two long edges that nearly meet are carried on to their real corner. */
function corners(l) {
  const out = [], n = l.length, len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]); for (let i = 0; i < n; i++) {
    const o = l[(i + n - 1) % n], p = l[i], q = l[(i + 1) % n], r = l[(i + 2) % n]; if (n > 4 && len(p, q) < 2.6 && len(o, p) > 6 && len(q, r) > 6) { const a = p[0] - o[0], b = p[1] - o[1], c = q[0] - r[0], d = q[1] - r[1], D = a * d - b * c; if (Math.abs(D) > 1e-6) { const t = ((q[0] - o[0]) * d - (q[1] - o[1]) * c) / D, x = o[0] + a * t, y = o[1] + b * t; if (Math.hypot(x - (p[0] + q[0]) / 2, y - (p[1] + q[1]) / 2) < 5) { out.push([x, y]); if (i === n - 1) out.shift(); else i++; continue; } } } out.push(p);
  } return out;
}
const area = l => { let s = 0; for (let i = 0, n = l.length; i < n; i++) { const [x, y] = l[i], [u, v] = l[(i + 1) % n]; s += x * v - u * y; } return s / 2; }, holds = (l, [x, y]) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [u, v] = l[j]; if ((b > y) !== (v > y) && x < (u - a) * (y - b) / (v - b) + a) c = !c; } return c; };
/** Outer lines with their holes. */
export function shapes(loops, k = 1, ox = 0, oy = 0) {
  const all = loops.map(l => ({ l, a: area(l) })).filter(x => Math.abs(x.a) > 6), big = all.reduce((m, x) => Math.abs(x.a) > Math.abs(m) ? x.a : m, 0), sign = Math.sign(big), outer = all.filter(x => Math.sign(x.a) === sign).sort((p, q) => Math.abs(p.a) - Math.abs(q.a)), pt = ([x, y]) => new T.Vector2((x - ox) * k, (y - oy) * k), S = outer.map(o => { const s = new T.Shape(o.l.map(pt)); s.l = o.l; return s; });
  for (const h of all) if (Math.sign(h.a) !== sign) { const s = S.find(x => holds(x.l, h.l[0])); if (s) s.holes.push(new T.Path(h.l.map(pt))); } return S;
}
const solids = new Map(), keep = (k, f) => { if (!solids.has(k)) solids.set(k, f()); return solids.get(k); };
/** Rounded solid from shapes. Group 0 is the front and the back, group 1 the edges. */
export function extrude(S, { depth = .3, bevel = .04, steps = 3, crease = .7 } = {}) {
  const g = new T.ExtrudeGeometry(S, { depth: Math.max(.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * .8, bevelOffset: -bevel * .8, bevelSegments: steps, curveSegments: 6 }); g.translate(0, 0, -(depth / 2 - bevel)); const groups = g.groups.map(x => ({ ...x })), s = T.toCreasedNormals(g, crease), nr = s.attributes.normal, ps = s.attributes.position; s.groups = groups; for (const x of groups) if (x.materialIndex === 0) for (let i = x.start; i < x.start + x.count; i++) nr.setXYZ(i, 0, 0, ps.getZ(i) < 0 ? -1 : 1);   /* the faces stay flat, only the edges are round */ return s;
}
let pad = null; const sheet = (w, h) => { if (!pad || pad.width < w || pad.height < h) pad = new OffscreenCanvas(Math.max(w, 1400), Math.max(h, 420)); const g = pad.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pad.width, pad.height); return g; };
/** One word as a solid, one unit high, standing on y = 0 and centred. Latin words come letter by letter, so that each can move. */
export function word(s, { depth = .34, bevel = .045, spread = .02 } = {}) {
  s = String(s).toUpperCase(); return keep(`w|${s}|${depth}|${bevel}`, () => {
    const px = 230, latin = /^[ -~]+$/.test(s), list = latin ? [...s] : [s], out = [], face = latin ? 400 : 800; let x = 0; const g = sheet(1400, 420); g.font = `${face} ${px}px ${FONT}`; const ref = g.measureText('H'), cap = ref.actualBoundingBoxAscent || px * .73, k = 1 / cap;
    for (const ch of list) { g.font = `${face} ${px}px ${FONT}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = '#fff'; const m = g.measureText(ch), w = m.width, L = Math.ceil(m.actualBoundingBoxLeft) + 8, W = Math.ceil(L + Math.max(w, m.actualBoundingBoxRight) + 10); if (ch !== ' ') { sheet(W, 420); g.font = `${face} ${px}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(ch, L, 300); const S = shapes(trace(g.getImageData(0, 0, W, 420), { tol: .3 }), k, L, 120); if (S.length) out.push({ geo: extrude(S, { depth, bevel: latin ? bevel : bevel * .5 }), x: x * k, w: w * k }); } x += w + px * spread; }
    const all = (x - px * spread) * k; for (const o of out) { o.geo.computeBoundingBox(); const b = o.geo.boundingBox, c = (b.min.x + b.max.x) / 2; o.geo.translate(-c, -.5, 0); o.x += c - all / 2; } return { parts: out, width: all };
  });
}
/** A logo as a thick badge: its own outline with a rim, the picture on both faces. */
export function badge(img, id, { depth = .16, size = 2 } = {}) {
  return keep(`b|${id}|${size}|${depth}`, () => {
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height, N = 300, q = N / Math.max(w0, h0), w = Math.round(w0 * q), h = Math.round(h0 * q), P = 14, g = sheet(w + P * 2, h + P * 2); for (let a = 0; a < 16; a++) g.drawImage(img, P + Math.cos(a / 8 * Math.PI) * 5, P + Math.sin(a / 8 * Math.PI) * 5, w, h);
    const px = g.getImageData(0, 0, w + P * 2, h + P * 2), W = w + P * 2, H = h + P * 2; /* small holes inside a logo stay closed, so it reads as one badge */ const seen = new Uint8Array(W * H), st = [0]; seen[0] = 1; while (st.length) { const i = st.pop(), x = i % W, y = i / W | 0; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (u >= 0 && v >= 0 && u < W && v < H) { const j = v * W + u; if (!seen[j] && px.data[j * 4 + 3] < 128) { seen[j] = 1; st.push(j); } } } for (let i = 0; i < W * H; i++) if (!seen[i] && px.data[i * 4 + 3] < 128) px.data[i * 4 + 3] = 255;
    const k = size / N, S = shapes(trace(px, { tol: .55 }), k, W / 2, H / 2).filter(s => Math.abs(area(s.l)) > 500), geo = extrude(S, { depth, bevel: size * .014, steps: 3 }), uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / (w * k) + .5, p.getY(i) / (h * k) + .5);
    const c = new OffscreenCanvas(512, Math.round(512 * h / w)), d = c.getContext('2d'); d.imageSmoothingQuality = 'high'; d.drawImage(img, 0, 0, c.width, c.height); d.globalCompositeOperation = 'destination-over'; for (let r = 1; r < 5; r++) d.drawImage(c, -r * 2, -r * 2, c.width + r * 4, c.height + r * 4); d.fillStyle = '#10142a'; d.fillRect(0, 0, c.width, c.height); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.wrapS = map.wrapT = T.ClampToEdgeWrapping; return { geo, map };
  });
}
/** A flat bar with rounded, bevelled edges. slant leans the ends. */
export function plate(w, h, { depth = .12, r = .08, slant = 0, bevel = .03 } = {}) {
  return keep(`p|${w}|${h}|${depth}|${r}|${slant}|${bevel}`, () => { const a = w / 2, b = h / 2, s = new T.Shape(), P = [[-a - slant, -b], [a - slant, -b], [a + slant, b], [-a + slant, b]]; for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4], o = P[(i + 3) % 4], u = Math.hypot(q[0] - p[0], q[1] - p[1]), v = Math.hypot(o[0] - p[0], o[1] - p[1]), A = [p[0] + (o[0] - p[0]) / v * r, p[1] + (o[1] - p[1]) / v * r], B = [p[0] + (q[0] - p[0]) / u * r, p[1] + (q[1] - p[1]) / u * r]; i ? s.lineTo(...A) : s.moveTo(...A); s.quadraticCurveTo(p[0], p[1], ...B); } s.closePath(); const g = extrude([s], { depth, bevel, steps: 4 }), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; });
}
/** The toss coin: milled edge, raised rim. Lies in the xy plane, looks along z. */
export const coinGeometry = () => keep('coin', () => { const R = 1, d = .085, pts = [[0, d * .62], [.8, d * .62], [.83, d], [.965, d], [R, d * .55], [R, -d * .55], [.965, -d], [.83, -d], [.8, -d * .62], [0, -d * .62]].map(([x, y]) => new T.Vector2(x, y)), g = new T.LatheGeometry(pts, 160); g.rotateX(Math.PI / 2); const s = T.toCreasedNormals(g, .5), p = s.attributes.position, n = s.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.hypot(x, y) > .985 && Math.abs(z) < d * .7) { const a = Math.atan2(y, x), t = a + Math.sin(a * 160) * .55; n.setXYZ(i, Math.cos(t), Math.sin(t), 0); } } return s; });
export function dropSolids(test) { for (const [k, v] of solids) if (test(k)) { for (const g of v.parts ? v.parts.map(p => p.geo) : [v.geo || v]) g.dispose?.(); v.map?.dispose(); solids.delete(k); } }
