// Long recordings go to the browser's private disk space in 20 second pieces, so a two hour 4K match does not fill memory and a crash loses seconds, not the match. SPDX-License-Identifier: GPL-3.0-only
import { download, toast, store } from './ui.js'; import { t } from './i18n.js';
const TYPES = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=h264,opus', 'video/webm'], DIR = 'kplive-rec', MEM_MAX = 1.2e9, PIECE = 20000;
const root = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(DIR, { create: true }), kind = n => n.endsWith('.mp4') ? 'video/mp4' : 'video/webm';
async function whole(d, name) { const list = []; for await (const [n, h] of d.entries()) list.push([n, await h.getFile()]); return new Blob(list.sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x[1]), { type: kind(name) }); }
export class Recorder {
  constructor(name, onstop) { this.name = name; this.onstop = onstop; this.bytes = 0; this.parts = []; this.q = Promise.resolve(); this.done = new Promise(ok => { this.ok = ok; }); }
  async start(stream, kbps) {
    const mime = TYPES.find(m => globalThis.MediaRecorder?.isTypeSupported(m)); if (!mime) throw new Error(t('This browser cannot record.')); this.file = `${this.name}_${new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)}.${mime.includes('mp4') ? 'mp4' : 'webm'}`; await purge();
    try { this.dir = await (await root()).getDirectoryHandle(this.file, { create: true }); const h = await this.dir.getFileHandle('00000', { create: true }); if (!h.createWritable) throw new Error('no writer'); } catch { this.dir = null; }   // no disk access here: keep it in memory up to a limit
    const r = this.rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: kbps * 1000 }); r.ondataavailable = e => { if (!e.data.size) return; this.bytes += e.data.size; this.parts.push(e.data); if (!this.dir) { if (this.bytes > MEM_MAX) { toast(t('Recording saved. Start a new one to continue.')); this.stop(); } return; } if (Date.now() - (this.at || (this.at = Date.now())) >= PIECE) this.flush(); };
    r.onstop = () => this.finish(); r.onerror = () => this.stop(); r.start(2000);
  }
  flush() { this.at = Date.now(); const list = this.parts, n = String(this.k = (this.k || 0) + 1).padStart(5, '0'); this.parts = []; if (!list.length) return; this.q = this.q.then(async () => { const w = await (await this.dir.getFileHandle(n, { create: true })).createWritable(); await w.write(new Blob(list)); await w.close(); }).catch(x => { if (this.bad) return; this.bad = true; toast(t('Recording stopped: {m}', { m: x.name === 'QuotaExceededError' ? t('storage is full') : x.message }), 'bad'); this.stop(); }); }
  stop() { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); return this.done; }
  async finish() { if (this.over) return; this.over = true; try { if (this.dir) { this.flush(); await this.q; download(this.file, await whole(this.dir, this.file)); store.set('recdone', [...store.get('recdone', []), this.file]); } else if (this.parts.length) download(this.file, new Blob(this.parts, { type: kind(this.file) })); } catch (e) { toast(e.message, 'bad'); } this.onstop?.(); this.ok(); }
}
/** Files that were already handed to the browser's downloads are cleared before the next recording starts. */
async function purge() { try { const r = await root(); for (const n of store.get('recdone', [])) await r.removeEntry(n, { recursive: true }).catch(() => {}); store.set('recdone', null); } catch { /* nothing to clear */ } }
/** Recordings still on this device, also ones cut short by a crash. */
export async function recordings() { try { const r = await root(), out = []; for await (const [name, d] of r.entries()) { if (d.kind !== 'directory') continue; const b = await whole(d, name); if (b.size) out.push({ name, size: b.size, saved: store.get('recdone', []).includes(name), save: async () => download(name, await whole(d, name)), remove: () => r.removeEntry(name, { recursive: true }) }); } return out; } catch { return []; } }
