// An automatic match, played by the real scoring engine. The public page and the scoreboard run it from the clock alone, so every screen in the world shows the same ball without any server.
// The practice control room uses the same player to score a match by itself. SPDX-License-Identifier: GPL-3.0-only
import { fold, snapshot } from './engine.js'; import { buildMatch, squadOf } from './kpl.js'; import { toResult, playerStats } from './league.js';
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const BALLS = [[24, { batRuns: 0 }], [30, { batRuns: 1 }], [11, { batRuns: 2 }], [1, { batRuns: 3 }], [13, { batRuns: 4 }], [9, { batRuns: 6 }], [4, { extraType: 'wd' }], [2, { extraType: 'nb', batRuns: 1 }], [2, { extraType: 'b', extraRuns: 1 }], [2, { wicketType: 'bowled' }], [4, { wicketType: 'caught' }]], SUM = BALLS.reduce((a, b) => a + b[0], 0);
/** The next thing a scorer would record, or null when the match is over. */
export function nextEvent(m, S, rnd = Math.random) {
  if (!S || S.status === 'completed' || S.result) return null; const I = S.current, side = k => m.teams[k].players.map(p => p.id), first = m.toss ? (m.toss.choice === 'bat' ? m.toss.team : 1 - m.toss.team) : 0;
  if (!I || I.closed) { const bat = I ? 1 - I.batting : first, a = side(bat), b = side(1 - bat); return { type: 'innings', battingTeam: bat, strikerId: a[0], nonStrikerId: a[1], bowlerId: b.at(-1) }; }
  if (I.vacancy) { const a = S.available(I).yetToBat; return a.length ? { type: 'batter', playerId: a[0] } : { type: 'end', reason: 'abandoned' }; } if (!I.bowler || I.needBowler) { const last = I.overBowlers?.at(-1), b = side(1 - I.batting).reverse(); return { type: 'bowler', playerId: b.find(x => !I.bowl[x]) || b.find(x => x !== last) }; }
  let r = rnd() * SUM, f = {}; for (const [w, x] of BALLS) if ((r -= w) < 0) { f = x; break; } if (f.wicketType && I.bat[I.striker].balls < 2) f = { batRuns: 1 };
  const e = { type: 'ball', batRuns: 0, extraType: null, extraRuns: 0, penaltyRuns: 0, inningsNo: I.no, over: I.overNo, ballInOver: I.ballInOver + 1, strikerId: I.striker, nonStrikerId: I.nonStriker, bowlerId: I.bowler, ...f, isLegal: !['wd', 'nb'].includes(f.extraType) }; if (f.wicketType === 'caught') { const c = side(1 - I.batting); e.fielderIds = [c[Math.floor(rnd() * c.length)]]; } return e;
}
/** Where a shot of this kind usually goes, for the shot map. */
export function shotFor(e, rnd = Math.random) { if (e.type !== 'ball' || (!e.batRuns && e.wicketType !== 'caught')) return null; const a = rnd() * Math.PI * 2, r = e.batRuns >= 4 ? 100 : e.batRuns === 1 ? 30 + rnd() * 35 : 55 + rnd() * 35; return { type: 'shot', x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) }; }
/** Seconds before each kind of event, about the pace of a short highlight show. */
export const pace = (e, n) => e.type === 'innings' ? (n ? 14 : 15) : e.type === 'batter' ? 4 : e.type === 'bowler' ? 3 : e.type === 'end' ? 1 : 4.5;
function play(L, no, rnd) {
  const f = L.fixtures.find(x => x.no === no), ids = [f.t1, f.t2].map(id => squadOf(L, id).slice(0, 10).map(p => p.id)), m = { ...buildMatch(L, { ...f, label: `Match ${no}` }, ids, { id: 'demo-' + no, code: 'DEMO' + no }), createdAt: 0, startsAt: 0, toss: { team: rnd() < .5 ? 0 : 1, choice: rnd() < .5 ? 'bat' : 'field' } }, ev = []; let at = 0;
  for (let k = 0; k < 400; k++) { const e = nextEvent(m, fold(m, ev), rnd); if (!e) break; at += pace(e, ev.length); ev.push({ eventId: `d${no}-${k}`, matchId: m.id, at, ...e }); const s = shotFor(e, rnd); if (s) ev.push({ eventId: `d${no}-${k}s`, matchId: m.id, at, ballId: `d${no}-${k}`, ...s }); } return { m, ev, length: at };
}
const HOLD = 25;   // seconds a result stays on screen
export class Demo {
  constructor(L) { this.L = L; const rnd = seeded(20261231), nos = L.fixtures.slice(0, 9).map(f => f.no); this.done = nos.slice(0, -3).map(no => play(L, no, rnd)); this.shows = nos.slice(-3).map(no => play(L, no, rnd)); this.total = this.shows.reduce((a, s) => a + s.length + HOLD, 0); this.cards = new Map(this.done.map(d => [d.m.fixture, snapshot(d.m, fold(d.m, d.ev))])); }
  /** What everybody sees at this moment. Returns null when nothing changed since the last call. */
  state(now = Date.now()) {
    const pos = now / 1000 % this.total; let t = 0, i = 0; while (i < this.shows.length - 1 && pos >= t + this.shows[i].length + HOLD) { t += this.shows[i].length + HOLD; i++; } const s = this.shows[i], base = now - (pos - t) * 1000, n = s.ev.filter(e => e.at <= pos - t).length, key = i + ':' + n; if (key === this.key) return null; this.key = key;
    const live = snapshot(s.m, fold(s.m, s.ev.slice(0, n).map(e => ({ ...e, createdAt: Math.round(base + e.at * 1000) })))), cards = [...this.cards.values(), ...this.shows.slice(0, i).map(x => x.card ||= snapshot(x.m, fold(x.m, x.ev))), ...(live.status === 'completed' ? [live] : [])];
    return { t: now, live, results: Object.fromEntries(cards.map(c => [c.fixture, toResult(c)])), stats: playerStats(cards), draw: [], cards: new Map(cards.map(c => [c.fixture, c])) };
  }
}
