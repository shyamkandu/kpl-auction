// Opens the public page on a weak or missing connection. Everything is asked from the network first. Touches only its own cache: the auction app shares this address. SPDX-License-Identifier: GPL-3.0-only
const V = 'kplive-1';
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('kplive-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(u.origin + u.pathname, c))); } return r; }).catch(async () => (await (await caches.open(V)).match(u.origin + u.pathname)) || Response.error())); });
