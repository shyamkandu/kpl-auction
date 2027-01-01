// Replay real matches through the scoring engine and compare with independently computed scorecards.
// usage: node tests/replay.mjs matches.jsonl [limit]
import fs from 'node:fs'; import readline from 'node:readline';
import { fold } from '../js/engine.js';
const KIND = { caught: 'caught', bowled: 'bowled', 'run out': 'runout', lbw: 'lbw', stumped: 'stumped', 'caught and bowled': 'caught', 'hit wicket': 'hitwicket', 'obstructing the field': 'obstruct', 'hit the ball twice': 'hittwice' };
const LEAVE = { 'retired hurt': 'hurt', 'retired not out': 'hurt', 'retired out': 'retiredout', 'timed out': 'timedout' };
const limit = +process.argv[3] || Infinity;
const stat = { matches: 0, innings: 0, balls: 0, ok: 0, bad: 0, skipped: {}, strikeFixes: 0 }; const fails = [];
const skip = r => { stat.skipped[r] = (stat.skipped[r] || 0) + 1; };

const S0 = m => m.inn[0][9];
export function convert(m) {
  const names = [...new Set(m.inn.map(i => i[1]))]; if (names.length !== 2) return { skip: 'one-innings-or-team' };
  const team = n => names.indexOf(n);
  const squads = [new Set(), new Set()];
  for (const d of m.dl) { const t = team(m.inn.find(i => i[0] === d[0])[1]); squads[t].add(d[3]).add(d[4]); squads[1 - t].add(d[5]); }
  for (const w of m.wk) squads[team(m.inn.find(i => i[0] === w[0])[1])].add(w[4]);
  const players = squads.map((s, t) => { const a = [...s]; for (let k = 0; a.length < 11; k++) a.push(`pad${t}${k}`); return a.map(id => ({ id, name: id })); });
  const ev = []; let n = 0; const add = (type, f) => ev.push({ eventId: 'e' + ++n, type, ...f });
  for (const [no, bt, so, tgt, sup, forf, , pre, post] of m.inn) {
    if (forf) return { skip: 'forfeited' };
    const dl = m.dl.filter(d => d[0] === no), wk = m.wk.filter(w => w[0] === no);
    if (!dl.length) return { skip: 'innings-without-balls' };
    const per = {}; dl.forEach(d => { if (d[16]) per[d[1]] = (per[d[1]] || 0) + 1; });
    const lastOver = dl.at(-1)[1];
    /* overs with five or seven balls: the umpire's calls are added, and the bowler is credited with a whole over */ const odd = o => per[o] !== m.bpo && (per[o] > m.bpo || +o !== lastOver), nth = {}; for (const o of new Set(dl.map(d => d[1]))) if (odd(o)) { stat.miscounted = (stat.miscounted || 0) + 1; for (const b of new Set(dl.filter(d => d[1] === o).map(d => d[5]))) (m.odd ||= new Set()).add(no + b); }
    const t = team(bt);
    if (pre) add('penalty', { team: t, runs: pre });
    add('innings', { battingTeam: t, strikerId: dl[0][3], nonStrikerId: dl[0][4], bowlerId: dl[0][5] });
    // When play was stopped with the chase ahead of or behind par, the revised target was only set afterwards.
    let run = 0; const reach = tgt ? dl.findIndex(d => (run += d[13]) >= tgt) : -1, cut = dl.filter(d => d[16]).length > so * m.bpo;
    const late = no === 2 && (cut || (reach >= 0 && reach < dl.length - 1)); if (late) stat.lateTargets = (stat.lateTargets || 0) + 1;
    if (no === 2 && !late && (tgt || so !== m.overs)) add('target', { runs: tgt || S0(m) + 1, overs: so }); else if (late) add('overs', { overs: m.overs }); if (no === 2) {} else if (!sup && so !== m.overs) add('overs', { overs: so });
    const crease = new Set([dl[0][3], dl[0][4]]); let over = dl[0][1], bowler = dl[0][5];
    dl.forEach((d, k) => {
      const [, o, bio, st, ns, bw, rb, wd, nb, by, lb, pen, nonb] = d;
      if (o !== over) { add('bowler', { playerId: bw, override: true }); over = o; bowler = bw; }
      else if (bw !== bowler) { add('bowler', { playerId: bw, override: true, reason: 'injury' }); bowler = bw; }
      add('strike', { playerId: st });
      const ws = wk.filter(w => w[1] === o && w[2] === bio); const real = ws.find(w => KIND[w[5]]), leave = ws.filter(w => LEAVE[w[5]]);
      const f = { batRuns: rb, penaltyRuns: pen, createdAt: 0 };
      if (wd) Object.assign(f, { extraType: 'wd', extraRuns: wd - 1 });
      else if (nb) Object.assign(f, { extraType: 'nb', extraRuns: by || lb || nb - 1, nbExtra: by ? 'b' : lb ? 'lb' : null });
      else if (by) Object.assign(f, { extraType: 'b', extraRuns: by }); else if (lb) Object.assign(f, { extraType: 'lb', extraRuns: lb });
      if (nonb) f.boundary = false;
      const nx = dl[k + 1];
      if (real) { f.wicketType = KIND[real[5]]; f.dismissedPlayerId = real[4]; f.fielderIds = []; if (nx && ['runout', 'obstruct'].includes(f.wicketType)) f.newBatterOnStrike = !crease.has(nx[3]) || nx[3] === real[4]; }
      add('ball', f); if (odd(o)) { const id = ev.at(-1).eventId; if (d[16]) nth[o] = (nth[o] || 0) + 1; if (d[16] && per[o] > m.bpo && nth[o] >= m.bpo && nth[o] < per[o]) add('over', { ballId: id, call: 'more' }); else if ((per[o] || 0) < m.bpo && dl[k + 1]?.[1] !== o) add('over', { ballId: id, call: 'end' }); }
      if (real) crease.delete(real[4]);
      for (const l of leave) { if (!crease.has(l[4]) && l[5] !== 'timed out') add('batter', { playerId: l[4] }); add('leave', { kind: LEAVE[l[5]], playerId: l[4] }); crease.delete(l[4]); }
      if (nx) for (const id of [...crease]) if (id !== nx[3] && id !== nx[4]) { add('leave', { kind: 'hurt', playerId: id }); crease.delete(id); stat.inferredRetirements = (stat.inferredRetirements || 0) + 1; }
      if (nx) for (const id of [nx[3], nx[4]]) if (!crease.has(id)) { add('batter', { playerId: id }); crease.add(id); }
    });
    if (late) add('target', { runs: tgt, overs: so });
    if (post) add('penalty', { team: t, runs: post });
    ev.push({ eventId: 'close' + no, type: 'end', reason: 'ended' });   // ignored when the engine has already closed the innings
  }
  const ov = m.overs || 20;
  return { ev, match: { id: m.id, teams: names.map((x, t) => ({ name: x, short: x, players: players[t] })), rules: { overs: ov, ballsPerOver: m.bpo, maxOversPerBowler: Math.ceil(ov / 5), players: 11 } }, names };
}

export function compare(m, S, names) {
  const errs = []; const eq = (a, b, w) => { if (Number(a) !== Number(b)) errs.push(`${w}: got ${a}, want ${b}`); };
  m.inn.forEach((i, k) => {
    const I = S.innings[k]; if (!I) return errs.push(`innings ${i[0]} missing`);
    eq(I.runs, i[9], `inn${i[0]} runs`); eq(I.wickets, i[10], `inn${i[0]} wickets`);
    for (const [no, id, r, b, f, s] of m.bat) if (no === i[0]) { const x = I.bat[id] || {}; eq(x.runs, r, `${id} runs`); eq(x.balls, b, `${id} balls`); eq(x.fours, f, `${id} 4s`); eq(x.sixes, s, `${id} 6s`); }
    for (const [no, id, r, b, w] of m.bowl) if (no === i[0]) { const x = I.bowl[id] || {}; eq(x.runs, r, `${id} conceded`); if (!m.odd?.has(no + id)) eq(x.balls, b, `${id} bowled`); eq(x.wickets, w, `${id} wkts`); if (!m.odd?.has(no + id)) eq(x.maidens, (m.mdn.find(z => z[0] === no && z[1] === id) || [0, 0, 0])[2], `${id} maidens`); }
  });
  const R = S.result || {};
  if (m.result === 'win' && m.method !== 'Awarded') { if (names[R.team] !== m.winner) errs.push(`winner ${names[R.team]} want ${m.winner}`); else if (m.mr) eq(R.by, m.mr, 'margin runs'); else if (m.mw) eq(R.by, m.mw, 'margin wkts'); }
  if (m.result === 'tie' && !m.elim && R.type !== 'tie') errs.push('tie not detected');
  if (m.result === 'tie' && m.elim && S.innings.length > 2 && names[R.team] !== m.elim) errs.push('super over winner');
  return errs;
}

if (process.argv[2]) {
  for await (const line of readline.createInterface({ input: fs.createReadStream(process.argv[2]) })) {
    if (stat.matches >= limit) break;
    const m = JSON.parse(line); const c = convert(m); if (c.skip) { skip(c.skip); continue; }
    const S = fold(c.match, c.ev); const errs = compare(m, S, c.names);
    stat.matches++; stat.innings += S.innings.length; stat.balls += m.dl.length; stat.strikeFixes += S.strikeFixes;
    if (errs.some(e => !/margin|winner/.test(e))) stat.scorecardMismatch = (stat.scorecardMismatch || 0) + 1; if (errs.length) { stat.bad++; fails.push([m.id, errs, S.issues.slice(0, 3)]); } else stat.ok++;
  }
  console.log(JSON.stringify(stat));
  for (const [id, e, iss] of fails.slice(0, 12)) console.log(id, e.slice(0, 4).join(' | '), JSON.stringify(iss));
  const cat = {}; fails.forEach(f => f[1].forEach(e => { const k = e.replace(/\S*[0-9]\S*|:.*/g, '').trim(); cat[k] = (cat[k] || 0) + 1; })); console.log(cat);
  process.exitCode = fails.length ? 1 : 0;
}
