// Looks at the match video through YouTube's own player and says what really arrives there: does it play, is it live, how far behind is it.
// The player stays untouched and visible. It is asked over the message channel that YouTube opens with enablejsapi=1. SPDX-License-Identifier: GPL-3.0-only
export const embedUrl = (id, o = {}) => { const p = new URLSearchParams({ playsinline: 1, rel: 0, enablejsapi: 1, ...(location.origin.startsWith('http') ? { origin: location.origin } : {}), ...o }); return `https://www.youtube-nocookie.com/embed/${id}?${p}`; };
const OK = /^https:\/\/www\.youtube(-nocookie)?\.com$/;
export class Watch extends EventTarget {
  /** frame is the iframe with the player. */
  constructor(frame) { super(); this.frame = frame; this.info = {}; this.at = 0; this.moved = 0; this.first = 0; this.on = e => { if (e.source !== frame.contentWindow || !OK.test(e.origin)) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; } if (!m || !m.event) return; this.heard = Date.now(); if (m.event === 'onReady' || m.event === 'initialDelivery') this.ready = true; if (m.event === 'onError') this.error = m.info; if (m.info && typeof m.info === 'object') this.take(m.info); this.last = m; this.dispatchEvent(new Event('info')); }; addEventListener('message', this.on); this.t = setInterval(() => this.hello(), 1000); this.hello(); }
  /** The player answers only after it was greeted once it has loaded. */
  hello() { if (this.heard && Date.now() - this.heard < 4000) return; try { this.frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch { /* not loaded yet */ } }
  take(i) { const n = Date.now(); if (typeof i.currentTime === 'number') { if (Math.abs(i.currentTime - (this.info.currentTime ?? -1)) > .05) this.moved = n; } Object.assign(this.info, i); this.at = n; }
  /** Is the picture moving in the player? */
  get playing() { return this.info.playerState === 1 && Date.now() - this.moved < 5000; }
  get live() { return !!this.info.videoData?.isLive; }
  /** Seconds between the camera and this player, when YouTube says at what time of day the picture was taken. null when it does not. */
  get behind() { const r = this.info.mediaReferenceTime; if (!(r > 1.5e9)) return null; const d = this.at / 1000 - r; return d > 0 && d < 6 * 3600 ? d : null; }
  close() { clearInterval(this.t); removeEventListener('message', this.on); }
}
