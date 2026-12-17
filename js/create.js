import { TEMPLATES, TEMPLATE_BY_ID, fill, encodeCard } from './templates.js';
import { saveMyLink } from './links.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const params = new URLSearchParams(location.search);
const tpl = TEMPLATE_BY_ID[params.get('t')] || TEMPLATES[0];
const state = { edited: false, made: null };

$('tpl-name').textContent = tpl.name;
$('tpl-blurb').textContent = tpl.blurb;
$('tpl-video').poster = `/assets/previews/${tpl.id}.jpg`;
$('tpl-video').src = `/assets/previews/${tpl.id}.mp4`;
form.mode.value = tpl.mode;
document.title = `Make your letter: ${tpl.name}`;

const names = () => ({ to: $('to').value.trim() || 'you', from: $('from').value.trim() || 'me' });

function cardData() {
  const n = names();
  const data = { t: tpl.id, m: form.mode.value, to: n.to, fr: n.from, tg: form.tg.value, fg: form.fg.value };
  const msg = $('message').value.trim();
  if (msg && msg !== fill(tpl.message, n)) data.msg = msg; // keep links short when unchanged
  return data;
}

const hashLink = () => `${location.origin}/play#${encodeCard(cardData())}`;

function setMessageFromTemplate() {
  $('message').value = fill(tpl.message, names());
  state.edited = false;
}

// any change after a link was made means the next link will be a new one
function changed() {
  $('count').textContent = $('message').value.length;
  if (state.made) {
    state.made = null;
    $('result').hidden = true;
    $('create').textContent = 'Create link';
  }
}

form.addEventListener('change', changed);
for (const id of ['to', 'from']) {
  $(id).addEventListener('input', () => { if (!state.edited) setMessageFromTemplate(); changed(); });
}
$('message').addEventListener('input', () => { state.edited = true; changed(); });

$('preview').addEventListener('click', () => window.open(hashLink(), '_blank', 'noopener'));

$('create').addEventListener('click', async () => {
  if (!$('to').value.trim() || !$('from').value.trim()) {
    showError('Add both names first.');
    ($('to').value.trim() ? $('from') : $('to')).focus();
    return;
  }
  showError('');
  const btn = $('create');
  btn.disabled = true;
  btn.textContent = 'Creating...';
  const data = cardData();
  let url, note;
  try {
    const res = await fetch('/api/links', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ card: data }),
    });
    if (res.status === 503) throw Object.assign(new Error('off'), { off: true });
    if (!res.ok) throw new Error('server');
    const { id, key } = await res.json();
    url = `${location.origin}/l/${id}`;
    saveMyLink({ id, key, to: data.to, t: data.t, m: data.m, created: Date.now() });
    note = 'Saved in My links on this browser, where you can see when it is opened.';
  } catch (e) {
    // no link store yet (or offline): the long link still works, it just is not tracked
    url = hashLink();
    note = e.off
      ? 'Tracking is not switched on for this site yet, so this is a full link and opens are not counted.'
      : 'Could not reach the server, so this is a full link and opens are not counted.';
  }
  state.made = url;
  btn.disabled = false;
  btn.textContent = 'Link ready';
  $('link').value = url;
  $('open').href = url;
  $('whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`${data.to}, open this somewhere quiet: ${url}`)}`;
  $('result-note').textContent = note;
  $('result').hidden = false;
  $('result').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

function showError(text) {
  $('error').textContent = text;
  $('error').hidden = !text;
}

$('copy').addEventListener('click', async () => {
  const btn = $('copy');
  try {
    await navigator.clipboard.writeText($('link').value);
  } catch {
    $('link').select();
    document.execCommand('copy');
  }
  btn.textContent = 'Copied';
  setTimeout(() => { btn.textContent = 'Copy link'; }, 1600);
});
if (navigator.share) {
  $('share').hidden = false;
  $('share').addEventListener('click', () => {
    navigator.share({ title: 'Something for you', text: `${names().to}, open this somewhere quiet.`, url: $('link').value }).catch(() => {});
  });
}

setMessageFromTemplate();
changed();
