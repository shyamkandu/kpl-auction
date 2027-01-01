// KPL Season 3: teams, squads and fixtures from the auction site, and how they become a match.
// SPDX-License-Identifier: GPL-3.0-only
import { DEFAULT_RULES } from './engine.js'; import { TURF, groundOf } from './ground.js';

/** KPL Season 3 playing conditions: 4 overs, 4 different bowlers, net-cricket extras. See js/rules.js for the published wording. What the rules do not say (value of a wide and a no-ball, free hit, super over in the league) can be set for each match. */
export const KPL_MATCH_RULES = { ...DEFAULT_RULES, overs: 4, maxOversPerBowler: 1, freeHit: false, powerplays: [], superOver: false, stumpedOffNoBall: true, wicketCountsBall: 'named', players: 10, nets: true };
export const logoUrl = id => `../assets/logos/${id || 'KPL'}.webp`;
const clean = (s, n = 60) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const colour = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#475569';

/** Keep only known fields, so odd or hostile data cannot reach the page. */
export function normalise(d) {
  if (!d || !Array.isArray(d.teams) || !Array.isArray(d.players) || !Array.isArray(d.fixtures)) throw new Error('Not a KPL snapshot');
  const teams = d.teams.map(t => ({ id: clean(t.id, 5).toUpperCase().replace(/[^A-Z0-9]/g, ''), name: clean(t.name, 40), color: colour(t.color), owner: clean(t.owner, 6) })).filter(t => t.id && t.name); const ids = new Set(teams.map(t => t.id));
  const res = r => r && ['WIN', 'TIE', 'NO_RESULT', 'ABANDONED', 'WALKOVER'].includes(r.type) ? { type: r.type, winner: ids.has(r.winner) ? r.winner : null, superOver: !!r.superOver, ...Object.fromEntries(['t1Runs', 't1Wkts', 't2Runs', 't2Wkts'].filter(k => r[k] != null).map(k => [k, Math.max(0, r[k] | 0)])), ...Object.fromEntries(['t1Overs', 't2Overs'].filter(k => r[k] != null).map(k => [k, clean(r[k], 5)])) } : null;
  return {
    updatedAt: d.updatedAt || null, season: { name: clean(d.season?.name || 'KPL Season 3', 40), overs: Math.max(1, d.season?.overs | 0 || 4) }, teams,
    players: d.players.filter(p => ids.has(p.team)).map(p => ({ id: clean(p.lot, 6), name: clean(p.name, 40), nick: clean(p.nickname, 24), skill: clean(p.skill, 20), set: clean(p.set, 12), team: p.team, role: ['C', 'VC'].includes(p.role) ? p.role : null, jersey: p.jersey == null ? null : clean(p.jersey, 4) })),
    fixtures: d.fixtures.filter(f => ids.has(f.t1) && ids.has(f.t2)).map(f => ({ no: f.no | 0, round: f.round | 0, t1: f.t1, t2: f.t2, result: res(f.result) })),
    playoffResults: Object.fromEntries((d.playoffs?.matches || []).filter(m => m.result).map(m => [m.no, res(m.result)])),
  };
}
const get = async (u, ms = 8000) => { const r = await fetch(u, { cache: 'no-cache', signal: AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
/** Latest data from the auction site, or the copy that ships with this site when it cannot be reached. */
export async function loadLeague(url) {
  let live = null; if (url) try { live = normalise(await get(url)); } catch { /* use the bundled copy */ }
  if (live && live.players.length >= live.teams.length * 2) return { ...live, from: 'auction' }; return { ...normalise(await get('data/kpl.json')), from: 'copy' };
}
export const teamOf = (L, id) => L.teams.find(t => t.id === id) || { id, name: id || '', color: '#475569' };
const SETS = ['Owner', 'Icon', 'Set A', 'Set B', 'Set C', 'Set D'];
export const squadOf = (L, id) => L.players.filter(p => p.team === id).sort((a, b) => SETS.indexOf(a.set) - SETS.indexOf(b.set) || a.name.localeCompare(b.name));

/** Build a match from a fixture and the chosen playing sides. ids is [team 1 player ids, team 2 player ids]. */
export function buildMatch(L, fx, ids, extra = {}) {
  const chosen = [fx.t1, fx.t2].map((t, i) => ids[i].map(id => L.players.find(p => p.id === id && p.team === t)).filter(Boolean)); const count = {}; chosen.flat().forEach(p => { count[p.name] = (count[p.name] || 0) + 1; });
  const seen = {}; const label = p => { let n = count[p.name] > 1 ? `${p.name} (${p.nick || p.id})` : p.name; if (seen[n]) n = `${p.name} (${p.id})`; seen[n] = 1; return n; };   // two players can share a name
  const rules = { ...KPL_MATCH_RULES, overs: L.season.overs, superOver: !!fx.stage, ...(extra.house || {}), ...(extra.rules || {}) }; rules.players = Math.max(chosen[0].length, chosen[1].length);
  return { id: extra.id, code: extra.code, createdAt: Date.now(), league: true, fixture: fx.no, stage: fx.stage || null, title: fx.label || `Match ${fx.no}`, venue: extra.venue || '', ballType: 'tennis', startsAt: Date.now(), listed: true, ground: groundOf(extra.ground || TURF), toss: null, rules,
    teams: chosen.map((ps, i) => { const t = teamOf(L, i ? fx.t2 : fx.t1); return { id: t.id, name: t.name, short: t.id, color: t.color, players: ps.map(p => ({ id: p.id, name: label(p), ...(p.role ? { role: p.role } : {}) })) }; }) };
}
