// The ground for the shot map: a round field, or a rectangular turf inside nets. Marks are stored as x (to the right) and y (towards the bowler), 100 is the edge, so the same marks fit any size. SPDX-License-Identifier: GPL-3.0-only
/** Where the match is played. l is the length along the pitch, w the width, bat how far the batter stands from the back net, all in feet. */
export const TURF = { shape: 'rect', l: 100, w: 60, bat: 15, h: 20 }, OVAL = { shape: 'round' };
export const isRect = G => G?.shape === 'rect';
/** Keeps only sensible numbers. Anything else becomes the round field. */
export function groundOf(G) { if (!isRect(G)) return OVAL; const n = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d, l = n(G.l, 40, 400, 100), w = n(G.w, 15, 400, 60); return { shape: 'rect', l, w, bat: Math.min(n(G.bat, 3, 200, 15), Math.floor(l * .4)), h: n(G.h, 6, 60, 20) }; }
/** Names of the eight parts of the ground, as the bowler sees it, starting straight and going to the right. */
export const PARTS = ['Straight', 'Straight right', 'Right', 'Behind right', 'Behind', 'Behind left', 'Left', 'Straight left'];
/** Half width when the half length is 100, and the batter's place. */
export const geo = G => isRect(G) ? { hw: 100 * G.w / G.l, by: 200 * G.bat / G.l - 100 } : { hw: 100, by: 0 };
export function partOf(x, y, G) { const g = geo(G); return Math.round(((Math.atan2(x * g.hw / 100, y - g.by) / Math.PI * 180 + 360) % 360) / 45) % 8; }
/** From the batter in a direction to the edge, in drawing units (half length 100). */
export function edge(a, G) { const g = geo(G), s = Math.sin(a), c = Math.cos(a); if (!isRect(G)) return [s * 100, c * 100]; const k = Math.min(Math.abs(s) > 1e-9 ? g.hw / Math.abs(s) : 1e9, c > 1e-9 ? (100 - g.by) / c : c < -1e-9 ? (100 + g.by) / -c : 1e9); return [s * k, g.by + c * k]; }
/** Outline of one of the eight parts in drawing units. */
export function zone(k, G) { const g = geo(G), p = [[0, g.by]]; for (let i = -15; i <= 15; i++) p.push(edge((k + i / 30) * Math.PI / 4, G)); return p; }
/** A place in the middle of a part, as a mark: near for runs that were run, far for boundaries. */
export function spot(k, far, G) { const g = geo(G), [x, y] = edge(k * Math.PI / 4, G), q = far ? .97 : .6; return clampMark(x * q / g.hw * 100, (g.by + (y - g.by) * q), G); }
/** A mark that lies on the ground, or null when it is far outside. */
export function clampMark(x, y, G) { if (isRect(G)) { if (Math.abs(x) > 116 || Math.abs(y) > 110) return null; return [x, y].map(v => Math.round(Math.max(-100, Math.min(100, v)))); } const r = Math.hypot(x, y); if (r > 108) return null; return [x, y].map(v => Math.round(r > 100 ? v * 100 / r : v)); }
