// What a camera or commentator phone gets back from the control room: the director's voice, the ground, and short written messages. SPDX-License-Identifier: GPL-3.0-only
import { h, device } from './ui.js'; import { t } from './i18n.js';
export const CUES = { camera: ['Follow the ball', 'Wide shot', 'Close up of the batter', 'Hold still', 'Show the crowd', 'You are next'], mic: ['Break in one minute', 'Give the score', 'Mention the sponsor', 'Back on air soon', 'Speak closer to the microphone', 'Well done'] };
export class Earpiece {
  constructor(sender, onchange) { globalThis.kplEar = this; this.on = false; this.onchange = onchange; this.el = Object.assign(document.createElement('audio'), { autoplay: false }); this.attach(sender); }
  attach(sender) { if (sender) sender.onback = s => { this.stream = s; this.el.srcObject = s; if (this.on) this.el.play().catch(() => {}); }; }
  set(on) { this.on = on; if (on) this.el.play().catch(() => {}); else this.el.pause(); this.onchange?.(); }
  /** Off at first: without earphones the phone's own microphone would send the director's voice to the viewers. */
  button() { return h('button.btn', { type: 'button', class: this.on ? 'primary' : '', 'aria-pressed': String(this.on), 'data-t': 'hear', onclick: () => this.set(!this.on) }, this.on ? t('Earphones on') : t('Listen with earphones')); }
  stop() { this.el.pause(); this.el.srcObject = null; clearTimeout(this.ct); }
  /** Shows a message for ten seconds. */
  say(s) { this.cue = String(s || '').slice(0, 120); if (!this.cue) return; device.haptic([80, 60, 80]); clearTimeout(this.ct); this.ct = setTimeout(() => { this.cue = ''; this.onchange?.(); }, 10000); this.onchange?.(); }
  view() { return this.cue ? h('div.cue', { role: 'alert', 'data-t': 'cue' }, h('small', {}, t('Control room')), h('b', {}, t(this.cue))) : null; }
}
