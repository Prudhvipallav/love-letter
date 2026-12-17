// My links: the links this browser made, with open counts from the link store.
import { TEMPLATE_BY_ID } from './templates.js';
import { myLinks, forgetMyLink } from './links.js';

const $ = (id) => document.getElementById(id);
const list = $('list');
const mine = myLinks();

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
function ago(ms) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24); return d === 1 ? 'yesterday' : `${d} days ago`;
}
const regionName = (() => {
  try { const n = new Intl.DisplayNames(undefined, { type: 'region' }); return (c) => (c ? n.of(c) : ''); } catch { return (c) => c; }
})();

function statusOf(s) {
  if (!s) return { cls: 'unknown', text: 'Status unavailable' };
  if (s.missing) return { cls: 'unknown', text: 'Removed or not found' };
  if (!s.opens) return { cls: 'waiting', text: 'Not opened yet' };
  const times = s.opens === 1 ? 'Opened once' : `Opened ${s.opens} times`;
  return { cls: s.ends ? 'done' : 'opened', text: `${times}${s.ends ? ', watched to the end' : ''}` };
}

function render(stats) {
  list.textContent = '';
  $('empty').hidden = mine.length > 0;
  for (const l of mine) {
    const s = stats && stats[l.id];
    const st = statusOf(stats ? (s || { missing: true }) : null);
    const url = `${location.origin}/l/${l.id}`;
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="who"><strong></strong><span class="pill"></span></div>
      <p class="sub"></p>
      <p class="when"></p>
      <details hidden><summary>Recent opens</summary><ol></ol></details>
      <div class="buttons small">
        <button type="button" class="ghost copy">Copy link</button>
        <a class="ghost" target="_blank" rel="noopener">Open</a>
        <button type="button" class="ghost del">Delete</button>
      </div>`;
    li.querySelector('strong').textContent = `To ${l.to}`;
    const pill = li.querySelector('.pill');
    pill.textContent = st.text;
    pill.className = `pill ${st.cls}`;
    const tpl = TEMPLATE_BY_ID[l.t];
    li.querySelector('.sub').textContent = `${tpl ? tpl.name : l.t} · made ${dateFmt.format(l.created)} · ${url.replace(/^https?:\/\//, '')}`;
    const when = li.querySelector('.when');
    if (s && s.last) when.textContent = `Last opened ${ago(s.last)}${s.lastEnd ? `, last watched to the end ${ago(s.lastEnd)}` : ''}`;
    else when.remove();
    if (s && s.log && s.log.length) {
      const det = li.querySelector('details');
      det.hidden = false;
      const ol = det.querySelector('ol');
      for (const o of s.log) {
        const item = document.createElement('li');
        item.textContent = [dateFmt.format(o.at), o.device, regionName(o.country), o.end ? 'watched to the end' : ''].filter(Boolean).join(' · ');
        ol.appendChild(item);
      }
    }
    li.querySelector('a').href = url;
    li.querySelector('.copy').addEventListener('click', async (e) => {
      try { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } catch { e.target.textContent = url; }
      setTimeout(() => { e.target.textContent = 'Copy link'; }, 1600);
    });
    const del = li.querySelector('.del');
    del.addEventListener('click', async () => {
      if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Tap again to delete'; return; }
      del.disabled = true;
      const res = await fetch(`/api/card/${l.id}?k=${encodeURIComponent(l.key)}`, { method: 'DELETE' }).catch(() => null);
      if (res && (res.ok || res.status === 404)) {
        forgetMyLink(l.id);
        mine.splice(mine.indexOf(l), 1);
        li.remove();
        $('empty').hidden = mine.length > 0;
      } else {
        del.disabled = false; del.textContent = 'Could not delete, try again';
      }
    });
    list.appendChild(li);
  }
}

async function refresh() {
  if (!mine.length) { render({}); return; }
  try {
    const res = await fetch('/api/stats', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items: mine.map(({ id, key }) => ({ id, key })) }),
    });
    if (!res.ok) throw new Error(res.status === 503 ? 'off' : 'server');
    const { links } = await res.json();
    const stats = Object.fromEntries(links.map((s) => [s.id, s]));
    $('status').textContent = `Updated ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(Date.now())}`;
    render(stats);
  } catch (e) {
    $('status').textContent = e.message === 'off' ? 'Tracking is not switched on for this site yet.' : 'Could not reach the server.';
    render(null);
  }
}

render(null);
refresh();
setInterval(refresh, 60000);
