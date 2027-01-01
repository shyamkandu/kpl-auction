// SPDX-License-Identifier: GPL-3.0-only
// Shared score views. Everything renders from the public snapshot, so the scorer, Director and viewers see the same numbers.
import { h, crest } from './ui.js';
import { t } from './i18n.js';
import { oversText } from './engine.js';

export const names = snap => { const m = {}; snap.teams.forEach(x => x.players.forEach(p => { m[p.id] = p.name; })); return id => m[id] || ''; };
export const overs = (snap, balls) => oversText(balls, snap.rules.ballsPerOver);
export const score = I => `${I.runs}/${I.wickets}`;
export function chip(l) { const c = /W/.test(l) ? 'w' : /wd|nb/.test(l) ? 'x' : /^[46]$/.test(l) ? 'b' : /b/.test(l) ? 'y' : l === '0' ? 'z' : ''; return h('span.ball', { class: c }, l === '0' ? '•' : l); }

const HOW = { bowled: 'b {b}', caught: 'c {f} b {b}', lbw: 'lbw b {b}', stumped: 'st {f} b {b}', hitwicket: 'hit wicket b {b}', runout: 'run out ({f})', obstruct: 'obstructing the field', hittwice: 'hit the ball twice', timedout: 'timed out', retiredout: 'retired out' };
export function howOut(b, name) {
  if (b.status === 'hurt') return t('retired hurt'); if (!b.out) return t('not out');
  const f = (b.out.fielders || []).map(name).filter(Boolean).join(' / '); if (b.out.early) return t('run out by {f} before the ball', { f });
  if (b.out.kind === 'caught' && b.out.fielders?.[0] === b.out.bowler && b.out.bowler) return t('c & b {b}', { b: name(b.out.bowler) });
  if (!f && b.out.kind === 'caught') return t('caught b {b}', { b: name(b.out.bowler) }); if (!f && b.out.kind === 'stumped') return t('stumped b {b}', { b: name(b.out.bowler) }); if (!f && b.out.kind === 'runout') return t('run out');
  return t(HOW[b.out.kind] || b.out.kind, { b: name(b.out.bowler), f });
}
export function resultText(snap) {
  const r = snap.result; if (!r) return ''; if (r.type === 'manual') return r.text; if (r.type === 'abandoned') return t('Match abandoned');
  if (r.type === 'tie') return r.superOver ? t('Match tied after the super over') : t('Match tied'); const team = snap.teams[r.team].name;
  if (r.superOver) return t('{team} won the super over', { team });
  return r.unit === 'runs' ? t(r.by === 1 ? '{team} won by {n} run' : '{team} won by {n} runs', { team, n: r.by }) : t(r.by === 1 ? '{team} won by {n} wicket' : '{team} won by {n} wickets', { team, n: r.by });
}
/** How many balls were not needed, for a win by wickets. */
export function spareText(snap) { const r = snap.result, n = r?.ballsLeft; return r?.type === 'won' && r.unit === 'wickets' && !r.superOver && n > 0 ? t(n === 1 ? 'with {n} ball left' : 'with {n} balls left', { n }) : ''; }
/** The result with the balls that were left. */
export const fullResult = snap => [resultText(snap), spareText(snap)].filter(Boolean).join(' ');
const PAUSE = { rain: 'Rain has stopped play', drinks: 'Drinks break', injury: 'Play stopped: injury', ball: 'Play stopped: lost ball', light: 'Bad light has stopped play', other: 'Play is stopped' };
/** Why play is held up, in words. */
export const pauseText = p => p ? p.note || t(PAUSE[p.reason] || PAUSE.other) : '';
export function situation(snap) { const s = snap.result ? fullResult(snap) : chase(snap); return snap.paused && !snap.result ? [pauseText(snap.paused), snap.innings.length ? s : ''].filter(Boolean).join(' · ') : s; }
function chase(snap) {
  const I = snap.innings.at(-1); if (snap.result) return resultText(snap); if (!I) return snap.toss ? tossText(snap) : t('Match has not started');
  if (I.closed) return t('Innings break');
  if (I.target != null) return I.rates.ballsLeft != null ? t('{team} need {n} from {b} balls', { team: snap.teams[I.batting].short, n: I.rates.need, b: I.rates.ballsLeft }) : t('{team} need {n} to win', { team: snap.teams[I.batting].short, n: I.rates.need });
  return snap.toss ? tossText(snap) : '';
}
/** Players of a match, best first: runs with a bonus for fours and sixes, twenty for a wicket, eight for a maiden. */
/** Points for the list of best performances. Our own formula, so the organiser can change it. fielding: a catch, a stumping or a run out. */
export const POINTS = { run: 1, four: 1, six: 2, wicket: 20, maiden: 8, fielding: 5 }; let own = { ...POINTS }; export const setPoints = o => { own = { ...POINTS }; for (const k of Object.keys(POINTS)) if (Number.isFinite(o?.[k])) own[k] = Math.max(0, Math.min(200, o[k])); }, points = () => ({ ...own });
export function topPlayers(s) { const P = {}, r = id => P[id] ||= { id, p: 0, a: [] }, W = own; for (const I of s.innings) if (!I.isSuper) { for (const b of I.bat) { const x = r(b.id); x.p += b.runs * W.run + (b.fours || 0) * W.four + (b.sixes || 0) * W.six; if (b.runs) x.a.push(`${b.runs} (${b.balls})`); } for (const b of I.bowl) { const x = r(b.id); x.p += b.wickets * W.wicket + (b.maidens || 0) * W.maiden; if (b.balls) x.a.push(`${b.wickets}-${b.runs}`); } for (const b of I.bat) if (['caught', 'stumped', 'runout'].includes(b.out?.kind)) for (const f of (b.out.fielders || []).slice(0, 1)) if (f) r(f).p += W.fielding; } return Object.values(P).filter(x => x.p).sort((a, b) => b.p - a.p); }
export const tossText = s => s.toss ? t(s.toss.choice === 'bat' ? '{team} won the toss and chose to bat' : '{team} won the toss and chose to field', { team: s.teams[s.toss.team].name }) : '';

const num = (v, d = 1) => Number.isFinite(v) ? v.toFixed(d) : '-';
export function inningsCard(snap, I) {
  const n = names(snap), bpo = snap.rules.ballsPerOver, x = I.extras;
  const row = (c, ...k) => h('tr', { class: c }, k.map((v, i) => h(c === 'head' ? 'th' : 'td', { class: i ? 'num' : '' }, v)));
  return h('section.card', {},
    h('header.inn', { style: { '--team': snap.teams[I.batting].color } }, h('span.tm', {}, crest(snap.teams[I.batting].id, 'sm'), h('b', {}, snap.teams[I.batting].name + (I.isSuper ? ' · ' + t('Super over') : ''))), h('span.num', {}, `${score(I)} (${overs(snap, I.legal)})`)),
    h('div.scroll', {}, h('table', {}, h('thead', {}, row('head', t('Batter'), 'R', 'B', '4s', '6s', 'SR')), h('tbody', {}, I.bat.map(b => row(b.id === I.striker && !I.closed ? 'on' : '', [n(b.id), h('small', {}, howOut(b, n))], h('b', {}, b.runs), b.balls, b.fours, b.sixes, num(b.balls ? b.runs * 100 / b.balls : NaN)))))),
    h('p.line', {}, h('span', {}, `${t('Extras')} ${x.total}`), h('small', {}, `(w ${x.wd}, nb ${x.nb}, b ${x.b}, lb ${x.lb}, p ${x.pen})`)),
    h('div.scroll', {}, h('table', {}, h('thead', {}, row('head', t('Bowler'), 'O', 'M', 'R', 'W', 'Econ')), h('tbody', {}, I.bowl.map(b => row('', n(b.id), overs(snap, b.balls), b.maidens, b.runs, h('b', {}, b.wickets), num(b.balls ? b.runs * bpo / b.balls : NaN)))))),
    I.fow.length ? h('p.line', {}, h('span', {}, t('Fall of wickets')), h('small', {}, I.fow.map(f => `${f.wicket}-${f.runs} (${n(f.id)}, ${overs(snap, f.balls)})`).join(', '))) : null,
    I.partnerships.length ? h('p.line', {}, h('span', {}, t('Partnerships')), h('small', {}, I.partnerships.map(p => `${p.runs} (${p.balls}) ${n(p.a)}${p.b ? ' & ' + n(p.b) : ''}`).join(', '))) : null);
}
/** Text commentary from ball events (FR-33). */
export function commentary(snap, c) {
  const n = names(snap); const T = snap.teams;
  switch (c.kind) {
    case 'ball': {
      const line = [t('{bowler} to {batter}', { bowler: n(c.bowlerId), batter: n(c.strikerId) }) + ': '];
      const r = c.batRuns, x = c.extraRuns;
      if (c.wicketType) line.push(t('OUT!') + ' ' + n(c.dismissedPlayerId) + ', ' + t('wk.' + c.wicketType) + (c.total ? `, ${c.total} ` + t('runs') : ''));
      else if (c.extraType === 'wd') line.push(c.total > 1 ? t('{n} wides', { n: c.total }) : t('wide'));
      else if (c.extraType === 'nb') line.push(t('no-ball') + (r ? `, ${r} ` + t('off the bat') : x ? `, ${x} ` + t(c.nbExtra === 'b' ? 'byes' : 'leg-byes') : ''));
      else if (c.extraType) line.push(`${x} ` + t(c.extraType === 'b' ? (x === 1 ? 'bye' : 'byes') : x === 1 ? 'leg-bye' : 'leg-byes'));
      else if (c.net) line.push(t(c.net === 'front' ? 'FOUR, upper net to front net' : 'SIX, straight net')); else line.push(r === 0 ? t('no run') : c.boundary ? t(r === 6 ? 'SIX' : 'FOUR') : r === 1 ? t('1 run') : t('{n} runs', { n: r }));
      if (c.freeHit) line.push(' · ' + t('free hit')); if (c.penaltyRuns) line.push(' · ' + t('{n} penalty runs', { n: c.penaltyRuns })); if (c.note) line.push(' · ' + c.note); return line.join('');
    }
    case 'over': return t('End of over {o}: {r} runs. {s}/{w}', { o: c.over, r: c.runs, s: c.score, w: c.wickets }) + (c.maiden ? ' · ' + t('Maiden') : '');
    case 'start': return t(c.isSuper ? 'Super over: {team} batting' : '{team} innings begins', { team: T[c.team].name });
    case 'end': return t('End of innings: {r}/{w}', { r: c.runs, w: c.wickets });
    case 'batter': return t('{p} comes in to bat', { p: n(c.playerId) });
    case 'leave': return n(c.playerId) + ': ' + t({ hurt: 'retired hurt', retiredout: 'retired out', timedout: 'timed out' }[c.how]);
    case 'penalty': return t('{n} penalty runs to {team}', { n: c.runs, team: T[c.team].name });
    case 'target': return t('Revised target: {n}', { n: c.runs }) + (c.overs ? ` (${c.overs} ${t('overs')})` : '');
    case 'pause': return pauseText(c); case 'resume': return t('Play goes on');
    case 'note': return c.text; default: return '';
  }
}
