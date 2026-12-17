// A lotus opening on night water, shown inside the expanding circle.
import { TAU, clamp, lerp, span, ease, rng, rgba, mixHex } from './util.js';
import { PALETTES } from './templates.js';
import { MAT, idContext } from './glyphs.js';

export const LOTUS_DURATION = 6.4;

export class Lotus {
  constructor(card) {
    this.canvas = document.createElement('canvas');
    this.idCanvas = document.createElement('canvas');
    this.gC = idContext(this.canvas.getContext('2d'), false);
    this.gI = idContext(this.idCanvas.getContext('2d'), true);
    this.pal = PALETTES[card.palette];
    const r = rng(3);
    this.petals = [];
    const ring = (n, len, width, open, delay, off) => {
      for (let i = 0; i < n; i++) {
        this.petals.push({ a: (i / n) * TAU + off + (r() - 0.5) * 0.08, len: len * (0.94 + 0.1 * r()), width, open, delay: delay + r() * 0.25 });
      }
    };
    ring(9, 1.0, 0.36, 1.32, 0.0, 0);
    ring(9, 0.92, 0.36, 0.98, 0.45, Math.PI / 9);
    ring(7, 0.78, 0.38, 0.62, 0.9, 0.2);
    ring(5, 0.6, 0.42, 0.32, 1.3, 0.6);
    this.pads = Array.from({ length: 5 }, (_, i) => ({ x: (r() - 0.5) * 2.6, z: 0.4 + r() * 1.4, s: 0.35 + 0.35 * r(), a: r() * TAU }));
    this.sparks = Array.from({ length: 60 }, () => ({ x: (r() - 0.5) * 2, y: r(), s: 0.5 + r(), ph: r() * TAU, v: 0.08 + 0.15 * r() }));
  }

  resize(W, H, scale) {
    for (const c of [this.canvas, this.idCanvas]) {
      c.width = Math.round(W * scale);
      c.height = Math.round(H * scale);
    }
    this.W = W; this.H = H; this.dpr = scale;
  }

  draw(t) {
    this.pass(this.gC, t);
    this.pass(this.gI, t);
  }

  pass(g, t) {
    const { W, H, dpr } = this;
    const id = g.idMode;
    const n = this.pal.night;
    const R = Math.min(W, H) * 0.26;
    const cx = W / 2, cy = H * 0.56;
    const hy = H * 0.42;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sky = g.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, n.top); sky.addColorStop(0.7, n.mid); sky.addColorStop(1, n.horizon);
    g.mat = MAT.SKY; g.fillStyle = sky; g.fillRect(0, 0, W, hy + 1);
    const wat = g.createLinearGradient(0, hy, 0, H);
    wat.addColorStop(0, mixHex(n.horizon, n.mid, 0.5)); wat.addColorStop(1, n.top);
    g.mat = MAT.WATER; g.fillStyle = wat; g.fillRect(0, hy, W, H - hy);

    const bloom = (d) => ease.inOutCubic(span(t, 0.35 + d * 1.4, 2.9 + d * 1.4));
    const glow = span(t, 2.2, 5.2);
    const flash = span(t, 5.0, 6.3);
    const camZ = 1 + 0.25 * ease.inCubic(span(t, 3.8, 6.4)); // slow push in
    g.save(); g.translate(cx, cy); g.scale(camZ, camZ); g.translate(-cx, -cy);

    // light behind the flower
    const lg = g.createRadialGradient(cx, cy - R * 0.2, 0, cx, cy - R * 0.2, R * (2.2 + glow));
    lg.addColorStop(0, rgba('#ffd6e4', 0.25 + 0.5 * glow)); lg.addColorStop(0.4, rgba('#ff86b0', 0.12 + 0.2 * glow)); lg.addColorStop(1, 'rgba(0,0,0,0)');
    if (!id) { g.fillStyle = lg; g.fillRect(0, 0, W, H); }

    // ripples around the stem
    for (let i = 0; i < 6; i++) {
      const k = ((t * 0.22 + i / 6) % 1);
      g.strokeStyle = rgba('#ffc3d6', 0.22 * (1 - k));
      g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(cx, cy + R * 0.05, R * (0.5 + 2.4 * k), R * (0.12 + 0.55 * k), 0, 0, TAU); g.stroke();
    }
    // lily pads
    g.mat = MAT.LEAF;
    for (const p of this.pads) {
      const x = cx + p.x * R * 1.4, y = cy + R * 0.15 + (p.z - 0.4) * R * 0.5;
      g.fillStyle = mixHex('#123320', n.top, 0.35);
      g.beginPath(); g.ellipse(x, y, R * p.s, R * p.s * 0.28, 0, p.a, p.a + TAU - 0.5); g.lineTo(x, y); g.fill();
    }
    // reflection of the light
    const rg = g.createRadialGradient(cx, cy + R * 0.3, 0, cx, cy + R * 0.3, R * 1.6);
    rg.addColorStop(0, rgba('#ff9cc0', 0.25 + 0.3 * glow)); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(cx, cy + R * 0.3); g.scale(1, 0.3); g.translate(-cx, -(cy + R * 0.3));
    if (!id) { g.fillStyle = rg; g.fillRect(cx - R * 2, cy - R * 1.5, R * 4, R * 4); }
    g.restore();

    // petals, sorted back to front
    const elev = 0.42;
    const ce = Math.cos(elev), se = Math.sin(elev);
    const spin = t * 0.06;
    const project = (x, y, z) => ({ x: cx + x * R, y: cy - (y * ce - z * se) * R, d: z * ce + y * se });
    const list = this.petals.map((p) => {
      const phi = lerp(0.06, p.open, bloom(p.delay));
      const a = p.a + spin;
      const dir = [Math.sin(phi) * Math.cos(a), Math.cos(phi), Math.sin(phi) * Math.sin(a)];
      const side = [-Math.sin(a), 0, Math.cos(a)];
      return { p, a, dir, side, depth: dir[2] * p.len };
    }).sort((x, y) => x.depth - y.depth);

    g.mat = MAT.LOTUS;
    for (const { p, dir, side, a } of list) {
      const pts = [];
      const N = 14;
      for (let side2 of [1, -1]) {
        for (let i = 0; i <= N; i++) {
          const s = side2 > 0 ? i / N : 1 - i / N;
          const hw = p.width * Math.sin(Math.PI * s ** 0.85) * (1 - 0.25 * s) * p.len;
          const cup = 0.12 * p.len * Math.sin(Math.PI * s) * (hw / (p.width * p.len + 1e-6)) ** 2;
          const L = s * p.len;
          const x = dir[0] * L + side[0] * hw * side2 - Math.cos(a) * cup;
          const y = dir[1] * L + 0.02;
          const z = dir[2] * L + side[2] * hw * side2 - Math.sin(a) * cup;
          pts.push(project(x, y, z));
        }
      }
      const base = project(0, 0.02, 0), tip = project(dir[0] * p.len, dir[1] * p.len, dir[2] * p.len);
      const facing = clamp(0.55 + 0.45 * (dir[2] * ce + dir[1] * se));
      const gr = g.createLinearGradient(base.x, base.y, tip.x, tip.y);
      gr.addColorStop(0, mixHex('#fff4f7', '#ffd0df', 0.2));
      gr.addColorStop(0.55, mixHex('#ffc3d7', '#ff8db4', 0.4));
      gr.addColorStop(1, '#ff6f9f');
      g.fillStyle = gr;
      g.globalAlpha = 0.96;
      g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.fill();
      if (!id) { g.fillStyle = `rgba(40,0,20,${0.35 * (1 - facing)})`; g.fill(); }
      g.globalAlpha = 1;
      g.strokeStyle = rgba('#ffffff', 0.25 + 0.3 * glow); g.lineWidth = 0.8; g.stroke();
      // centre vein
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(base.x, base.y); g.lineTo(tip.x, tip.y); g.stroke();
    }
    // golden seed pod
    const pod = project(0, 0.12, 0);
    g.mat = MAT.GLINT;
    const pg = g.createRadialGradient(pod.x, pod.y, 0, pod.x, pod.y, R * 0.2);
    pg.addColorStop(0, '#fff6c8'); pg.addColorStop(0.6, '#ffd36b'); pg.addColorStop(1, 'rgba(255,190,80,0)');
    g.fillStyle = pg; g.globalAlpha = bloom(1.3); g.beginPath(); g.ellipse(pod.x, pod.y, R * 0.2, R * 0.12, 0, 0, TAU); g.fill();
    g.globalAlpha = 1;

    // rising sparks
    for (const s of this.sparks) {
      const y = (s.y + t * s.v) % 1;
      const x = cx + s.x * R * (0.6 + y) + Math.sin(t + s.ph) * R * 0.05;
      const py = cy - y * R * 2.4;
      const a = Math.sin(Math.PI * y) * (0.3 + 0.7 * glow);
      g.fillStyle = rgba('#ffe1ec', a);
      g.beginPath(); g.arc(x, py, 0.8 + s.s * 1.3, 0, TAU); g.fill();
    }
    g.restore();

    if (flash > 0 && !id) {
      g.fillStyle = rgba('#fff0f5', ease.inCubic(flash) * 0.95);
      g.fillRect(0, 0, W, H);
    }
  }
}
