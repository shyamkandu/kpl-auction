// Highlights: a clip of every three, four, six and wicket, one reel, and chapter times for YouTube. SPDX-License-Identifier: GPL-3.0-only
import { db } from './db.js'; import { t } from './i18n.js'; import { randomId } from './util.js'; import { line, pack, movie } from './mp4.js';
export const BEFORE = 12, AFTER = 4; const RANK = { THREE: .5, FOUR: 1, 50: 2, SIX: 3, 100: 4, WICKET: 5, HATTRICK: 6, INNINGS: 9 };
export const word = k => ({ FOUR: t('FOUR'), SIX: t('SIX'), WICKET: t('WICKET'), 50: '50', 100: '100', HATTRICK: t('HAT-TRICK'), CLIP: t('CLIP'), THREE: t('THREE RUNS') })[k] || k;
export const best = l => [...l].sort((a, b) => (RANK[b.kind] || 0) - (RANK[a.kind] || 0))[0];
/** Cuts the clip out of what was already encoded, so it carries the score, the graphics and the commentary. from and to are on the page clock in microseconds. */
export async function makeClip(comp, from, to, info) { const g = comp.grab(from, to); if (!g) return null; const { chunks, data } = pack(line(g.v, g.a)), at = info.at || Date.now(), c = { ...info, id: `${info.mid}:${String(at).padStart(14, '0')}:${randomId(6)}`, at, dur: Math.round(chunks.flatMap(x => x.d).reduce((a, b) => a + b, 0) / 90), f: g.f, chunks, size: data.length, data: new Blob([data]) }; await db.putClip(c); return c; }
export const clipFile = c => movie([c]);
export const clipName = c => `KPL_${c.no ? 'match' + c.no + '_' : ''}${c.kind}_${(c.title || '').replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 30)}_${new Date(c.at).toTimeString().slice(0, 8).replace(/:/g, '')}.mp4`;
/** One film from many clips. Clips made with another picture size cannot be joined, so they go into a second film. */
export function reels(clips) { const G = new Map(); for (const c of clips) { const k = `${c.f.w}x${c.f.h}:${c.f.cfg.join()}`; G.has(k) ? G.get(k).push(c) : G.set(k, [c]); } return [...G.values()].map(movie); }
const stamp = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(Math.floor(s % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const nameIn = (m, id) => m.teams.flatMap(x => x.players).find(p => p.id === id)?.name || '';
const marks = (events, S, m) => { const L = []; for (const e of events) if (e.type === 'innings') L.push({ s: e.createdAt, kind: 'INNINGS', x: t('{a} batting', { a: m.teams[e.battingTeam].name }) }); for (const e of new Set(S.highlights.map(x => x.eventId))) { const b = best(S.highlights.filter(x => x.eventId === e)); L.push({ s: b.createdAt - 10000, kind: b.kind, x: `${word(b.kind)}: ${nameIn(m, b.kind === 'HATTRICK' ? b.bowlerId : b.playerId)}` }); } return L; };
const lay = (L, start, shift) => { const out = [{ s: 0, kind: 'INNINGS', x: t('Start') }]; for (const c of L.map(c => ({ ...c, s: Math.round((c.s - start) / 1000 + shift) })).filter(c => c.s > 0).sort((a, b) => a.s - b.s)) { const p = out.at(-1); if (c.s - p.s >= 10) out.push(c); else if (out.length > 1 && RANK[c.kind] > RANK[p.kind]) out[out.length - 1] = { ...c, s: p.s }; } return out.map(c => `${stamp(c.s)} ${c.x}`); };
/** Lines for a video of the whole day: every match with its innings, wickets and sixes. list is [{ events, S, m }]. */
export const chaptersOfDay = (list, start, shift = 0) => lay(list.flatMap(({ events, S, m }) => marks(events, S, m).filter(x => ['INNINGS', 'WICKET', 'SIX', 'HATTRICK', '50', '100'].includes(String(x.kind))).map(x => x.kind === 'INNINGS' ? { ...x, x: `${m.title}: ${x.x}` } : x)), start, shift);
/** Lines for the video description. YouTube wants 0:00 first, at least three chapters, and ten seconds or more in each. */
export function chapters(events, S, m, start, shift = 0) {
  return lay(marks(events, S, m), start, shift);
}
