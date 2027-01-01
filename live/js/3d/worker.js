// The thread that draws the 3D graphics. The page asks for a picture and gets it back when it is ready; the stream never waits for it. SPDX-License-Identifier: GPL-3.0-only
import { Stage3D, SCENES, logos } from './scenes.js'; import './moments.js'; import './charts.js'; import { loadPeople } from './people.js'; import { Play } from './play.js'; import { sprites } from './small.js';
let S = null, P = null; const say = (m, tr) => postMessage(m, tr || []);
/** A picture card, or only a program that pretends to be one? A program would take seconds for each picture. */
function card() {
  const c = new OffscreenCanvas(64, 64), g = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false }); if (!g) return { ok: false, name: 'none' }; const x = g.getExtension('WEBGL_debug_renderer_info'), name = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return { ok: !/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(name), name };
}
const on = {
  async start({ base, width, height, force, hindi }) {
    const c = card(); if (!c.ok && !force) return { ok: false, why: 'card', name: c.name }; try { const f = new FontFace('Anton', `url(${base}../assets/fonts/anton-400.woff)`); self.fonts?.add(await f.load()); } catch { /* the letters take another font */ } void hindi;
    await loadPeople(base + 'assets3d/'); S = new Stage3D({ width, height }); S.eng.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); say({ lost: 1 }); }); return { ok: true, name: c.name };
  },
  logo({ id, img }) { logos.set(id, img); return true; },
  setup(o) { S.setup(o); return true; },
  size({ width, height }) { S.eng.resize(width, height); return true; },
  async warm({ kind, d }) { return S.warm(kind, d); },
  /** How long one picture takes, in milliseconds: the middle of a few tries. */
  speed({ kind, d, n }) { const l = []; for (let i = 0; i < 6; i++) { const t0 = performance.now(); S.draw(kind, d, n + i * 33, {}); S.eng.finish(); l.push(performance.now() - t0); } return l.sort((a, b) => a - b)[2]; },
  frame({ kind, d, n, o }) { const cv = S.draw(kind, d, n, { ...o, d }); if (!cv) return null; const img = cv.transferToImageBitmap(); return { img, tr: [img] }; },
  sprites(o) { const list = sprites(S, o); return { list, tr: list }; },
  /** Practice ground: both demo cameras at one moment. */
  play({ d, n, cams, w, h }) { P ||= new Play(S); const list = P.frames(d, n, cams, w, h); return { list, tr: list }; },
  kinds() { return Object.keys(SCENES); },
};
/** One thing after the other, in the order in which it was asked. */
let q = Promise.resolve(); onmessage = e => { const { id, k, m } = e.data; q = q.then(async () => { try { const r = await on[k](m || {}), tr = r?.tr; if (tr) delete r.tr; say({ id, r }, tr); } catch (x) { say({ id, e: String(x?.message || x) }); } }); };
