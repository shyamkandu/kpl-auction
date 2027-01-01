// Scoring engine. Pure functions, no DOM, no I/O.
// The event log is append-only and is the single source of truth. Every score is derived by fold().
// SPDX-License-Identifier: GPL-3.0-only

export const DEFAULT_RULES = {
  overs: 20,              // 0 = no over limit (declaration format)
  ballsPerOver: 6,
  maxOversPerBowler: 4,   // 0 = no quota
  wideRuns: 1,
  noBallRuns: 1,
  wideRebowl: true,       // false = wide counts as a legal ball
  noBallRebowl: true,
  freeHit: true,
  lastBatterStands: false,
  powerplays: [{ from: 1, to: 6 }],
  superOver: true,
  players: 0,             // players per side; 0 = size of the listed squad
  stumpedOffNoBall: false, // KPL: a stumping off a no-ball is out
  wicketCountsBall: false, // does a wide or no-ball count in the over when a wicket falls on it? false: never. true: always. 'named': only for a stumping on a wide and a run out or stumping on a no-ball, as the KPL rules say
  reviews: false,          // teams may ask for a review. KPL: the umpire's decision is final
  nets: false,             // net cricket: straight net 6, upper net to front net 4
};

export const PAUSES = ['rain', 'drinks', 'injury', 'ball', 'light', 'other'];
export const WICKETS = ['bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket', 'obstruct', 'hittwice'];
export const BOWLER_WICKETS = new Set(['bowled', 'caught', 'lbw', 'stumped', 'hitwicket']);
const ON_NOBALL = new Set(['runout', 'obstruct', 'hittwice']);
const ON_WIDE = new Set(['stumped', 'runout', 'hitwicket', 'obstruct']);

export const uuid = () => (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));

export const oversText = (balls, bpo = 6) => `${Math.floor(balls / bpo)}.${balls % bpo}`;

/** Does this delivery count as one of the over? The umpire can decide otherwise for a single ball: counts true or false. */
export function countsInOver(rules, { extraType: x, wicketType: w, counts }) { if (counts === true || counts === false) return counts; if (x !== 'wd' && x !== 'nb') return true; if (w && (rules.wicketCountsBall === true || (rules.wicketCountsBall === 'named' && (w === 'stumped' || (x === 'nb' && w === 'runout'))))) return true; return x === 'wd' ? !rules.wideRebowl : !rules.noBallRebowl; }
/** Which totals are worth a graphic. A match of a few overs has smaller milestones than a long one. */
export const milestones = rules => rules.overs && rules.overs <= 8 ? { bat: [25, 50, 75, 100], stand: [25, 50, 75, 100], bowl: [3, 5] } : { bat: [50, 100, 150, 200], stand: [50, 100, 150, 200], bowl: [3, 5] };
/** Wicket types that the laws allow for a delivery. */
export function allowedWickets({ extraType, freeHit, rules }) {
  if (extraType === 'nb' && rules?.stumpedOffNoBall) return WICKETS.filter(w => ON_NOBALL.has(w) || w === 'stumped');
  if (extraType === 'wd') return WICKETS.filter(w => ON_WIDE.has(w));
  if (extraType === 'nb' || freeHit) return WICKETS.filter(w => ON_NOBALL.has(w));
  return WICKETS.slice();
}

/**
 * Resolve the append-only log into the effective list.
 * A replacement takes the original's place. type "void" removes the target (undo).
 */
export function resolve(events) {
  const seen = new Set(), order = [], latest = new Map(), rootOf = new Map();
  for (const e of events) {
    if (!e || !e.eventId || seen.has(e.eventId)) continue;   // duplicates from resends are ignored
    seen.add(e.eventId);
    if (e.replacesEventId) {
      const root = rootOf.get(e.replacesEventId);
      if (!root) continue;                                    // target unknown: ignore
      rootOf.set(e.eventId, root);
      latest.set(root, e);
    } else {
      rootOf.set(e.eventId, e.eventId);
      latest.set(e.eventId, e);
      order.push(e.eventId);
    }
  }
  const out = [];
  for (const root of order) {
    const e = latest.get(root);
    if (e.type !== 'void') out.push(e.eventId === root ? e : { ...e, rootId: root });
  }
  return out;
}

const newBat = (id, pos) => ({ id, pos, runs: 0, balls: 0, fours: 0, sixes: 0, dots: 0, out: null, status: 'batting' });
const newBowl = id => ({ id, balls: 0, runs: 0, wickets: 0, maidens: 0, wides: 0, noBalls: 0, dots: 0, overNos: [], streak: 0 });

function newInnings(no, e, match, rules) {
  const batting = e.battingTeam, bowling = 1 - batting, isSuper = no > 2;
  return {
    no, batting, bowling, isSuper,
    overs: isSuper ? 1 : rules.overs,
    maxWickets: isSuper ? 2 : null,
    runs: 0, wickets: 0, legal: 0,
    extras: { wd: 0, nb: 0, b: 0, lb: 0, pen: 0, total: 0 },
    bat: {}, batOrder: [], bowl: {}, bowlOrder: [],
    striker: null, nonStriker: null, pair: [null, null], bowler: null, lastOverBowler: null,
    overNo: 0, ballInOver: 0, over: [], overRuns: 0, overBowlerRuns: 0, overBowlers: [],
    overLog: [], freeHit: false, vacancy: null, needBowler: false,
    partnership: { runs: 0, balls: 0, a: null, b: null, byBatter: {} }, partnerships: [], fow: [],
    target: null, revised: null, closed: false, closeReason: null, balls: [], revisedOvers: null,
  };
}

/** Rebuild the whole match from the log. Never throws on odd data: problems are listed in issues. */
export function fold(match, events) {
  const rules = { ...DEFAULT_RULES, ...(match.rules || {}) };
  const bpo = rules.ballsPerOver;
  const squads = match.teams.map(t => t.players.map(p => p.id));
  const S = {
    rules, innings: [], current: null, issues: [], commentary: [], highlights: [],
    result: null, status: 'upcoming', penaltyBank: [0, 0], toss: match.toss || null, overrides: [], abandoned: false, strikeFixes: 0, paused: null, pauses: [],
  };
  const issue = (e, code, extra) => S.issues.push({ eventId: e.eventId, code, ...(extra || {}) });
  const teamTotal = t => S.innings.filter(i => !i.isSuper && i.batting === t).reduce((a, i) => a + i.runs, 0);

  const addPenalty = (I, runs) => { I.runs += runs; I.extras.pen += runs; I.extras.total += runs; };

  function setTarget(I) {
    if (I.isSuper) {
      if (I.no % 2 === 0) { const p = S.innings[I.no - 2]; I.target = p.runs + 1; }
      return;
    }
    if (I.no === 2) I.target = I.revised != null ? I.revised : teamTotal(I.bowling) + 1;
  }
  const ballsLimit = I => { const o = I.revisedOvers != null ? I.revisedOvers : I.overs; return o ? o * bpo : Infinity; };
  const squadSize = I => I.isSuper ? 3 : Math.min(squads[I.batting].length, rules.players || Infinity);
  const wicketsForAllOut = I => I.maxWickets || (rules.lastBatterStands ? squadSize(I) : squadSize(I) - 1);
  const yetToBat = I => squads[I.batting].filter(p => !I.bat[p]);
  const canReturn = I => Object.values(I.bat).filter(b => b.status === 'hurt').map(b => b.id);

  function closeInnings(I, reason) {
    if (I.closed) return;
    I.closed = true; I.closeReason = reason; I.vacancy = null; I.needBowler = false;
    if (I.ballInOver || I.over.length) pushOver(I);
    if (I.partnership.a && (I.partnership.runs || I.partnership.balls)) I.partnerships.push({ ...I.partnership, unbroken: true });
    S.commentary.push({ kind: 'end', innings: I.no, reason, runs: I.runs, wickets: I.wickets });
    decide();
  }

  function pushOver(I) {
    I.overLog.push({ over: I.overNo, bowlers: I.overBowlers.slice(), runs: I.overRuns, balls: I.over.slice(), score: I.runs, wickets: I.wickets, complete: I.ballInOver >= bpo });
  }

  function decide() {
    S.result = null;
    if (S.manualResult) { S.result = S.manualResult; return; }
    if (S.abandoned) { S.result = { type: 'abandoned' }; return; }
    const reg = S.innings.filter(i => !i.isSuper), sup = S.innings.filter(i => i.isSuper);
    const pair = (a, b) => {
      if (b.runs >= b.target) return { type: 'won', team: b.batting, by: wicketsForAllOut(b) - b.wickets, unit: 'wickets', ballsLeft: isFinite(ballsLimit(b)) ? ballsLimit(b) - b.legal : null };
      if (!b.closed) return null;
      if (b.runs === b.target - 1) return { type: 'tie' };
      return { type: 'won', team: a.batting, by: b.target - 1 - b.runs, unit: 'runs' };
    };
    if (reg.length < 2) return;
    setTarget(reg[1]);
    let r = pair(reg[0], reg[1]);
    if (r && r.type === 'tie' && sup.length >= 2) {
      const n = sup.length - (sup.length % 2);
      setTarget(sup[n - 1]);
      const s = pair(sup[n - 2], sup[n - 1]);
      if (s && sup.length % 2 === 0) r = s.type === 'tie' ? { type: 'tie', superOver: true } : { ...s, superOver: true };
      else r = null;
    } else if (r && r.type === 'tie' && sup.length) r = null;
    S.result = r;
  }

  function checkClose(I) {
    if (I.closed) return;
    setTarget(I);
    if (I.target != null && I.runs >= I.target) return closeInnings(I, 'target');
    if (I.wickets >= wicketsForAllOut(I)) return closeInnings(I, 'allout');
    if (I.legal >= ballsLimit(I)) return closeInnings(I, 'overs');
  }

  function startPartnership(I) {
    I.partnership = { runs: 0, balls: 0, a: I.striker, b: I.nonStriker, byBatter: {}, wicket: I.wickets + 1 };
  }
  function bringIn(I, id, slot) {
    const old = I.bat[id];
    if (old) old.status = 'batting';
    else { I.bat[id] = newBat(id, I.batOrder.length + 1); I.batOrder.push(id); }
    I[slot] = id; const k = I.pair.indexOf(null); if (k >= 0) I.pair[k] = id;   /* on screen a batter keeps his place until he is gone; only the mark for the striker moves */
  }
  const unseat = (I, id) => { const k = I.pair.indexOf(id); if (k >= 0) I.pair[k] = null; };
  const empty = I => !I.striker ? 'striker' : !I.nonStriker ? 'nonStriker' : null;
  const swap = I => { const s = I.striker; I.striker = I.nonStriker; I.nonStriker = s; };

  function endOver(I) {
    const only = I.overBowlers.length === 1 ? I.bowl[I.overBowlers[0]] : null;
    const maiden = !!only && I.overBowlerRuns === 0;
    if (maiden) only.maidens++;
    pushOver(I);
    S.commentary.push({ kind: 'over', innings: I.no, over: I.overNo + 1, runs: I.overRuns, score: I.runs, wickets: I.wickets, bowler: I.bowler, maiden });
    I.lastOverBowler = I.bowler;
    I.overNo++; I.ballInOver = 0; I.over = []; I.overRuns = 0; I.overBowlerRuns = 0; I.overBowlers = [];
    if (I.nonStriker || I.vacancy) swap(I);
    if (I.vacancy) I.vacancy = empty(I);
    I.bowler = null; I.needBowler = true;
  }

  /** Bowler eligibility: quota and consecutive overs. */
  function bowlerProblem(I, id) {
    if (!squads[I.bowling].includes(id)) return 'bowler-not-in-team';
    if (I.isSuper) return null;
    const b = I.bowl[id];
    if (id === I.lastOverBowler) return 'consecutive-over';
    if (rules.maxOversPerBowler && b && !b.overNos.includes(I.overNo) && b.overNos.length >= rules.maxOversPerBowler) return 'quota';
    return null;
  }

  function dismiss(I, e, kind, playerId, bowlerId, fielders) {
    const b = I.bat[playerId];
    b.status = 'out';
    b.out = { kind, bowler: BOWLER_WICKETS.has(kind) ? bowlerId : null, fielders: fielders || [] };
    I.wickets++; unseat(I, playerId);
    I.fow.push({ wicket: I.wickets, runs: I.runs, balls: I.legal, id: playerId });
    I.partnerships.push({ ...I.partnership });
  }

  const H = {
    innings(e) {
      const no = S.innings.length + 1;
      const prev = S.current;
      if (S.result && !(S.result.type === 'tie' && rules.superOver)) return issue(e, 'match-over');
      if (prev && !prev.closed) return issue(e, 'innings-open');
      if (no > 2 && !rules.superOver) return issue(e, 'no-super-over');
      if (no === 2 && e.battingTeam === prev.batting) return issue(e, 'same-team-batting');
      const sq = squads[e.battingTeam];
      if (!sq || !sq.includes(e.strikerId) || !sq.includes(e.nonStrikerId) || e.strikerId === e.nonStrikerId) return issue(e, 'bad-openers');
      if (!squads[1 - e.battingTeam].includes(e.bowlerId)) return issue(e, 'bowler-not-in-team');
      const I = newInnings(no, e, match, rules); unpause(e);
      if (no === 2 && prev.revisedOvers != null) I.revisedOvers = prev.revisedOvers;   // both sides get the same overs
      S.innings.push(I); S.current = I; S.result = null; S.status = 'live';
      bringIn(I, e.strikerId, 'striker'); bringIn(I, e.nonStrikerId, 'nonStriker');
      I.bowler = e.bowlerId; ensureBowler(I, e.bowlerId);
      if (S.penaltyBank[I.batting] && !I.isSuper) { addPenalty(I, S.penaltyBank[I.batting]); S.penaltyBank[I.batting] = 0; }
      setTarget(I); startPartnership(I);
      S.commentary.push({ kind: 'start', innings: no, team: I.batting, isSuper: I.isSuper });
    },

    ball(e) {
      const I = S.current;
      if (!I || I.closed) return issue(e, 'no-innings');
      if (I.vacancy || !I.striker) return issue(e, 'need-batter');
      if (I.needBowler || !I.bowler) return issue(e, 'need-bowler');
      unpause(e);                                       // a ball means that play goes on
      const x = e.extraType || null, wk = e.wicketType || null;
      const batRuns = x === 'wd' || x === 'b' || x === 'lb' ? 0 : (e.batRuns | 0);
      const xr = e.extraRuns | 0;                       // runs beyond the wide or no-ball value, or the byes or leg-byes
      const nbKind = x === 'nb' ? (e.nbExtra || null) : null;  // 'b' or 'lb' off a no-ball
      const pen = e.penaltyRuns | 0;
      if (wk && !allowedWickets({ extraType: x, freeHit: I.freeHit, rules }).includes(wk)) issue(e, 'wicket-not-allowed', { wicket: wk });
      if (wk && ['bowled', 'caught', 'lbw', 'stumped', 'hitwicket'].includes(wk) && batRuns) issue(e, 'runs-on-wicket');
      const legal = countsInOver(rules, e), call = calls.get(e.rootId || e.eventId), counted = legal && call !== 'more';   // the umpire lets one more ball be bowled: this one is not counted
      const S1 = I.bat[I.striker], W = I.bowl[I.bowler];
      const strikerId = I.striker, nonStrikerId = I.nonStriker, bowlerId = I.bowler;
      let total = 0, conceded = 0;

      if (x === 'wd') { const w = rules.wideRuns + xr; I.extras.wd += w; total += w; conceded += w; W.wides += w; }
      else if (x === 'nb') {
        I.extras.nb += rules.noBallRuns; total += rules.noBallRuns; conceded += rules.noBallRuns; W.noBalls++;
        if (nbKind) { I.extras[nbKind] += xr; total += xr; }
        else if (xr) { I.extras.nb += xr; total += xr; conceded += xr; }
        total += batRuns; conceded += batRuns;
      } else if (x === 'b' || x === 'lb') { I.extras[x] += xr; total += xr; }
      else { total += batRuns; conceded += batRuns; }

      S1.runs += batRuns;
      if (x !== 'wd') S1.balls++;
      const boundary = e.boundary != null ? !!e.boundary : (batRuns === 4 || batRuns === 6);
      if (boundary && batRuns === 4) S1.fours++;
      if (boundary && batRuns === 6) S1.sixes++;
      if (!total && x !== 'wd') { S1.dots++; }
      if (!conceded) W.dots++;
      I.runs += total;
      I.extras.total = I.extras.wd + I.extras.nb + I.extras.b + I.extras.lb + I.extras.pen;
      W.runs += conceded;
      if (!W.overNos.includes(I.overNo)) W.overNos.push(I.overNo);
      if (!I.overBowlers.includes(bowlerId)) I.overBowlers.push(bowlerId);
      I.overBowlerRuns += conceded;
      I.partnership.runs += total;
      const pb = I.partnership.byBatter;
      pb[strikerId] = (pb[strikerId] || 0) + batRuns;
      if (x !== 'wd') I.partnership.balls++;
      if (pen) addPenalty(I, pen);
      if (counted) { I.legal++; I.ballInOver++; W.balls++; }

      const wasFreeHit = I.freeHit;
      if (x === 'nb' && rules.freeHit) I.freeHit = true;
      else if (legal) I.freeHit = false;

      // Strike. ran = runs physically completed or crossed on, which differs for boundaries, overthrows and short runs.
      const lone = !nonStrikerId;
      const auto = x === 'wd' || x === 'nb' && !batRuns ? xr : x ? xr + batRuns : batRuns;
      const boundaryX = (x && e.boundary);
      const ran = e.ran != null ? e.ran : ((boundary && batRuns) || boundaryX ? 0 : auto);
      if (!lone && ran % 2 === 1) swap(I);

      let ballLabel = label(x, nbKind, batRuns, xr, rules);
      let hat = false;
      if (wk) {
        let gone = e.dismissedPlayerId || strikerId;
        if (!['runout', 'obstruct'].includes(wk)) gone = strikerId;
        if (gone !== strikerId && gone !== nonStrikerId) { issue(e, 'dismissed-not-batting'); gone = strikerId; }
        dismiss(I, e, wk, gone, bowlerId, e.fielderIds);
        if (BOWLER_WICKETS.has(wk)) { W.wickets++; W.streak++; hat = W.streak > 0 && W.streak % 3 === 0; } else W.streak = 0;
        ballLabel = ballLabel === '0' ? 'W' : 'W' + ballLabel;
        const survivor = gone === strikerId ? nonStrikerId : strikerId;
        // The new batter takes the striker's end, except for a run out or obstruction, where the scorer says who faces.
        I.striker = null; I.nonStriker = survivor; I.vacancy = 'striker';
      } else W.streak = 0;

      const place = counted ? I.ballInOver : I.ballInOver + 1, overBall = `${I.overNo}.${place}`;
      const rec = {
        eventId: e.eventId, rootId: e.rootId || e.eventId, over: I.overNo, ballInOver: place, overBall,
        strikerId, nonStrikerId, bowlerId, batRuns, extraType: x, extraRuns: xr, nbExtra: nbKind, penaltyRuns: pen, total, conceded,
        isLegal: legal, wicketType: wk, dismissedPlayerId: wk ? I.fow[I.fow.length - 1].id : null, fielderIds: e.fielderIds || [],
        label: ballLabel, freeHit: wasFreeHit, boundary: boundary && batRuns >= 4, score: I.runs, wickets: I.wickets, innings: I.no, createdAt: e.createdAt, note: e.note || null, streamMs: e.streamMs, ...(e.startedAt ? { startedAt: e.startedAt } : {}),
        ...(e.net ? { net: e.net === 'front' ? 'front' : 'straight', shot: [0, 100] } : {}),
      };
      I.balls.push(rec); I.over.push(rec); I.overRuns += total + pen;
      S.commentary.push({ kind: 'ball', ...rec });

      const mark = kind => S.highlights.push({ eventId: rec.rootId, kind, innings: I.no, overBall, playerId: kind === 'WICKET' ? rec.dismissedPlayerId : strikerId, bowlerId, streamMs: e.streamMs, createdAt: e.createdAt, ...(e.startedAt ? { startedAt: e.startedAt } : {}) });
      if (rec.boundary) mark(batRuns === 6 ? 'SIX' : 'FOUR');
      if (wk) mark('WICKET');
      const M = milestones(rules), past = (l, a, b) => l.filter(v => a < v && b >= v).at(-1), run = past(M.bat, S1.runs - batRuns, S1.runs), stand = past(M.stand, I.partnership.runs - total, I.partnership.runs), team = Math.floor(I.runs / 50) > Math.floor((I.runs - total - pen) / 50) ? Math.floor(I.runs / 50) * 50 : 0, haul = wk && BOWLER_WICKETS.has(wk) && M.bowl.includes(W.wickets) ? W.wickets : 0;
      /* one ball, one milestone: the rarest */ const top = [hat && 'HATTRICK', run >= 100 && String(run), haul >= 5 && haul + 'W', run >= 50 && String(run), haul && haul + 'W', team >= 100 && 'T' + team, run && String(run), !wk && stand >= 50 && 'P' + stand, team && 'T' + team, !wk && stand && 'P' + stand].find(Boolean); if (top) mark(top);

      const asked = wk && ['runout', 'obstruct'].includes(wk) && e.newBatterOnStrike != null;
      if (call === 'end' && I.ballInOver < bpo) { const n = bpo - I.ballInOver; I.legal += n; W.balls += n; I.ballInOver = bpo; }   /* the over as the umpire counted it stands */
      const overDone = I.ballInOver >= bpo;
      if (overDone) endOver(I);
      if (asked) { // absolute answer to "who faces the next ball", applied after any change of ends
        const surv = I.striker || I.nonStriker;
        if (e.newBatterOnStrike) { I.striker = null; I.nonStriker = surv; I.vacancy = 'striker'; }
        else { I.striker = surv; I.nonStriker = null; I.vacancy = 'nonStriker'; }
      }
      checkClose(I);
      if (!I.closed) afterVacancy(I);
    },

    batter(e) {
      const I = S.current;
      if (!I || I.closed) return issue(e, 'no-innings');
      if (!I.vacancy) return issue(e, 'no-vacancy', { playerId: e.playerId });
      if (!squads[I.batting].includes(e.playerId)) return issue(e, 'batter-not-in-team');
      const b = I.bat[e.playerId];
      if (b && b.status !== 'hurt') return issue(e, 'batter-already-used', { playerId: e.playerId });
      bringIn(I, e.playerId, I.vacancy); I.vacancy = empty(I); startPartnership(I);
      S.commentary.push({ kind: 'batter', innings: I.no, playerId: e.playerId });
    },

    bowler(e) {
      const I = S.current;
      if (!I || I.closed) return issue(e, 'no-innings');
      const p = bowlerProblem(I, e.playerId);
      const midOver = I.ballInOver > 0 || I.over.length > 0;
      if (p === 'bowler-not-in-team') return issue(e, p);
      if ((p || midOver) && !e.override) return issue(e, p || 'mid-over-change', { playerId: e.playerId });
      if (e.override) S.overrides.push({ eventId: e.eventId, code: p || 'mid-over-change', playerId: e.playerId, reason: e.reason || '', innings: I.no, over: I.overNo });
      I.bowler = e.playerId; ensureBowler(I, e.playerId); I.needBowler = false;
    },

    strike(e) {  // absolute: this player is now on strike
      const I = S.current;
      if (!I || I.closed) return issue(e, 'no-innings');
      if (I.nonStriker === e.playerId) { swap(I); S.strikeFixes++; }
      else if (I.striker !== e.playerId) issue(e, 'strike-unknown', { playerId: e.playerId });
    },

    /** The umpire miscounted, or ended the over early. Law 17.5: the over as he counted it stands. ballId is the last ball before his call. */
    over(e) { const I = S.innings.find(q => q.balls.some(b => b.rootId === e.ballId)); if (!I || !['end', 'more'].includes(e.call)) return issue(e, 'over-call'); S.commentary.push({ kind: 'umpire', call: e.call, innings: I.no, createdAt: e.createdAt }); },

    // Leaves the crease without a delivery: retired hurt, retired out, timed out, or run out by the bowler before the ball (Law 38.3).
    leave(e) {
      const I = S.current;
      if (!I || I.closed) return issue(e, 'no-innings');
      if (e.kind === 'timedout') {
        if (!I.vacancy) return issue(e, 'no-vacancy');
        const b = I.bat[e.playerId];
        if (!squads[I.batting].includes(e.playerId) || (b && b.status !== 'hurt')) return issue(e, 'batter-already-used');
        if (!b) { I.bat[e.playerId] = newBat(e.playerId, I.batOrder.length + 1); I.batOrder.push(e.playerId); }
        startPartnership(I); dismiss(I, e, 'timedout', e.playerId, null, []); I.partnerships.pop();
      } else {
        const slot = I.striker === e.playerId ? 'striker' : I.nonStriker === e.playerId ? 'nonStriker' : null;
        if (!slot) return issue(e, 'not-at-crease');
        if (e.kind === 'early' && slot !== 'nonStriker') return issue(e, 'not-at-crease');
        if (e.kind === 'early') { dismiss(I, e, 'runout', e.playerId, null, I.bowler ? [I.bowler] : []); I.bat[e.playerId].out.early = true; S.highlights.push({ eventId: e.rootId || e.eventId, kind: 'WICKET', innings: I.no, overBall: `${I.overNo}.${I.ballInOver + 1}`, playerId: e.playerId, bowlerId: I.bowler, createdAt: e.createdAt }); }
        else if (e.kind === 'retiredout') dismiss(I, e, 'retiredout', e.playerId, null, []);
        else { unseat(I, e.playerId); I.bat[e.playerId].status = 'hurt'; I.partnerships.push({ ...I.partnership, retired: true }); }
        I[slot] = null; I.vacancy = empty(I);
      }
      S.commentary.push({ kind: 'leave', innings: I.no, playerId: e.playerId, how: e.kind });
      checkClose(I);
      if (!I.closed) afterVacancy(I);
    },

    penalty(e) {
      const runs = e.runs || 5, I = S.current, t = e.team;
      if (I && !I.closed && I.batting === t) { addPenalty(I, runs); I.partnership.runs += 0; checkClose(I); }
      else {
        const last = [...S.innings].reverse().find(i => i.batting === t && !i.isSuper);
        if (last) { addPenalty(last, runs); if (I) setTarget(I); if (I && !I.closed) checkClose(I); else decide(); }
        else S.penaltyBank[t] += runs;
      }
      S.commentary.push({ kind: 'penalty', team: t, runs, innings: I ? I.no : 0 });
    },

    target(e) {  // manual entry, not a DLS calculation
      const I = S.current;
      if (!I || I.no !== 2) return issue(e, 'target-second-innings-only');
      I.revised = e.runs; if (e.overs != null) I.revisedOvers = e.overs;
      setTarget(I);
      S.commentary.push({ kind: 'target', innings: I.no, runs: e.runs, overs: e.overs });
      checkClose(I);
    },

    overs(e) {  // reduced overs, for example after rain in the first innings
      const I = S.current;
      if (!I || I.closed) return issue(e, 'no-innings');
      I.revisedOvers = e.overs; checkClose(I);
    },

    end(e) {
      const I = S.current;
      if (e.reason === 'abandoned') { S.abandoned = true; if (I && !I.closed) closeInnings(I, 'abandoned'); decide(); return; }
      if (!I || I.closed) return issue(e, 'no-innings');
      closeInnings(I, e.reason || 'ended');
    },

    // Official result entered by hand, for example a DLS or awarded match.
    result(e) { S.manualResult = { type: 'manual', kind: e.kind || 'text', team: e.team == null ? null : e.team, text: String(e.text || '').slice(0, 120) }; if (S.current && !S.current.closed) closeInnings(S.current, 'ended'); decide(); },

    /** Where a ball went, as the bowler sees the ground: x to the right, y towards the bowler, 100 is the rope. A mark whose ball was deleted is simply left out. */
    shot(e) { const b = S.innings.flatMap(I => I.balls).find(x => x.rootId === e.ballId), n = v => Math.max(-105, Math.min(105, Math.round(+v))); if (b && Number.isFinite(+e.x) && Number.isFinite(+e.y)) b.shot = [n(e.x), n(e.y)]; },

    /** Play is held up: rain, drinks, an injury. Nothing can be lost by it, and the first ball after it ends it by itself. */
    pause(e) { if (S.manualResult || S.abandoned) return issue(e, 'match-over'); unpause(e); const reason = PAUSES.includes(e.reason) ? e.reason : 'other', note = String(e.note || '').slice(0, 60); S.paused = { reason, note, since: e.createdAt || 0 }; S.commentary.push({ kind: 'pause', reason, note, innings: S.current ? S.current.no : 0, createdAt: e.createdAt }); },
    resume(e) { if (!S.paused) return issue(e, 'not-paused'); unpause(e); S.commentary.push({ kind: 'resume', innings: S.current ? S.current.no : 0, createdAt: e.createdAt }); },

    note(e) { S.commentary.push({ kind: 'note', text: String(e.text || '').slice(0, 400), innings: S.current ? S.current.no : 0, createdAt: e.createdAt }); },
  };

  function unpause(e) { if (!S.paused) return; S.pauses.push({ ...S.paused, until: e.createdAt || 0, innings: S.current ? S.current.no : 0 }); S.paused = null; }
  function ensureBowler(I, id) { if (!I.bowl[id]) { I.bowl[id] = newBowl(id); I.bowlOrder.push(id); } }

  /** With last batter stands, the survivor bats alone once nobody is left to come in. */
  function afterVacancy(I) {
    if (!I.vacancy) return;
    if (I.isSuper || yetToBat(I).length || canReturn(I).length) return;
    const alone = I.striker || I.nonStriker;
    if (rules.lastBatterStands && alone) { I.striker = alone; I.nonStriker = null; I.vacancy = null; startPartnership(I); }
    else closeInnings(I, 'allout');
  }

  const log = resolve(events), calls = new Map(log.filter(e => e.type === 'over').map(e => [e.ballId, e.call])); for (const e of log) {
    if (e.createdAt > (S.lastAt || 0)) S.lastAt = e.createdAt;
    const h = H[e.type];
    if (h) h(e); else issue(e, 'unknown-type');
  }
  decide(); if (S.result) S.paused = null;
  if (S.result && !(S.result.type === 'tie' && !S.result.superOver && rules.superOver && !S.abandoned)) S.status = 'completed';
  else if (S.result) S.status = 'tied';
  else if (S.current && S.current.closed) S.status = 'break';
  S.available = I => ({ yetToBat: yetToBat(I), canReturn: canReturn(I) });
  S.bowlerProblem = bowlerProblem;
  S.ballsLimit = ballsLimit;
  return S;
}

function label(x, nbKind, bat, xr, rules) {
  if (x === 'wd') return (rules.wideRuns + xr > 1 ? rules.wideRuns + xr : '') + 'wd';
  if (x === 'nb') { const n = bat + xr; return (n ? n : '') + 'nb' + (nbKind || ''); }
  if (x === 'b') return xr + 'b';
  if (x === 'lb') return xr + 'lb';
  return String(bat);
}

/** Rates and chase numbers for an innings. */
export function rates(S, I) {
  const bpo = S.rules.ballsPerOver, limit = S.ballsLimit(I);
  const crr = I.legal ? I.runs * bpo / I.legal : 0;
  const o = { crr, rrr: null, need: null, ballsLeft: isFinite(limit) ? Math.max(0, limit - I.legal) : null, projected: null };
  if (I.target != null) {
    o.need = Math.max(0, I.target - I.runs);
    if (o.ballsLeft) o.rrr = o.need * bpo / o.ballsLeft;
  } else if (isFinite(limit) && I.legal) o.projected = Math.round(crr * limit / bpo);
  return o;
}

export const inPowerplay = (S, I) => !I.isSuper && (S.rules.powerplays || []).some(p => I.overNo + 1 >= p.from && I.overNo + 1 <= p.to);

/** Build the last undo step: a void event for the latest effective event. */
export function undoEvent(events, base = {}) {
  const eff = resolve(events).filter(e => e.type !== 'shot');   // a shot mark goes away together with its ball
  if (!eff.length) return null;
  const last = eff[eff.length - 1];
  return { ...base, eventId: uuid(), type: 'void', replacesEventId: last.eventId };
}

/** Compact public snapshot for viewers. */
export function snapshot(match, S, extra = {}) {
  const name = {};
  match.teams.forEach(t => t.players.forEach(p => { name[p.id] = p.name; }));
  return {
    v: 1, id: match.id, code: match.code, updatedAt: S.lastAt || match.createdAt || 0,
    title: match.title, venue: match.venue, startsAt: match.startsAt, ballType: match.ballType, toss: match.toss,
    fixture: match.fixture || null, stage: match.stage || null, potm: match.potm || null, ...(match.best ? { best: match.best } : {}), teams: match.teams.map(t => ({ id: t.id || null, name: t.name, short: t.short, color: t.color, players: t.players.map(p => ({ id: p.id, name: p.name, ...(p.role ? { role: p.role } : {}), ...(p.wk ? { wk: true } : {}) })) })),
    rules: S.rules, status: S.status, result: S.result, ...(S.paused ? { paused: S.paused } : {}), ...(match.ground ? { ground: match.ground } : {}), ...(match.hidden ? { hidden: true } : {}), ...(extra.delay ? { delay: extra.delay } : {}), videoId: extra.videoId || match.videoId || null, streamStart: extra.streamStart || match.streamStart || null,
    innings: S.innings.map(I => ({
      no: I.no, batting: I.batting, isSuper: I.isSuper, runs: I.runs, wickets: I.wickets, legal: I.legal, overs: I.revisedOvers != null ? I.revisedOvers : I.overs,
      extras: I.extras, bat: I.batOrder.map(id => I.bat[id]), bowl: I.bowlOrder.map(id => { const { overNos, streak, ...b } = I.bowl[id]; return b; }),
      striker: I.striker, nonStriker: I.nonStriker, pair: I.pair, bowler: I.bowler, fow: I.fow, partnership: I.partnership, partnerships: I.partnerships,
      overLog: I.overLog.map(o => ({ over: o.over + 1, runs: o.runs, score: o.score, wickets: o.wickets, bowlers: o.bowlers, balls: o.balls.map(b => b.label) })),
      thisOver: I.over.map(b => b.label), target: I.target, revised: I.revised != null, closed: I.closed, closeReason: I.closeReason, freeHit: I.freeHit, shots: I.balls.filter(b => b.shot).map(b => [b.strikerId, b.batRuns, ...b.shot, b.wicketType ? 1 : 0]), powerplay: inPowerplay(S, I), rates: rates(S, I),
    })),
    commentary: S.commentary.slice(extra.all ? 0 : -400).map(c => { const { eventId, rootId, nonStrikerId, conceded, ...r } = c; return r; }),
    highlights: S.highlights,
  };
}

/** Net run rate for a list of finished innings. An all-out team is charged its full over quota (FR-40). */
export function netRunRate(rows, bpo = 6) {
  let rf = 0, bf = 0, ra = 0, bb = 0;
  for (const r of rows) {
    rf += r.runsFor; bf += r.allOutFor ? r.quotaFor * bpo : r.ballsFor;
    ra += r.runsAgainst; bb += r.allOutAgainst ? r.quotaAgainst * bpo : r.ballsAgainst;
  }
  return (bf ? rf * bpo / bf : 0) - (bb ? ra * bpo / bb : 0);
}
