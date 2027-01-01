// SPDX-License-Identifier: GPL-3.0-only
import { t } from './i18n.js'; import { keyOf } from './mode.js';
export const $ = (s, r = document) => r.querySelector(s);
/** Element builder. Text always goes in as text nodes, never as HTML. */
export function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split('.'); const e = document.createElement(name || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className += ' ' + v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (['value', 'checked', 'srcObject', 'muted', 'autoplay', 'playsInline', 'disabled', 'selected'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const FOCUS = 'a[href],button,input,select,textarea,[tabindex]', sign = e => e.tagName + (Object.keys(e.dataset).length ? JSON.stringify(e.dataset) : e.getAttribute('aria-label') || e.name || e.placeholder || e.textContent);
/** Fills an element. Who works with the keyboard keeps his place when the same button is drawn again. Text fields are left out, or a phone would open its keyboard again. */
export const put = (el, ...kids) => {
  const a = document.activeElement, s = a && a !== el && el.contains(a) && a.matches('a:focus-visible,button:focus-visible,[tabindex]:focus-visible') ? sign(a) : null, same = () => [...el.querySelectorAll(FOCUS)].filter(e => sign(e) === s), k = s ? same().indexOf(a) : 0; el.replaceChildren(...kids.flat(Infinity).filter(c => c != null && c !== false));
  if (s && !a.isConnected) { const l = same(); (l[k] || l[0])?.focus({ preventScroll: true }); } return el;
};
export const btn = (label, onclick, cls = '', attrs = {}) => h('button.btn', { type: 'button', class: cls, onclick, ...attrs }, label);

let lockSentinel = null, wantLock = false; const relock = async () => { if (!wantLock || lockSentinel || document.hidden || !navigator.wakeLock) return; try { lockSentinel = await navigator.wakeLock.request('screen'); lockSentinel.onrelease = () => { lockSentinel = null; }; } catch { /* not allowed now */ } };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', relock);
export const device = {
  haptic: (ms = 18) => { try { navigator.vibrate?.(ms); } catch { /* not available */ } },
  /** Keep the screen on while a camera, the scorer or a stream is running. */
  keepOn: on => { wantLock = on; if (on) relock(); else { lockSentinel?.release().catch(() => {}); lockSentinel = null; } },
  full: async (el = document.documentElement, orientation) => { try { await el.requestFullscreen?.({ navigationUI: 'hide' }); if (orientation) await screen.orientation?.lock?.(orientation); } catch { /* the page still works in a window */ } },
  exitFull: () => { try { if (document.fullscreenElement) document.exitFullscreen(); } catch { /* fine */ } },
  share: async (text, url) => { if (navigator.share) { try { await navigator.share(url ? { text, url } : { text }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(url ? (text ? text + '\n' : '') + url : text); toast(t('Copied')); } catch { sheet(t('Copy this'), () => h('textarea', { rows: 5, readonly: true, value: url || text })); } },
  battery: async () => { try { const b = await navigator.getBattery?.(); return b ? { battery: Math.round(b.level * 100), charging: b.charging } : {}; } catch { return {}; } },
  freeMb: async () => { try { const e = await navigator.storage.estimate(); return Math.round((e.quota - e.usage) / 1048576); } catch { return null; } },
};
export function download(name, blob) { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

/** Redraws wait while a finger or the mouse is down. Replacing a button between press and release would lose the tap. */
let held = 0; const waiting = new Map(), flush = () => { held = 0; const l = [...waiting.values()]; waiting.clear(); l.forEach(f => f()); }; let heldT = 0;
if (typeof document !== 'undefined') { addEventListener('pointerdown', () => { held = 1; clearTimeout(heldT); heldT = setTimeout(flush, 5000); }, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { clearTimeout(heldT); heldT = setTimeout(flush, 60); }, true); addEventListener('click', () => { held = 0; clearTimeout(heldT); heldT = setTimeout(flush, 0); }, true); }
export const calm = (key, f) => { if (held) waiting.set(key, f); else { waiting.delete(key); f(); } };

let toastTimer;
export function toast(msg, kind = '') {
  let e = $('#toast'); if (!e) { e = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(e); }
  e.textContent = msg; e.className = 'show ' + kind; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.className = ''; }, kind === 'bad' ? 6000 : 3200);
}
/** Bottom sheet. build(close) returns the content. */
export function sheet(title, build, { onclose, wide } = {}) {
  const prev = document.activeElement; const box = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, class: wide ? 'wide' : '' });
  const wrap = h('div.scrim', { onclick: e => { if (e.target === wrap) close(); } }, box);
  function close(v) { if (!wrap.isConnected) return; wrap.remove(); removeEventListener('keydown', esc); if (prev && prev.focus) prev.focus(); if (onclose) onclose(v); }
  const esc = e => { if (e.key === 'Escape') close(); };
  const body = h('div.sheet-body'); box.append(h('div.sheet-head', {}, h('h2', {}, title), btn('✕', () => close(), 'icon', { 'aria-label': t('Close') })), body);
  const draw = () => put(body, build(close, draw)); draw(); document.body.append(wrap); addEventListener('keydown', esc);
  const f = box.querySelector('input,select,button:not(.icon)'); if (f) f.focus({ preventScroll: true });
  close.redraw = draw; return close;
}
export const confirmSheet = (title, text, yes, danger) => new Promise(r => sheet(title, close => [h('p', {}, text), h('div.row', {}, btn(t('Cancel'), () => close(false), 'ghost'), btn(yes, () => close(true), danger ? 'danger' : 'primary'))], { onclose: v => r(!!v) }));
/** Team name with its crest, as on the auction site. */
export const crest = (id, cls = 'sm') => id && /^[A-Z0-9]{2,5}$/.test(id) ? h('img.logo', { class: cls, src: `../assets/logos/${id}.webp`, alt: '', loading: 'lazy', onerror: e => { e.target.style.visibility = 'hidden'; } }) : null;
export const teamTag = (t, cls = 'sm') => h('span.tm', {}, crest(t.id, cls), h('span', {}, t.name));
export const field = (label, input, hint) => h('label.field', {}, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
export const seg = (options, value, onpick) => { const el = h('div.seg', { role: 'group' }); const draw = v => put(el, options.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === v), onclick: () => { draw(k); onpick(k); } }, l))); draw(value); return el; };
export const toggle = (label, checked, on, hint) => h('label.toggle', {}, h('span', {}, label, hint ? h('small', {}, hint) : null), h('input', { type: 'checkbox', role: 'switch', checked, onchange: e => on(e.target.checked) }));
export function longPress(el, tap, hold) {
  let timer = 0, held = false; const stop = () => { clearTimeout(timer); timer = 0; };
  el.addEventListener('pointerdown', e => { if (e.button) return; held = false; timer = setTimeout(() => { held = true; device.haptic(35); hold(); }, 450); });
  for (const n of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(n, stop);
  el.addEventListener('click', () => { stop(); if (!held) { device.haptic(); tap(); } held = false; });
  el.addEventListener('contextmenu', e => e.preventDefault()); return el;
}
export const fmtClock = ms => { const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, '0'); return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); };
/** Settings that must not lie in the open once a passcode is set. */
export const SECRETS = ['github', 'ingest', 'ingest.now', 'ingest2.now', 'turn']; let safe = null, keep = null;
export const strongbox = { use(map, save) { safe = map; keep = save; }, get map() { return safe; } };
export const store = {
  drop(k) { try { localStorage.removeItem(keyOf(k)); } catch { /* nothing to remove */ } },
  get(k, d) { if (safe && SECRETS.includes(k)) return k in safe ? structuredClone(safe[k]) : d; try { const v = localStorage.getItem(keyOf(k)); return v == null ? d : JSON.parse(v); } catch { return d; } },
  keys(start) { try { const p = keyOf(start), cut = p.length - start.length; return Object.keys(localStorage).filter(k => k.startsWith(p)).map(k => k.slice(cut)); } catch { return []; } },
  set(k, v) { if (safe && SECRETS.includes(k)) { if (v == null) delete safe[k]; else safe[k] = v; keep?.(safe); return true; } try { v == null ? localStorage.removeItem(keyOf(k)) : localStorage.setItem(keyOf(k), JSON.stringify(v)); return true; } catch { return false; } },
};
