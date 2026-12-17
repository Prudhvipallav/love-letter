// GET    /api/card/:id          -> { card }, and counts an open
//        ?k=<key>               the sender's own view, not counted
//        ?r=1                   a replay in the same visit, not counted
// POST   /api/card/:id          marks that the letter was watched to the end
// DELETE /api/card/:id?k=<key>  removes the link
import { json, validId, getLink, putLink, isOwner, trackingOff } from '../../../server/store.js';

const deviceOf = (ua) => (/iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'phone' : 'computer');

export async function onRequest({ request, env, params }) {
  if (!env.LINKS) return trackingOff();
  const id = params.id;
  if (!validId(id)) return json({ error: 'not-found' }, 404);
  const rec = await getLink(env, id);
  if (!rec) return json({ error: 'not-found' }, 404);
  const url = new URL(request.url);
  const owner = await isOwner(rec, url.searchParams.get('k'));
  const now = Date.now();

  if (request.method === 'GET') {
    if (!owner && url.searchParams.get('r') !== '1') {
      rec.opens += 1;
      rec.first = rec.first || now;
      rec.last = now;
      rec.log.unshift({ at: now, country: (request.cf && request.cf.country) || '', device: deviceOf(request.headers.get('user-agent') || '') });
      rec.log = rec.log.slice(0, 30);
      // past the free plan's daily write limit the count is skipped; the letter still opens
      try { await putLink(env, id, rec); } catch { /* not counted */ }
    }
    return json({ card: rec.card });
  }
  if (request.method === 'POST') {
    if (!owner) {
      rec.ends += 1;
      rec.lastEnd = now;
      if (rec.log[0]) rec.log[0].end = true;
      try { await putLink(env, id, rec); } catch { /* not counted */ }
    }
    return json({ ok: true });
  }
  if (request.method === 'DELETE') {
    if (!owner) return json({ error: 'not-yours' }, 403);
    await env.LINKS.delete('l:' + id);
    return json({ ok: true });
  }
  return json({ error: 'method' }, 405);
}
