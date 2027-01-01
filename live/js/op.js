// What operators for graphics and replays may do from their own phone or laptop. The control room carries it out. SPDX-License-Identifier: GPL-3.0-only
import { db } from './db.js'; import { t } from './i18n.js';
/** Graphics that play once, and cards that stay until they are closed. Shared by the Studio and the operators. */
export const SHOWS = [['striker', 'Batter on strike'], ['nonstriker', 'Other batter'], ['bowler', 'Bowler'], ['over', 'Last over'], ['chase', 'The chase'], ['toss', 'Toss: captains and coin'], ['versus', 'Match opener'], ['innings', 'Innings start'], ['break', 'Score and target'], ['result', 'Result'], ['mbat', 'Best batsman of the match'], ['mbowl', 'Best bowler of the match']];
export const CARDS = [['batting', 'Batting card'], ['bowling', 'Bowling card'], ['partnership', 'Partnership'], ['fow', 'Fall of wickets'], ['manhattan', 'Over bars'], ['worm', 'Run worm'], ['shots', 'Shot map: batter'], ['shotsall', 'Shot map: innings'], ['toss', 'Toss card'], ['xi0', ''], ['xi1', ''], ['points', 'Points table'], ['leaders', 'Season leaders'], ['next', 'Next matches'], ['summary', 'Summary']];
const has = (l, k) => l.some(x => x[0] === k), str = (s, n) => typeof s === 'string' ? s.trim().slice(0, n) : '';
/** Runs one order. Says true when something changed on the air. Anything unknown is ignored. */
export function runOp(P, role, { c, v }) {
  const C = P.comp; if (!C || !P.snap) return false; if (c === 'stop') { if (role === 'replay') { if (!C.replay && !C.tape.cur) return false; C.stopReplay(); C.tape.stop(); } else { C.show.away(); C.straps = []; if (C.card || C.ticker) C.look({ card: null, ticker: null }); } P.emit('cams'); return true; }
  if (role === 'gfx') { if (c === 'show') return has(SHOWS, v) && !!P.play(v); if (c === 'card') { if (v && !has(CARDS, v)) return false; C.look({ card: v || null }); P.emit('cams'); return true; } if (c === 'strap') { const title = str(v?.a, 40); if (!title || C.slate) return false; C.strap({ title, sub: str(v?.b, 60), team: null }); return true; } if (c === 'ticker') { C.look({ ticker: str(v, 160) || null }); P.emit('cams'); return true; } return false; }
  if (role === 'replay') {
    if (c === 'replay') { const ids = C.angles(), cams = (Array.isArray(v?.cams) ? v.cams : []).filter(x => ids.includes(x)).slice(0, 6), sec = Math.max(3, Math.min(28, +v?.sec || 8)), speed = [1, .5, .25].includes(v?.speed) ? v.speed : .5; return !C.slate && C.startReplay(sec, speed, cams.length ? cams : null); }
    if (c === 'clip') { P.clipNow().then(() => P.tellOps(), () => {}); return !!C.encoding; } if (c === 'tape') { if (!/^[\w:-]{8,90}$/.test(v || '')) return false; playClip(P, v); return true; } if (c === 'film') { playFilm(P); return true; }
  } return false;
}
export async function playClip(P, id) { const { clipFile, word } = await import('./clips.js'), x = (await db.clips(P.match.id)).find(q => q.id === id); return !!x && P.tape({ blob: clipFile(x), title: `${word(x.kind)} ${x.title || ''}`.trim() }); }
export async function playFilm(P) { const f = await P.film(P.match.id, false).catch(() => null); return !!f && P.tape({ blob: f.blob, title: t('Highlights film') }); }
