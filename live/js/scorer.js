// SPDX-License-Identifier: GPL-3.0-only
import { h, put, btn, sheet, confirmSheet, field, seg, toggle, longPress, toast, device, crest, calm, store } from './ui.js';
import { t } from './i18n.js';
import { allowedWickets, rates, snapshot, oversText, inPowerplay } from './engine.js';
import { chip, inningsCard, resultText, situation } from './cards.js'; import { PARTS, partOf } from './overlay.js';
const svg = (n, a, ...k) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const [x, v] of Object.entries(a)) x.startsWith('on') ? e.addEventListener(x.slice(2), v) : e.setAttribute(x, v); e.append(...k); return e; };

const chips = (values, value, onpick, label = v => v) => { const el = h('div.chips', { role: 'group' }); const draw = v => put(el, values.map(x => h('button', { type: 'button', 'aria-pressed': String(x === v), onclick: () => { draw(x); onpick(x); } }, label(x)))); draw(value); return el; };
const pick = (list, value, on, empty) => h('select', { onchange: e => on(e.target.value || null) }, empty ? h('option', { value: '' }, empty) : null, list.map(p => h('option', { value: p.id, selected: p.id === value }, p.name)));

export function mountScorer(el, ses, { compact = false, onDirector = false } = {}) {
  let asked = false;
  const team = i => ses.match.teams[i], N = id => ses.player(id);
  const facts = I => ({ inningsNo: I.no, over: I.overNo, ballInOver: I.ballInOver + 1, strikerId: I.striker, nonStrikerId: I.nonStriker, bowlerId: I.bowler });
  function ball(f) { const I = ses.S.current; if (ses.add({ type: 'ball', batRuns: 0, extraType: null, extraRuns: 0, penaltyRuns: 0, ...facts(I), ...f, isLegal: !['wd', 'nb'].includes(f.extraType) || !!(f.wicketType && ses.S.rules.wicketCountsBall) })) { const s = ses.S.current; if (s.over.at(-1)?.label === 'W') device.haptic(60); } }

  /** Full delivery form. Used for long press, wickets, combinations, and editing an earlier ball. */
  function ballSheet(pre = {}, edit = null) {
    const I = ses.S.current; const base = edit ? { x: edit.extraType, r: edit.extraType && !(edit.extraType === 'nb' && !edit.nbExtra && edit.batRuns) ? edit.extraRuns : edit.batRuns, src: edit.nbExtra || 'bat', wk: edit.wicketType, out: edit.dismissedPlayerId, pen: edit.penaltyRuns, note: edit.note || '', fielders: edit.fielderIds || [], free: edit.freeHit, st: edit.strikerId, ns: edit.nonStrikerId, bw: edit.bowlerId }
      : { x: null, r: 0, src: 'bat', wk: null, out: I.striker, pen: 0, note: '', fielders: [], free: I.freeHit, st: I.striker, ns: I.nonStriker, bw: I.bowler };
    const v = { ran: null, bd: null, face: null, ...base, ...pre }; const inn = edit ? ses.S.innings[edit.innings - 1] : I; const fielding = team(inn.bowling).players;
    const src = edit ? ses.effective().find(e => (e.rootId || e.eventId) === edit.rootId) : null; if (src) { v.ran = src.ran ?? null; v.bd = src.boundary ?? null; v.face = src.newBatterOnStrike ?? null; }
    const fields = () => {
      const f = { batRuns: 0, extraRuns: 0, extraType: v.x, nbExtra: null, penaltyRuns: v.pen, note: v.note.trim() || undefined };
      if (!v.x || (v.x === 'nb' && v.src === 'bat')) f.batRuns = v.r; else f.extraRuns = v.r; if (v.x === 'nb' && v.src !== 'bat') f.nbExtra = v.src;
      if (v.ran != null) f.ran = v.ran; if (v.bd != null) f.boundary = v.bd;
      if (v.wk) { f.wicketType = v.wk; f.dismissedPlayerId = ['runout', 'obstruct'].includes(v.wk) ? v.out : v.st; f.fielderIds = v.fielders.filter(Boolean); if (['runout', 'obstruct'].includes(v.wk) && v.face != null) f.newBatterOnStrike = v.face; }
      return f;
    };
    sheet(edit ? t('Edit ball {o}', { o: edit.overBall }) : v.wk !== undefined && pre.wk !== undefined ? t('Wicket') : t('Delivery details'), (close, draw) => {
      const ok = allowedWickets({ extraType: v.x, freeHit: v.free, rules: ses.S.rules }); if (v.wk && !ok.includes(v.wk)) v.wk = ok[0];
      const noRuns = ['bowled', 'caught', 'lbw', 'stumped', 'hitwicket'].includes(v.wk); if (noRuns) v.r = 0; if (['b', 'lb'].includes(v.x) && !v.r && !v.wk) v.r = 1;
      const ask = ['runout', 'obstruct'].includes(v.wk); const isBat = !v.x || (v.x === 'nb' && v.src === 'bat');
      const set = (k, x) => { v[k] = x; draw(); };
      return [
        field(t('Delivery'), seg([[null, t('Legal')], ['wd', t('Wide')], ['nb', t('No-ball')], ['b', t('Bye')], ['lb', t('Leg-bye')]], v.x, x => set('x', x))),
        v.x === 'nb' ? field(t('Runs came from'), seg([['bat', t('Bat')], ['b', t('Byes')], ['lb', t('Leg-byes')]], v.src, x => set('src', x))) : null,
        noRuns ? null : field(v.x === 'wd' ? t('Extra runs taken') : ask ? t('Runs completed') : t('Runs scored'), chips([0, 1, 2, 3, 4, 5, 6, 7, 8], v.r, x => set('r', x))),
        v.r >= 4 && !noRuns ? toggle(t('Reached the boundary'), v.bd ?? (isBat && (v.r === 4 || v.r === 6)), x => set('bd', x), t('Switch off when the batters ran them all')) : null,
        noRuns || !v.r ? null : field(t('Times the batters crossed'), chips([null, 0, 1, 2, 3, 4, 5], v.ran, x => { v.ran = x; }, x => x == null ? t('Auto') : x), t('Change this for overthrows and short runs')),
        field(t('Wicket'), h('select', { onchange: e => set('wk', e.target.value || null) }, h('option', { value: '' }, t('No wicket')), ok.map(w => h('option', { value: w, selected: w === v.wk }, t('wk.' + w))))),
        v.wk && v.free ? h('p.warn', {}, t('Free hit: only run out, obstruction and hit twice count')) : null,
        ask ? field(t('Who is out?'), seg([v.st, v.ns].filter(Boolean).map(id => [id, N(id)]), v.out, x => { v.out = x; })) : null,
        ask ? field(t('Who faces the next ball?'), seg([[true, t('New batter')], [false, t('Batter who stays')]], v.face, x => { v.face = x; })) : null,
        v.wk && !['bowled', 'lbw', 'hitwicket', 'hittwice'].includes(v.wk) ? field(v.wk === 'stumped' ? t('Wicketkeeper') : t('Fielder'), pick(fielding, v.fielders[0], x => { v.fielders = [x]; }, t('Not recorded'))) : null,
        toggle(t('5 penalty runs to the batting side'), !!v.pen, x => { v.pen = x ? 5 : 0; }),
        field(t('Note for commentary'), h('input', { type: 'text', maxlength: 120, value: v.note, oninput: e => { v.note = e.target.value; } })),
        h('div.row', {}, edit ? btn(t('Delete ball'), () => { close(); commitEdit({ type: 'void', replacesEventId: edit.eventId }); }, 'danger') : null,
          btn(edit ? t('Save changes') : t('Record ball'), () => {
            if (ask && v.face == null && !edit) return toast(t('Choose who faces the next ball'), 'bad');
            close(); if (edit) commitEdit({ type: 'ball', replacesEventId: edit.eventId, inningsNo: edit.innings, strikerId: v.st, nonStrikerId: v.ns, bowlerId: v.bw, createdAt: src?.createdAt, ...fields() }); else ball(fields());
          }, 'primary')),
      ];
    });
  }
  async function commitEdit(e) {
    const p = ses.preview(e);
    if (p.more > 0 && !await confirmSheet(t('This change affects later balls'), t('{n} later entries no longer fit, for example a batter who came in for a wicket that is now removed. You can fix them after saving.', { n: p.more }), t('Save anyway'), true)) return;
    ses.add(e); toast(t('Score recalculated'));
  }
  function editList() {
    sheet(t('Edit an earlier ball'), close => { const balls = ses.S.innings.flatMap(I => I.balls).reverse(); return balls.length ? h('div.list', {}, balls.map(b => h('button.item', { type: 'button', onclick: () => { close(); ballSheet({}, b); } }, h('span.num', {}, (ses.S.innings.length > 1 ? b.innings + ' · ' : '') + b.overBall), h('span.grow', {}, `${N(b.bowlerId)} → ${N(b.strikerId)}`), chip(b.label)))) : h('p.empty', {}, t('No balls recorded yet')); });
  }
  function changeBowler(mid) {
    const I = ses.S.current; let reason = '';
    sheet(t('Change bowler'), close => [mid ? h('p', {}, t('Changing during an over is allowed only for injury or suspension. The reason is saved in the match log.')) : null, field(t('Reason'), h('input', { type: 'text', maxlength: 80, oninput: e => { reason = e.target.value; } })), bowlers(I, id => { close(); ses.add({ type: 'bowler', playerId: id, override: true, reason: reason || 'injury' }); }, true)]);
  }
  const bowlers = (I, on, all) => h('div.list', {}, team(I.bowling).players.map(p => {
    const b = I.bowl[p.id], why = ses.S.bowlerProblem(I, p.id); const fig = b ? `${oversText(b.balls, ses.S.rules.ballsPerOver)}-${b.maidens}-${b.runs}-${b.wickets}` : '';
    return h('button.item', { type: 'button', class: why && !all ? 'dim' : '', onclick: async () => { if (why && !all) { if (await confirmSheet(p.name, t(why === 'quota' ? 'This bowler has used the full quota. Allow another over? The override is saved in the match log.' : 'This bowler bowled the last over. Allow it? The override is saved in the match log.'), t('Allow'), true)) ses.add({ type: 'bowler', playerId: p.id, override: true, reason: why }); } else on(p.id); } }, h('span.grow', {}, p.name), why && !all ? h('small', {}, t(why === 'quota' ? 'Quota used' : 'Bowled last over')) : null, h('span.num', {}, fig));
  }));
  /** The ground, for the shot map. Never in the way: the next ball can be scored without it. */
  function field2(I) {
    const b = I?.balls.at(-1); if (!b || store.get('shotmap', true) === false || !(b.batRuns || b.wicketType === 'caught')) return null; const mark = (x, y) => { const r = Math.hypot(x, y); if (r > 108) return; device.haptic(); ses.add({ type: 'shot', ballId: b.rootId, x: Math.round(r > 100 ? x * 100 / r : x), y: Math.round(r > 100 ? y * 100 / r : y) }); };
    const far = b.batRuns >= 4 ? 98 : 60, at = (k, r) => [Math.sin(k * Math.PI / 4) * r, Math.cos(k * Math.PI / 4) * r], map = svg('svg', { viewBox: '-112 -112 224 224', class: 'ground', role: 'group', 'aria-label': t('Shot map'), 'data-t': 'ground', onclick: e => { const q = map.getBoundingClientRect(); if (e.detail) mark((e.clientX - q.left) / q.width * 224 - 112, (e.clientY - q.top) / q.height * 224 - 112); } }, svg('circle', { r: 106, class: 'gr' }), ...PARTS.map((p, k) => svg('path', { d: `M0 0L${at(k - .5, 106).join(' ')}A106 106 0 0 0 ${at(k + .5, 106).join(' ')}Z`, class: 'gz' + (b.shot && partOf(...b.shot) === k ? ' on' : ''), tabindex: 0, role: 'button', 'aria-label': t(p), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mark(...at(k, far)); } } })), svg('circle', { r: 56, class: 'gi' }), svg('rect', { x: -5, y: -17, width: 10, height: 34, class: 'gp' }), ...(b.shot ? [svg('line', { x1: 0, y1: -13, x2: b.shot[0], y2: b.shot[1], class: 'gl' }), svg('circle', { cx: b.shot[0], cy: b.shot[1], r: 6, class: 'gd' })] : []));
    return h('div.shotbox', {}, h('div', {}, h('b', {}, b.shot ? t('Marked: {a}', { a: t(PARTS[partOf(...b.shot)]) }) : t('Where did it go?')), h('p.muted.small', {}, `${b.overBall}  ${N(b.strikerId)}, ${b.label}. `, b.shot ? t('Tap again to change it.') : t('Tap the ground. You can also skip this and score the next ball.')), h('p.muted.small', {}, t('Bowler at the bottom, wicketkeeper at the top.'))), map);
  }
  function more() {
    const I = ses.S.current, open = I && !I.closed;
    const act = (label, f, cls) => h('button.item', { type: 'button', class: cls, onclick: () => { c(); f(); } }, h('span.grow', {}, label));
    const c = sheet(t('More scoring actions'), () => h('div.list', {},
      open && I.nonStriker && I.striker ? act(t('Change who is on strike'), () => ses.add({ type: 'strike', playerId: I.nonStriker })) : null,
      open && I.bowler ? act(t('Change bowler during the over'), () => changeBowler(true)) : null,
      open ? act(t('Batter retires'), () => sheet(t('Batter retires'), close => { let id = I.striker || I.nonStriker, k = 'hurt'; return [field(t('Batter'), seg([I.striker, I.nonStriker].filter(Boolean).map(x => [x, N(x)]), id, x => { id = x; })), field(t('Type'), seg([['hurt', t('Retired hurt')], ['retiredout', t('Retired out')]], k, x => { k = x; }), t('Retired hurt can return. Retired out counts as a wicket.')), btn(t('Confirm'), () => { close(); ses.add({ type: 'leave', kind: k, playerId: id }); }, 'primary')]; })) : null,
      I ? act(t('Penalty runs'), () => sheet(t('Penalty runs'), close => { let tm = 0, r = 5; return [field(t('Awarded to'), seg([0, 1].map(x => [x, team(x).name]), tm, x => { tm = x; })), field(t('Runs'), chips([1, 2, 3, 4, 5, 10], r, x => { r = x; })), btn(t('Add penalty runs'), () => { close(); ses.add({ type: 'penalty', team: tm, runs: r }); }, 'primary')]; })) : null,
      open && I.no === 2 ? act(t('Enter a revised target'), () => target()) : null,
      open ? act(t('Reduce overs in this innings'), () => sheet(t('Reduce overs in this innings'), close => { let o = I.revisedOvers ?? I.overs; return [field(t('Overs'), h('input', { type: 'number', min: 1, max: 100, value: o, oninput: e => { o = +e.target.value; } })), btn(t('Save'), () => { if (o > 0) { close(); ses.add({ type: 'overs', overs: o }); } }, 'primary')]; })) : null,
      ses.S.innings.length ? act(t('Edit an earlier ball'), editList) : null,
      act(t('Add a commentary note'), () => sheet(t('Add a commentary note'), close => { let s = ''; return [field(t('Note'), h('input', { type: 'text', maxlength: 300, oninput: e => { s = e.target.value; } })), btn(t('Add note'), () => { if (s.trim()) { close(); ses.add({ type: 'note', text: s.trim() }); } }, 'primary')]; })),
      act(store.get('shotmap', true) === false ? t('Switch the shot map on') : t('Switch the shot map off'), () => { store.set('shotmap', store.get('shotmap', true) === false); render(); }),
      act(t('Show full scorecard'), () => sheet(t('Scorecard'), () => { const s = snapshot(ses.match, ses.S); return s.innings.length ? s.innings.map(x => inningsCard(s, x)) : h('p.empty', {}, t('No balls recorded yet')); }, { wide: true })),
      !onDirector && ses.lease.holder === ses.me ? act(t('Hand scoring to the control room'), () => ses.link.send({ t: 'give', to: 'director' })) : null,
      ses.S.innings.length ? act(t('Enter an official result'), () => sheet(t('Enter an official result'), close => { let s = '', w = null; return [h('p', {}, t('Use this for a DLS or awarded result. The app does not calculate DLS.')), field(t('Winner'), seg([[null, t('None')], [0, team(0).name], [1, team(1).name]], w, x => { w = x; })), field(t('Result text'), h('input', { type: 'text', maxlength: 120, oninput: e => { s = e.target.value; } })), btn(t('Save result'), () => { if (s.trim()) { close(); ses.add({ type: 'result', team: w, text: s.trim() }); } }, 'primary')]; })) : null,
      open ? act(t('End this innings'), () => sheet(t('End this innings'), close => h('div.list', {}, [['declared', t('Declared')], ['allout', t('All out, no batter available')], ['time', t('Time or overs lost')]].map(([k, l]) => h('button.item', { type: 'button', onclick: () => { close(); ses.add({ type: 'end', reason: k }); } }, l)))), 'red') : null,
      ses.S.status !== 'completed' ? act(t('Abandon the match'), async () => { if (await confirmSheet(t('Abandon the match?'), t('The match ends with no result. You can undo this.'), t('Abandon'), true)) ses.add({ type: 'end', reason: 'abandoned' }); }, 'red') : null));
  }
  function target() { const I = ses.S.current; let r = I.target, o = I.revisedOvers ?? I.overs; sheet(t('Enter a revised target'), close => [h('p', {}, t('Type the target given by the umpires. This is not a DLS calculation.')), field(t('Target'), h('input', { type: 'number', min: 1, value: r, oninput: e => { r = +e.target.value; } })), field(t('Overs'), h('input', { type: 'number', min: 1, value: o, oninput: e => { o = +e.target.value; } })), btn(t('Save target'), () => { if (r > 0 && o > 0) { close(); ses.add({ type: 'target', runs: r, overs: o }); } }, 'primary')]); }

  function startForm() {
    const S = ses.S, no = S.innings.length + 1, prev = S.innings.at(-1); const toss = ses.match.toss;
    let bat = no === 1 ? (toss ? (toss.choice === 'bat' ? toss.team : 1 - toss.team) : 0) : no === 2 ? 1 - prev.batting : prev.batting; const box = h('div.form');
    const draw = () => {
      const a = team(bat).players, b = team(1 - bat).players; const v = { s: a[0]?.id, n: a[1]?.id, b: b[b.length - 1]?.id };
      put(box, h('h2', {}, no > 2 ? t('Super over') : no === 1 ? t('Start the first innings') : t('Start the second innings')),
        no === 2 ? null : field(t('Batting first'), seg([0, 1].map(x => [x, team(x).name]), bat, x => { bat = x; draw(); })),
        no === 2 ? h('p', {}, t('{team} need {n} to win', { team: team(bat).name, n: S.innings[0].runs + 1 })) : null,
        field(t('On strike'), pick(a, v.s, x => { v.s = x; })), field(t('Non-striker'), pick(a, v.n, x => { v.n = x; })), field(t('Opening bowler'), pick(b, v.b, x => { v.b = x; })),
        btn(t('Start innings'), () => { if (v.s === v.n) return toast(t('Choose two different batters'), 'bad'); ses.add({ type: 'innings', battingTeam: bat, strikerId: v.s, nonStrikerId: v.n, bowlerId: v.b }); }, 'primary big'));
    };
    draw(); return box;
  }

  function render() {
    if (!ses.match || !ses.S) return put(el, h('p.empty', {}, t('Waiting for the match')));
    const S = ses.S, I = S.current; const snap = snapshot(ses.match, S), can = ses.canScore; const rt = I ? rates(S, I) : null;
    const status = h('div.status', {}, h('span.dot', { class: ses.link.up ? 'ok' : 'off' }), ses.link.up ? (ses.pending.length ? t('Sending {n}', { n: ses.pending.length }) : onDirector ? t('Saved') : ses.link.path === 'direct' ? t('Connected directly') : t('Connected')) : t('Offline. {n} saved on this phone', { n: ses.pending.length }));
    const head = h('header.scorehead', { style: { '--team': I ? team(I.batting).color : '#1d6fd8' } },
      I ? [h('div.big', {}, crest(team(I.batting).id, 'md'), h('span.short', {}, team(I.batting).short), h('span.num.runs', { 'data-t': 'score' }, `${I.runs}/${I.wickets}`), h('span.num.ov', {}, `${oversText(I.legal, S.rules.ballsPerOver)}${isFinite(S.ballsLimit(I)) ? ' / ' + (I.revisedOvers ?? I.overs) : ''}`)),
        h('div.sub', {}, h('span', {}, `CRR ${rt.crr.toFixed(2)}`), rt.rrr != null ? h('span', {}, `RRR ${rt.rrr.toFixed(2)}`) : null, h('span', {}, situation(snap)), inPowerplay(S, I) && !I.closed ? h('em', {}, t('Powerplay')) : null, I.freeHit ? h('em.hot', {}, t('FREE HIT')) : null)] : h('div.big', {}, h('span.short', {}, ses.match.title || `${team(0).short} v ${team(1).short}`)), status);
    const kids = [head];
    if (!can) kids.push(h('div.notice', {}, h('p', {}, t('Another phone is scoring this match.')), onDirector ? btn(t('Take over scoring'), async () => { if (await confirmSheet(t('Take over scoring?'), t('The other scorer can no longer add balls. Anything they have not sent will be rejected.'), t('Take over'), true)) ses.link.send({ t: 'lease', to: 'director' }); }, 'primary') : btn(asked ? t('Request sent') : t('Ask for scoring'), () => { asked = true; ses.link.send({ t: 'askLease' }); render(); }, 'primary', { disabled: asked || !ses.link.up })));
    if (S.issues.length && can) { const last = S.issues.at(-1); kids.push(h('div.notice.warnbox', {}, h('p', {}, t('{n} entries do not fit the current score and are ignored.', { n: S.issues.length })), btn(t('Review balls'), editList, 'ghost small'))); void last; }
    if (!I || I.closed) {
      if (S.result && S.status !== 'tied') kids.push(h('div.notice.good', {}, h('h2', {}, resultText(snap))));
      else if (S.status === 'tied') kids.push(h('div.notice', {}, h('h2', {}, t('Match tied')), h('p', {}, t('Start a super over, or leave the match as a tie.'))));
      if (can && (S.status !== 'completed')) kids.push(startForm());
      if (can) kids.push(h('div.row', {}, btn(t('Undo'), () => ses.undo(), 'ghost', { disabled: !ses.events.length }), btn(t('More'), more, 'ghost')));
      return put(el, kids);
    }
    const batter = (id, on) => id ? h('button.batter', { type: 'button', class: on ? 'on' : '', disabled: !can, onclick: () => { if (!on) ses.add({ type: 'strike', playerId: id }); } }, h('span.grow', {}, N(id), on ? h('span.vh', {}, ', ' + t('on strike') + ' ') : null), h('b.num', {}, I.bat[id].runs), h('small.num', {}, `(${I.bat[id].balls})`)) : h('div.batter.none', {}, '-');
    const bw = I.bowler && I.bowl[I.bowler];
    kids.push(h('div.crease', {}, batter(I.striker, true), batter(I.nonStriker, false), h('div.bowler', {}, h('span.grow', {}, bw ? N(I.bowler) : '-'), h('span.num', {}, bw ? `${bw.wickets}-${bw.runs} (${oversText(bw.balls, S.rules.ballsPerOver)})` : ''))));
    kids.push(h('div.thisover', { 'aria-label': t('This over') }, I.over.length ? I.over.map(b => h('button', { type: 'button', disabled: !can, 'aria-label': `${b.label === '0' ? '•' : b.label}: ${t('Edit ball {o}', { o: b.overBall })}`, onclick: () => ballSheet({}, b) }, chip(b.label))) : h('small', {}, t('New over'))));
    if (can && I.vacancy) {
      const av = S.available(I); const list = [...av.yetToBat, ...av.canReturn];
      kids.push(h('div.prompt', {}, h('h2', {}, I.vacancy === 'striker' ? t('Next batter, on strike') : t('Next batter, non-striker')), h('div.list', {}, list.map(id => h('button.item', { type: 'button', onclick: () => { device.haptic(); ses.add({ type: 'batter', playerId: id }); } }, h('span.grow', {}, N(id)), av.canReturn.includes(id) ? h('small', {}, t('returning')) : null))),
        h('div.row', {}, btn(t('Undo'), () => ses.undo(), 'ghost'), btn(t('Timed out'), () => sheet(t('Timed out'), c => h('div.list', {}, av.yetToBat.map(id => h('button.item', { type: 'button', onclick: () => { c(); ses.add({ type: 'leave', kind: 'timedout', playerId: id }); } }, N(id))))), 'ghost'), btn(t('No batter left'), () => ses.add({ type: 'end', reason: 'allout' }), 'ghost'))));
    } else if (can && I.needBowler) kids.push(h('div.prompt', {}, h('h2', {}, t('Who bowls over {n}?', { n: I.overNo + 1 })), bowlers(I, id => { device.haptic(); ses.add({ type: 'bowler', playerId: id }); }), h('div.row', {}, btn(t('Undo'), () => ses.undo(), 'ghost'), btn(t('More'), more, 'ghost'))));
    else {
      const key = (label, cls, tap, hold, aria) => { const b = h('button.key', { type: 'button', class: cls, disabled: !can, 'aria-label': aria || label, 'data-k': label }, label); return longPress(b, tap, hold); };
      kids.push(h('div.pad', {},
        [0, 1, 2, 3, 4, 6].map(n => key(String(n), n >= 4 ? 'bound' : '', () => ball({ batRuns: n }), () => ballSheet({ r: n || 5 }))),
        key(t('WIDE'), 'ext', () => ball({ extraType: 'wd' }), () => ballSheet({ x: 'wd', r: 1 })), key(t('NO BALL'), 'ext', () => ball({ extraType: 'nb' }), () => ballSheet({ x: 'nb', r: 1 })),
        key(t('BYE'), 'ext', () => ball({ extraType: 'b', extraRuns: 1 }), () => ballSheet({ x: 'b', r: 2 })), key(t('LEG BYE'), 'ext', () => ball({ extraType: 'lb', extraRuns: 1 }), () => ballSheet({ x: 'lb', r: 2 })),
        key(t('WICKET'), 'wkt', () => ballSheet({ wk: allowedWickets({ freeHit: I.freeHit, rules: S.rules })[0] }), () => ballSheet({ wk: 'runout' })),
        key(t('UNDO'), 'undo', () => ses.undo(), editList), key(t('MORE'), 'undo', more, more)));
      if (!compact) kids.push(h('p.hint', {}, t('Hold a run key for overthrows and short runs. Hold an extra for more runs.')));
    }
    if (can) kids.push(field2(I));
    put(el, kids);
  }
  let gone = false; const own = Symbol('scorer'), f = () => calm(own, () => { if (!gone) render(); }); ses.addEventListener('change', f);
  const rej = () => toast(t('Some balls were not accepted because another phone took over scoring.'), 'bad'); ses.addEventListener('rejected', rej);
  render(); return () => { gone = true; ses.removeEventListener('change', f); ses.removeEventListener('rejected', rej); };
}
