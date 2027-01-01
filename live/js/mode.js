// Practice mode (?practice): its own matches, keys, settings and signature. Nothing in it can reach the real scores or the site's files. Same idea as the auction app's practice data. SPDX-License-Identifier: GPL-3.0-only
export const VERSION = '1.6.1';
export const PRACTICE = /[?&]practice\b/.test(globalThis.location?.search || '');
export const NS = PRACTICE ? 'kplive-practice' : 'kplive', Q = PRACTICE ? '?practice' : '';
const SHARED = ['relays', 'googleClientId'];   // settings of the device, not of a match
export const keyOf = k => (PRACTICE && !SHARED.includes(k) ? 'kplive.practice.' : 'kplive.') + k;
/** Practice starts with the real teams and fixtures and no results. */
export const forPractice = L => PRACTICE ? { ...L, fixtures: L.fixtures.map(f => ({ ...f, result: null })), playoffResults: {} } : L;
