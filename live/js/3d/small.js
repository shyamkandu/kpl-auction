// Small 3D pictures made once and kept: a team badge from all sides, for the score bar and the name plates. SPDX-License-Identifier: GPL-3.0-only
import { T, TAU } from './engine.js'; import { crest3d } from './scenes.js';
/** The badge turned once around itself, in count pictures of size x size. */
export function sprites(S, { team, size = 200, count = 48 }) {
  const s = S.air, g = new T.Group(), c = new T.PerspectiveCamera(20, 1, .1, 30), b = crest3d(team, 2, .26), { width, height } = S.eng.canvas, out = []; for (const x of s.children) if (x.isGroup) x.visible = false; g.add(b); s.add(g); c.position.z = 6.1; S.sweep.intensity = 0; S.eng.resize(size, size);
  for (let i = 0; i < count; i++) { b.rotation.y = i / count * TAU; S.eng.render(s, c, { exposure: 1.08 }); out.push(S.eng.canvas.transferToImageBitmap()); } s.remove(g); S.eng.resize(width, height); return out;
}
