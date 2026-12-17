// Templates set the words, the palette and the default ending for a link.
// {to} and {from} are replaced with the names the sender types in.

export const PALETTES = {
  sunset: {
    sky: ['#2b1d3f', '#6b3a5e', '#c4606a', '#f19a6b', '#ffd7a0'],
    sun: '#ffe2b0', hills: ['#5b4566', '#3a2f48'], water: '#3b3156',
    night: { top: '#07070f', mid: '#1a1230', horizon: '#5a2d4a', fog: '#2a1733' },
  },
  dusk: {
    sky: ['#141a3a', '#33306a', '#7a4f8f', '#d27aa0', '#ffc2b8'],
    sun: '#ffd9d0', hills: ['#4a3f6e', '#2a2548'], water: '#2d2b52',
    night: { top: '#04050d', mid: '#111433', horizon: '#3c2a5c', fog: '#1d1a3a' },
  },
  golden: {
    sky: ['#3a2a3c', '#8a5a4a', '#e09a52', '#ffcf73', '#fff0c4'],
    sun: '#fff3d0', hills: ['#6e5546', '#45362f'], water: '#4a3b3e',
    night: { top: '#08070a', mid: '#1f1622', horizon: '#5c3a2c', fog: '#2b1d1e' },
  },
  moon: {
    sky: ['#05081a', '#0d1838', '#1f3563', '#4a6a96', '#a9bfd8'],
    sun: '#f4f1ff', hills: ['#22304e', '#141d33'], water: '#14203a',
    night: { top: '#020309', mid: '#0a1226', horizon: '#1f3054', fog: '#0f1830' },
  },
};

export const ROSES = {
  red: { petal: '#b3122e', edge: '#ff4d6a', base: '#4a0612', glow: '#ff2d55' },
  pink: { petal: '#e0607e', edge: '#ffc1cf', base: '#6e1d33', glow: '#ff7aa0' },
  peach: { petal: '#f2a07a', edge: '#ffe3cc', base: '#7a3a22', glow: '#ffb38a' },
  yellow: { petal: '#f2c230', edge: '#fff1a8', base: '#7a5a08', glow: '#ffd45c' },
  white: { petal: '#efe6ea', edge: '#ffffff', base: '#7d6a74', glow: '#ffe6f0' },
};

export const TEMPLATES = [
  {
    id: 'forever', name: 'Forever Yours', mode: 'couple', palette: 'sunset', rose: 'red',
    blurb: 'A proposal. Ends on the ring.',
    title: 'For {to}', subtitle: 'every swing of this evening is ours',
    button: 'a little glimpse of what comes next',
    message: '{to},\n\nOf all the evenings I have lived, the ones beside you are the only ones I keep replaying. I do not want to spend another sunset wondering if you know.\n\nSo here it is, plainly: I love you. Will you stay on this swing with me, for always?',
  },
  {
    id: 'anniversary', name: 'Our Anniversary', mode: 'couple', palette: 'golden', rose: 'pink',
    blurb: 'Another year together.',
    title: 'Happy anniversary, {to}', subtitle: 'one more year on the same swing',
    button: 'see what I made for us',
    message: '{to},\n\nAnother year, and I would still pick you on every single day of it. Thank you for the quiet mornings, the loud laughs and every ordinary moment you made feel like a gift.\n\nHere is to all the years still coming.',
  },
  {
    id: 'valentine', name: 'Be My Valentine', mode: 'couple', palette: 'dusk', rose: 'red',
    blurb: 'Soft dusk, red rose.',
    title: '{to}', subtitle: 'I saved this evening for you',
    button: 'open your surprise',
    message: '{to},\n\nRoses are lovely, but none of them bloom the way my day does when you walk in.\n\nWill you be my valentine?',
  },
  {
    id: 'moonlight', name: 'Thinking of You', mode: 'couple', palette: 'moon', rose: 'white',
    blurb: 'Moonlit, for when you are apart.',
    title: 'Hey {to}', subtitle: 'the same moon is over both of us',
    button: 'a glimpse of what I wanted to say',
    message: '{to},\n\nWherever you are tonight, look up for a second. I am looking at the same moon and thinking about you.\n\nCounting the days until the distance is only a story we tell.',
  },
  {
    id: 'bestfriend', name: 'Best Friend', mode: 'friend', palette: 'golden', rose: 'yellow',
    blurb: 'A letter for your person.',
    title: 'For {to}', subtitle: 'my favourite person to waste time with',
    button: 'there is a letter for you',
    message: '{to},\n\nThank you for every late call, every bad joke, and for always being on my side even when I was wrong.\n\nLife is better with you in it. Never change.',
  },
  {
    id: 'birthday', name: 'Happy Birthday', mode: 'friend', palette: 'sunset', rose: 'peach',
    blurb: 'Birthday wishes in a letter.',
    title: 'Happy birthday, {to}', subtitle: 'today the whole sky dressed up for you',
    button: 'open your birthday surprise',
    message: 'Happy birthday, {to}!\n\nI hope this year is gentle with you and generous too. May you laugh too loud, sleep in often and get every single thing you have been quietly wishing for.\n\nSo glad you were born.',
  },
  {
    id: 'thankyou', name: 'Thank You', mode: 'friend', palette: 'dusk', rose: 'pink',
    blurb: 'Say thanks properly.',
    title: 'Dear {to}', subtitle: 'some things deserve more than a text',
    button: 'read what I wanted to say',
    message: 'Dear {to},\n\nI do not say it enough, so I am saying it here: thank you. For your time, your patience and the kindness you never made a big deal of.\n\nIt meant more than you know.',
  },
  {
    id: 'sorry', name: 'I Am Sorry', mode: 'friend', palette: 'moon', rose: 'white',
    blurb: 'An honest apology.',
    title: '{to}', subtitle: 'I owe you more than a message',
    button: 'please read this',
    message: '{to},\n\nI am sorry. I was wrong, and I hurt someone I care about. No excuses.\n\nI miss us, and I would like the chance to make it right, whenever you are ready.',
  },
];

export const TEMPLATE_BY_ID = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

export function fill(text, data) {
  return String(text || '')
    .replaceAll('{to}', data.to || 'you')
    .replaceAll('{from}', data.from || 'me');
}

// The whole card lives in the link's #hash, so nothing is stored anywhere and the
// words never reach a server (browsers do not send the #hash part).
// It is compressed and scrambled so names and message are not readable in the link.
// This hides them from a glance, it is not encryption: the page itself can read it back.

const SEED = 0x6c6f7665; // "love"
function keystream(salt, n) {
  let x = (SEED ^ (salt * 0x9e3779b1)) >>> 0 || 1;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    out[i] = x & 255;
  }
  return out;
}

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

const toB64url = (bytes) => {
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
const fromB64url = (text) => {
  const s = text.replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(s + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
};

// card object -> short unreadable text for the #hash
export async function encodeCard(card) {
  let body = new TextEncoder().encode(JSON.stringify(card));
  let flags = 0;
  if (typeof CompressionStream === 'function') {
    body = await pipe(body, new CompressionStream('deflate-raw'));
    flags = 1;
  }
  const salt = crypto.getRandomValues(new Uint8Array(1))[0];
  const plain = new Uint8Array(body.length + 1);
  plain[0] = flags;
  plain.set(body, 1);
  const ks = keystream(salt, plain.length);
  const out = new Uint8Array(plain.length + 1);
  out[0] = salt;
  for (let i = 0; i < plain.length; i++) out[i + 1] = plain[i] ^ ks[i];
  return 'x' + toB64url(out);
}

export async function decodeCard(hash) {
  try {
    const text = hash.replace(/^#/, '');
    if (!text) return null;
    if (text[0] !== 'x') return JSON.parse(new TextDecoder().decode(fromB64url(text))); // older plain links
    const data = fromB64url(text.slice(1));
    const ks = keystream(data[0], data.length - 1);
    const plain = data.slice(1).map((b, i) => b ^ ks[i]);
    let body = plain.slice(1);
    if (plain[0] & 1) body = await pipe(body, new DecompressionStream('deflate-raw'));
    return JSON.parse(new TextDecoder().decode(body));
  } catch {
    return null;
  }
}

export function resolveCard(raw) {
  const r = raw || {};
  const tpl = TEMPLATE_BY_ID[r.t] || TEMPLATES[0];
  const card = {
    template: tpl,
    mode: r.m === 'friend' || r.m === 'couple' ? r.m : tpl.mode,
    to: (r.to || 'my love').slice(0, 40),
    from: (r.fr || 'me').slice(0, 40),
    toGender: r.tg === 'm' ? 'm' : r.tg === 'f' ? 'f' : (tpl.mode === 'couple' ? 'f' : 'f'),
    fromGender: r.fg === 'f' ? 'f' : r.fg === 'm' ? 'm' : 'm',
    palette: PALETTES[r.p] ? r.p : tpl.palette,
    rose: ROSES[r.r] ? r.r : tpl.rose,
  };
  card.message = (r.msg ? String(r.msg) : fill(tpl.message, card)).slice(0, 1200);
  card.title = fill(tpl.title, card);
  card.subtitle = fill(tpl.subtitle, card);
  card.button = fill(tpl.button, card);
  return card;
}
