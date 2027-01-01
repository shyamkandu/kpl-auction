// Moments in the 3D graphics that both sides need: the thread that draws them and the page that writes over them. Milliseconds. SPDX-License-Identifier: GPL-3.0-only
export const THROW = 4700, FALL = 7500, BIG3 = 2300;
/** When the word of a big moment lands. */
export const begins = k => k === 'WICKET' || k === 'HATTRICK' || k === 'WICKETS' ? 520 : k === 'GOLD' || k === 'GREEN' ? 60 : 200;
