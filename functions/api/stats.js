// POST /api/stats  { items: [{ id, key }] }  ->  { links: [...] }
// Returns opens for the links this browser made. Without the key nothing is shown.
import { json, validId, getLink, isOwner, trackingOff } from '../../server/store.js';

export async function onRequestPost({ request, env }) {
  if (!env.LINKS) return trackingOff();
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad-request' }, 400); }
  const items = Array.isArray(body && body.items) ? body.items.slice(0, 60) : [];
  const links = await Promise.all(items.map(async ({ id, key }) => {
    if (!validId(id)) return { id, missing: true };
    const rec = await getLink(env, id);
    if (!rec) return { id, missing: true };
    if (!(await isOwner(rec, key))) return { id, missing: true };
    const { opens, ends, first, last, lastEnd, log, created, card } = rec;
    return { id, opens, ends, first, last, lastEnd, log, created, to: card.to, t: card.t, m: card.m };
  }));
  return json({ links });
}
