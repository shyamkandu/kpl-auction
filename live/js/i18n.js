// SPDX-License-Identifier: GPL-3.0-only
// English text is the key. Each other language is one dictionary file; add a language by adding a file and one line here.
import en from './locale-en.js';
import hi from './locale-hi.js';
const DICT = { en, hi };
export const LANGS = [['en', 'English'], ['hi', 'हिन्दी']];
let lang = 'en';
try { lang = JSON.parse(localStorage.getItem('kplive.lang')) || ((navigator.language || '').startsWith('hi') ? 'hi' : 'en'); } catch { /* default */ }
if (typeof document !== 'undefined') document.documentElement.lang = lang;
export const getLang = () => lang;
export function setLang(l) { lang = l; try { localStorage.setItem('kplive.lang', JSON.stringify(l)); } catch { /* not saved */ } document.documentElement.lang = l; }
/** Runs f in another language, for files that are always written in English. */
export function inLang(l, f) { const o = lang; lang = l; try { return f(); } finally { lang = o; } }
export function t(s, v) { let r = DICT[lang]?.[s] ?? en[s] ?? s; if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m); return r; }
