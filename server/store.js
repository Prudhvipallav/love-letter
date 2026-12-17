// Shared helpers for the link store. Links live in a Workers KV namespace bound as LINKS.

export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const ID_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
export function randomId(n) {
  const a = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(a, (x) => ID_CHARS[x % ID_CHARS.length]).join('');
}

export async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const validId = (id) => typeof id === 'string' && /^[a-z0-9]{4,12}$/.test(id);

// Only the fields the player understands, each with a length cap.
const FIELDS = { t: 24, m: 8, to: 40, fr: 40, tg: 1, fg: 1, msg: 1200, p: 12, r: 12 };
export function cleanCard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const card = {};
  for (const [k, max] of Object.entries(FIELDS)) {
    if (typeof raw[k] === 'string' && raw[k].length) card[k] = raw[k].slice(0, max);
  }
  return card.t ? card : null;
}

export async function getLink(env, id) {
  const text = await env.LINKS.get('l:' + id);
  return text ? JSON.parse(text) : null;
}
export const putLink = (env, id, rec) => env.LINKS.put('l:' + id, JSON.stringify(rec));

export async function isOwner(rec, key) {
  return typeof key === 'string' && key.length > 10 && (await sha256(key)) === rec.keyHash;
}

export const trackingOff = () => json({ error: 'tracking-off' }, 503);
