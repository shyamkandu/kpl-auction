// Awards of a season and of one match: who leads, what the organiser decided, and what the graphics show. Pure, used by the control room and the public page. SPDX-License-Identifier: GPL-3.0-only
import { t } from './i18n.js'; import { points, topPlayers, names, overs } from './cards.js'; import { teamOf } from './kpl.js';
const bare = s => String(s || '').replace(/ \([^)]*\)$/, ''), sr = r => r.runs * 100 / Math.max(1, r.balls), econ = r => r.wr * 6 / Math.max(1, r.wb), hands = r => r.ct + r.st + r.ro;
/** Fewest balls faced and balls bowled before a strike rate or an economy counts. */
export const LEAST = { balls: 30, overs: 6 };
/** Our own points over a whole season, with the same weights as for a match. */
export const seasonPoints = (r, W = points()) => r.runs * W.run + r.f4 * W.four + r.f6 * W.six + r.wk * W.wicket + r.maid * W.maiden + hands(r) * W.fielding;
const NAMES = { catch: 'Best Catch', emerging: 'Emerging Player', econ: 'Best Economy', sr: 'Best Strike Rate', bbi: 'Best Bowling Figures', hs: 'Highest Score', sixes: 'Most Sixes', fair: 'Fair Play Team', field: 'Best Fielder', bowl: 'Best Bowler', bat: 'Best Batsman', owner: 'Best Owner', series: 'Man of the Series', runner: 'Runners-up', champ: 'Champions' };
const num = (l, v) => [t(l), v], runsOf = r => [num('RUNS', r.runs), num('BEST', r.hs), num('STRIKE RATE', Math.round(sr(r))), num('SIXES', r.f6)], wktsOf = r => [num('WICKETS', r.wk), num('BEST', r.best ? r.best.join('-') : '-'), num('ECONOMY', econ(r).toFixed(1))], allOf = r => [num('RUNS', r.runs), num('WICKETS', r.wk), num('CATCHES', r.ct), num('SIXES', r.f6)];
/* In the order of the ceremony, the greatest at the end. value: what counts, higher is better, null when he is not in it. by: what decides between equals. hand: only a person can choose. */
const DEF = {
  catch: { hand: 1, value: r => r.ct || null, text: r => t('Catches: {n}', { n: r.ct }), tiles: r => [num('CATCHES', r.ct)] },
  emerging: { hand: 1, value: r => seasonPoints(r) || null, text: r => t('Runs: {r}, wickets: {w}', { r: r.runs, w: r.wk }), tiles: allOf },
  econ: { value: (r, m) => r.wb >= m.overs * 6 && r.wb ? -econ(r) : null, by: r => r.wk, text: r => t('{n} runs an over', { n: econ(r).toFixed(2) }), tiles: r => [num('ECONOMY', econ(r).toFixed(2)), num('WICKETS', r.wk)] },
  sr: { value: (r, m) => r.balls >= m.balls && r.balls ? sr(r) : null, by: r => r.runs, text: r => t('{n} runs from 100 balls', { n: sr(r).toFixed(1) }), tiles: r => [num('STRIKE RATE', sr(r).toFixed(1)), num('RUNS', r.runs), num('SIXES', r.f6)] },
  bbi: { value: r => r.best?.[0] ? r.best[0] * 1000 - r.best[1] : null, by: r => r.wk, text: r => r.best.join('-'), tiles: r => [num('BEST', r.best.join('-')), num('WICKETS', r.wk)] },
  hs: { value: r => r.hs ? r.hs * 2 + (r.hsNo ? 1 : 0) : null, by: r => r.runs, text: r => r.hs + (r.hsNo ? '*' : ''), tiles: r => [num('HIGHEST SCORE', r.hs + (r.hsNo ? '*' : '')), num('RUNS', r.runs)] },
  sixes: { value: r => r.f6 || null, by: r => r.runs, text: r => t('Sixes: {n}', { n: r.f6 }), tiles: r => [num('SIXES', r.f6), num('RUNS', r.runs)] },
  fair: { team: 1, hand: 1 },
  field: { value: r => hands(r) || null, by: r => r.ct, text: r => t('Catches, stumpings, run outs: {n}', { n: hands(r) }), tiles: r => [num('CATCHES', r.ct), ...(r.st ? [num('STUMPINGS', r.st)] : []), num('RUN OUTS', r.ro)] },
  bowl: { value: r => r.wk || null, by: r => -econ(r), text: r => t('Wickets: {n}', { n: r.wk }), tiles: wktsOf },
  bat: { value: r => r.runs || null, by: sr, text: r => t('{n} runs', { n: r.runs }), tiles: runsOf },
  owner: { owner: 1, hand: 1 },
  series: { value: r => seasonPoints(r) || null, by: r => r.runs, text: r => t('{n} points', { n: seasonPoints(r) }), tiles: allOf },
  runner: { team: 1 }, champ: { team: 1 },
};
export const ORDER = Object.keys(DEF);
/** Only known fields and lengths, so that odd saved or received data cannot reach a page. */
export function cleanAwards(a) {
  const o = { won: {}, off: {}, extra: {}, least: { ...LEAST }, pub: !!a?.pub }, s = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : ''; for (const id of ORDER) { const w = s(a?.won?.[id], 8), x = { sponsor: s(a?.extra?.[id]?.sponsor, 40), prize: s(a?.extra?.[id]?.prize, 30) }; if (w) o.won[id] = w; if (a?.off?.[id]) o.off[id] = true; if (x.sponsor || x.prize) o.extra[id] = x; }
  for (const k of ['balls', 'overs']) { const v = a?.least?.[k]; if (Number.isFinite(v) && v >= 0 && v <= 500) o.least[k] = Math.round(v); } return o;
}
/** Every award with its candidates, best first. who is the decision, or the suggestion while there is none. */
export function awardList(L, st, stats, a) {
  const A = cleanAwards(a), W = points(), P = new Map(L.players.map(p => [p.id, p])), rank = id => st.table.find(r => r.team === id)?.rank || 99, S = (stats || []).filter(r => L.teams.some(x => x.id === r.team));
  const person = (id, r) => { const p = P.get(id); return p || r ? { id, name: bare(p?.name || r.name), team: p?.team || r.team } : null; }, side = id => L.teams.some(x => x.id === id) ? { id, name: teamOf(L, id).name, team: id } : null;
  return ORDER.map(id => {
    const d = DEF[id]; let list = [], find = null;
    if (d.owner) { list = L.teams.map(x => ({ o: P.get(x.owner), x })).filter(q => q.o).sort((p, q) => rank(p.x.id) - rank(q.x.id)).map(({ o, x }) => ({ ...person(o.id), text: '', tiles: [] })); find = w => list.find(c => c.id === w) || null; }
    else if (d.team) { const own = { champ: st.playoffs.champion, runner: st.playoffs.runnerUp }[id]; list = id === 'fair' ? [...L.teams].sort((p, q) => rank(p.id) - rank(q.id)).map(x => ({ ...side(x.id), text: '', tiles: [] })) : own ? [{ ...side(own), text: '', tiles: [] }] : []; find = w => side(w) && { ...side(w), text: '', tiles: [] }; }
    else { const all = S.map(r => ({ r, v: d.value(r, A.least) })).filter(q => q.v != null).sort((p, q) => q.v - p.v || (d.by ? d.by(q.r) - d.by(p.r) : 0) || seasonPoints(q.r, W) - seasonPoints(p.r, W)); list = all.map(({ r, v }) => ({ ...person(r.id, r), v, text: d.text(r), tiles: d.tiles(r) })); find = w => { const c = list.find(q => q.id === w); if (c) return c; const p = person(w); return p && { ...p, text: '', tiles: [] }; }; }
    const fixed = id === 'champ' || id === 'runner', won = !fixed && A.won[id] ? find(A.won[id]) : null, lead = d.hand ? null : list[0] || null, who = won || lead;
    return { id, label: NAMES[id], team: !!d.team, hand: !!d.hand, fixed, list, who, sure: !!won || (fixed && !!lead), level: !won && !d.hand && list[1] && list[1].v != null && list[1].v === list[0].v ? list.filter(c => c.v === list[0].v).length : 0, off: !!A.off[id], sponsor: A.extra[id]?.sponsor || '', prize: A.extra[id]?.prize || '' };
  });
}
/** Decided awards only, in the order of the ceremony. */
export const given = (L, st, stats, a) => awardList(L, st, stats, a).filter(x => x.sure && !x.off);
const extra = x => [x.sponsor && t('Presented by {s}', { s: x.sponsor }), x.prize && t('Prize: {p}', { p: x.prize })].filter(Boolean).join('  ·  ');
/** What the full-screen graphic needs. It is the scene of the player of the match with another title. */
export function awardScene(L, x) { if (!x?.who) return null; const T = teamOf(L, x.who.team); return { team: { id: T.id, name: T.name, short: T.id, color: T.color }, name: x.who.name, title: t(x.label).toUpperCase(), line: extra(x), sub: x.team ? L.season.name : T.name, tiles: x.who.tiles }; }
/** What visitors get: decisions and nothing else, and only after they were made public. */
export const publicAwards = a => { const A = cleanAwards(a); if (!A.pub) return null; const keep = o => Object.fromEntries(Object.entries(o).filter(([k]) => !A.off[k])); return { won: keep(A.won), extra: keep(A.extra), off: A.off, least: A.least, pub: true }; };
/** Who holds the lead now: { bat, bowl } as player ids. */
export function caps(stats) { const top = (v, by) => [...(stats || [])].filter(r => v(r)).sort((p, q) => v(q) - v(p) || by(q) - by(p))[0]?.id || null; return { bat: top(r => r.runs, sr), bowl: top(r => r.wk, r => -econ(r)) }; }

/** Best batter and best bowler of one match. The organiser's choice counts, otherwise the numbers do. */
export function matchBest(s) {
  const I = s.innings.filter(i => !i.isSuper), sum = (list, f) => { const m = new Map(); for (const x of list) { const o = m.get(x.id) || { id: x.id, runs: 0, balls: 0, sixes: 0, wickets: 0 }; f(o, x); m.set(x.id, o); } return [...m.values()]; };
  const bat = sum(I.flatMap(i => i.bat), (o, b) => { o.runs += b.runs; o.balls += b.balls; o.sixes += b.sixes || 0; }).filter(b => b.balls || b.runs).sort((p, q) => q.runs - p.runs || p.balls - q.balls), bowl = sum(I.flatMap(i => i.bowl), (o, b) => { o.wickets += b.wickets; o.runs += b.runs; o.balls += b.balls; }).filter(b => b.balls || b.runs).sort((p, q) => q.wickets - p.wickets || p.runs / Math.max(1, p.balls) - q.runs / Math.max(1, q.balls));
  const pick = (l, id) => l.find(x => x.id === id) || l[0] || null; return { bat, bowl, batter: bat[0]?.runs || s.best?.bat ? pick(bat, s.best?.bat) : null, bowler: bowl[0]?.wickets || s.best?.bowl ? pick(bowl, s.best?.bowl) : null };
}
export const batText = b => `${b.runs} (${b.balls})`, bowlText = (s, b) => `${b.wickets}-${b.runs} (${overs(s, b.balls)})`;
/** Graphic for the best batter or the best bowler of the match. */
export function matchScene(s, kind) {
  const B = matchBest(s), x = kind === 'mbat' ? B.batter : B.bowler; if (!x) return null; const team = s.teams.find(q => q.players.some(p => p.id === x.id)); if (!team) return null;
  return { team, name: bare(names(s)(x.id)), title: kind === 'mbat' ? t('BEST BATSMAN OF THE MATCH') : t('BEST BOWLER OF THE MATCH'), sub: team.name, line: '', tiles: kind === 'mbat' ? [num('RUNS', x.runs), num('BALLS', x.balls), ...(x.sixes ? [num('SIXES', x.sixes)] : [])] : [num('WICKETS', x.wickets), num('RUNS GIVEN', x.runs), num('OVERS', overs(s, x.balls))] };
}
/** Candidates for one award of the match: [id, figures]. */
export const matchList = (s, kind) => { const B = matchBest(s); return kind === 'bat' ? B.bat.map(b => [b.id, batText(b)]) : kind === 'bowl' ? B.bowl.map(b => [b.id, bowlText(s, b)]) : topPlayers(s).map(x => [x.id, x.a.join(', ')]); };
/** Lines for tables and files. */
export const awardRows = (L, list) => list.map(x => [t(x.label), x.who.name, x.team ? '' : teamOf(L, x.who.team).name, x.who.text, x.sponsor, x.prize]);
