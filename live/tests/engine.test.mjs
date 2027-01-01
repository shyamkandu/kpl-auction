import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, resolve, undoEvent, allowedWickets, rates, netRunRate, snapshot, oversText } from '../js/engine.js';

const P = (t, n) => Array.from({ length: n }, (_, i) => ({ id: `${t}${i + 1}`, name: `${t.toUpperCase()} ${i + 1}` }));
const mk = (rules = {}, n = 11) => ({ id: 'm', code: 'TEST', teams: [{ name: 'Alpha', short: 'ALP', players: P('a', n) }, { name: 'Bravo', short: 'BRA', players: P('b', n) }], rules });
class Log {
  constructor(rules, n) { this.m = mk(rules, n); this.e = []; this.n = 0; }
  add(type, f = {}) { const e = { eventId: 'e' + (++this.n), type, ...f }; this.e.push(e); return e; }
  open(team = 0, bowler) { const [x, y] = team ? ['b', 'a'] : ['a', 'b']; return this.add('innings', { battingTeam: team, strikerId: x + 1, nonStrikerId: x + 2, bowlerId: bowler || y + 11 }); }
  b(runs = 0, f = {}) { return this.add('ball', { batRuns: runs, ...f }); }
  x(t, r = 0, f = {}) { return this.add('ball', { extraType: t, extraRuns: r, batRuns: 0, ...f }); }
  w(kind, f = {}) { return this.add('ball', { batRuns: 0, wicketType: kind, ...f }); }
  many(n, runs = 0) { for (let i = 0; i < n; i++) this.b(runs); return this; }
  get s() { return fold(this.m, this.e); }
  get i() { return this.s.current; }
}
const start = (r, n) => { const l = new Log(r, n); l.open(); return l; };

test('runs off the bat and strike rotation for 0,1,2,3,4,6', () => {
  for (const [r, on] of [[0, 'a1'], [1, 'a2'], [2, 'a1'], [3, 'a2'], [4, 'a1'], [6, 'a1']]) {
    const l = start(); l.b(r); const I = l.i;
    assert.equal(I.runs, r); assert.equal(I.striker, on, `after ${r}`); assert.equal(I.bat.a1.balls, 1); assert.equal(I.bowl.b11.runs, r);
  }
  const l = start(); l.b(4); l.b(6); assert.equal(l.i.bat.a1.fours, 1); assert.equal(l.i.bat.a1.sixes, 1);
});
test('all-run four is not a boundary; overthrow boundary keeps true crossing', () => {
  let l = start(); l.b(4, { boundary: false }); assert.equal(l.i.bat.a1.fours, 0); assert.equal(l.i.striker, 'a1');
  l = start(); l.b(5, { ran: 1 }); assert.equal(l.i.runs, 5); assert.equal(l.i.striker, 'a2');       // ran 1, then 4 overthrows
  l = start(); l.b(6, { ran: 2, boundary: false }); assert.equal(l.i.striker, 'a1'); assert.equal(l.i.bat.a1.sixes, 0);
});
test('short run: one run scored, batters crossed twice', () => {
  const l = start(); l.b(1, { ran: 2 }); assert.equal(l.i.runs, 1); assert.equal(l.i.striker, 'a1');
});
test('wide: charged to bowler, not faced, not legal', () => {
  const l = start(); l.x('wd'); const I = l.i;
  assert.deepEqual([I.runs, I.legal, I.bat.a1.balls, I.bowl.b11.runs, I.bowl.b11.wides, I.extras.wd, I.striker], [1, 0, 0, 1, 1, 1, 'a1']);
});
test('wide plus runs, and five wides', () => {
  let l = start(); l.x('wd', 1); assert.equal(l.i.runs, 2); assert.equal(l.i.striker, 'a2'); assert.equal(l.i.extras.wd, 2);
  l = start(); l.x('wd', 4, { boundary: true }); assert.equal(l.i.runs, 5); assert.equal(l.i.striker, 'a1'); assert.equal(l.i.bowl.b11.runs, 5);
});
test('no-ball plus bat runs', () => {
  const l = start(); l.b(4, { extraType: 'nb' }); const I = l.i;
  assert.deepEqual([I.runs, I.legal, I.bat.a1.runs, I.bat.a1.balls, I.bat.a1.fours, I.bowl.b11.runs, I.extras.nb, I.freeHit], [5, 0, 4, 1, 1, 5, 1, true]);
});
test('no-ball plus byes and leg-byes: penalty to bowler only', () => {
  for (const k of ['b', 'lb']) {
    const l = start(); l.x('nb', 1, { nbExtra: k }); const I = l.i;
    assert.deepEqual([I.runs, I.extras.nb, I.extras[k], I.bowl.b11.runs, I.striker, I.bat.a1.runs], [2, 1, 1, 1, 'a2', 0]);
  }
});
test('byes and leg-byes: legal, faced, not charged to bowler', () => {
  for (const k of ['b', 'lb']) {
    const l = start(); l.x(k, 3); const I = l.i;
    assert.deepEqual([I.runs, I.legal, I.extras[k], I.bowl.b11.runs, I.bat.a1.balls, I.striker], [3, 1, 3, 0, 1, 'a2']);
  }
});
test('penalty runs on a ball and to either side', () => {
  const l = start(); l.b(1, { penaltyRuns: 5 }); assert.equal(l.i.runs, 6); assert.equal(l.i.extras.pen, 5); assert.equal(l.i.bowl.b11.runs, 1);
  l.add('penalty', { team: 0, runs: 5 }); assert.equal(l.i.runs, 11);
  l.add('penalty', { team: 1, runs: 5 }); assert.equal(l.i.runs, 11);           // fielding side has not batted: carried forward
  l.add('end', { reason: 'declared' }); l.open(1); assert.equal(l.i.runs, 5);
  l.add('penalty', { team: 0, runs: 5 }); assert.equal(l.s.innings[0].runs, 16); assert.equal(l.i.target, 17);
});
test('over ends: strike changes, bowler required, same bowler refused, override logged', () => {
  const l = start(); l.many(6); let I = l.i;
  assert.equal(I.striker, 'a2'); assert.equal(I.needBowler, true); assert.equal(I.bowl.b11.maidens, 1);
  l.b(1); assert.equal(l.s.issues.at(-1).code, 'need-bowler'); assert.equal(l.i.runs, 0);
  l.add('bowler', { playerId: 'b11' }); assert.equal(l.s.issues.at(-1).code, 'consecutive-over'); assert.equal(l.i.needBowler, true);
  l.add('bowler', { playerId: 'b11', override: true, reason: 'local rule' }); assert.equal(l.i.needBowler, false); assert.equal(l.s.overrides.length, 1);
});
test('single off the last ball keeps the striker', () => { const l = start(); l.many(5); l.b(1); assert.equal(l.i.striker, 'a1'); });
test('bowler quota', () => {
  const l = start({ overs: 10, maxOversPerBowler: 1 }); l.many(6); l.add('bowler', { playerId: 'b10' }); l.many(6);
  l.add('bowler', { playerId: 'b11' }); assert.equal(l.s.issues.at(-1).code, 'quota');
});
test('mid-over bowler change needs an override, and no maiden for a shared over', () => {
  const l = start(); l.many(3); l.add('bowler', { playerId: 'b9' }); assert.equal(l.s.issues.at(-1).code, 'mid-over-change');
  l.add('bowler', { playerId: 'b9', override: true, reason: 'injury' }); l.many(3);
  assert.equal(l.i.bowl.b11.maidens + l.i.bowl.b9.maidens, 0); assert.equal(l.i.bowl.b11.balls, 3); assert.equal(l.i.bowl.b9.balls, 3);
});
test('maiden: byes allowed, wide and no-ball break it', () => {
  let l = start(); l.many(5); l.x('b', 2); assert.equal(l.i.bowl.b11.maidens, 1);
  l = start(); l.x('wd'); l.many(6); assert.equal(l.i.bowl.b11.maidens, 0);
  l = start(); l.x('nb'); l.many(6); assert.equal(l.i.bowl.b11.maidens, 0);
});
test('every dismissal type: bowler credit and batter record', () => {
  for (const [k, credit] of [['bowled', 1], ['caught', 1], ['lbw', 1], ['stumped', 1], ['hitwicket', 1], ['runout', 0], ['obstruct', 0], ['hittwice', 0]]) {
    const l = start(); l.w(k, { fielderIds: ['b3'] }); const I = l.i;
    assert.equal(I.wickets, 1, k); assert.equal(I.bowl.b11.wickets, credit, k); assert.equal(I.bat.a1.out.kind, k); assert.equal(I.vacancy, 'striker'); assert.equal(I.legal, 1);
  }
});
test('retired hurt can return, retired out counts, timed out needs no ball', () => {
  const l = start(); l.b(4); l.add('leave', { kind: 'hurt', playerId: 'a1' }); assert.equal(l.i.wickets, 0); assert.equal(l.i.vacancy, 'striker');
  l.add('batter', { playerId: 'a3' }); l.add('leave', { kind: 'retiredout', playerId: 'a3' }); assert.equal(l.i.wickets, 1);
  l.add('batter', { playerId: 'a1' }); assert.equal(l.i.striker, 'a1'); assert.equal(l.i.bat.a1.runs, 4);
  l.w('bowled'); l.add('leave', { kind: 'timedout', playerId: 'a4' }); assert.equal(l.i.wickets, 3); assert.equal(l.i.legal, 2); assert.equal(l.i.vacancy, 'striker'); assert.equal(l.i.bowl.b11.wickets, 1);
});
test('catch: new batter takes strike, unless the over has ended', () => {
  let l = start(); l.w('caught'); l.add('batter', { playerId: 'a3' }); assert.equal(l.i.striker, 'a3');
  l = start(); l.many(5); l.w('caught'); l.add('batter', { playerId: 'a3' }); assert.equal(l.i.striker, 'a2'); assert.equal(l.i.nonStriker, 'a3');
});
test('run out: scorer says who faces, either batter can go, runs count', () => {
  let l = start(); l.w('runout', { batRuns: 1, dismissedPlayerId: 'a2', newBatterOnStrike: true }); l.add('batter', { playerId: 'a3' });
  assert.deepEqual([l.i.runs, l.i.striker, l.i.nonStriker, l.i.bat.a1.runs], [1, 'a3', 'a1', 1]);
  l = start(); l.many(5); l.w('runout', { dismissedPlayerId: 'a1', newBatterOnStrike: false }); l.add('batter', { playerId: 'a3' });
  assert.deepEqual([l.i.striker, l.i.nonStriker], ['a2', 'a3']);
});
test('wicket on an extra: laws applied', () => {
  assert.deepEqual(allowedWickets({ extraType: 'wd' }), ['runout', 'stumped', 'hitwicket', 'obstruct']);
  assert.deepEqual(allowedWickets({ extraType: 'nb' }), ['runout', 'obstruct', 'hittwice']);
  assert.deepEqual(allowedWickets({ freeHit: true }), ['runout', 'obstruct', 'hittwice']);
  const l = start(); l.x('wd', 0, { wicketType: 'stumped' }); assert.deepEqual([l.i.runs, l.i.wickets, l.i.legal, l.i.bowl.b11.wickets], [1, 1, 0, 1]);
  const n = start(); n.x('nb', 0, { wicketType: 'bowled' }); assert.equal(n.s.issues[0].code, 'wicket-not-allowed');
});
test('free hit: carries over a wide, cleared by a legal ball, can be switched off', () => {
  const l = start(); l.x('nb'); assert.equal(l.i.freeHit, true); l.x('wd'); assert.equal(l.i.freeHit, true); l.b(0); assert.equal(l.i.freeHit, false);
  const o = start({ freeHit: false }); o.x('nb'); assert.equal(o.i.freeHit, false);
});
test('local rules: wide value, balls per over, wide not re-bowled', () => {
  let l = start({ wideRuns: 2, ballsPerOver: 8 }); l.x('wd'); assert.equal(l.i.runs, 2); l.many(7); assert.equal(l.i.overNo, 0); l.b(); assert.equal(l.i.overNo, 1);
  l = start({ wideRebowl: false }); l.x('wd'); assert.equal(l.i.legal, 1);
});
test('all out at ten, and last batter stands', () => {
  let l = new Log({}, 3); l.open(0, 'b1'); l.w('bowled'); l.add('batter', { playerId: 'a3' }); l.w('bowled'); assert.equal(l.i.closed, true); assert.equal(l.i.closeReason, 'allout');
  l = new Log({ lastBatterStands: true }, 3); l.open(0, 'b1'); l.w('bowled'); l.add('batter', { playerId: 'a3' }); l.w('bowled');
  assert.equal(l.i.closed, false); assert.equal(l.i.striker, 'a2'); l.b(1); assert.equal(l.i.striker, 'a2'); l.w('lbw'); assert.equal(l.i.closed, true); assert.equal(l.i.wickets, 3);
});
const quick = (r1, r2, rules = {}) => { const l = start({ overs: 1, maxOversPerBowler: 0, ...rules }); r1.forEach(r => l.b(r)); l.open(1); r2.forEach(r => l.b(r)); return l; };
test('results: by runs, by wickets, tie', () => {
  assert.deepEqual((({ type, team, by, unit }) => ({ type, team, by, unit }))(quick([1, 1, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1]).s.result), { type: 'won', team: 0, by: 5, unit: 'runs' });
  const w = quick([1, 0, 0, 0, 0, 0], [2]).s; assert.equal(w.result.by, 10); assert.equal(w.result.unit, 'wickets'); assert.equal(w.result.ballsLeft, 5); assert.equal(w.status, 'completed');
  const t = quick([1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]).s; assert.equal(t.result.type, 'tie'); assert.equal(t.status, 'tied');
});
test('no ball accepted after the target is reached', () => { const l = quick([1, 0, 0, 0, 0, 0], [2]); l.b(4); assert.equal(l.i.runs, 2); assert.equal(l.s.issues.at(-1).code, 'no-innings'); });
test('super over: one over, two wickets, decides a tie; repeat allowed', () => {
  const l = quick([1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]); l.open(1); assert.equal(l.i.isSuper, true); l.w('bowled'); l.add('batter', { playerId: 'b3' }); l.w('bowled'); assert.equal(l.i.closed, true); assert.equal(l.s.result, null);
  l.open(0); assert.equal(l.i.target, 1); l.many(6); assert.equal(l.s.result.type, 'tie'); assert.equal(l.s.result.superOver, true);
  l.open(0); l.b(6); l.many(5); l.open(1); l.b(6); l.b(1); assert.equal(l.s.result.team, 1); assert.equal(l.s.result.superOver, true); assert.equal(l.s.result.by, 2);
});
test('revised target, declaration, abandonment', () => {
  let l = start({ overs: 2, maxOversPerBowler: 0 }); l.many(6, 4); l.add('end', { reason: 'declared' }); assert.equal(l.s.innings[0].closeReason, 'declared');
  l.open(1); assert.equal(l.i.target, 25); l.add('target', { runs: 10, overs: 1 }); assert.equal(l.i.target, 10); l.many(6, 1); assert.equal(l.s.result.by, 3); assert.equal(l.s.result.unit, 'runs');
  l = start(); l.b(4); l.add('end', { reason: 'abandoned' }); assert.equal(l.s.result.type, 'abandoned'); assert.equal(l.s.status, 'completed');
});
test('undo is unlimited and restores each prior state', () => {
  const l = start({}); const states = [];
  const acts = [() => l.b(1), () => l.x('nb', 1, { nbExtra: 'lb' }), () => l.w('caught'), () => l.add('batter', { playerId: 'a3' }), () => l.b(6), () => l.x('wd', 2), () => l.b(3), () => l.b(0), () => l.b(1)];
  const view = () => JSON.stringify([l.i, l.s.highlights]);
  for (const a of acts) { states.push(view()); a(); }
  for (let i = acts.length - 1; i >= 0; i--) { const u = undoEvent(l.e); u.eventId = 'u' + i; l.e.push(u); assert.equal(view(), states[i], 'undo ' + i); }
  assert.equal(l.e.length, 1 + acts.length * 2);   // append-only: nothing was removed
});
test('editing an earlier ball recalculates everything after it', () => {
  const l = start(); const first = l.b(1); l.b(4); assert.equal(l.i.bat.a2.runs, 4);
  l.add('ball', { batRuns: 2, replacesEventId: first.eventId }); const I = l.i;
  assert.deepEqual([I.runs, I.bat.a1.runs, I.bat.a2.runs], [6, 6, 0]);
  const again = resolve(l.e)[1]; l.add('ball', { batRuns: 0, replacesEventId: again.eventId }); assert.equal(l.i.runs, 4);
});
test('duplicate events are ignored', () => { const l = start(); const e = l.b(4); l.e.push(e, { ...e }); assert.equal(l.i.runs, 4); });
test('fall of wickets, partnerships, hat-trick, milestones', () => {
  const l = start({ maxOversPerBowler: 0 }); l.many(5, 6); l.b(0);
  l.add('bowler', { playerId: 'b10' }); l.b(1); l.many(3, 6); l.b(2); // a2 1, a1 30+18+2 = 50
  assert.equal(l.i.bat.a1.runs, 50); assert.ok(l.s.highlights.some(h => h.kind === '50'));
  l.b(0); l.add('bowler', { playerId: 'b11' });
  for (const p of ['a3', 'a4', 'a5']) { l.w('bowled'); l.add('batter', { playerId: p }); }
  const s = l.s; assert.ok(s.highlights.some(h => h.kind === 'HATTRICK')); assert.equal(s.current.fow[0].runs, 51); assert.equal(s.current.partnerships[0].runs, 51); assert.equal(s.current.partnerships[1].runs, 0);
});
test('rates and required rate', () => {
  const l = quick([6, 6, 0, 0, 0, 0], [1, 1], { overs: 1 }); const r = rates(l.s, l.i);
  assert.equal(r.need, 11); assert.equal(r.ballsLeft, 4); assert.equal(r.rrr, 16.5); assert.equal(r.crr, 6); assert.equal(oversText(l.i.legal), '0.2');
});
test('net run rate charges the full quota when all out', () => {
  assert.equal(netRunRate([{ runsFor: 100, ballsFor: 60, allOutFor: true, quotaFor: 20, runsAgainst: 101, ballsAgainst: 60, allOutAgainst: false, quotaAgainst: 20 }]).toFixed(3), (5 - 10.1).toFixed(3));
});
test('snapshot is plain JSON', () => { const l = start(); l.b(4); l.w('bowled'); const s = JSON.parse(JSON.stringify(snapshot(l.m, l.s))); assert.equal(s.innings[0].runs, 4); assert.equal(s.commentary.length > 2, true); });

test('manual official result overrides the calculated one', () => { const l = quick([4, 0, 0, 0, 0, 0], [1]); l.add('result', { team: 1, text: 'Bravo won by 3 runs (DLS)' }); const s = l.s; assert.equal(s.result.text, 'Bravo won by 3 runs (DLS)'); assert.equal(s.status, 'completed'); });
test('two batters leaving together need two replacements', () => {
  const l = start(); l.w('bowled'); l.add('leave', { kind: 'hurt', playerId: 'a2' }); l.b(1); assert.equal(l.s.issues.at(-1).code, 'need-batter');
  l.add('batter', { playerId: 'a3' }); assert.equal(l.i.vacancy, 'nonStriker'); l.add('batter', { playerId: 'a4' }); assert.equal(l.i.vacancy, null); assert.deepEqual([l.i.striker, l.i.nonStriker], ['a3', 'a4']);
});
test('real T20 matches: scorecards and results agree with the source data', async () => {
  const fs = await import('node:fs'); const { convert, compare } = await import('./replay.mjs');
  const rows = fs.readFileSync(new URL('./fixtures/t20.jsonl', import.meta.url), 'utf8').trim().split('\n').map(JSON.parse);
  assert.ok(rows.length >= 6);
  for (const m of rows) { const c = convert(m); assert.deepEqual(compare(m, fold(c.match, c.ev), c.names), [], m.id); }
});
test('100 simulated 50-over matches agree with an independent tally', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let g = 0; g < 100; g++) {
    const l = new Log({ overs: 50, maxOversPerBowler: 10, powerplays: [{ from: 1, to: 10 }] }); const totals = [];
    for (const t of [0, 1]) {
      const bat = t ? 'b' : 'a', bowl = t ? 'a' : 'b'; l.open(t, bowl + 7);
      let runs = 0, wk = 0, legal = 0, next = 3, ex = 0, done = false; const conceded = {}; const goal = t ? totals[0] + 1 : Infinity;
      while (!done) {
        const bw = bowl + (7 + Math.floor(legal / 6) % 5), r = rnd(); let add, ch;
        if (r < 0.03) { const x = rnd() < 0.2 ? 4 : 0; l.x('wd', x); add = ch = 1 + x; ex += add; }
        else if (r < 0.04) { const n = Math.floor(rnd() * 3); l.b(n, { extraType: 'nb' }); add = ch = 1 + n; ex++; }
        else if (r < 0.06) { const n = 1 + Math.floor(rnd() * 2); l.x(rnd() < 0.5 ? 'b' : 'lb', n); add = n; ch = 0; ex += n; legal++; }
        else if (r < 0.09 && !fold(l.m, l.e).current.freeHit) { l.w(rnd() < 0.6 ? 'caught' : 'bowled'); add = ch = 0; wk++; legal++; }
        else { const n = [0, 0, 0, 1, 1, 1, 1, 2, 3, 4, 6][Math.floor(rnd() * 11)]; l.b(n); add = ch = n; legal++; }
        const last = l.e.at(-1); runs += add; conceded[bw] = (conceded[bw] || 0) + ch;
        done = runs >= goal || wk === 10 || legal === 300; if (done) break;
        if (last.wicketType) l.add('batter', { playerId: bat + next++ });
        const nb = bowl + (7 + Math.floor(legal / 6) % 5); if (nb !== bw) l.add('bowler', { playerId: nb });
      }
      const s = l.s, I = s.current; totals.push(runs);
      assert.deepEqual([I.runs, I.wickets, I.legal, I.extras.total, I.closed], [runs, wk, legal, ex, true], `game ${g} innings ${t}`);
      for (const k in conceded) assert.equal(I.bowl[k].runs, conceded[k]);
      assert.equal(Object.values(I.bat).reduce((a, b) => a + b.runs, 0) + ex, runs); assert.equal(s.issues.length, 0);
    }
    const res = l.s.result; assert.equal(res.type === 'tie' ? -1 : res.team, totals[0] === totals[1] ? -1 : totals[1] > totals[0] ? 1 : 0);
  }
});

// ---- 1.5: what the umpire decides, and milestones of short matches ----
{
  const P = p => Array.from({ length: 10 }, (_, i) => ({ id: p + i, name: p + i })), KR = { overs: 4, maxOversPerBowler: 1, freeHit: false, powerplays: [], superOver: false, stumpedOffNoBall: true, wicketCountsBall: 'named', players: 10 }, M = (r = {}) => ({ id: 'm', teams: [{ id: 'A', name: 'A', players: P('a') }, { id: 'B', name: 'B', players: P('b') }], rules: { ...KR, ...r } }); let k = 0; const ev = o => ({ eventId: 'z' + ++k, createdAt: k * 1000, ...o }), go = () => ev({ type: 'innings', battingTeam: 0, strikerId: 'a0', nonStrikerId: 'a1', bowlerId: 'b0' }), dots = n => Array.from({ length: n }, () => ev({ type: 'ball', batRuns: 0 })), run = (n, x) => ev({ type: 'ball', batRuns: n, ...x });
  test('a seventh ball allowed by the umpire counts for runs and for the batter, and the over is still one over', () => {
    const six = dots(6), L = [go(), ...six, ev({ type: 'over', call: 'more', ballId: six[5].eventId }), run(4)], S = fold(M(), L), I = S.innings[0]; assert.equal(S.issues.length, 0); assert.equal(I.runs, 4); assert.equal(I.legal, 6); assert.equal(I.overNo, 1); assert.equal(I.bat.a0.balls, 7); assert.equal(I.bowl.b0.balls, 6); assert.equal(I.overLog[0].balls.length, 7);
    const U = fold(M(), [...L.slice(0, 8), { ...undoEvent(L.slice(0, 8)), createdAt: 1 }]); assert.equal(U.innings[0].needBowler, true, 'undo takes the call back');
  });
  test('a seventh ball in the last over opens the innings again', () => { const six = dots(6), L = [go(), ...six], S = fold(M({ overs: 1 }), L); assert.equal(S.innings[0].closeReason, 'overs'); const T = fold(M({ overs: 1 }), [...L, ev({ type: 'over', call: 'more', ballId: six[5].eventId }), run(6)]); assert.equal(T.innings[0].runs, 6); assert.equal(T.innings[0].closed, true); assert.equal(T.innings[0].legal, 6); });
  test('an over called after five balls is a full over', () => { const five = dots(5), S = fold(M(), [go(), ...five, ev({ type: 'over', call: 'end', ballId: five[4].eventId }), ev({ type: 'bowler', playerId: 'b1' }), run(1)]), I = S.innings[0]; assert.equal(S.issues.length, 0); assert.equal(I.legal, 7); assert.equal(I.bowl.b0.balls, 6); assert.equal(I.bowl.b0.maidens, 1); assert.equal(I.overNo, 1); assert.equal(I.bat.a1.balls, 1, 'the ends change'); });
  test('a call about a ball that does not exist is reported', () => { assert.deepEqual(fold(M(), [go(), ev({ type: 'over', call: 'end', ballId: 'nix' })]).issues.map(x => x.code), ['over-call']); });
  test('run out by the bowler before the ball: a wicket, no ball', () => { const S = fold(M(), [go(), run(1), ev({ type: 'leave', kind: 'early', playerId: 'a0' }), ev({ type: 'batter', playerId: 'a2' }), run(2)]), I = S.innings[0]; assert.equal(S.issues.length, 0); assert.equal(I.legal, 2); assert.equal(I.wickets, 1); assert.equal(I.bowl.b0.wickets, 0); assert.equal(I.striker, 'a1'); assert.equal(I.nonStriker, 'a2'); assert.deepEqual(I.bat.a0.out, { kind: 'runout', bowler: null, fielders: ['b0'], early: true }); assert.equal(S.highlights.at(-1).kind, 'WICKET'); assert.deepEqual(fold(M(), [go(), ev({ type: 'leave', kind: 'early', playerId: 'a0' })]).issues.map(x => x.code), ['not-at-crease'], 'only the non-striker'); });
  test('which wickets make a wide or no-ball count, and the umpire can decide otherwise', () => {
    const one = (x, r) => fold(M(r), [go(), ev({ type: 'ball', batRuns: 0, dismissedPlayerId: 'a0', newBatterOnStrike: true, ...x })]).innings[0].legal; assert.equal(one({ extraType: 'wd', wicketType: 'stumped' }), 1); assert.equal(one({ extraType: 'nb', wicketType: 'runout' }), 1); assert.equal(one({ extraType: 'nb', wicketType: 'stumped' }), 1); assert.equal(one({ extraType: 'wd', wicketType: 'runout' }), 0); assert.equal(one({ extraType: 'wd', wicketType: 'runout' }, { wicketCountsBall: true }), 1); assert.equal(one({ extraType: 'wd', wicketType: 'stumped' }, { wicketCountsBall: false }), 0); assert.equal(one({ extraType: 'wd', wicketType: 'runout', counts: true }), 1); assert.equal(one({ counts: false }), 0);
  });
  test('batters keep their places on screen', () => { let S = fold(M(), [go(), run(1)]); assert.equal(S.innings[0].striker, 'a1'); assert.deepEqual(S.innings[0].pair, ['a0', 'a1']); S = fold(M(), [go(), run(1), ev({ type: 'ball', wicketType: 'bowled' })]); assert.deepEqual(S.innings[0].pair, ['a0', null]); S = fold(M(), [go(), ev({ type: 'ball', wicketType: 'bowled' }), ev({ type: 'batter', playerId: 'a2' })]); assert.deepEqual(S.innings[0].pair, ['a2', 'a1']); });
  test('milestones of a short match, one for each ball', () => {
    const kinds = l => fold(M(), l).highlights.map(x => x.kind); assert.deepEqual(kinds([go(), run(6), run(6), run(6), run(6), run(6)]), ['SIX', 'SIX', 'SIX', 'SIX', 'SIX', '25'], 'the batter comes before the partnership');
    const W = i => [ev({ type: 'ball', wicketType: 'bowled' }), ev({ type: 'batter', playerId: 'a' + i })]; assert.deepEqual(kinds([go(), ...W(2), run(0), ...W(3), ...W(4)]).at(-1), '3W'); assert.deepEqual(kinds([go(), ...W(2), ...W(3), ...W(4)]).at(-1), 'HATTRICK'); const fast = w => [go(), ...(w ? W(5) : [run(1)]), run(6), run(6), run(6), run(1), run(6), ev({ type: 'bowler', playerId: 'b1' }), run(6), run(6), run(6), run(6)]; assert.equal(kinds(fast(false)).at(-1), 'P50', 'both openers still in'); assert.ok(kinds([go(), run(6), run(6), run(6), ...W(5), run(6), run(6), ev({ type: 'bowler', playerId: 'b1' }), run(6), run(6), run(6), run(2)]).includes('T50'));
    assert.deepEqual(fold(M({ overs: 20 }), [go(), run(6), run(6), run(6), run(6), run(6)]).highlights.map(x => x.kind), ['SIX', 'SIX', 'SIX', 'SIX', 'SIX'], 'not in a long one');
  });
}
