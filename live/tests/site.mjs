// Test site: serves the repository like GitHub Pages does, under /kpl-auction/, and points the app at local relays. SPDX-License-Identifier: GPL-3.0-only
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const REPO = path.resolve(import.meta.dirname, '../..'), MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', woff: 'font/woff', webmanifest: 'application/manifest+json' };
export const net = { down: false };
export function site({ port = 0, relays = [], files = {}, config = {} } = {}) {
  const srv = http.createServer((q, s) => { const p = decodeURIComponent(q.url.split('?')[0]); if (net.down) return q.socket.destroy(); if (!p.startsWith('/kpl-auction/')) { s.writeHead(404); return s.end(); } let rel = p.slice(13) || 'index.html'; if (rel.endsWith('/')) rel += 'index.html'; const f = path.join(REPO, rel); if (!f.startsWith(REPO)) { s.writeHead(403); return s.end(); }
    let b; if (files[rel] !== undefined) b = Buffer.from(files[rel]); else { if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end('Not found'); } b = fs.readFileSync(f); }
    if (rel === 'live/data/config.json') b = Buffer.from(JSON.stringify({ ...JSON.parse(b), relays, stun: [], ...config })); if (/^live\/.*\.html$/.test(rel)) b = Buffer.from(b.toString().replace("connect-src 'self'", "connect-src 'self' ws: http:")); s.writeHead(200, { 'Content-Type': MIME[rel.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); s.end(b); });
  return new Promise(ok => srv.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}/kpl-auction/`, files, close: () => { srv.closeAllConnections(); srv.close(); } })));
}
export const wait = ms => new Promise(r => setTimeout(r, ms));
export async function until(f, ms, what) { const t = Date.now(); let last; while (Date.now() - t < ms) { try { const v = await f(); if (v) return v; } catch (e) { last = e; } await wait(25); } throw new Error('Timed out: ' + what + (last ? ' (' + last.message.split('\n')[0] + ')' : '')); }
