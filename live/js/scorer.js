// SPDX-License-Identifier: GPL-3.0-only
import { h, put, btn, sheet, confirmSheet, field, seg, toggle, longPress, toast, device, crest, calm, store, fmtClock } from './ui.js';
import { t } from './i18n.js';
import { allowedWickets, rates, snapshot, oversText, inPowerplay, countsInOver } from './engine.js';
import { chip, inningsCard, resultText, situation, pauseText } from './cards.js'; import { PARTS, partOf, groundOf, geo, zone, spot, clampMark, isRect } from './ground.js';
const svg = (n, a, ...k) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const [x, v] of Object.entries(a)) x.startsWith('on') ? e.addEventListener(x.slice(2), v) : e.setAttribute(x, v); e.append(...k); return e; };

const chips = (values, value, onpick, label = v => v) => { const el = h('div.chips', { role: 'group' }); const draw = v => put(el, values.map(x => h('button', { type: 'button', 'aria-pressed': String(x === v), onclick: () => { draw(x); onpick(x); } }, label(x)))); draw(value); return el; };
const pick = (list, value, on, empty) => h('select', { onchange: e => on(e.target.value || null) }, empty ? h('option', { value: '' }, empty) : null, list.map(p => h('option', { value: p.id, selected: p.id === value }, p.name)));

export function mountScorer(el, ses, { compact = false, onDirector = false } = {}) {
  let asked = false, ext = null, src = 'bat', sf = null, sig = '';
  const team = i => ses.match.teams[i], N = id => ses.player(id), nets = () => !!(ses.S?.rules.nets || ses.match?.league);
  const facts = I => ({ inningsNo: I.no, over: I.overNo, ballInOver: I.ballInOver + 1, strikerId: I.striker, nonStrikerId: I.nonStriker, bowlerId: I.bowler });
  function ball(f) { const I = ses.S.current; if (ses.add({ type: 'ball', batRuns: 0, extraType: null, extraRuns: 0, penaltyRuns: 0, ...facts(I), ...f, isLegal: countsInOver(ses.S.rules, f) })) { const s = ses.S.current; if (s.over.at(-1)?.label === 'W') device.haptic(60); } }

  /** Full delivery form. Used for long press, wickets, combinations, and editing an earlier ball. */
  function ballSheet(pre = {}, edit = null) {
    const I = ses.S.current; const base = edit ? { x: edit.extraType, r: edit.extraType && !(edit.extraType === 'nb' && !edit.nbExtra && edit.batRuns) ? edit.extraRuns : edit.batRuns, src: edit.nbExtra || 'bat', wk: edit.wicketType, out: edit.dismissedPlayerId, pen: edit.penaltyRuns, note: edit.note || '', fielders: edit.fielderIds || [], free: edit.freeHit, counts: edit.countsSet ?? null, st: edit.strikerId, ns: edit.nonStrikerId, bw: edit.bowlerId }
      : { x: null, r: 0, src: 'bat', wk: null, out: I.striker, pen: 0, note: '', fielders: [], free: I.freeHit, counts: null, st: I.striker, ns: I.nonStriker, bw: I.bowler };
    const v = { ran: null, bd: null, face: null, ...base, ...pre }; const inn = edit ? ses.S.innings[edit.innings - 1] : I; const fielding = team(inn.bowling).players;
    const src = edit ? ses.effective().find(e => (e.rootId || e.eventId) === edit.rootId) : null; if (src) { v.ran = src.ran ?? null; v.bd = src.boundary ?? null; v.counts = src.counts ?? null; v.face = src.newBatterOnStrike ?? null; }
    const fields = () => {
      const f = { batRuns: 0, extraRuns: 0, extraType: v.x, nbExtra: null, penaltyRuns: v.pen, note: v.note.trim() || undefined };
      if (!v.x || (v.x === 'nb' && v.src === 'bat')) f.batRuns = v.r; else f.extraRuns = v.r; if (v.x === 'nb' && v.src !== 'bat') f.nbExtra = v.src;
      if (v.counts != null) f.counts = v.counts; if (v.ran != null) f.ran = v.ran; if (v.bd != null) f.boundary = v.bd;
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
        v.wk === 'caught' && nets() ? h('p.muted.small', {}, t('Net rules: upper net and caught is out. Side net is not out.')) : null,
        v.wk && v.free ? h('p.warn', {}, t('Free hit: only run out, obstruction and hit twice count')) : null,
        ask ? field(t('Who is out?'), seg([v.st, v.ns].filter(Boolean).map(id => [id, N(id)]), v.out, x => { v.out = x; })) : null,
        ask ? field(t('Who faces the next ball?'), seg([[true, t('New batter')], [false, t('Batter who stays')]], v.face, x => { v.face = x; })) : null,
        v.wk && !['bowled', 'lbw', 'hitwicket', 'hittwice'].includes(v.wk) ? field(v.wk === 'stumped' ? t('Wicketkeeper') : t('Fielder'), pick(fielding, v.fielders[0], x => { v.fielders = [x]; }, t('Not recorded'))) : null,
        v.x === 'wd' || v.x === 'nb' || v.counts != null ? field(t('Counts as a ball of the over'), seg([[null, t('By the rules')], [true, t('Yes')], [false, t('No')]], v.counts, x => { v.counts = x; }), t('Change it only when the umpire decided otherwise')) : null,
        toggle(t('5 penalty runs to the batting side'), !!v.pen, x => { v.pen = x ? 5 : 0; }),
        field(t('Note for commentary'), h('input', { type: 'text', maxlength: 120, value: v.note, oninput: e => { v.note = e.target.value; } })),
        h('div.row', {}, edit ? btn(t('Delete ball'), () => { close(); commitEdit({ type: 'void', replacesEventId: edit.eventId }); }, 'danger') : null,
          btn(edit ? t('Save changes') : t('Record ball'), () => {
            if (ask && v.face == null && !edit) return toast(t('Choose who faces the next ball'), 'bad');
            close(); if (edit) commitEdit({ type: 'ball', replacesEventId: edit.eventId, inningsNo: edit.innings, strikerId: v.st, nonStrikerId: v.ns, bowlerId: v.bw, createdAt: src?.createdAt, ...(src?.startedAt ? { startedAt: src.startedAt } : {}), ...fields() }); else ball(fields());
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
  /** Who may bowl: fresh bowlers first, then those with overs left, then everybody else. */
  function bowlers(I, on, all) {
    const R = ses.S.rules, q = R.maxOversPerBowler, list = team(I.bowling).players, chosen = list.some(p => p.bowl), used = p => !!I.bowl[p.id]?.overNos.length, G = [[], [], [], []]; for (const p of list) G[all ? (used(p) ? 1 : chosen && !p.bowl || p.wk ? 2 : 0) : ses.S.bowlerProblem(I, p.id) ? 3 : used(p) ? 1 : chosen && !p.bowl || p.wk ? 2 : 0].push(p);
    const row = p => { const b = I.bowl[p.id], why = ses.S.bowlerProblem(I, p.id), full = q && (b?.overNos.length || 0) >= q; const fig = b ? `${oversText(b.balls, R.ballsPerOver)}-${b.maidens}-${b.runs}-${b.wickets}` : '';
      return h('button.item', { type: 'button', 'data-bowl': p.id, class: why && !all ? 'dim' : '', onclick: async () => { if (why && !all) { if (await confirmSheet(p.name, t(full ? 'This bowler has used the full quota. Allow another over? The override is saved in the match log.' : 'This bowler bowled the last over. Allow it? The override is saved in the match log.'), t('Allow'), true)) ses.add({ type: 'bowler', playerId: p.id, override: true, reason: why }); } else on(p.id); } }, h('span.grow', {}, p.name, p.wk ? h('small', {}, ' ' + t('Wicketkeeper')) : null), why && !all ? h('small', {}, t(full ? 'Quota used' : 'Bowled last over')) : used(p) && q ? h('small', {}, t('{n} overs left', { n: q - b.overNos.length })) : null, h('span.num', {}, fig)); };
    return h('div.bowlers', {}, [t('Fresh bowlers'), t('Can bowl again'), t('Other players'), t('Cannot bowl now')].map((x, i) => G[i].length ? [h('h3', {}, `${x} (${G[i].length})`), h('div.list', {}, G[i].map(row))] : null));
  }
  /** The ground, for the shot map. Never in the way: the next ball can be scored without it. */
  function field2(I) {
    const b = I?.balls.at(-1); if (!b || store.get('shotmap', true) === false || !(b.batRuns || b.wicketType === 'caught')) return null; const G = groundOf(ses.match.ground), { hw, by } = geo(G), rect = isRect(G), mark = m => { if (!m) return; device.haptic(); ses.add({ type: 'shot', ballId: b.rootId, x: m[0], y: m[1] }); }, at = ([x, y]) => [x * hw / 100, y], w = hw + 12, on = b.shot ? partOf(...b.shot, G) : -1;
    const map = svg('svg', { viewBox: `${-w} -112 ${w * 2} 224`, class: 'ground' + (rect ? ' rect' : ''), role: 'group', 'aria-label': t('Shot map'), 'data-t': 'ground', onclick: e => { const q = map.getBoundingClientRect(); if (e.detail) mark(clampMark(((e.clientX - q.left) / q.width * w * 2 - w) * 100 / hw, (e.clientY - q.top) / q.height * 224 - 112, G)); } }, rect ? svg('rect', { x: -hw, y: -100, width: hw * 2, height: 200, class: 'gr' }) : svg('circle', { r: 100, class: 'gr' }), ...PARTS.map((p, k) => svg('path', { d: 'M' + zone(k, G).map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z', class: 'gz' + (on === k ? ' on' : ''), tabindex: 0, role: 'button', 'aria-label': t(p), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mark(spot(k, b.batRuns >= 4, G)); } } })), ...(rect ? [] : [svg('circle', { r: 56, class: 'gi' })]), svg('rect', { x: -4, y: rect ? by - 4 : -17, width: 8, height: rect ? Math.min(92 - by, 13200 / G.l) : 34, class: 'gp' }), ...(b.shot ? [svg('line', { x1: 0, y1: rect ? by : -13, x2: at(b.shot)[0], y2: at(b.shot)[1], class: 'gl' }), svg('circle', { cx: at(b.shot)[0], cy: at(b.shot)[1], r: 6, class: 'gd' })] : []));
    return h('div.shotbox', {}, h('div', {}, h('b', {}, b.shot ? t('Marked: {a}', { a: t(PARTS[on]) }) : t('Where did it go?')), h('p.muted.small', {}, `${b.overBall}  ${N(b.strikerId)}, ${b.label}. `, b.shot ? t('Tap again to change it.') : t('Tap the ground. You can also skip this and score the next ball.')), h('p.muted.small', {}, t('Bowler at the bottom, wicketkeeper at the top.'))), map);
  }
  const REASONS = [['rain', 'Rain'], ['drinks', 'Drinks'], ['injury', 'Injury'], ['ball', 'Lost ball'], ['light', 'Bad light'], ['other', 'Something else']];
  function pauseSheet() { let note = ''; sheet(t('Pause the match'), close => [h('p.muted', {}, t('The stream, the scoreboard and the public page show the reason. Nothing is lost.')), h('div.grid2', {}, REASONS.map(([k, l]) => btn(t(l), () => { close(); ses.add({ type: 'pause', reason: k, note: note.trim() }); }, '', { 'data-pause': k }))), field(t('Your own words (optional)'), h('input', { type: 'text', maxlength: 60, oninput: e => { note = e.target.value; } }))]); }
  const resume = () => ses.add({ type: 'resume' });
  /** Runs that go with a wide, a no-ball or byes: one more tap instead of a hidden long press. */
  function extraPad() {
    const nb = ext === 'nb', wd = ext === 'wd', base = nb ? ses.S.rules.noBallRuns : wd ? ses.S.rules.wideRuns : 0, runs = wd ? [0, 1, 2, 3, 4] : nb ? [0, 1, 2, 3, 4, 6] : [1, 2, 3, 4], done = f => { const x = ext; ext = null; ball({ extraType: x, ...f }); };
    const one = n => h('button.key', { type: 'button', class: n >= 4 ? 'bound' : '', 'data-k': `${ext}+${n}`, onclick: () => { device.haptic(); done(nb && src === 'bat' ? { batRuns: n } : nb && n ? { extraRuns: n, nbExtra: src } : { extraRuns: n }); } }, base ? [h('span', {}, n ? '+' + n : t(nb ? 'No-ball only' : 'Wide only')), h('small', {}, t('total {n}', { n: base + n }))] : String(n));
    return h('div.extra', { 'data-t': 'extra' }, h('div.row', {}, h('h2.grow', {}, t({ nb: 'No-ball: how many runs?', wd: 'Wide: how many extra runs?', b: 'Byes: how many?', lb: 'Leg-byes: how many?' }[ext])), btn(t('Cancel'), () => { ext = null; render(); }, 'small', { 'data-t': 'noextra' })), nb ? seg([['bat', t('Off the bat')], ['b', t('Byes')], ['lb', t('Leg-byes')]], src, x => { src = x; }) : null, h('div.pad', {}, runs.map(one)), h('div.grid2', {}, btn(t('With a wicket'), () => { const x = ext; ext = null; render(); ballSheet({ x, wk: allowedWickets({ extraType: x, freeHit: ses.S.current.freeHit, rules: ses.S.rules })[0] }); }), btn(t('More details'), () => { const x = ext; ext = null; render(); ballSheet({ x, r: x === 'b' || x === 'lb' ? 1 : 0 }); })));
  }
  function more() {
    const I = ses.S.current, open = I && !I.closed;
    const act = (label, f, cls) => h('button.item', { type: 'button', class: cls, onclick: () => { c(); f(); } }, h('span.grow', {}, label));
    const c = sheet(t('More scoring actions'), () => h('div.list', {},
      ses.S.status !== 'completed' ? ses.S.paused ? act(t('Play goes on'), resume) : act(t('Pause the match'), pauseSheet) : null,
      open && I.nonStriker && I.striker ? act(t('Change who is on strike'), () => ses.add({ type: 'strike', playerId: I.nonStriker })) : null,
      open && I.bowler ? act(t('Change bowler during the over'), () => changeBowler(true)) : null,
      open && I.ballInOver > 0 && !I.needBowler ? act(t('The umpire has called over'), () => endOver(I)) : null,
      open && I.nonStriker && I.striker && I.bowler && !I.needBowler ? act(t('Non-striker run out by the bowler before the ball'), async () => { if (await confirmSheet(t('Run out before the ball?'), t('{a} is out. The ball was not bowled, so it does not count in the over.', { a: N(I.nonStriker) }), t('Yes, out'), true)) { ses.add({ type: 'leave', kind: 'early', playerId: I.nonStriker }); device.haptic(60); } }) : null,
      open ? act(t('Batter retires'), () => sheet(t('Batter retires'), close => { let id = I.striker || I.nonStriker, k = 'hurt'; return [field(t('Batter'), seg([I.striker, I.nonStriker].filter(Boolean).map(x => [x, N(x)]), id, x => { id = x; })), field(t('Type'), seg([['hurt', t('Retired hurt')], ['retiredout', t('Retired out')]], k, x => { k = x; }), t('Retired hurt can return. Retired out counts as a wicket.')), btn(t('Confirm'), () => { close(); ses.add({ type: 'leave', kind: k, playerId: id }); }, 'primary')]; })) : null,
      I ? act(t('Penalty runs'), () => sheet(t('Penalty runs'), close => { let tm = 0, r = 5; return [field(t('Awarded to'), seg([0, 1].map(x => [x, team(x).name]), tm, x => { tm = x; })), field(t('Runs'), chips([1, 2, 3, 4, 5, 10], r, x => { r = x; })), btn(t('Add penalty runs'), () => { close(); ses.add({ type: 'penalty', team: tm, runs: r }); }, 'primary')]; })) : null,
      open && I.no === 2 ? act(t('Enter a revised target'), () => target()) : null,
      open ? act(t('Reduce overs in this innings'), () => sheet(t('Reduce overs in this innings'), close => { let o = I.revisedOvers ?? I.overs; return [I.no === 1 ? h('p.muted', {}, t('The second innings then gets the same number of overs.')) : null, field(t('Overs'), h('input', { type: 'number', min: 1, max: 100, value: o, oninput: e => { o = +e.target.value; } })), btn(t('Save'), () => { if (o > 0) { close(); ses.add({ type: 'overs', overs: o }); } }, 'primary')]; })) : null,
      ses.S.innings.length ? act(t('Edit an earlier ball'), editList) : null,
      act(t('Add a commentary note'), () => sheet(t('Add a commentary note'), close => { let s = ''; return [field(t('Note'), h('input', { type: 'text', maxlength: 300, oninput: e => { s = e.target.value; } })), btn(t('Add note'), () => { if (s.trim()) { close(); ses.add({ type: 'note', text: s.trim() }); } }, 'primary')]; })),
      act(store.get('ballkey', true) ? t('Hide the BOWLER STARTS key') : t('Show the BOWLER STARTS key'), () => { store.set('ballkey', !store.get('ballkey', true)); render(); }),
      act(store.get('shotmap', true) === false ? t('Switch the shot map on') : t('Switch the shot map off'), () => { store.set('shotmap', store.get('shotmap', true) === false); render(); }),
      act(t('Show full scorecard'), () => sheet(t('Scorecard'), () => { const s = snapshot(ses.match, ses.S); return s.innings.length ? s.innings.map(x => inningsCard(s, x)) : h('p.empty', {}, t('No balls recorded yet')); }, { wide: true })),
      !onDirector && ses.lease.holder === ses.me ? act(t('Hand scoring to the control room'), () => ses.link.send({ t: 'give', to: 'director' })) : null,
      ses.S.innings.length ? act(t('Enter an official result'), () => sheet(t('Enter an official result'), close => { let s = '', w = null; return [h('p', {}, t('Use this for a DLS or awarded result. The app does not calculate DLS.')), field(t('Winner'), seg([[null, t('None')], [0, team(0).name], [1, team(1).name]], w, x => { w = x; })), field(t('Result text'), h('input', { type: 'text', maxlength: 120, oninput: e => { s = e.target.value; } })), btn(t('Save result'), () => { if (s.trim()) { close(); ses.add({ type: 'result', team: w, text: s.trim() }); } }, 'primary')]; })) : null,
      open ? act(t('End this innings'), () => sheet(t('End this innings'), close => h('div.list', {}, [['declared', t('Declared')], ['allout', t('All out, no batter available')], ['time', t('Time or overs lost')]].map(([k, l]) => h('button.item', { type: 'button', onclick: () => { close(); ses.add({ type: 'end', reason: k }); } }, l)))), 'red') : null,
      ses.S.status !== 'completed' ? act(t('Abandon the match'), async () => { if (await confirmSheet(t('Abandon the match?'), t('The match ends with no result. You can undo this.'), t('Abandon'), true)) ses.add({ type: 'end', reason: 'abandoned' }); }, 'red') : null));
  }
  /** The umpire's count of the over stands, also when it is wrong (Law 17.5). */
  const lastBall = () => ses.S.innings.at(-1)?.balls.at(-1)?.rootId;
  async function endOver(I) { const n = I.ballInOver, id = lastBall(); if (id && await confirmSheet(t('Over finished?'), t('Only {n} balls are counted so far. The count of the umpire stands, so the over ends here.', { n }), t('Over finished'))) ses.add({ type: 'over', call: 'end', ballId: id }); }
  /** The umpire lets another ball be bowled although six are counted. */
  const oneMore = () => { const id = lastBall(); return id ? btn(t('One more ball in this over'), () => { ses.add({ type: 'over', call: 'more', ballId: id }); toast(t('The next ball belongs to the same over')); }, 'ghost', { 'data-t': 'onemore', title: t('When the umpire has counted differently') }) : null; };
  function target() { const I = ses.S.current; let r = I.target, o = I.revisedOvers ?? I.overs; sheet(t('Enter a revised target'), close => [h('p', {}, t('Type the target given by the umpires. This is not a DLS calculation.')), field(t('Target'), h('input', { type: 'number', min: 1, value: r, oninput: e => { r = +e.target.value; } })), field(t('Overs'), h('input', { type: 'number', min: 1, value: o, oninput: e => { o = +e.target.value; } })), btn(t('Save target'), () => { if (r > 0 && o > 0) { close(); ses.add({ type: 'target', runs: r, overs: o }); } }, 'primary')]); }

  /** The choices stay when the screen is drawn again, for example because a phone joined. */
  function startForm() {
    const S = ses.S, no = S.innings.length + 1, prev = S.innings.at(-1), toss = ses.match.toss, key = JSON.stringify([ses.match.id, no, toss, ses.match.teams.map(x => x.players.map(p => p.id + (p.bowl ? 'b' : '')))]); if (sf?.key === key) return sf.box;
    let bat = no === 1 ? (toss ? (toss.choice === 'bat' ? toss.team : 1 - toss.team) : 0) : no === 2 ? 1 - prev.batting : prev.batting; const box = h('div.form'), V = [0, 1].map(k => { const a = team(k).players, b = team(1 - k).players; return { s: a[0]?.id, n: a[1]?.id, b: (b.find(p => p.bowl) || b.at(-1))?.id }; });
    const draw = () => {
      const a = team(bat).players, b = team(1 - bat).players, v = V[bat];
      put(box, h('h2', {}, no > 2 ? t('Super over') : no === 1 ? t('Start the first innings') : t('Start the second innings')),
        no === 2 ? null : field(t('Batting first'), seg([0, 1].map(x => [x, team(x).name]), bat, x => { bat = x; draw(); })),
        no === 2 ? h('p', {}, t('{team} need {n} to win', { team: team(bat).name, n: S.innings[0].runs + 1 })) : null,
        field(t('On strike'), pick(a, v.s, x => { v.s = x; })), field(t('Non-striker'), pick(a, v.n, x => { v.n = x; })), field(t('Opening bowler'), pick([...b.filter(p => p.bowl), ...b.filter(p => !p.bowl)], v.b, x => { v.b = x; })),
        btn(t('Start innings'), () => { if (v.s === v.n) return toast(t('Choose two different batters'), 'bad'); ses.add({ type: 'innings', battingTeam: bat, strikerId: v.s, nonStrikerId: v.n, bowlerId: v.b }); }, 'primary big'));
    };
    draw(); sf = { key, box }; return box;
  }

  function render() {
    if (!ses.match || !ses.S) return put(el, h('p.empty', {}, t('Waiting for the match')));
    const S = ses.S, I = S.current; if (sf && (I && !I.closed)) sf = null; const snap = snapshot(ses.match, S), can = ses.canScore; const rt = I ? rates(S, I) : null;
    const status = h('div.status', {}, h('span.dot', { class: ses.link.up ? 'ok' : 'off' }), ses.link.up ? (ses.pending.length ? t('Sending {n}', { n: ses.pending.length }) : onDirector ? t('Saved') : ses.link.path === 'direct' ? t('Connected directly') : t('Connected')) : t('Offline. {n} saved on this phone', { n: ses.pending.length }));
    const head = h('header.scorehead', { style: { '--team': I ? team(I.batting).color : '#1d6fd8' } },
      I ? [h('div.big', {}, crest(team(I.batting).id, 'md'), h('span.short', {}, team(I.batting).short), h('span.num.runs', { 'data-t': 'score' }, `${I.runs}/${I.wickets}`), h('span.num.ov', {}, `${oversText(I.legal, S.rules.ballsPerOver)}${isFinite(S.ballsLimit(I)) ? ' / ' + (I.revisedOvers ?? I.overs) : ''}`)),
        h('div.sub', {}, h('span', {}, `CRR ${rt.crr.toFixed(2)}`), rt.rrr != null ? h('span', {}, `RRR ${rt.rrr.toFixed(2)}`) : null, h('span', {}, situation(snap)), inPowerplay(S, I) && !I.closed ? h('em', {}, t('Powerplay')) : null, I.freeHit ? h('em.hot', {}, t('FREE HIT')) : null)] : h('div.big', {}, h('span.short', {}, ses.match.title || `${team(0).short} v ${team(1).short}`)), status);
    const kids = [head];
    if (!can) kids.push(h('div.notice', {}, h('p', {}, t('Another phone is scoring this match.')), onDirector ? btn(t('Take over scoring'), async () => { if (await confirmSheet(t('Take over scoring?'), t('The other scorer can no longer add balls. Anything they have not sent will be rejected.'), t('Take over'), true)) ses.link.send({ t: 'lease', to: 'director' }); }, 'primary') : btn(asked ? t('Request sent') : t('Ask for scoring'), () => { asked = true; ses.link.send({ t: 'askLease' }); render(); }, 'primary', { disabled: asked || !ses.link.up })));
    if (S.issues.length && can) { const last = S.issues.at(-1); kids.push(h('div.notice.warnbox', {}, h('p', {}, t('{n} entries do not fit the current score and are ignored.', { n: S.issues.length })), btn(t('Review balls'), editList, 'ghost small'))); void last; }
    if (!I || I.closed || S.paused) ext = null; const held2 = S.paused ? h('div.notice.paused', { 'data-t': 'paused' }, h('h2', {}, pauseText(S.paused)), h('p', {}, t('Paused for {n}', { n: fmtClock(Math.max(0, Date.now() + ses.clock - S.paused.since)) })), can ? btn(t('Resume play'), resume, 'primary big', { 'data-t': 'resumeplay' }) : null) : null;
    if (!I || I.closed) {
      const k = JSON.stringify([can, S.status, S.issues.length, ses.events.length, ses.match.title, S.paused, sf?.key, S.innings.length]); if (sf && k === sig && el.contains(sf.box)) { el.querySelector('.status')?.replaceWith(status); if (held2) el.querySelector('.paused')?.replaceWith(held2); return; } if (held2) kids.push(held2);
      if (S.result && S.status !== 'tied') kids.push(h('div.notice.good', {}, h('h2', {}, resultText(snap))));
      else if (S.status === 'tied') kids.push(h('div.notice', {}, h('h2', {}, t('Match tied')), h('p', {}, t('Start a super over, or leave the match as a tie.'))));
      if (can && (S.status !== 'completed')) kids.push(startForm());
      if (can) kids.push(h('div.row.wrap', {}, btn(t('Undo'), () => ses.undo(), 'ghost', { disabled: !ses.events.length }), btn(t('More'), more, 'ghost'), I && I.closed && I.closeReason === 'overs' && S.status !== 'completed' ? oneMore() : null));
      put(el, kids); sig = JSON.stringify([can, S.status, S.issues.length, ses.events.length, ses.match.title, S.paused, sf?.key, S.innings.length]); return;
    } sig = '';
    const batter = (id, on) => id ? h('button.batter', { type: 'button', class: on ? 'on' : '', disabled: !can, onclick: () => { if (!on) ses.add({ type: 'strike', playerId: id }); } }, h('span.grow', {}, N(id), on ? h('span.vh', {}, ', ' + t('on strike') + ' ') : null), h('b.num', {}, I.bat[id].runs), h('small.num', {}, `(${I.bat[id].balls})`)) : h('div.batter.none', {}, '-');
    const bw = I.bowler && I.bowl[I.bowler];
    const [p1, p2] = I.pair?.some(Boolean) ? I.pair : [I.striker, I.nonStriker]; kids.push(h('div.crease', {}, batter(p1, !!p1 && p1 === I.striker), batter(p2, !!p2 && p2 === I.striker), h('div.bowler', {}, h('span.grow', {}, bw ? N(I.bowler) : '-'), h('span.num', {}, bw ? `${bw.wickets}-${bw.runs} (${oversText(bw.balls, S.rules.ballsPerOver)})` : ''))));
    kids.push(h('div.thisover', { 'aria-label': t('This over') }, I.over.length ? I.over.map(b => h('button', { type: 'button', disabled: !can, 'aria-label': `${b.label === '0' ? '•' : b.label}: ${t('Edit ball {o}', { o: b.overBall })}`, onclick: () => ballSheet({}, b) }, chip(b.label))) : h('small', {}, t('New over'))));
    if (held2) kids.push(held2, can ? h('div.row', {}, btn(t('Undo'), () => ses.undo(), 'ghost'), btn(t('More'), more, 'ghost')) : null);
    else if (can && I.vacancy) {
      const av = S.available(I); const list = [...av.yetToBat, ...av.canReturn];
      kids.push(h('div.prompt', {}, h('h2', {}, I.vacancy === 'striker' ? t('Next batter, on strike') : t('Next batter, non-striker')), h('div.list', {}, list.map(id => h('button.item', { type: 'button', onclick: () => { device.haptic(); ses.add({ type: 'batter', playerId: id }); } }, h('span.grow', {}, N(id)), av.canReturn.includes(id) ? h('small', {}, t('returning')) : null))),
        h('div.row', {}, btn(t('Undo'), () => ses.undo(), 'ghost'), btn(t('Timed out'), () => sheet(t('Timed out'), c => h('div.list', {}, av.yetToBat.map(id => h('button.item', { type: 'button', onclick: () => { c(); ses.add({ type: 'leave', kind: 'timedout', playerId: id }); } }, N(id))))), 'ghost'), btn(t('No batter left'), () => ses.add({ type: 'end', reason: 'allout' }), 'ghost'))));
    } else if (can && I.needBowler) kids.push(h('div.prompt', {}, h('h2', {}, t('Who bowls over {n}?', { n: I.overNo + 1 })), bowlers(I, id => { device.haptic(); ses.add({ type: 'bowler', playerId: id }); }), h('div.row.wrap', {}, btn(t('Undo'), () => ses.undo(), 'ghost'), btn(t('More'), more, 'ghost'), oneMore())));
    else if (ext && can) kids.push(extraPad());
    else {
      const key = (label, cls, tap, hold, aria) => { const b = h('button.key', { type: 'button', class: cls, disabled: !can, 'aria-label': aria || (typeof label === 'string' ? label : null), 'data-k': label }, label); return longPress(b, tap, hold); };
      const run = ses.began && Date.now() + ses.clock - ses.began < 90000; if (store.get('ballkey', true)) kids.push(h('button.ballkey', { type: 'button', class: run ? 'on' : '', disabled: !can, 'data-t': 'ballkey', 'aria-pressed': String(!!run), onclick: () => { if (run) { ses.began = 0; render(); return; } device.haptic(20); if (ses.coming()) render(); } }, h('b', {}, run ? t('BALL IS COMING') : t('BOWLER STARTS')), h('small', {}, run ? t('Score it when it is over') : t('Optional: clears the picture, the clip begins here'))));
      kids.push(h('div.pad', {},
        [0, 1, 2, 3, 4, 6].map(n => key(String(n), n >= 4 ? 'bound' : '', () => ball({ batRuns: n }), () => ballSheet({ r: n || 5 }))),
        nets() ? [['straight', 6, t('Straight net')], ['front', 4, t('Upper to front net')]].map(([net, n, l]) => { const b = key([h('b', {}, n), h('small', {}, l)], 'net', () => ball({ batRuns: n, net }), () => ballSheet({ r: n })); b.dataset.k = 'net' + n; return b; }) : null,
        [['WIDE', 'wd'], ['NO BALL', 'nb'], ['BYE', 'b'], ['LEG BYE', 'lb']].map(([w, x]) => { const b = key(t(w), 'ext', () => { ext = x; src = 'bat'; render(); }, () => ballSheet({ x, r: x === 'b' || x === 'lb' ? 2 : 1 })); b.dataset.k = w; return b; }),
        key(t('WICKET'), 'wkt', () => ballSheet({ wk: allowedWickets({ freeHit: I.freeHit, rules: S.rules })[0] }), () => ballSheet({ wk: 'runout' })),
        key(t('UNDO'), 'undo', () => ses.undo(), editList), key(t('PAUSE'), 'undo', pauseSheet, pauseSheet), key(t('MORE'), 'undo', more, more)));
      if (!compact) kids.push(h('p.hint', {}, t('Hold a run key for overthrows and short runs.')));
    }
    if (can) kids.push(field2(I));
    put(el, kids);
  }
  let gone = false; const own = Symbol('scorer'), f = () => calm(own, () => { if (!gone) render(); }); ses.addEventListener('change', f);
  const rej = () => toast(t('Some balls were not accepted because another phone took over scoring.'), 'bad'); ses.addEventListener('rejected', rej); const late = e => { const { n, gone: g } = e.detail; if (n) toast(t('{n} balls of an earlier match were delivered.', { n })); else if (!g) toast(t('Balls of an earlier match were not taken, because another device took over its scoring.'), 'bad'); }; ses.addEventListener('late', late); const tm = setInterval(() => { if (ses.S?.paused) f(); }, 1000);
  render(); return () => { gone = true; clearInterval(tm); ses.removeEventListener('late', late); ses.removeEventListener('change', f); ses.removeEventListener('rejected', rej); };
}
