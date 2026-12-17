// The code-character look. Every scene is first drawn as an ordinary picture
// plus a "material id" picture (sky, water, leaf, rose ...). This pass then
// redraws the screen as a grid of monospace characters: each cell takes its
// colour from the picture and its text from the material, so leaves are
// written in leaf(){} and the lake in wave=sin().
import * as THREE from 'three';

export const MAT = {
  AUTO: 0, SKY: 1, HILL: 2, WATER: 3, GLINT: 4, LAND: 5, LEAF: 6, BARK: 7, WOOD: 8, ROPE: 9,
  PERSON: 10, ROSE: 11, HEART: 12, PAPER: 13, GOLD: 14, DIAMOND: 15, LOTUS: 16, STEM: 17, MOON: 18,
};
const ID_STEP = 12;
export const idCss = (m) => `rgb(${m * ID_STEP + 6},0,0)`;
// raw value, written untouched into a linear render target
export const idColor = (m) => { const c = new THREE.Color(); c.r = (m * ID_STEP + 6) / 255; c.g = 0; c.b = 0; return c; };

const LOVE = 'I love you / Te amo / Je t\'aime / Ti amo / Ich liebe dich / Eu te amo / Kocham cie / Szeretlek / Ik hou van jou / Te iubesc / Nakupenda / ';
// three strings per material: dark, mid, bright
const TOKENS = {
  [MAT.AUTO]: ['.:', '=+', '*#'],
  [MAT.SKY]: ['  .   :  ', ' .  ;  : ', '; = : + '],
  [MAT.HILL]: [';:', '=;:', 'hill()'],
  [MAT.WATER]: ['- = ', '-=~=', 'wave=sin()'],
  [MAT.GLINT]: ['=+*', '*+=', '01*{}'],
  [MAT.LAND]: [';:,;', 'grow();', 'grass{}'],
  [MAT.LEAF]: [';(;)', 'leaf(){}', 'sway()leaf{}'],
  [MAT.BARK]: ['[|]:', 'bark[]|', 'def tree[]'],
  [MAT.WOOD]: ['[=]', 'wood[]', 'swing[]'],
  [MAT.ROPE]: ['|', '|', '|'],
  [MAT.PERSON]: [';:', 'us{}', 'you&me()'],
  [MAT.ROSE]: ['(;)', 'rose()', 'rose(){}'],
  [MAT.HEART]: ['<3', 'love()<3', LOVE],
  [MAT.PAPER]: [':;', 'wrap=', 'paper[]='],
  [MAT.GOLD]: ['=+()', 'cos()=sin()+', 'np0{def}10[]1*'],
  [MAT.DIAMOND]: [';=;+', 'tau*cos[]sin{}', 'def{}np[]tau01'],
  [MAT.LOTUS]: ['.:-=', 'bloom()', 'lotus{open()}'],
  [MAT.STEM]: ['i;', 'ij', 'stem()'],
  [MAT.MOON]: ['o', 'O0', '@'],
};
const KEEP_SPACES = new Set([MAT.SKY, MAT.WATER]);
const N_CLASS = 19;
const TOK_W = 128;

const vert = /* glsl */`
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const frag = /* glsl */`
  precision highp float;
  precision highp usampler2D;
  uniform sampler2D tColA; uniform sampler2D tIdA;
  uniform sampler2D tColB; uniform sampler2D tIdB;
  uniform sampler2D tAtlas; uniform sampler2D tTok;
  uniform vec2 res; uniform vec2 cell; uniform vec3 circA; uniform vec3 circB;
  uniform float bright; uniform float fill; uniform float glowAmt; uniform vec3 bg; uniform float fade;

  vec3 hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
  }

  int autoClass(vec3 c, float L) {
    vec3 h = hsv(c);
    if (h.y < 0.2) return L > 0.55 ? 4 : 1;
    float hue = h.x;
    if (hue < 0.035 || hue > 0.88) return 11;
    if (hue < 0.11) return L > 0.35 ? 4 : 7;
    if (hue < 0.18) return 14;
    if (hue < 0.45) return 6;
    if (hue < 0.72) return 3;
    return h.y > 0.35 && L > 0.3 ? 12 : 1;
  }

  // id maps are antialiased: of a few taps, keep the one that decodes most cleanly
  float pickId(sampler2D t, vec2 uv, vec2 px) {
    float best = 0.0; float err = 1.0;
    for (int i = 0; i < 5; i++) {
      vec2 o = i == 0 ? vec2(0.0) : vec2(i == 1 || i == 2 ? -0.3 : 0.3, i == 1 || i == 3 ? -0.3 : 0.3);
      float v = texture2D(t, uv + o * px).r * 255.0 / ${ID_STEP}.0;
      float e = abs(fract(v) - 0.5);
      if (e < err - 0.02) { err = e; best = v; }
    }
    return floor(best) * ${ID_STEP}.0 / 255.0 + 0.001;
  }

  void main() {
    vec2 frag = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
    vec2 c = floor(frag / cell);
    vec2 centre = (c + 0.5) * cell;
    vec2 uv = vec2(centre.x / res.x, 1.0 - centre.y / res.y);
    vec3 col; float idv; vec3 glow = vec3(0.0);
    bool inA = distance(centre, circA.xy) < circA.z;
    bool inB = distance(centre, circB.xy) < circB.z;
    if (!inA && !inB) { gl_FragColor = vec4(bg, 1.0); return; }
    vec2 px = cell / res;
    if (inA) {
      col = texture2D(tColA, uv).rgb; idv = pickId(tIdA, uv, px);
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398;
        glow += texture2D(tColA, uv + vec2(cos(a), sin(a)) * px * 3.5).rgb;
      }
    } else {
      col = texture2D(tColB, uv).rgb; idv = pickId(tIdB, uv, px);
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398;
        glow += texture2D(tColB, uv + vec2(cos(a), sin(a)) * px * 3.5).rgb;
      }
    }
    glow /= 8.0;
    col *= bright;
    float L = dot(col, vec3(0.30, 0.59, 0.11));
    int cls = int(floor(idv * 255.0 / ${ID_STEP}.0 + 0.01));
    if (cls == 0) cls = autoClass(col, L);
    if (cls == 1 && L > 0.9) cls = 4;
    int lvl = L > 118.0 / 255.0 ? 2 : (L > 52.0 / 255.0 ? 1 : 0);
    int row = cls * 3 + lvl;
    int len = int(texelFetch(tTok, ivec2(0, row), 0).g * 255.0 + 0.5);
    int ci = int(c.x) + 5 * int(c.y);
    int pos = len > 0 ? ci - (ci / len) * len : 0;
    float g = texelFetch(tTok, ivec2(pos, row), 0).r * 255.0;
    vec2 local = (frag - c * cell);
    float ink = texelFetch(tAtlas, ivec2(int(g) * int(cell.x) + int(local.x), int(local.y)), 0).r;
    bool blank = L < 6.0 / 255.0 || g < 0.5;
    vec3 outc = blank ? vec3(0.0) : col * (fill + (1.0 - fill) * ink);
    outc += glow * glow * glowAmt;
    outc = max(outc, bg);
    gl_FragColor = vec4(outc * fade, 1.0);
  }
`;

export class GlyphPass {
  constructor(renderer) {
    this.renderer = renderer;
    this.chars = [' ', ...[...new Set(Object.values(TOKENS).join(''))].filter((ch) => ch !== ' ').sort()];
    this.material = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false,
      uniforms: {
        tColA: { value: null }, tIdA: { value: null }, tColB: { value: null }, tIdB: { value: null },
        tAtlas: { value: null }, tTok: { value: this.tokenTexture() },
        res: { value: new THREE.Vector2() }, cell: { value: new THREE.Vector2() },
        circA: { value: new THREE.Vector3(0, 0, 1e6) }, circB: { value: new THREE.Vector3(0, 0, -1) },
        bright: { value: 1.25 }, fill: { value: 0.2 }, glowAmt: { value: 0.12 },
        bg: { value: new THREE.Vector3(5 / 255, 5 / 255, 5 / 255) }, fade: { value: 1 },
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.blank.needsUpdate = true;
  }

  tokenTexture() {
    const index = new Map(this.chars.map((ch, i) => [ch, i]));
    const data = new Uint8Array(TOK_W * N_CLASS * 3 * 4);
    for (let cls = 0; cls < N_CLASS; cls++) {
      const levels = TOKENS[cls] || TOKENS[0];
      levels.forEach((raw, lvl) => {
        const text = KEEP_SPACES.has(cls) ? raw : raw.replaceAll(' ', '') || ' ';
        const row = cls * 3 + lvl;
        for (let i = 0; i < Math.min(TOK_W, text.length); i++) {
          const k = (row * TOK_W + i) * 4;
          data[k] = index.get(text[i]) ?? 0;
          data[k + 1] = i === 0 ? Math.min(text.length, TOK_W) : 0;
          data[k + 3] = 255;
        }
      });
    }
    const tex = new THREE.DataTexture(data, TOK_W, N_CLASS * 3);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // the grid: cells are whole device pixels so glyphs stay crisp
  setSize(cssW, cssH, dpr) {
    const devW = Math.round(cssW * dpr), devH = Math.round(cssH * dpr);
    const portrait = cssH > cssW;
    const rows = portrait ? 220 : 150;
    const cellH = Math.max(7, Math.round(devH / rows));
    const font = `bold ${Math.round(cellH / 0.95)}px "JetBrains Mono", Consolas, Menlo, "DejaVu Sans Mono", monospace`;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    const cellW = Math.max(5, Math.round(probe.measureText('0').width));
    this.cellW = cellW; this.cellH = cellH;
    this.cols = Math.ceil(devW / cellW);
    this.rows = Math.ceil(devH / cellH);
    this.devW = devW; this.devH = devH;
    const u = this.material.uniforms;
    u.res.value.set(devW, devH);
    u.cell.value.set(cellW, cellH);
    this.buildAtlas(font, cellW, cellH);
  }

  buildAtlas(font, cw, ch) {
    const c = document.createElement('canvas');
    c.width = cw * this.chars.length; c.height = ch;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff'; g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center';
    this.chars.forEach((chr, i) => g.fillText(chr, i * cw + cw / 2, ch / 2 + 0.5));
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false;
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
    if (this.material.uniforms.tAtlas.value) this.material.uniforms.tAtlas.value.dispose();
    this.material.uniforms.tAtlas.value = tex;
  }

  // a: { color, id, circle: [x, y, r] in css px }, b likewise (optional)
  render(a, b = null, dpr = 1, fade = 1) {
    const u = this.material.uniforms;
    u.tColA.value = a.color; u.tIdA.value = a.id;
    u.circA.value.set(a.circle[0] * dpr, a.circle[1] * dpr, a.circle[2] * dpr);
    if (b) {
      u.tColB.value = b.color; u.tIdB.value = b.id;
      u.circB.value.set(b.circle[0] * dpr, b.circle[1] * dpr, b.circle[2] * dpr);
    } else {
      u.tColB.value = this.blank; u.tIdB.value = this.blank;
      u.circB.value.set(0, 0, -1);
    }
    u.fade.value = fade;
    const r = this.renderer;
    r.setRenderTarget(null);
    r.render(this.scene, this.camera);
  }
}

// Wraps a 2D context so the same drawing code can paint either the picture
// or the material-id map: in id mode every colour becomes the current
// material's id colour, soft effects are dropped and edges are made hard.
export function idContext(ctx, idMode) {
  const state = { mat: 0 };
  const bound = new Map();
  return new Proxy(ctx, {
    get(t, p) {
      if (p === 'idMode') return idMode;
      if (p === 'raw') return t;
      if (p === 'mat') return state.mat;
      const v = t[p];
      if (typeof v === 'function') {
        let f = bound.get(p);
        if (!f) { f = v.bind(t); bound.set(p, f); }
        return f;
      }
      return v;
    },
    set(t, p, v) {
      if (p === 'mat') {
        state.mat = v;
        if (idMode) t.fillStyle = t.strokeStyle = idCss(v);
        return true;
      }
      if (idMode) {
        if (p === 'fillStyle' || p === 'strokeStyle') { t[p] = idCss(state.mat); return true; }
        if (p === 'shadowBlur') { t[p] = 0; return true; }
        if (p === 'shadowColor') { t[p] = 'rgba(0,0,0,0)'; return true; }
        if (p === 'globalAlpha') { t[p] = v > 0.3 ? 1 : 0; return true; }
      }
      t[p] = v;
      return true;
    },
  });
}
