// Small shared helpers: events, encoding, encryption, signatures. SPDX-License-Identifier: GPL-3.0-only
export class Emitter extends EventTarget { on(type, f) { this.addEventListener(type, e => f(e.detail)); return this; } emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); } }
const E = new TextEncoder(), D = new TextDecoder(), S = () => globalThis.crypto.subtle;
export const utf8 = s => E.encode(s), text = b => D.decode(b);
export function b64(b) { b = new Uint8Array(b); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export const unb64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const randomId = (n = 12) => b64(crypto.getRandomValues(new Uint8Array(n)));
async function pipe(b, t) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer()); }
const canDeflate = (() => { try { new CompressionStream('deflate-raw'); return true; } catch { return false; } })();
/** JSON to bytes: one flag byte, then plain or deflated text. Limits size on the way back in, so a tiny message cannot expand without end. */
export async function pack(o) { const raw = utf8(JSON.stringify(o)); const z = canDeflate && raw.length > 600 ? await pipe(raw, new CompressionStream('deflate-raw')) : null; const body = z || raw, out = new Uint8Array(body.length + 1); out[0] = z ? 1 : 0; out.set(body, 1); return out; }
export async function unpack(b, max = 4e6) {
  if (!b[0]) return JSON.parse(text(b.subarray(1))); const r = new Blob([b.subarray(1)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (;;) { const { value, done } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel(); throw new Error('Message too large'); } parts.push(value); } const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } return JSON.parse(text(all));
}
/** Four digits that the phone and the control room both show, so the organiser lets in the phone in front of him and no other. */
export async function pairCode(secret, dev) { const b = new DataView(await S().digest('SHA-256', utf8(`kplive1|pair|${secret}|${dev}`))); return String(b.getUint32(0) % 10000).padStart(4, '0'); }
/** One AES-256-GCM key per direction, derived from the secret in the QR code. The secret itself is never sent. */
export async function deriveKeys(secret, id) { const k = await S().importKey('raw', unb64(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); const mk = async l => S().importKey('raw', await S().sign('HMAC', k, utf8(`kplive1|${id}|${l}`)), 'AES-GCM', false, ['encrypt', 'decrypt']); return { up: await mk('up'), down: await mk('down') }; }
export async function seal(key, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await S().encrypt({ name: 'AES-GCM', iv }, key, await pack(o))), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out; }
export async function open(key, b) { return unpack(new Uint8Array(await S().decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12)))); }

// ---- signed public scores: anyone can read them, only the control room can write them ----
const EC = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
export const newSigner = async () => { const k = await S().generateKey(EC, true, ['sign', 'verify']); return S().exportKey('jwk', k.privateKey); };
const rawPub = async jwk => new Uint8Array(await S().exportKey('raw', await S().importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, EC, true, ['verify'])));
export const fingerprint = async pub => b64((await S().digest('SHA-256', pub)).slice(0, 15));
export const signerId = async jwk => fingerprint(await rawPub(jwk));
export async function signed(jwk, o) { const d = await pack(o), k = await S().importKey('jwk', { ...jwk, key_ops: ['sign'] }, EC, false, ['sign']); return utf8(JSON.stringify({ k: b64(await rawPub(jwk)), s: b64(await S().sign(SIG, k, d)), d: b64(d) })); }
/** Returns the object only when it was signed by the expected key. */
export async function verified(bytes, id) { if (bytes.length > 3e6) throw new Error('Too large'); const m = JSON.parse(text(bytes)), pub = unb64(m.k); if (await fingerprint(pub) !== id) throw new Error('Wrong signer'); const d = unb64(m.d); if (!await S().verify(SIG, await S().importKey('raw', pub, EC, false, ['verify']), unb64(m.s), d)) throw new Error('Bad signature'); return unpack(d); }
/** Lets the page breathe. A timer would be slowed down in a background tab, a message is not. */
export const turn = () => new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = () => { m.port1.close(); r(); }; m.port2.postMessage(0); });
