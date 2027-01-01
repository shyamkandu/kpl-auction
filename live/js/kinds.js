// The big moments of a match: what they are called, how much they are worth, what stands under them. SPDX-License-Identifier: GPL-3.0-only
import { t } from './i18n.js'; import { names, howOut, overs, score } from './cards.js';
/** How much a moment is worth, for the film and the chapters. P is a partnership, T a team total, W wickets of one bowler. */
export const rank = k => ({ CLIP: 0, THREE: .5, FOUR: 1, SIX: 3, WICKET: 5, HATTRICK: 6, INNINGS: 9 })[k] ?? (/^P\d/.test(k) ? 1.2 : /^T\d/.test(k) ? 1.4 : /^\d+W$/.test(k) ? 5.5 : /^\d+$/.test(k) ? +k >= 100 ? 5.2 : +k >= 50 ? 2.5 : 1.8 : 0);
export const word = k => /^P\d/.test(k) ? t('{n} PARTNERSHIP', { n: k.slice(1) }) : /^T\d/.test(k) ? t('{n} UP', { n: k.slice(1) }) : /^\d+W$/.test(k) ? t('{n} WICKETS', { n: parseInt(k) }) : ({ FOUR: t('FOUR'), SIX: t('SIX'), WICKET: t('WICKET'), HATTRICK: t('HAT-TRICK'), CLIP: t('CLIP'), THREE: t('THREE RUNS') })[k] || String(k);
/** Moments that belong to the bowler. */
export const byBowler = k => k === 'HATTRICK' || /^\d+W$/.test(k);
/** Colours and shape of the graphic. */
export const lookOf = k => ({ SIX: 'SIX', FOUR: 'FOUR', WICKET: 'WICKET', HATTRICK: 'HATTRICK' })[k] || (/^P\d/.test(k) ? 'GREEN' : /^\d+W$/.test(k) ? 'WICKETS' : 'GOLD');
/** One line under the word: who, and with which figures. */
export function lineOf(g, snap) {
  const I = snap.innings[g.innings - 1] || snap.innings.at(-1); if (!I) return ''; const n = names(snap), b = I.bat.find(x => x.id === g.playerId), w = I.bowl.find(x => x.id === g.bowlerId), k = String(g.kind); if (byBowler(k)) return w ? `${n(w.id)}  ${w.wickets}-${w.runs}` : n(g.bowlerId); if (/^T\d/.test(k)) return `${snap.teams[I.batting].name}  ${score(I)} (${overs(snap, I.legal)})`;
  if (/^P\d/.test(k)) { const p = I.partnership; return [p.a, p.b].filter(Boolean).map(id => `${n(id).split(' ')[0]} ${p.byBatter[id] || 0}`).join('  ·  ') + `  ·  ${t('{n} balls', { n: p.balls })}`; } return b ? `${n(b.id)}  ${b.runs} (${b.balls})` : '';
}
/** Second line of the smaller graphic: how the batter was out, or his team. */
export const noteOf = (g, snap) => { const I = snap.innings[g.innings - 1] || snap.innings.at(-1), b = I?.bat.find(x => x.id === g.playerId); return !I ? '' : g.kind === 'WICKET' && b ? howOut(b, names(snap)) : snap.teams[byBowler(String(g.kind)) ? 1 - I.batting : I.batting].name; };
