// Home scene: a willow on the lakeshore at sunset, two people on one swing
// seen from behind, looking at the sun. Bouquets fly in from both sides.
// Plain canvas 2D, everything procedural.
import { TAU, clamp, lerp, smooth, span, ease, rng, mixHex, rgba } from './util.js';
import { PALETTES, ROSES } from './templates.js';
import { MAT, idContext } from './glyphs.js';

const SWING_PERIOD = 3.8; // seconds for one full back-and-forth
const SWING_AMP = 0.30; // radians
const BG_PAD = 0.6; // the baked sky and lake reach past the screen, for the drone shot
export const DRONE = 6.5; // seconds of the opening drone shot

export class Home {
  constructor(card) {
    this.canvas = document.createElement('canvas');
    this.idCanvas = document.createElement('canvas');
    this.gC = idContext(this.canvas.getContext('2d'), false);
    this.gI = idContext(this.idCanvas.getContext('2d', { willReadFrequently: false }), true);
    this.card = card;
    this.pal = PALETTES[card.palette];
    this.rose = ROSES[card.rose];
    this.pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    this.petals = [];
    this.landed = [false, false];
    window.addEventListener('pointermove', (e) => {
      this.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      this.pointer.y = (e.clientY / innerHeight) * 2 - 1;
    });
  }

  // scale: backing pixels per css pixel (small: the glyph grid only needs ~2 samples per cell)
  resize(W, H, scale) {
    const dpr = scale;
    for (const c of [this.canvas, this.idCanvas]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    this.dpr = dpr;
    this.W = W; this.H = H;
    this.u = Math.min(W / 100, H / 118);
    this.hy = H * (W > H ? 0.6 : 0.6);
    this.cx = W / 2;
    this.build();
  }

  // ---------- one-time construction ----------
  build() {
    const { W, H, u, hy, cx, pal } = this;
    const r = rng(7);
    this.sun = { x: cx + 6 * u, y: hy - 2.2 * u, r: 7 * u };

    // sky + sun glow + hills + water base, baked once
    this.bg = this.layer((g) => {
      const sky = g.createLinearGradient(0, 0, 0, hy);
      pal.sky.forEach((c, i) => sky.addColorStop(i / (pal.sky.length - 1), c));
      const X0 = -BG_PAD * W, X1 = W * (1 + BG_PAD), Y0 = -BG_PAD * H, Y1 = H * (1 + BG_PAD);
      g.mat = MAT.SKY; g.fillStyle = sky; g.fillRect(X0, Y0, X1 - X0, hy + 1 - Y0);
      const glow = g.createRadialGradient(this.sun.x, this.sun.y, 0, this.sun.x, this.sun.y, 60 * u);
      glow.addColorStop(0, rgba(pal.sun, 0.9));
      glow.addColorStop(0.12, rgba(pal.sun, 0.45));
      glow.addColorStop(0.45, rgba(pal.sky[3], 0.18));
      glow.addColorStop(1, rgba(pal.sky[3], 0));
      g.fillStyle = glow; g.fillRect(X0, Y0, X1 - X0, hy - Y0);
      g.save(); g.beginPath(); g.rect(X0, Y0, X1 - X0, hy - Y0); g.clip();
      g.mat = MAT.GLINT; g.fillStyle = pal.sun; g.beginPath(); g.arc(this.sun.x, this.sun.y, this.sun.r, 0, TAU); g.fill();
      g.restore();
      // hills
      pal.hills.forEach((col, k) => {
        g.mat = MAT.HILL; g.fillStyle = col; g.beginPath(); g.moveTo(X0, hy);
        const base = k ? 2.2 * u : 4.5 * u;
        for (let x = X0; x <= X1; x += 4) {
          const n = Math.sin(x / (13 * u) + k * 2) * 0.6 + Math.sin(x / (5.3 * u) + k) * 0.25 + Math.sin(x / (2.1 * u)) * 0.08;
          const bowl = smooth(0, 1, Math.abs(x - this.sun.x) / (40 * u));
          g.lineTo(x, hy - base * (0.4 + 0.6 * bowl) * (0.7 + 0.5 * n));
        }
        g.lineTo(X1, hy); g.fill();
      });
      // water
      const wat = g.createLinearGradient(0, hy, 0, Y1);
      wat.addColorStop(0, mixHex(pal.sky[3], pal.water, 0.35));
      wat.addColorStop(0.25, mixHex(pal.sky[2], pal.water, 0.6));
      wat.addColorStop(1, mixHex(pal.water, '#000000', 0.55));
      g.mat = MAT.WATER; g.fillStyle = wat; g.fillRect(X0, hy, X1 - X0, Y1 - hy);
      const ref = g.createRadialGradient(this.sun.x, hy, 0, this.sun.x, hy, 45 * u);
      ref.addColorStop(0, rgba(pal.sun, 0.55)); ref.addColorStop(1, rgba(pal.sun, 0));
      g.save(); g.scale(1, 0.35); g.translate(0, hy / 0.35 - hy);
      g.fillStyle = ref; g.fillRect(0, hy - 45 * u, W, 90 * u); g.restore();
    }, BG_PAD);

    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: r() * W, y: hy * (0.12 + 0.55 * r()), w: (18 + 30 * r()) * u, h: (1.2 + 2.2 * r()) * u,
      v: (0.15 + 0.35 * r()) * u, a: 0.25 + 0.3 * r(),
    }));

    // water glitter
    this.glints = Array.from({ length: 160 }, () => {
      const d = r() ** 1.6;
      return { d, x: (r() - 0.5) * (2 + 28 * d) * u, w: (0.5 + 2.6 * d) * u * (0.4 + r()), p: r() * TAU, s: 1 + 3 * r() };
    });
    this.ripples = Array.from({ length: 70 }, () => ({ x: r() * W, d: r(), w: (3 + 12 * r()) * u, p: r() * TAU }));

    // tree geometry, in pixels
    const tx = cx - 34 * u;
    const base = { x: tx, y: hy + 17 * u };
    this.shoreY = hy + 6 * u;
    this.island = { c: cx - 26 * u, w: 52 * u };
    this.trunk = [base, { x: tx - 7 * u, y: hy - 8 * u }, { x: tx + 6 * u, y: hy - 26 * u }, { x: tx + 1 * u, y: hy - 48 * u }];
    this.limbStart = { x: tx + 2 * u, y: hy - 40 * u };
    this.limb = [this.limbStart, { x: tx + 20 * u, y: hy - 52 * u }, { x: cx + 6 * u, y: hy - 45 * u }, { x: cx + 32 * u, y: hy - 47 * u }];
    this.pivots = [this.onLimb(0.52), this.onLimb(0.68)];
    const otherLimbs = [
      [{ x: tx + 1 * u, y: hy - 46 * u }, { x: tx - 6 * u, y: hy - 62 * u }, { x: tx - 20 * u, y: hy - 66 * u }, { x: tx - 34 * u, y: hy - 60 * u }],
      [{ x: tx + 1 * u, y: hy - 47 * u }, { x: tx + 4 * u, y: hy - 64 * u }, { x: tx + 14 * u, y: hy - 70 * u }, { x: tx + 26 * u, y: hy - 66 * u }],
      [{ x: tx + 1 * u, y: hy - 44 * u }, { x: tx - 12 * u, y: hy - 52 * u }, { x: tx - 22 * u, y: hy - 50 * u }, { x: tx - 30 * u, y: hy - 44 * u }],
      [{ x: tx + 2 * u, y: hy - 50 * u }, { x: tx + 10 * u, y: hy - 72 * u }, { x: tx - 4 * u, y: hy - 78 * u }, { x: tx - 12 * u, y: hy - 76 * u }],
    ];
    this.limbs = [this.limb, ...otherLimbs];

    const swingL = this.pivots[0].x - 6 * u, swingR = this.pivots[1].x + 6 * u;
    this.strands = [];
    this.clumps = [];
    for (const [li, L] of this.limbs.entries()) {
      const count = li === 0 ? 130 : 70;
      for (let i = 0; i < count; i++) {
        const t = 0.25 + 0.75 * r();
        const a = bez(L, t);
        const ax = a.x + (r() - 0.5) * 6 * u, ay = a.y + (r() - 0.6) * 5 * u;
        let len = (14 + 34 * r()) * u;
        const overSwing = ax > swingL && ax < swingR;
        if (overSwing) len = (3 + 7 * r()) * u; // keep the couple visible
        else if (ax > swingR) len = (8 + 26 * r()) * u;
        else len = Math.min(len, Math.max(8 * u, hy + 12 * u - ay)) * (0.7 + 0.5 * r());
        this.strands.push({
          x: ax, y: ay, len, front: !overSwing && r() < 0.32 && ax < swingL,
          ph: r() * TAU, w: (0.25 + 0.3 * r()) * u, shade: r(), curl: (r() - 0.5) * 3 * u,
        });
      }
      for (let i = 0; i < 9; i++) {
        const a = bez(L, 0.3 + 0.7 * r());
        this.clumps.push({ x: a.x + (r() - 0.5) * 8 * u, y: a.y - r() * 4 * u, r: (3 + 5 * r()) * u, ph: r() * TAU });
      }
    }

    // grass
    this.blades = Array.from({ length: Math.round(W / u * 2.8) }, () => {
      const x = this.island.c + (r() * 2 - 1) * this.island.w * 0.97;
      const [yb, yf] = this.islandEdges(x);
      const y = yb + r() ** 0.8 * (yf - yb);
      return { x, y, h: (2 + 5 * r()) * u * (0.6 + (y - hy) / (H - hy)), lean: (r() - 0.5) * 2, ph: r() * TAU, c: r() };
    }).sort((a, b) => a.y - b.y);
    this.flowers = Array.from({ length: 26 }, () => {
      const x = this.island.c + (r() * 2 - 1) * this.island.w * 0.9;
      const [yb, yf] = this.islandEdges(x);
      return { x, y: yb + 2 * this.u + r() * (yf - yb - 2 * this.u), r: (0.4 + 0.5 * r()) * u, ph: r() * TAU, c: r() < 0.5 };
    });
    this.motes = Array.from({ length: 34 }, () => ({ x: r() * W, y: hy - r() * 60 * u, s: 0.3 + r(), ph: r() * TAU, v: 0.4 + r() }));

    this.bouquets = [this.makeBouquet(11, this.rose), this.makeBouquet(23, ROSES.white, this.rose)];
    this.vignette = this.layer((g) => {
      if (g.idMode) return;
      const v = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.8);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,4,12,0.7)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);
    });
    this.figureCanvas = document.createElement('canvas');
    this.figureId = document.createElement('canvas');
  }

  layer(draw, pad = 0) {
    const out = {};
    for (const id of [false, true]) {
      const c = document.createElement('canvas');
      c.width = Math.round(this.canvas.width * (1 + 2 * pad)); c.height = Math.round(this.canvas.height * (1 + 2 * pad));
      const g = idContext(c.getContext('2d'), id);
      g.scale(this.dpr, this.dpr);
      g.translate(pad * this.W, pad * this.H);
      g.mat = MAT.SKY;
      draw(g);
      out[id ? 'i' : 'c'] = c;
    }
    return out;
  }

  onLimb(t) { return bez(this.limb, t); }

  // back (far) and front (near) edges of the island at x
  islandEdges(x) {
    const { u } = this;
    const q = Math.max(0, 1 - ((x - this.island.c) / this.island.w) ** 2);
    const wob = Math.sin(x / (7 * u)) * 0.8 * u + Math.sin(x / (2.9 * u)) * 0.3 * u;
    return [this.shoreY - 4 * u * Math.sqrt(q) + wob * 0.5, this.shoreY + 1 * u + 15 * u * Math.sqrt(q) + wob];
  }

  shoreAt(x) {
    const { u, cx } = this;
    return this.shoreY + Math.sin(x / (9 * u)) * 1.2 * u + Math.sin(x / (3.7 * u)) * 0.5 * u + Math.max(0, (x - cx - 30 * u)) * 0.12;
  }

  makeBouquet(seed, main, accent = null) {
    const s = 46 * this.u;
    return { canvas: this.bouquetPass(seed, main, accent, false), id: this.bouquetPass(seed, main, accent, true), size: s };
  }

  bouquetPass(seed, main, accent, idMode) {
    const u = this.u;
    const s = 46 * u;
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(s * this.dpr);
    const g = idContext(c.getContext('2d'), idMode);
    g.scale(this.dpr, this.dpr);
    g.translate(s / 2, s * 0.42);
    const r = rng(seed);
    const k = u;
    // back leaves
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.6;
      g.mat = MAT.LEAF; g.save(); g.rotate(a + Math.PI / 2); g.fillStyle = mixHex('#1f4a2a', '#5f8f3e', r());
      g.beginPath(); g.ellipse(0, -11 * k, 2.2 * k, 6 * k, 0, 0, TAU); g.fill(); g.restore();
    }
    // wrap (back)
    g.mat = MAT.PAPER; g.fillStyle = '#c49a72';
    g.beginPath(); g.moveTo(-17 * k, -3 * k); g.lineTo(0, 22 * k); g.lineTo(17 * k, -3 * k); g.quadraticCurveTo(0, -9 * k, -17 * k, -3 * k); g.fill();
    // flowers
    const heads = [[0, -6, 5.2], [-8, -3, 4.4], [8, -3, 4.4], [-4, -11, 4.2], [5, -11, 4.0], [-12, -9, 3.4], [12, -9, 3.4], [0, -15, 3.6], [-14, 0, 3], [14, 0, 3]];
    for (let i = 0; i < 70; i++) {
      g.mat = MAT.GLINT; g.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * r()})`;
      g.beginPath(); g.arc((r() - 0.5) * 32 * k, (-4 - r() * 14) * k, (0.35 + 0.4 * r()) * k, 0, TAU); g.fill();
    }
    heads.forEach(([x, y, rad], i) => {
      const col = accent && i % 3 === 1 ? accent : main;
      g.mat = MAT.ROSE; drawRoseHead(g, x * k, y * k, rad * k, col, r);
    });
    // wrap (front) with folds
    const wrap = g.createLinearGradient(-17 * k, 0, 17 * k, 0);
    wrap.addColorStop(0, '#a87e5a'); wrap.addColorStop(0.5, '#e6c29b'); wrap.addColorStop(1, '#9b7150');
    g.mat = MAT.PAPER; g.fillStyle = wrap;
    g.beginPath(); g.moveTo(-18 * k, 1 * k); g.lineTo(-2 * k, 24 * k); g.lineTo(2 * k, 24 * k); g.lineTo(18 * k, 1 * k);
    g.quadraticCurveTo(9 * k, 6 * k, 0, 4 * k); g.quadraticCurveTo(-9 * k, 6 * k, -18 * k, 1 * k); g.fill();
    g.strokeStyle = 'rgba(90,60,40,0.35)'; g.lineWidth = 0.3 * k;
    [[-9, 4, -1, 22], [8, 4, 1, 22], [0, 4, 0, 23]].forEach(([a, b, c2, d]) => { g.beginPath(); g.moveTo(a * k, b * k); g.lineTo(c2 * k, d * k); g.stroke(); });
    // ribbon
    g.mat = MAT.ROSE; g.fillStyle = main.glow;
    g.beginPath(); g.ellipse(-3 * k, 14 * k, 3.6 * k, 1.7 * k, -0.5, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(3 * k, 14 * k, 3.6 * k, 1.7 * k, 0.5, 0, TAU); g.fill();
    g.fillRect(-0.9 * k, 13 * k, 1.8 * k, 9 * k);
    g.fillStyle = main.base; g.beginPath(); g.arc(0, 14 * k, 1.1 * k, 0, TAU); g.fill();
    return c;
  }

  // ---------- per frame ----------
  draw(t) {
    const p = this.pointer;
    p.sx = lerp(p.sx, p.x, 0.04); p.sy = lerp(p.sy, p.y, 0.04);
    this.pass(this.gC, t);
    this.pass(this.gI, t);
  }

  pass(g, t) {
    const { W, H, u, hy, dpr } = this;
    const p = this.pointer;
    const id = g.idMode;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.mat = MAT.SKY;
    if (id) { g.fillRect(0, 0, this.canvas.width, this.canvas.height); }

    // camera: a slow settle-in, then a gentle breathing drift
    // opening drone shot: high and wide over the lake, banking left and
    // gliding down onto the island, then a slow breathing hold
    const fly = ease.inOutCubic(span(t, 0, DRONE));
    const zoom = lerp(0.58, 1.0, fly) + 0.008 * Math.sin(t * 0.21);
    const camX = lerp(34 * u, 0, ease.inOutSine(span(t, 0, DRONE * 0.9))) + Math.sin(t * 0.13) * 1.2 * u + p.sx * 1.5 * u;
    const camY = lerp(26 * u, 0, fly) + p.sy * 0.8 * u;
    const bank = -0.05 * Math.sin(Math.PI * fly);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cb = Math.cos(bank), sb = Math.sin(bank);
    const depthCam = (k) => {
      const z = lerp(1, zoom, 0.6 + 0.4 * Math.min(1, k)); // far layers grow less: parallax in depth
      const tx = W / 2 - camX * k, ty = hy - camY * k;
      g.setTransform(dpr * z * cb, dpr * z * sb, -dpr * z * sb, dpr * z * cb,
        dpr * (tx - (W / 2) * z * cb + hy * z * sb), dpr * (ty - (W / 2) * z * sb - hy * z * cb));
    };

    depthCam(0.25);
    g.drawImage(id ? this.bg.i : this.bg.c, -BG_PAD * W, -BG_PAD * H, W * (1 + 2 * BG_PAD), H * (1 + 2 * BG_PAD));
    g.mat = MAT.SKY;
    // clouds
    for (const c of this.clouds) {
      const x = ((c.x + t * c.v) % (W + c.w * 2)) - c.w;
      const grd = g.createRadialGradient(x, c.y, 0, x, c.y, c.w / 2);
      grd.addColorStop(0, rgba(this.pal.sky[3], c.a * 0.6)); grd.addColorStop(1, rgba(this.pal.sky[3], 0));
      g.save(); g.translate(x, c.y); g.scale(1, c.h / c.w * 2); g.translate(-x, -c.y);
      g.fillStyle = grd; g.fillRect(x - c.w / 2, c.y - c.w / 2, c.w, c.w); g.restore();
    }
    this.drawWater(g, t);

    depthCam(0.7);
    this.drawTree(g, t, false);
    this.drawSwing(g, t);
    this.drawTree(g, t, true);

    depthCam(1.1);
    this.drawShore(g, t);
    this.drawMotes(g, t);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawBouquets(g, t);
    if (!id) g.drawImage(this.vignette.c, 0, 0, W, H);
  }

  drawWater(g, t) {
    const { u, hy, W, H, pal } = this;
    // horizontal ripples catching the sky
    g.lineCap = 'round';
    g.mat = MAT.WATER;
    for (const r of this.ripples) {
      const y = hy + 1.2 * u + r.d ** 1.8 * (H - hy);
      const a = 0.08 + 0.12 * Math.sin(t * 0.8 + r.p) ** 2;
      g.strokeStyle = rgba(pal.sky[3], a);
      g.lineWidth = (0.15 + 0.35 * r.d) * u;
      const x = (r.x + Math.sin(t * 0.3 + r.p) * 3 * u) % W;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.w * (0.5 + r.d), y); g.stroke();
    }
    // sun path glitter
    g.mat = MAT.GLINT;
    for (const s of this.glints) {
      const y = hy + 0.8 * u + s.d * (H - hy - u);
      const tw = Math.max(0, Math.sin(t * s.s + s.p));
      if (tw < 0.25) continue;
      g.strokeStyle = rgba(pal.sun, tw * (0.95 - 0.5 * s.d));
      g.lineWidth = (0.18 + 0.4 * s.d) * u;
      const x = this.sun.x + s.x + Math.sin(t * 0.7 + s.p) * u;
      g.beginPath(); g.moveTo(x - s.w / 2, y); g.lineTo(x + s.w / 2, y); g.stroke();
    }
  }

  drawTree(g, t, front) {
    const { u, pal } = this;
    const dark = mixHex(pal.hills[1], '#0b0a08', 0.55);
    const wind = (ph, s) => Math.sin(t * 0.9 + ph) * 1.6 * u * s + Math.sin(t * 2.1 + ph * 1.7) * 0.5 * u * s;
    if (!front) {
      // canopy clumps behind
      g.mat = MAT.LEAF;
      for (const c of this.clumps) {
        g.fillStyle = mixHex('#1c4a26', '#4e8a2c', 0.3 + 0.3 * Math.sin(c.ph));
        g.beginPath(); g.arc(c.x + Math.sin(t * 0.7 + c.ph) * 0.4 * u, c.y, c.r, 0, TAU); g.fill();
      }
      // trunk
      g.mat = MAT.BARK;
      const [a, b, c, d] = this.trunk;
      const bark = g.createLinearGradient(a.x - 6 * u, 0, a.x + 7 * u, 0);
      bark.addColorStop(0, '#2c1c12'); bark.addColorStop(0.55, '#70503a'); bark.addColorStop(1, '#ce9662');
      g.fillStyle = bark;
      g.beginPath();
      g.moveTo(a.x - 6 * u, a.y);
      g.bezierCurveTo(b.x - 5 * u, b.y, c.x - 2.5 * u, c.y, d.x - 1.8 * u, d.y);
      g.lineTo(d.x + 2 * u, d.y);
      g.bezierCurveTo(c.x + 3 * u, c.y, b.x + 4 * u, b.y, a.x + 7 * u, a.y);
      g.closePath(); g.fill();
      // rim light on trunk, facing the sun
      g.strokeStyle = rgba(pal.sun, 0.25); g.lineWidth = 0.5 * u;
      g.beginPath(); g.moveTo(a.x + 6.5 * u, a.y - u); g.bezierCurveTo(b.x + 4 * u, b.y, c.x + 3 * u, c.y, d.x + 2 * u, d.y); g.stroke();
      // limbs
      g.strokeStyle = '#6a4a32'; g.lineCap = 'round';
      this.limbs.forEach((L, i) => {
        g.lineWidth = (i === 0 ? 2.6 : 1.8) * u;
        g.beginPath(); g.moveTo(L[0].x, L[0].y); g.bezierCurveTo(L[1].x, L[1].y, L[2].x, L[2].y, L[3].x, L[3].y); g.stroke();
        g.lineWidth = (i === 0 ? 1.4 : 0.9) * u;
        const m = bez(L, 0.9);
        g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(L[3].x + 4 * u, L[3].y - 2 * u); g.stroke();
      });
      g.strokeStyle = rgba(pal.sun, 0.18); g.lineWidth = 0.5 * u;
      const L = this.limb;
      g.beginPath(); g.moveTo(L[0].x, L[0].y - 1.2 * u); g.bezierCurveTo(L[1].x, L[1].y - 1.2 * u, L[2].x, L[2].y - 1.2 * u, L[3].x, L[3].y - 0.6 * u); g.stroke();
    }
    // hanging strands
    g.lineCap = 'round';
    g.mat = MAT.LEAF;
    for (const s of this.strands) {
      if (s.front !== front) continue;
      // willow greens: dark at the back, lit yellow-green where the sun catches them
      const tone = (front ? 0.55 : 0.35) + 0.45 * (1 - s.shade) * (front ? 1 : 0.8) + 0.12 * Math.sin(t * 0.8 + s.ph);
      const col = tone < 0.5 ? mixHex('#0c2816', '#4e882c', tone * 2) : mixHex('#4e882c', '#cede60', (tone - 0.5) * 2);
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const k = i / 8;
        pts.push([s.x + s.curl * k * k + wind(s.ph + s.x * 0.004, k ** 1.6), s.y + s.len * k]);
      }
      g.strokeStyle = col; g.lineWidth = s.w * 0.5; poly(g, pts);
      g.lineWidth = s.w * 2.4; g.setLineDash([0.9 * u, 0.7 * u]); poly(g, pts.slice(1)); g.setLineDash([]);
      // the side facing the sun catches light
      g.strokeStyle = rgba(this.pal.sun, front ? 0.10 : 0.16); g.lineWidth = s.w * 0.6;
      poly(g, pts.slice(2).map(([x, y]) => [x + 0.35 * u, y]));
    }
  }

  swingState(t) {
    const th = SWING_AMP * Math.sin((TAU * t) / SWING_PERIOD);
    const dth = Math.cos((TAU * t) / SWING_PERIOD); // velocity sign, for lagging parts
    return { th, dth };
  }

  drawSwing(g, t) {
    const { u, hy, pal } = this;
    const [pa, pb] = this.pivots;
    const ropeLen = 34 * u;
    const { th, dth } = this.swingState(t);
    // forward (toward the sun) = away from us: smaller and higher on screen
    const fwd = Math.sin(th) * ropeLen;
    const lift = (1 - Math.cos(th)) * ropeLen;
    const sc = 1 / (1 + fwd / (95 * u));
    const vp = { x: this.sun.x, y: hy };
    const project = (x, y) => ({ x: vp.x + (x - vp.x) * sc, y: vp.y + (y - vp.y) * sc });
    const midX = (pa.x + pb.x) / 2;
    const restY = (pa.y + pb.y) / 2 + ropeLen;
    const seat = project(midX, restY - lift);
    const half = ((pb.x - pa.x) / 2) * sc;
    const sw = (pb.x - pa.x) * 1.22 * sc;

    // ropes
    g.mat = MAT.ROPE;
    g.strokeStyle = '#e2c896'; g.lineWidth = 0.45 * u;
    for (const [p, side] of [[pa, -1], [pb, 1]]) {
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(seat.x + side * half, seat.y); g.stroke();
    }
    g.strokeStyle = rgba(pal.sun, 0.35); g.lineWidth = 0.15 * u;
    for (const [p, side] of [[pa, -1], [pb, 1]]) {
      g.beginPath(); g.moveTo(p.x + 0.2 * u, p.y); g.lineTo(seat.x + side * half + 0.2 * u, seat.y); g.stroke();
    }

    // the couple, drawn to an offscreen layer so they get one soft backlight halo
    const id = g.idMode;
    const fc = id ? this.figureId : this.figureCanvas;
    const box = 44 * u * sc;
    const pxBox = Math.ceil(box * this.dpr);
    if (fc.width !== pxBox) { fc.width = pxBox; fc.height = pxBox; }
    const f = idContext(fc.getContext('2d'), id);
    f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, pxBox, pxBox);
    f.setTransform(this.dpr * sc, 0, 0, this.dpr * sc, pxBox / 2, pxBox * 0.78);
    this.drawCouple(f, t, th, dth, sw / sc);
    g.save();
    g.shadowColor = rgba(pal.sun, 0.75);
    g.shadowBlur = 3.5 * u * this.dpr * sc;
    if (id) g.globalAlpha = 1;
    g.drawImage(fc, seat.x - box / 2, seat.y - box * 0.78, box, box);
    g.restore();
  }

  // local units: u; origin at the top-centre of the seat; we see their backs
  drawCouple(f, t, th, dth, seatW) {
    const u = this.u;
    const ink = '#2a2238';
    const cloth = { f: '#d65a82', m: '#4f80c8' };
    const hair = { f: '#6a3422', m: '#3a271c' };
    const rim = rgba(this.pal.sun, 0.55);
    const lean = -th * 0.25; // bodies trail the swing a little
    // feet dangle below the seat, lagging behind
    const legSwing = -dth * 0.35;
    f.mat = MAT.PERSON;
    f.fillStyle = ink;
    const people = [
      { x: -5.2 * u, g: this.card.fromGender },
      { x: 5.2 * u, g: this.card.toGender },
    ];
    for (const p of people) {
      for (const side of [-1, 1]) {
        f.save(); f.translate(p.x + side * 1.6 * u, 0.6 * u); f.rotate(legSwing + side * 0.04);
        f.fillRect(-0.85 * u, 0, 1.7 * u, 6.5 * u);
        f.beginPath(); f.ellipse(0, 6.8 * u, 1.1 * u, 0.8 * u, 0, 0, TAU); f.fill();
        f.restore();
      }
    }
    // seat plank
    f.mat = MAT.WOOD;
    f.fillStyle = '#c87a3c';
    roundRect(f, -seatW / 2, -0.2 * u, seatW, 1.6 * u, 0.4 * u); f.fill();
    f.fillStyle = rim; f.fillRect(-seatW / 2 + 0.4 * u, -0.25 * u, seatW - 0.8 * u, 0.25 * u);

    const breathe = Math.sin(t * 1.3) * 0.12 * u;
    f.mat = MAT.PERSON;
    const leftG = people[0].g, rightG = people[1].g;
    // right person leans their head onto the left person's shoulder
    f.save(); f.rotate(lean);
    const body = (x, gnd, tilt, shoulderTo) => {
      const sh = gnd === 'f' ? 4.0 : 4.9; // half shoulder width
      const waist = gnd === 'f' ? 3.0 : 3.6;
      const top = -12.5 * u + breathe;
      f.fillStyle = cloth[gnd];
      f.beginPath();
      f.moveTo(x - waist * u, 0);
      f.bezierCurveTo(x - waist * u, -5 * u, x - (sh + 0.4) * u, top + 3 * u, x - sh * u, top + 1 * u);
      f.quadraticCurveTo(x, top - 1.4 * u, x + sh * u, top + 1 * u);
      f.bezierCurveTo(x + (sh + 0.4) * u, top + 3 * u, x + waist * u, -5 * u, x + waist * u, 0);
      f.closePath(); f.fill();
      // neck + head
      f.save(); f.translate(x, top); f.rotate(tilt);
      f.fillStyle = '#c98b6b';
      f.fillRect(-0.9 * u, -2.4 * u, 1.8 * u, 2.6 * u);
      f.fillStyle = hair[gnd];
      const hr = gnd === 'f' ? 2.85 : 3.1;
      f.beginPath(); f.ellipse(0, -4.6 * u, hr * u, hr * 1.12 * u, 0, 0, TAU); f.fill();
      // ears
      f.beginPath(); f.ellipse(-hr * u, -4.4 * u, 0.5 * u, 0.8 * u, 0, 0, TAU); f.ellipse(hr * u, -4.4 * u, 0.5 * u, 0.8 * u, 0, 0, TAU); f.fill();
      if (gnd === 'f') {
        // long hair falling down the back, moving with the swing and the wind
        const sway = Math.sin(t * 1.7) * 0.5 * u - dth * 0.9 * u;
        f.beginPath();
        f.moveTo(-hr * 1.05 * u, -5.5 * u);
        f.bezierCurveTo(-hr * 1.2 * u, -1 * u, -3.4 * u + sway * 0.5, 3 * u, -2.8 * u + sway, 7.5 * u);
        f.quadraticCurveTo(0 + sway, 8.6 * u, 2.8 * u + sway, 7.4 * u);
        f.bezierCurveTo(3.4 * u + sway * 0.5, 3 * u, hr * 1.2 * u, -1 * u, hr * 1.05 * u, -5.5 * u);
        f.quadraticCurveTo(0, -9.2 * u, -hr * 1.05 * u, -5.5 * u);
        f.fill();
        // a few loose strands catching light
        f.strokeStyle = rim; f.lineWidth = 0.12 * u;
        for (let i = 0; i < 5; i++) {
          const ox = (i - 2) * 0.9 * u;
          f.beginPath(); f.moveTo(ox, -8 * u);
          f.quadraticCurveTo(ox + sway * 0.6 + (i - 2) * 0.4 * u, 0, ox * 1.2 + sway, 7 * u); f.stroke();
        }
      } else {
        f.beginPath(); f.ellipse(0, -5.6 * u, hr * 1.06 * u, hr * 0.85 * u, 0, Math.PI, TAU); f.fill();
      }
      // rim light on the head's top edge
      f.strokeStyle = rim; f.lineWidth = 0.22 * u;
      f.beginPath(); f.arc(0, -4.6 * u, hr * 1.12 * u, -2.6, -0.5); f.stroke();
      f.restore();
      // shoulder rim
      f.strokeStyle = rim; f.lineWidth = 0.2 * u;
      f.beginPath(); f.moveTo(x - sh * u, top + 1 * u); f.quadraticCurveTo(x, top - 1.4 * u, x + sh * u, top + 1 * u); f.stroke();
      return { x, top, sh };
    };
    const a = body(people[0].x, leftG, 0.05, 1);
    const b = body(people[1].x - 0.4 * u, rightG, -0.34 + 0.03 * Math.sin(t * 0.8), -1);
    // left person's arm around the right person's back
    f.strokeStyle = ink; f.lineCap = 'round'; f.lineWidth = 1.5 * u;
    f.beginPath(); f.moveTo(a.x + a.sh * 0.8 * u, a.top + 1.6 * u);
    f.quadraticCurveTo(b.x - 0.5 * u, b.top + 0.2 * u, b.x + b.sh * 0.85 * u, b.top + 1.6 * u); f.stroke();
    f.strokeStyle = rim; f.lineWidth = 0.18 * u;
    f.beginPath(); f.moveTo(a.x + a.sh * 0.8 * u, a.top + 0.9 * u);
    f.quadraticCurveTo(b.x - 0.5 * u, b.top - 0.6 * u, b.x + b.sh * 0.85 * u, b.top + 0.9 * u); f.stroke();
    f.restore();
  }

  drawShore(g, t) {
    const { W, H, u, pal } = this;
    const { c, w } = this.island;
    const xs = [];
    for (let x = c - w; x <= c + w; x += 2) xs.push(x);
    // reflection of the island in the lake
    g.mat = MAT.WATER;
    g.fillStyle = rgba('#0c1a10', 0.55);
    g.beginPath();
    xs.forEach((x) => g.lineTo(x, this.islandEdges(x)[1]));
    xs.slice().reverse().forEach((x) => g.lineTo(x, this.islandEdges(x)[1] + 5 * u * Math.sqrt(Math.max(0, 1 - ((x - c) / w) ** 2))));
    g.fill();
    // the island: grassy top, a darker muddy bank at the front
    const ground = g.createLinearGradient(0, this.shoreY - 4 * u, 0, this.shoreY + 16 * u);
    ground.addColorStop(0, '#5c7a30'); ground.addColorStop(0.6, '#3a5a22'); ground.addColorStop(1, '#22361a');
    g.mat = MAT.LAND;
    g.fillStyle = ground;
    g.beginPath();
    xs.forEach((x) => g.lineTo(x, this.islandEdges(x)[0]));
    xs.slice().reverse().forEach((x) => g.lineTo(x, this.islandEdges(x)[1]));
    g.fill();
    g.mat = MAT.BARK;
    g.strokeStyle = '#5a4632'; g.lineWidth = 1.2 * u;
    g.beginPath();
    xs.forEach((x) => g.lineTo(x, this.islandEdges(x)[1] - 0.4 * u));
    g.stroke();
    g.mat = MAT.LAND;
    g.lineCap = 'round';
    for (const b of this.blades) {
      const k = clamp((b.y - this.shoreY + 4 * u) / (20 * u));
      const sway = Math.sin(t * 1.4 + b.ph + b.x * 0.01) * 0.8 * u + b.lean * u;
      g.strokeStyle = mixHex('#2a5a1e', '#a6c04a', 0.2 + 0.6 * b.c * (1 - k * 0.6));
      g.lineWidth = (0.25 + 0.35 * k) * u;
      g.beginPath(); g.moveTo(b.x, b.y); g.quadraticCurveTo(b.x + sway * 0.3, b.y - b.h * 0.6, b.x + sway, b.y - b.h); g.stroke();
    }
    g.mat = MAT.ROSE;
    for (const fl of this.flowers) {
      const x = fl.x + Math.sin(t * 1.2 + fl.ph) * 0.4 * u;
      g.fillStyle = fl.c ? 'rgba(255,240,245,0.85)' : rgba(this.rose.edge, 0.85);
      g.beginPath(); g.arc(x, fl.y - 2 * u, fl.r, 0, TAU); g.fill();
    }
  }

  drawMotes(g, t) {
    const { u, pal } = this;
    g.mat = MAT.GLINT;
    for (const m of this.motes) {
      const y = m.y - ((t * m.v * u) % (40 * u));
      const x = m.x + Math.sin(t * 0.5 + m.ph) * 3 * u;
      const a = 0.35 + 0.35 * Math.sin(t * 2 + m.ph);
      const r = (0.4 + 0.6 * m.s) * u;
      const grd = g.createRadialGradient(x, y, 0, x, y, r * 3);
      grd.addColorStop(0, rgba(pal.sun, a)); grd.addColorStop(1, rgba(pal.sun, 0));
      g.fillStyle = grd; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    }
  }

  drawBouquets(g, t) {
    const { W, H, u } = this;
    const k = Math.min(u, W / 70);
    const size = 40 * k;
    const sides = [
      { s: -1, start: DRONE - 0.4, rest: { x: W * 0.13, y: H - 13 * k }, rot: 0.32 },
      { s: 1, start: DRONE - 0.15, rest: { x: W * 0.87, y: H - 13 * k }, rot: -0.32 },
    ];
    sides.forEach((side, i) => {
      const p = span(t, side.start, side.start + 1.7);
      if (p <= 0) return;
      const e = ease.outCubic(p);
      const from = { x: side.s < 0 ? -size : W + size, y: H * 0.42 };
      const ctrl = { x: lerp(from.x, side.rest.x, 0.55), y: H * 0.18 };
      const pos = quad(from, ctrl, side.rest, e);
      const settle = Math.sin(p * Math.PI * 3) * (1 - p) * 0.25;
      const rot = lerp(side.s * -2.2, side.rot, ease.outBack(p, 1.2)) + settle + Math.sin(t * 0.9 + i) * 0.015 * smooth(0.9, 1, p);
      const sc = lerp(0.55, 1, e);
      if (p >= 1 && !this.landed[i] && !g.idMode) { this.landed[i] = true; this.burst(side.rest, side.s, t); }
      const b = this.bouquets[i];
      g.save(); g.translate(pos.x, pos.y); g.rotate(rot); g.scale(sc, sc);
      g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 3 * k * this.dpr; g.shadowOffsetY = 1.2 * k * this.dpr;
      g.drawImage(g.idMode ? b.id : b.canvas, -size / 2, -size * 0.42, size, size);
      g.restore();
    });
    // petals released when the bouquets land
    g.mat = MAT.ROSE;
    if (!g.idMode) this.petals = this.petals.filter((p) => t - p.t0 < p.life);
    for (const p of this.petals) {
      const a = t - p.t0;
      const x = p.x + p.vx * a + Math.sin(a * 2 + p.ph) * 2 * k;
      const y = p.y + p.vy * a + 9 * k * a * a * 0.5;
      g.save(); g.translate(x, y); g.rotate(p.ph + a * p.spin); g.scale(1, Math.abs(Math.cos(a * 3 + p.ph)) * 0.8 + 0.2);
      g.globalAlpha = 1 - a / p.life;
      g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, 1.1 * k, 0.7 * k, 0, 0, TAU); g.fill();
      g.restore();
    }
  }

  burst(at, side, t) {
    const r = rng(Math.round(t * 1000) + side);
    const k = Math.min(this.u, this.W / 70);
    for (let i = 0; i < 18; i++) {
      this.petals.push({
        x: at.x, y: at.y - 12 * k, vx: (-side * (2 + 8 * r()) + (r() - 0.5) * 6) * k, vy: (-6 - 8 * r()) * k,
        ph: r() * TAU, spin: (r() - 0.5) * 6, life: 2.2 + 1.5 * r(), t0: t,
        c: r() < 0.5 ? this.rose.petal : this.rose.edge,
      });
    }
  }
}

function drawRoseHead(g, x, y, rad, col, r) {
  const grd = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, rad * 0.1, x, y, rad);
  grd.addColorStop(0, col.edge); grd.addColorStop(0.55, col.petal); grd.addColorStop(1, col.base);
  g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  g.strokeStyle = col.base; g.lineWidth = rad * 0.09; g.lineCap = 'round';
  const turns = 2.6, start = r() * TAU;
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const k = i / 40;
    const a = start + k * turns * TAU;
    const rr = rad * 0.85 * k;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.9;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = rad * 0.06;
  g.beginPath(); g.arc(x, y, rad * 0.92, -2.4, -1.1); g.stroke();
}

function bez(p, t) {
  const m = 1 - t;
  return {
    x: m * m * m * p[0].x + 3 * m * m * t * p[1].x + 3 * m * t * t * p[2].x + t * t * t * p[3].x,
    y: m * m * m * p[0].y + 3 * m * m * t * p[1].y + 3 * m * t * t * p[2].y + t * t * t * p[3].y,
  };
}

function quad(a, b, c, t) {
  const m = 1 - t;
  return { x: m * m * a.x + 2 * m * t * b.x + t * t * c.x, y: m * m * a.y + 2 * m * t * b.y + t * t * c.y };
}

function poly(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
