// POST /api/links  { card }  ->  { id, key }
// The key is shown only to the sender's browser and proves they own the link.
import { json, randomId, sha256, cleanCard, getLink, putLink, trackingOff } from '../../server/store.js';

export async function onRequestPost({ request, env }) {
  if (!env.LINKS) return trackingOff();
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad-request' }, 400); }
  const card = cleanCard(body && body.card);
  if (!card) return json({ error: 'bad-card' }, 400);

  let id = '';
  for (let i = 0; i < 6 && !id; i++) {
    const candidate = randomId(7);
    if (!(await getLink(env, candidate))) id = candidate;
  }
  if (!id) return json({ error: 'try-again' }, 500);

  const key = randomId(28);
  await putLink(env, id, {
    card, created: Date.now(), keyHash: await sha256(key),
    opens: 0, ends: 0, first: null, last: null, lastEnd: null, log: [],
  });
  return json({ id, key });
}
