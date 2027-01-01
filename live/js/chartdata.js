// The numbers behind the 3D charts, from the public score. SPDX-License-Identifier: GPL-3.0-only
import { t } from './i18n.js'; import { oversOf } from './overlay.js'; import { names, score, overs } from './cards.js';
const rgb = h => { const n = parseInt((h || '#2563eb').slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, hex = m => '#' + m.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** A strong, light version of a colour that keeps its tone. */
const vivid = c => { const [r, g, b] = rgb(c).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, L = Math.max(.5, Math.min(.68, (mx + mn) / 2)), S = d < .08 ? 0 : Math.max(.78, d / (1 - Math.abs(mx + mn - 1))), H = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4, C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs(H % 2 - 1)), m = L - C / 2; return [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][Math.floor(H) % 6].map(v => (v + m) * 255); };
/** Team colours that can be told apart on a dark wall. */
export function shades(teams) { const L = teams.map(x => vivid(x.color)); if (L.length > 1 && Math.hypot(...L[0].map((v, i) => v - L[1][i])) < 90) L[1] = L[0][2] > L[0][0] ? [255, 196, 46] : [46, 160, 255]; return L.map(hex); }
const STEP = [1, 2, 5, 10, 20, 25, 50, 100, 200];
/** kind is one of the cards of the Studio. Returns the scene and its data, or null when there is nothing to draw yet. */
export function chart3(kind, snap) {
  const L = snap?.innings.filter(i => !i.isSuper) || [], I = snap?.innings.at(-1); if (!I) return null;
  if (kind === 'shots' || kind === 'shotsall') { const one = kind === 'shots', id = I.striker || I.bat.at(-1)?.id, b = I.bat.find(x => x.id === id), list = (I.shots || []).filter(x => !one || x[0] === id); if (!list.length) return null; const nm = names(snap)(id); return ['shots', { team: snap.teams[I.batting], list, title: t('Shot map'), sub: one && b ? `${nm}  ${b.runs} (${b.balls})` : `${snap.teams[I.batting].name}  ${score(I)} (${overs(snap, I.legal)})` }]; }
  if (kind !== 'worm' && kind !== 'manhattan') return null; const logs = L.map(oversOf), bpo = snap.rules.ballsPerOver, n = Math.max(1, snap.rules.overs || 1, ...logs.map(l => l.length)); if (!logs.some(l => l.length)) return null; const col = shades(L.map(i => snap.teams[i.batting])), line = kind === 'worm', top = Math.max(6, ...(line ? L.map(i => i.runs) : logs.flatMap(l => l.map(o => o.runs)))) * 1.08, step = STEP.find(s => top / s <= 6) || 500;
  const teams = L.map((i, k) => ({ short: snap.teams[i.batting].short, score: score(i), show: col[k], overs: logs[k].map((o, j, a) => ({ r: o.runs, w: Math.max(0, o.wickets - (a[j - 1]?.wickets || 0)) })), ...(line ? { points: [[0, 0], ...logs[k].map((o, j) => [Math.min(n, j + 1 === logs[k].length && i.legal % bpo ? i.legal / bpo : j + 1), o.score])], wkts: i.fow.map(f => [Math.min(n, f.balls / bpo), f.runs]) } : {}) }));
  return [kind, { title: line ? t('Runs by over') : t('Runs in each over'), max: Math.ceil(top / step) * step, step, overs: n, line, teams }];
}
