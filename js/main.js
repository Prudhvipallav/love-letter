// Director: runs the story in order and keeps every step on one clock.
//   home (waits for the tap) -> home closes into a circle -> lotus opens in a
//   circle -> 3D lake, rose, heart -> ring or letter -> the message.
// Every scene is drawn as a picture + material map, then written out in code
// characters by the glyph pass.
import * as THREE from 'three';
import { clock, ease, span, clamp, TAU } from './util.js';
import { decodeCard, resolveCard } from './templates.js';
import { Home, DRONE } from './home.js';
import { Lotus, LOTUS_DURATION } from './lotus.js';
import { GlyphPass } from './glyphs.js';

const card = resolveCard(decodeCard(location.hash));
const $ = (id) => document.getElementById(id);

// story beats, in seconds after the tap
const CLOSE_END = 1.25;
const LOTUS_START = 1.45;
const LOTUS_OPEN = 1.3;
const WORLD_START = LOTUS_START + LOTUS_DURATION - 0.35;

document.title = card.mode === 'couple' ? `For ${card.to}` : `A letter for ${card.to}`;
$('title').textContent = card.title;
$('subtitle').textContent = card.subtitle;
$('glimpse-label').textContent = card.button;

const homeEl = $('home');
const flash = $('flash');
const button = $('glimpse');
const hud = $('hud');

const renderer = new THREE.WebGLRenderer({ canvas: $('stage'), antialias: false, powerPreference: 'high-performance' });
const glyphs = new GlyphPass(renderer);
const home = new Home(card);
const lotus = new Lotus(card);

function canvasSource(src) {
  const color = new THREE.CanvasTexture(src.canvas);
  color.colorSpace = THREE.NoColorSpace;
  color.generateMipmaps = false;
  color.minFilter = THREE.LinearFilter;
  const id = new THREE.CanvasTexture(src.idCanvas);
  id.colorSpace = THREE.NoColorSpace;
  id.generateMipmaps = false;
  id.minFilter = id.magFilter = THREE.NearestFilter;
  return { color, id, refresh() { color.needsUpdate = true; id.needsUpdate = true; } };
}
let homeTex = null, lotusTex = null;

let world = null;
let worldFailed = false;
let worldDuration = 30;
let tapAt = null;
let messageShown = false;
let homeStart = 0;
let dpr = 1;

function resize() {
  const W = innerWidth, H = innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  glyphs.setSize(W, H, dpr);
  const scale = (glyphs.cols * 3) / W; // three samples per character
  home.resize(W, H, scale);
  lotus.resize(W, H, scale);
  homeTex?.color.dispose(); homeTex?.id.dispose(); lotusTex?.color.dispose(); lotusTex?.id.dispose();
  homeTex = canvasSource(home);
  lotusTex = canvasSource(lotus);
  if (world) world.resize(W, H, scale);
}
resize();
window.addEventListener('resize', resize);

// load the 3D part in the background while the home scene plays
const worldReady = (async () => {
  try {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
    await Promise.all([
      document.fonts.load('48px "Great Vibes"'),
      document.fonts.load('italic 32px "Cormorant Garamond"'),
      document.fonts.load('bold 16px "JetBrains Mono"'),
    ]).catch(() => {});
    resize(); // rebuild the glyph atlas with the web font
    const mod = await import('./world.js');
    world = new mod.World(renderer, card);
    world.resize(innerWidth, innerHeight, (glyphs.cols * 3) / innerWidth);
    worldDuration = mod.worldDuration(card.mode);
    world.render(0); // compile shaders now, not mid-story
    world.readyAt = clock.now;
  } catch (err) {
    console.warn('3D scene unavailable, skipping to the message', err);
    worldFailed = true;
  }
})();

function start() {
  homeStart = clock.tick();
  requestAnimationFrame(() => homeEl.classList.add('on'));
  setTimeout(() => { if (tapAt === null) button.classList.add('show'); }, (DRONE + 2.2) * 1000);
}

button.addEventListener('click', () => {
  if (tapAt !== null) return;
  tapAt = clock.now;
  button.classList.add('gone');
  homeEl.classList.add('leaving');
  $('maker-link').classList.add('hide');
});
$('again').addEventListener('click', () => location.reload());

function showMessage() {
  if (messageShown) return;
  messageShown = true;
  hud.classList.add('hide');
  const msg = $('message');
  msg.classList.add(card.mode);
  $('eyebrow').textContent = card.mode === 'couple' ? `// for ${card.to}, with all my heart` : `// a letter for ${card.to}`;
  const body = $('message-body');
  body.textContent = '';
  card.message.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean).forEach((para) => {
    const p = document.createElement('p');
    p.textContent = para;
    body.appendChild(p);
  });
  $('signature').textContent = card.mode === 'couple' ? `forever, ${card.from}` : `love, ${card.from}`;
  msg.hidden = false;
  requestAnimationFrame(() => msg.classList.add('on'));
  const parts = [...body.children, $('signature')];
  parts.forEach((p, i) => setTimeout(() => p.classList.add('in'), 900 + i * 1300));
  setTimeout(() => document.querySelector('.after').classList.add('in'), 900 + parts.length * 1300 + 600);
}

const pad = (n, w = 2) => String(Math.round(n)).padStart(w, '0');
function setHud(line) { if (hud.dataset.line !== line) { hud.dataset.line = line; $('hud-stat').textContent = line; } }

const FULL = (W, H) => [W / 2, H / 2, Math.hypot(W, H)];

// draw whatever the clock says should be on screen
function frame() {
  const now = clock.tick();
  const W = innerWidth, H = innerHeight;
  const diag = Math.hypot(W, H);

  if (tapAt === null) {
    const ht = now - homeStart;
    home.draw(ht);
    homeTex.refresh();
    glyphs.render({ ...homeTex, circle: FULL(W, H) }, null, dpr, clamp(ht / 1.8));
    const th = home.swingState(ht).th;
    setHud(`swing ${th >= 0 ? '+' : '-'}${Math.abs(th * 57.2958).toFixed(2).padStart(5, '0')}°   bouquets ${ht > DRONE + 1.6 ? 2 : ht > DRONE + 1.3 ? 1 : 0}`);
    return;
  }
  const s = now - tapAt;
  const b = button.getBoundingClientRect();
  const bx = b.left + b.width / 2, by = b.top + b.height / 2;

  // 1-2. home closes into a circle around the button, then the lotus opens in a circle
  const ls = s - LOTUS_START;
  if (ls < LOTUS_DURATION + 0.4 && s < WORLD_START + 0.05) {
    let a = null, bsrc = null;
    if (s < CLOSE_END + 0.05) {
      home.draw(now - homeStart);
      homeTex.refresh();
      const k = ease.inOutCubic(span(s, 0, CLOSE_END));
      a = { ...homeTex, circle: [bx, by, diag * (1 - k)] };
    }
    if (ls > 0) {
      lotus.draw(ls);
      lotusTex.refresh();
      const k = ease.outCubic(span(ls, 0, LOTUS_OPEN));
      bsrc = { ...lotusTex, circle: [W / 2, H * 0.56, diag * 0.62 * k] };
      setHud(`lotus bloom ${pad(100 * span(ls, 0.35, 4.7), 3)}%`);
    }
    if (!a) { a = bsrc; bsrc = null; }
    if (a) glyphs.render(a, bsrc, dpr);
    else glyphs.render({ ...homeTex, circle: [0, 0, -1] }, null, dpr);
    // the lotus ends in a soft white light
    flash.style.background = '#fff0f5';
    flash.style.opacity = ls > 0 ? ease.inCubic(span(ls, 5.0, LOTUS_DURATION - 0.35)) : 0;
    return;
  }

  // 3. the 3D story
  const ws = s - WORLD_START;
  if (!world && !worldFailed) {
    flash.style.opacity = 1; // still loading: hold on the light
    return;
  }
  if (worldFailed) {
    flash.style.opacity = 1 - span(ws, 0.5, 1.5);
    showMessage();
    return;
  }
  if (world.startedAt === undefined) {
    // ready in time: keep the planned beat; loaded late: start from now
    world.startedAt = tapAt === null || world.readyAt <= tapAt + WORLD_START ? tapAt + WORLD_START : now;
  }
  const wt = now - world.startedAt;
  const end = wt > worldDuration;
  const out = world.render(Math.min(wt, worldDuration));
  glyphs.render({ color: out.color, id: out.id, circle: FULL(W, H) }, null, dpr);
  const enterFade = 1 - ease.outCubic(span(wt, 0, 1.6));
  flash.style.background = out.flash > 0 ? (card.mode === 'couple' ? '#fff8f2' : '#f8efe2') : '#fff0f5';
  flash.style.opacity = clamp(Math.max(enterFade, out.flash));
  setHud(world.hudLine ? world.hudLine(wt) : '');
  if (end) {
    showMessage();
    flash.style.opacity = 1 - span(wt - worldDuration, 0, 1.2);
  }
}

function loop() {
  if (!clock.manual) frame();
  requestAnimationFrame(loop);
}

$('hud-name').textContent = `for ${card.to.toLowerCase()}`;

// hooks for recording previews frame by frame
window.__love = {
  card, clock, ready: worldReady, home, lotus, glyphs, get world() { return world; },
  tap() { button.click(); },
  step(seconds) { clock.set(seconds); frame(); },
  get worldDuration() { return worldDuration; },
  timeline: { CLOSE_END, LOTUS_START, WORLD_START },
};

start();
loop();
