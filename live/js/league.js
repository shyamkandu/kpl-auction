// Results, points table, playoffs and player statistics. Same rules as the auction app: win 2, tie or no result 1, then NRR, wins, head-to-head.
// SPDX-License-Identifier: GPL-3.0-only
export const PLAYOFFS = [
  { stage: 'Q1', label: 'Qualifier 1', from: ['R1', 'R2'], note: '1st v 2nd. Winner goes to the Final.' }, { stage: 'EL', label: 'Eliminator', from: ['R3', 'R4'], note: '3rd v 4th. Loser is out.' },
  { stage: 'Q2', label: 'Qualifier 2', from: ['L:Q1', 'W:EL'], note: 'Loser of Qualifier 1 v winner of the Eliminator.' }, { stage: 'F', label: 'Final', from: ['W:Q1', 'W:Q2'], note: 'Winner of Qualifier 1 v winner of Qualifier 2.' },
];
const FROM = { R1: '1st in the league', R2: '2nd in the league', R3: '3rd in the league', R4: '4th in the league', 'L:Q1': 'Loser of Qualifier 1', 'W:EL': 'Winner of Eliminator', 'W:Q1': 'Winner of Qualifier 1', 'W:Q2': 'Winner of Qualifier 2' };
const dec = (o, bpo = 6) => { const [a, b] = String(o).split('.'); return (+a || 0) + (+b || 0) / bpo; };

/** Turn a finished match into a league result. Returns null while the match is still open. */
export function toResult(snap) {
  if (!snap || snap.status !== 'completed' || !snap.result) return null; const r = snap.result, [a, b] = snap.teams, bpo = snap.rules.ballsPerOver; const out = { type: 'NO_RESULT', winner: null, superOver: !!r.superOver, code: snap.code, at: snap.updatedAt };
  const inn = [0, 1].map(k => snap.innings.find(i => !i.isSuper && i.batting === k));
  if (r.type === 'won') { out.type = 'WIN'; out.winner = [a, b][r.team].id; } else if (r.type === 'tie') out.type = 'TIE'; else if (r.type === 'abandoned') out.type = 'ABANDONED';
  else if (r.type === 'manual') { out.type = r.kind === 'walkover' ? 'WALKOVER' : r.team == null ? 'NO_RESULT' : 'WIN'; out.winner = r.team == null ? null : [a, b][r.team].id; out.note = r.text; }
  if ((out.type === 'WIN' || out.type === 'TIE') && inn[0] && inn[1]) inn.forEach((i, k) => { const p = 't' + (k + 1); out[p + 'Runs'] = i.runs; out[p + 'Wkts'] = i.wickets; out[p + 'Overs'] = `${Math.floor(i.legal / bpo)}.${i.legal % bpo}`; out[p + 'AllOut'] = i.closeReason === 'allout'; });
  if (out.t1Runs != null) out.nrr = nrrParts(snap, inn);
  else if (out.type === 'WIN') out.noScores = true; return out;
}
/** Runs and overs of both teams for the net run rate. A side that is all out is charged the overs it had in this match, which are fewer when the match was shortened. After a revised target the first side counts one run less than the target in the overs of the second. */
function nrrParts(snap, inn) { const bpo = snap.rules.ballsPerOver, full = i => i.overs || snap.rules.overs, part = i => [i.runs, i.closeReason === 'allout' ? full(i) : i.legal / bpo], second = inn.find(i => i.no === 2), a = inn.map(part); if (second?.revised && second.target) a[inn.findIndex(i => i.no === 1)] = [second.target - 1, full(second)]; return a.map(([r, o]) => [r, Math.round(o * 1e4) / 1e4]); }
const scored = r => (r.type === 'WIN' || r.type === 'TIE') && r.t1Runs != null && r.t2Runs != null;

export function standings(teams, fixtures, quota, draw = []) {
  const rows = Object.fromEntries(teams.map(t => [t.id, { team: t.id, name: t.name, P: 0, W: 0, L: 0, T: 0, NR: 0, Pts: 0, rf: 0, of: 0, ra: 0, ob: 0, NRR: 0, note: '' }]));
  for (const f of fixtures) {
    const r = f.result; if (!r) continue; const a = rows[f.t1], b = rows[f.t2]; if (!a || !b) continue; a.P++; b.P++;
    if ((r.type === 'WIN' || r.type === 'WALKOVER') && r.winner) { const w = r.winner === f.t1 ? a : b, l = w === a ? b : a; w.W++; w.Pts += 2; l.L++; } else if (r.type === 'TIE') { a.T++; b.T++; a.Pts++; b.Pts++; } else { a.NR++; b.NR++; a.Pts++; b.Pts++; }
    if (scored(r) && r.nrr) { const [[r1, o1], [r2, o2]] = r.nrr; a.rf += r1; a.of += o1; a.ra += r2; a.ob += o2; b.rf += r2; b.of += o2; b.ra += r1; b.ob += o1; } else if (scored(r)) { const o1 = r.t1AllOut || r.t1Wkts >= 10 ? quota : dec(r.t1Overs), o2 = r.t2AllOut || r.t2Wkts >= 10 ? quota : dec(r.t2Overs); a.rf += r.t1Runs; a.of += o1; a.ra += r.t2Runs; a.ob += o2; b.rf += r.t2Runs; b.of += o2; b.ra += r.t1Runs; b.ob += o1; }
  }
  const list = Object.values(rows); for (const r of list) r.NRR = r.of > 0 && r.ob > 0 ? Math.round((r.rf / r.of - r.ra / r.ob) * 1000) / 1000 : 0;
  list.sort((x, y) => y.Pts - x.Pts || y.NRR - x.NRR || y.W - x.W || 0); const place = id => { const k = draw.indexOf(id); return k < 0 ? 999 : k; };
  for (let i = 0; i < list.length;) {
    let j = i + 1; while (j < list.length && ['Pts', 'NRR', 'W'].every(k => list[j][k] === list[i][k])) j++;
    if (j - i > 1) {
      const g = list.slice(i, j), h2h = Object.fromEntries(g.map(r => [r.team, 0])); for (const f of fixtures) { const r = f.result; if (!r || !(f.t1 in h2h) || !(f.t2 in h2h)) continue; if ((r.type === 'WIN' || r.type === 'WALKOVER') && r.winner) h2h[r.winner] += 2; else { h2h[f.t1]++; h2h[f.t2]++; } }
      g.sort((x, y) => h2h[y.team] - h2h[x.team] || place(x.team) - place(y.team) || x.name.localeCompare(y.name));
      g.forEach((r, k) => { const level = g.filter(z => h2h[z.team] === h2h[r.team]); r.level = r.P > 0 && level.length > 1 && !level.every(z => place(z.team) < 999); r.note = !r.P ? '' : r.level ? 'level' : 'h2h'; list[i + k] = r; });
    } i = j;
  }
  list.forEach((r, k) => { r.rank = k + 1; }); return list;
}

/** Playoff rows with teams filled in from the table and from earlier playoff results. results is keyed by match number. */
export function playoffs(teams, fixtures, results, quota, draw = []) {
  const base = Math.max(0, ...fixtures.map(f => f.no)), table = standings(teams, fixtures, quota, draw), rank = Object.fromEntries(table.map(r => [r.team, r.rank])), left = fixtures.filter(f => !f.result).length;
  const level = table.slice(0, 5).filter(r => r.level); const seeded = fixtures.length > 0 && !left && !level.length && teams.length >= 4; const rows = PLAYOFFS.map((d, i) => ({ ...d, no: base + i + 1, t1: null, t2: null, result: results[base + i + 1] || null })), by = Object.fromEntries(rows.map(r => [r.stage, r]));
  const outcome = f => { if (!f.result || !f.t1 || !f.t2) return null; const w = f.result.winner || (rank[f.t1] <= rank[f.t2] ? f.t1 : f.t2); return { w, l: w === f.t1 ? f.t2 : f.t1 }; };
  const who = c => { if (c[0] === 'R') return seeded ? table[+c[1] - 1].team : null; const o = outcome(by[c.slice(2)]); return o ? (c[0] === 'W' ? o.w : o.l) : null; };
  for (const r of rows) { r.t1 = who(r.from[0]); r.t2 = who(r.from[1]); r.labels = r.from.map(c => FROM[c]); if (!r.t1 || !r.t2) r.result = null; } const fin = outcome(by.F);
  return { rows, seeded, left, level: level.map(r => r.team), top: left ? [] : table.slice(0, 4).map(r => r.team), champion: fin?.w || null, runnerUp: fin?.l || null, table };
}

/** Everything the league pages need. own is { [match number]: result } from this app. A result entered in the auction app wins. */
export function leagueState(L, own = {}, draw = []) {
  const same = (a, b) => ['t1Runs', 't2Runs'].every(k => a[k] === b[k]), fixtures = L.fixtures.map(f => { const o = own[f.no]; return { ...f, result: f.result ? o?.nrr && same(f.result, o) ? { ...f.result, nrr: o.nrr } : f.result : o || null }; });   /* the auction app does not know that a match was shortened, this one does */ const po = playoffs(L.teams, fixtures, { ...own, ...L.playoffResults }, L.season.overs, draw);
  return { fixtures, playoffs: po, table: po.table, played: fixtures.filter(f => f.result).length };
}
export const fixtureByNo = (L, st, no) => { const f = st.fixtures.find(x => x.no === no); if (f) return { ...f, label: `Match ${f.no}`, stage: null }; const p = st.playoffs.rows.find(x => x.no === no); return p ? { ...p, round: 0 } : null; };

/** Batting, bowling and fielding totals per player over many matches. Super overs do not count. */
export function playerStats(snaps) {
  const S = {}; const row = (id, name, team) => S[id] ||= { id, name, team, m: 0, inn: 0, no: 0, runs: 0, balls: 0, hs: 0, hsNo: false, f4: 0, f6: 0, wb: 0, wr: 0, wk: 0, best: null, maid: 0, ct: 0, st: 0, ro: 0 };
  for (const s of snaps) {
    if (!s.innings.length) continue; const teamOfP = {}; s.teams.forEach(t => t.players.forEach(p => { teamOfP[p.id] = t.id || t.name; row(p.id, p.name.replace(/ \([^)]*\)$/, ''), teamOfP[p.id]).m++; }));
    for (const I of s.innings) { if (I.isSuper) continue;
      for (const b of I.bat) { const r = S[b.id]; if (!r) continue; r.inn++; r.runs += b.runs; r.balls += b.balls; r.f4 += b.fours; r.f6 += b.sixes; const no = !b.out; if (no) r.no++; if (b.runs > r.hs || (b.runs === r.hs && no)) { r.hs = b.runs; r.hsNo = no; } if (b.out) { const k = b.out.kind, f = S[b.out.fielders?.[0]]; if (k === 'caught' && f) f.ct++; if (k === 'stumped' && f) f.st++; if (k === 'runout' && f) f.ro++; } }
      for (const b of I.bowl) { const r = S[b.id]; if (!r) continue; r.wb += b.balls; r.wr += b.runs; r.wk += b.wickets; r.maid += b.maidens; if (b.balls || b.runs) if (!r.best || b.wickets > r.best[0] || (b.wickets === r.best[0] && b.runs < r.best[1])) r.best = [b.wickets, b.runs]; } }
  } return Object.values(S).filter(r => r.m);
}
export const leaders = { runs: st => st.filter(r => r.runs).sort((a, b) => b.runs - a.runs || a.balls - b.balls), wickets: st => st.filter(r => r.wk).sort((a, b) => b.wk - a.wk || a.wr / Math.max(1, a.wb) - b.wr / Math.max(1, b.wb)), sixes: st => st.filter(r => r.f6).sort((a, b) => b.f6 - a.f6 || b.runs - a.runs), catches: st => st.filter(r => r.ct + r.st + r.ro).sort((a, b) => (b.ct + b.st + b.ro) - (a.ct + a.st + a.ro)) };

/** The numbers to type into the auction app's Enter result form, where 10 wickets means all out and costs the full overs of the season. In a shortened match a side that is all out is written with the overs it had and its real wickets: then the table of the auction app is right too. */
export function forAuctionApp(fx, r, quota = 0) { const s = k => { if (r['t' + k + 'Runs'] == null) return null; const o = r.nrr?.[k - 1]?.[1], short = r['t' + k + 'AllOut'] && quota && o && o < quota; return { runs: r['t' + k + 'Runs'], overs: short ? `${Math.floor(o)}.${Math.round((o % 1) * 6)}` : r['t' + k + 'Overs'], wkts: short ? Math.min(9, r['t' + k + 'Wkts']) : r['t' + k + 'AllOut'] ? 10 : r['t' + k + 'Wkts'], short }; }; return { type: r.type, winner: r.winner, superOver: r.superOver, t1: s(1), t2: s(2) }; }
