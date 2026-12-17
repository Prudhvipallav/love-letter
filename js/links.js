// Short links: /l/<id> loads the card from the link store and reports opens.
// The sender's own links are kept in this browser, with the key that proves they made them.

const STORE = 'love.links';

export function myLinks() {
  try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; }
}
export function saveMyLink(entry) {
  const list = myLinks().filter((l) => l.id !== entry.id);
  list.unshift(entry);
  try { localStorage.setItem(STORE, JSON.stringify(list.slice(0, 200))); } catch { /* private mode */ }
}
export function forgetMyLink(id) {
  try { localStorage.setItem(STORE, JSON.stringify(myLinks().filter((l) => l.id !== id))); } catch { /* ignore */ }
}

export function shortId() {
  const m = location.pathname.match(/^\/l\/([a-z0-9]{4,12})\/?$/);
  return m ? m[1] : null;
}

// Returns the raw card for this page: from the store for /l/<id>, else from the #hash.
export async function loadRawCard(decodeCard) {
  const id = shortId();
  if (!id) return { raw: decodeCard(location.hash), id: null };
  const mine = myLinks().find((l) => l.id === id);
  const replay = sessionStorage.getItem('seen:' + id) === '1';
  const q = new URLSearchParams();
  if (mine) q.set('k', mine.key);
  if (replay) q.set('r', '1');
  try {
    const res = await fetch(`/api/card/${id}${q.size ? '?' + q : ''}`, { cache: 'no-store' });
    if (!res.ok) return { raw: null, id, missing: true };
    sessionStorage.setItem('seen:' + id, '1');
    return { raw: (await res.json()).card, id };
  } catch {
    return { raw: null, id, missing: true };
  }
}

export function reportEnd(id) {
  if (!id) return;
  const mine = myLinks().find((l) => l.id === id);
  if (mine || sessionStorage.getItem('ended:' + id)) return;
  sessionStorage.setItem('ended:' + id, '1');
  fetch(`/api/card/${id}`, { method: 'POST', keepalive: true }).catch(() => {});
}
