// Home page: every template with its preview clip. A clip plays while its card is on screen.
import { TEMPLATES } from './templates.js';

const grid = document.getElementById('gallery');
const tabs = [...document.querySelectorAll('.tabs button')];
const ENDING = { couple: 'ends on a ring', friend: 'ends on a letter' };

const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const v = e.target;
    if (e.isIntersecting) v.play().catch(() => {});
    else v.pause();
  }
}, { threshold: 0.35 });

for (const t of TEMPLATES) {
  const a = document.createElement('a');
  a.className = 'card';
  a.href = `/create?t=${t.id}`;
  a.dataset.mode = t.mode;
  a.innerHTML = `
    <div class="clip"><video muted loop playsinline preload="none"></video><span class="use">Use this</span></div>
    <div class="meta"><strong></strong><small></small><span class="tag"></span></div>`;
  const v = a.querySelector('video');
  v.poster = `/assets/previews/${t.id}.jpg`;
  v.src = `/assets/previews/${t.id}.mp4`;
  a.querySelector('strong').textContent = t.name;
  a.querySelector('small').textContent = t.blurb;
  a.querySelector('.tag').textContent = ENDING[t.mode];
  grid.appendChild(a);
  io.observe(v);
}

function show(mode) {
  tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === mode)));
  for (const c of grid.children) c.hidden = mode !== 'all' && c.dataset.mode !== mode;
}
tabs.forEach((b) => b.addEventListener('click', () => show(b.dataset.mode)));
