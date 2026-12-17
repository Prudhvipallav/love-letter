import { TEMPLATES, TEMPLATE_BY_ID, PALETTES, ROSES, fill, encodeCard } from './templates.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const state = { t: TEMPLATES[0].id, edited: false };

function mode() { return form.mode.value; }
function names() { return { to: $('to').value.trim() || 'you', from: $('from').value.trim() || 'me' }; }

function renderTemplates() {
  const wrap = $('templates');
  wrap.textContent = '';
  const m = mode();
  const list = [...TEMPLATES].sort((a, b) => (a.mode === m ? 0 : 1) - (b.mode === m ? 0 : 1));
  for (const t of list) {
    const pal = PALETTES[t.palette];
    const rose = ROSES[t.rose];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tpl' + (t.id === state.t ? ' on' : '') + (t.mode !== m ? ' other' : '');
    b.setAttribute('aria-pressed', t.id === state.t);
    b.style.setProperty('--sky', `linear-gradient(180deg, ${pal.sky.join(',')})`);
    b.style.setProperty('--rose', rose.petal);
    b.innerHTML = '<span class="swatch"><i></i></span><strong></strong><small></small>';
    b.querySelector('strong').textContent = t.name;
    b.querySelector('small').textContent = t.blurb;
    b.addEventListener('click', () => {
      state.t = t.id;
      if (!state.edited) setMessageFromTemplate();
      renderTemplates();
      update();
    });
    wrap.appendChild(b);
  }
}

function setMessageFromTemplate() {
  $('message').value = fill(TEMPLATE_BY_ID[state.t].message, names());
  state.edited = false;
}

function link() {
  const n = names();
  const tpl = TEMPLATE_BY_ID[state.t];
  const data = { t: state.t, m: mode(), to: n.to, fr: n.from, tg: form.tg.value, fg: form.fg.value };
  const msg = $('message').value.trim();
  if (msg && msg !== fill(tpl.message, n)) data.msg = msg; // keep links short when unchanged
  const base = new URL('index.html', location.href);
  base.hash = encodeCard(data);
  return base.toString();
}

function update() {
  $('count').textContent = $('message').value.length;
  $('link').value = link();
}

form.addEventListener('change', (e) => {
  if (e.target.name === 'mode') {
    const first = TEMPLATES.find((t) => t.mode === mode());
    if (TEMPLATE_BY_ID[state.t].mode !== mode() && first) {
      state.t = first.id;
      if (!state.edited) setMessageFromTemplate();
    }
    renderTemplates();
  }
  update();
});
for (const id of ['to', 'from']) {
  $(id).addEventListener('input', () => { if (!state.edited) setMessageFromTemplate(); update(); });
}
$('message').addEventListener('input', () => { state.edited = true; update(); });

$('preview').addEventListener('click', () => window.open(link(), '_blank', 'noopener'));
$('copy').addEventListener('click', async () => {
  const btn = $('copy');
  try {
    await navigator.clipboard.writeText(link());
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
    navigator.share({ title: 'Something for you', text: `${names().to}, open this somewhere quiet.`, url: link() }).catch(() => {});
  });
}

renderTemplates();
setMessageFromTemplate();
update();
