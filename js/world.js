// The 3D part: night lake, the rose rising and blooming, the heart forming,
// and the ending (ring or letter). Time-driven: render(t) is a pure function
// of t, so the whole sequence can be scrubbed and recorded frame by frame.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PALETTES, ROSES } from './templates.js';
import { clamp, lerp, span, ease, rng, TAU } from './util.js';
import { Rose } from './rose.js';
import { Heart } from './heart.js';
import { Ring, Envelope } from './keepsakes.js';
import { MAT, idColor } from './glyphs.js';

// timeline, seconds from the start of this scene
const T = {
  riseStart: 2.4, riseEnd: 7.6,
  bloomStart: 6.8, bloomEnd: 11.6,
  dissolve: 12.2, formEnd: 16.8,
  ending: 19.0,
};
export const ENDING_LENGTH = { couple: 11.0, friend: 8.6 };
export function worldDuration(mode) { return T.ending + ENDING_LENGTH[mode]; }

const HEART_Y = 3.35;
const MOON_DIR = new THREE.Vector3(0.12, 0.3, -1).normalize();

const skyShader = {
  vertexShader: /* glsl */`
    varying vec3 vDir;
    void main() {
      vDir = position;
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position = p.xyww;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 moonDir; uniform vec3 moonColor; uniform float time;
    varying vec3 vDir;
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main() {
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, h));
      c = mix(c, top, smoothstep(0.18, 0.75, h));
      if (h < 0.0) c = horizon * 0.7;
      vec3 q = d * 260.0;
      vec3 cell = floor(q);
      float s = hash(cell);
      float r = length(fract(q) - 0.5);
      float star = step(0.9975, s) * smoothstep(0.45, 0.05, r) * smoothstep(0.02, 0.2, h);
      star *= 0.55 + 0.45 * sin(time * (1.5 + 3.0 * s) + s * 90.0);
      c += vec3(0.9, 0.92, 1.0) * star * 1.6;
      float m = dot(d, moonDir);
      c += moonColor * (smoothstep(0.99978, 0.99988, m) * 1.1 + pow(max(m, 0.0), 6000.0) * 0.25 + pow(max(m, 0.0), 80.0) * 0.03);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const waterShader = {
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    time: { value: 0 }, ripple: { value: new THREE.Vector4(0, 0, 1e5, 0) },
    deep: { value: new THREE.Color() }, fogColor: { value: new THREE.Color() },
    moonDir: { value: MOON_DIR }, moonColor: { value: new THREE.Color(0xdfe6ff) },
    glow: { value: 0 }, glowColor: { value: new THREE.Color() },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float time; uniform vec4 ripple;
    uniform vec3 deep; uniform vec3 fogColor; uniform vec3 moonDir; uniform vec3 moonColor;
    uniform float glow; uniform vec3 glowColor;
    varying vec4 vUv; varying vec3 vWorld;
    vec2 wave(vec2 p, vec2 d, float f, float s, float a) { return d * cos(dot(p, d) * f + time * s) * a; }
    void main() {
      vec2 p = vWorld.xz;
      vec2 g = wave(p, vec2(0.8, 0.6), 1.1, 0.8, 0.06) + wave(p, vec2(-0.5, 0.86), 2.3, 1.2, 0.04)
             + wave(p, vec2(0.2, -0.98), 4.1, 1.7, 0.025) + wave(p, vec2(0.96, 0.28), 7.3, 2.4, 0.014)
             + wave(p, vec2(-0.7, -0.7), 12.0, 3.1, 0.008);
      vec2 rp = p - ripple.xy;
      float r = length(rp);
      float age = time - ripple.z;
      if (age > 0.0) {
        for (int i = 0; i < 3; i++) {
          float a = age - float(i) * 0.9;
          if (a < 0.0) continue;
          float front = a * 1.5;
          float ring = sin((r - front) * 10.0) * exp(-abs(r - front) * 2.2) * exp(-a * 0.32);
          g += rp / (r + 1e-3) * ring * 0.22 * ripple.w;
        }
      }
      vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
      vec3 V = normalize(cameraPosition - vWorld);
      float fres = clamp(0.12 + 0.88 * pow(1.0 - max(dot(n, V), 0.0), 4.0), 0.0, 0.85);
      vec4 uv = vUv;
      uv.xy += n.xz * uv.w * 0.025;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 c = mix(deep, refl * 0.7, fres);
      vec3 H = normalize(moonDir + V);
      c += moonColor * pow(max(dot(n, H), 0.0), 900.0) * 0.9;
      c += glowColor * glow * exp(-r * 0.9) * 0.9;
      float d = length(cameraPosition - vWorld);
      c = mix(c, fogColor, smoothstep(14.0, 70.0, d));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export class World {
  constructor(renderer, card) {
    this.card = card;
    this.mode = card.mode;
    this.duration = worldDuration(this.mode);
    const pal = PALETTES[card.palette].night;
    const roseColors = ROSES[card.rose];

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.82;
    renderer.localClippingEnabled = true;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;
    scene.fog = new THREE.FogExp2(new THREE.Color(pal.fog), 0.018);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);

    // sky dome
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), new THREE.ShaderMaterial({
      ...skyShader, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(pal.top) }, mid: { value: new THREE.Color(pal.mid) }, horizon: { value: new THREE.Color(pal.horizon) },
        moonDir: { value: MOON_DIR }, moonColor: { value: new THREE.Color(0xfff4e0) }, time: { value: 0 },
      },
    }));
    scene.add(this.sky);

    // water
    this.water = new Reflector(new THREE.PlaneGeometry(400, 400), {
      shader: waterShader, textureWidth: 1024, textureHeight: 1024, clipBias: 0.003, multisample: 0,
    });
    this.water.rotation.x = -Math.PI / 2;
    const wu = this.water.material.uniforms;
    wu.deep.value = new THREE.Color(pal.top).lerp(new THREE.Color(pal.mid), 0.6).multiplyScalar(0.6);
    wu.fogColor.value = new THREE.Color(pal.horizon).multiplyScalar(0.8);
    wu.glowColor.value = new THREE.Color(roseColors.glow);
    wu.ripple.value.set(0, 0, T.riseStart + 0.5, 1);
    scene.add(this.water);

    // lights
    scene.add(new THREE.HemisphereLight(new THREE.Color(pal.horizon).lerp(new THREE.Color('#ffffff'), 0.3), 0x0a0810, 0.9));
    const moon = new THREE.DirectionalLight(0xcdd8ff, 1.4);
    moon.position.copy(MOON_DIR).multiplyScalar(20);
    scene.add(moon);
    this.key = new THREE.PointLight(0xffd2c2, 26, 30, 2);
    this.key.position.set(2.8, 5.5, 5.5);
    scene.add(this.key);
    this.rim = new THREE.PointLight(new THREE.Color(roseColors.glow), 30, 25, 2);
    this.rim.position.set(-1.5, 5, -3.5);
    scene.add(this.rim);
    this.under = new THREE.PointLight(new THREE.Color(roseColors.glow), 0, 12, 2);
    this.under.position.set(0, 0.4, 0.6);
    scene.add(this.under);
    this.warm = new THREE.PointLight(0xffd6a0, 0, 8, 2);
    scene.add(this.warm);

    // fireflies drifting over the water
    this.fireflies = this.makeFireflies(70);
    scene.add(this.fireflies);

    // splash droplets
    this.drops = this.makeDrops(120, roseColors);
    scene.add(this.drops);

    // the island with the willow, now at night, off to the left
    this.island = this.makeIsland();
    scene.add(this.island);

    this.rose = new Rose(roseColors);
    this.rose.group.scale.setScalar(1.05);
    scene.add(this.rose.group);

    this.heart = new Heart(roseColors);
    this.heart.group.position.set(0, HEART_Y, 0);
    this.heart.group.scale.setScalar(1.0);
    scene.add(this.heart.group);
    this.seeded = false;

    if (this.mode === 'couple') {
      this.ring = new Ring();
      this.ring.group.position.set(0, HEART_Y - 0.15, 0);
      this.ring.group.visible = false;
      scene.add(this.ring.group);
    } else {
      this.envelope = new Envelope(card, roseColors);
      this.envelope.group.visible = false;
      scene.add(this.envelope.group);
    }

    this.composer = new EffectComposer(renderer);
    this.composer.renderToScreen = false;
    this.composer.setPixelRatio(1);
    this.idTarget = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    this.tagMaterials();
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.25, 0.88);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

  }

  // which code text each object is written in
  tagMaterials() {
    const tag = (obj, cls) => obj.traverse((o) => { if (o.isMesh) o.userData.cls = cls; });
    this.sky.userData.cls = MAT.SKY;
    this.water.userData.cls = MAT.WATER;
    tag(this.rose.group, MAT.STEM);
    for (const p of this.rose.petals) p.mesh.userData.cls = MAT.ROSE;
    tag(this.heart.group, MAT.HEART);
    if (this.ring) {
      tag(this.ring.group, MAT.GOLD);
      this.ring.stone.userData.cls = MAT.DIAMOND;
    }
    if (this.envelope) {
      tag(this.envelope.group, MAT.PAPER);
      this.envelope.seal.userData.cls = MAT.ROSE;
    }
    const hp = this.heart.particles;
    hp.userData.idMaterial = new THREE.ShaderMaterial({
      uniforms: hp.material.uniforms, vertexShader: hp.material.vertexShader,
      fragmentShader: `uniform float opacity; void main() { if (length(gl_PointCoord - 0.5) > 0.35 || opacity < 0.3) discard; gl_FragColor = vec4(${(MAT.HEART * 12 + 6) / 255}, 0.0, 0.0, 1.0); }`,
    });
  }

  renderIds() {
    const swapped = [];
    this.scene.traverse((o) => {
      if (o.userData.idMaterial) { swapped.push([o, o.material, o.visible]); o.material = o.userData.idMaterial; return; }
      if (!o.isMesh && !o.isPoints && !o.isSprite) return;
      if (o.userData.cls === undefined) { swapped.push([o, o.material, o.visible]); o.visible = false; return; }
      const src = o.material;
      let m = o.userData.idMat;
      if (!m) {
        m = new THREE.MeshBasicMaterial({ color: idColor(o.userData.cls), side: src.side ?? THREE.FrontSide, fog: false, toneMapped: false });
        o.userData.idMat = m;
      }
      m.clippingPlanes = src.clippingPlanes || null;
      m.transparent = !!src.transparent && src.opacity < 0.999;
      m.opacity = src.opacity ?? 1;
      m.alphaTest = 0.45;
      m.depthWrite = src.depthWrite !== false || !m.transparent;
      swapped.push([o, src, o.visible]);
      o.material = m;
    });
    const before = this.water.onBeforeRender;
    this.water.onBeforeRender = () => {};
    const fog = this.scene.fog;
    this.scene.fog = null;
    const r = this.renderer;
    const tm = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.idTarget);
    r.setClearColor(0x000000, 1);
    r.clear();
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    r.toneMapping = tm;
    this.scene.fog = fog;
    this.water.onBeforeRender = before;
    for (const [o, m, v] of swapped) { o.material = m; o.visible = v; }
  }

  makeIsland() {
    const g = new THREE.Group();
    g.position.set(-6.2, 0, -14);
    g.scale.setScalar(0.85);
    const land = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16), new THREE.MeshStandardMaterial({ color: 0x2c4a22, roughness: 0.9 }));
    land.scale.set(6.5, 0.7, 4);
    land.userData.cls = MAT.LAND;
    g.add(land);
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.9 });
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.6, 0.2, 0), new THREE.Vector3(0.1, 1.6, 0.1), new THREE.Vector3(0.9, 3.0, 0), new THREE.Vector3(0.6, 4.4, 0),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 30, 0.32, 10), barkMat);
    trunk.userData.cls = MAT.BARK;
    g.add(trunk);
    const limbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.7, 3.8, 0), new THREE.Vector3(2.4, 4.7, 0.3), new THREE.Vector3(4.4, 4.5, 0.6), new THREE.Vector3(6.0, 4.6, 0.8),
    ]);
    const limb = new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 30, 0.14, 8), barkMat);
    limb.userData.cls = MAT.BARK;
    g.add(limb);
    // hanging willow strands
    const r = rng(12);
    const n = 420;
    const strand = new THREE.CylinderGeometry(0.035, 0.02, 1, 4, 1, true);
    strand.translate(0, -0.5, 0);
    const leaves = new THREE.InstancedMesh(strand, new THREE.MeshStandardMaterial({ color: 0x3f6e2a, roughness: 0.8, emissive: 0x0c1a08 }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const top = r() < 0.6 ? limbCurve.getPoint(0.15 + 0.85 * r()) : new THREE.Vector3(0.7 + (r() - 0.5) * 4, 4.2 + r() * 1.4, (r() - 0.5) * 3);
      p.set(top.x + (r() - 0.5) * 0.8, top.y + r() * 0.5, top.z + (r() - 0.5) * 1.6);
      const len = 1.2 + r() * Math.max(0.5, p.y - 1.0);
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), (r() - 0.5) * 0.12);
      sc.set(1, len, 1);
      leaves.setMatrixAt(i, m.compose(p, q, sc));
    }
    leaves.userData.cls = MAT.LEAF;
    g.add(leaves);
    // the swing, empty now: the two of them are somewhere else tonight
    const rope = new THREE.MeshStandardMaterial({ color: 0xd8c096 });
    for (const x of [3.2, 4.2]) {
      const rr = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.2, 4), rope);
      rr.position.set(x, 3.0, 0.45);
      rr.userData.cls = MAT.ROPE;
      g.add(rr);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), new THREE.MeshStandardMaterial({ color: 0xb06a32 }));
    seat.position.set(3.7, 1.4, 0.45);
    seat.userData.cls = MAT.WOOD;
    g.add(seat);
    this.swingSeat = seat;
    return g;
  }

  makeFireflies(n) {
    const r = rng(77);
    const pos = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = 2 + r() ** 0.7 * 22;
      pos.set([Math.cos(a) * d, 0.2 + r() * 5, Math.sin(a) * d - 3], i * 3);
      ph[i] = r() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    this.flyUniforms = { time: { value: 0 }, pixel: { value: 800 }, opacity: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.flyUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute float ph; uniform float time; uniform float pixel; varying float vA;
        void main() {
          vec3 p = position + vec3(sin(time * 0.3 + ph) * 0.6, sin(time * 0.5 + ph * 1.3) * 0.3, cos(time * 0.25 + ph) * 0.6);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = 0.09 * pixel / -mv.z;
          vA = pow(max(sin(time * 1.7 + ph * 3.0), 0.0), 3.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float opacity; varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * (0.5 + 1.5 * a), a * a * vA * opacity); }`,
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    return p;
  }

  makeDrops(n, colors) {
    const r = rng(31);
    const v = new Float32Array(n * 3), d = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, s = 0.4 + r() * 1.4;
      v.set([Math.cos(a) * s, 2.2 + r() * 3.2, Math.sin(a) * s], i * 3);
      d[i] = r() * 0.5;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('vel', new THREE.BufferAttribute(v, 3));
    g.setAttribute('delay', new THREE.BufferAttribute(d, 1));
    this.dropUniforms = { age: { value: -1 }, pixel: { value: 800 }, color: { value: new THREE.Color(colors.glow).lerp(new THREE.Color('#ffffff'), 0.6) } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.dropUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec3 vel; attribute float delay; uniform float age; uniform float pixel; varying float vA;
        void main() {
          float a = age - delay;
          vec3 p = vec3(0.0, -10.0, 0.0);
          vA = 0.0;
          if (a > 0.0) {
            p = vec3(vel.x * a, vel.y * a - 4.9 * a * a, vel.z * a);
            vA = step(0.0, p.y) * (1.0 - smoothstep(0.6, 1.6, a));
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = 0.05 * pixel / -mv.z;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 color; varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d);
          gl_FragColor = vec4(color * 1.6, a * vA); }`,
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    return p;
  }

  // w, h: css size; scale: source pixels per css pixel (low: the glyph grid needs little)
  resize(cssW, cssH, scale) {
    const w = Math.round(cssW * scale), h = Math.round(cssH * scale);
    this.composer.setSize(w, h);
    this.idTarget.setSize(w, h);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // portrait screens need a wider lens to keep the heart in frame
    this.baseFov = aspect < 1 ? 40 + 26 * (1 - aspect) : 40;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    const pixel = h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
    this.flyUniforms.pixel.value = pixel;
    this.dropUniforms.pixel.value = pixel;
    this.heart.particleUniforms.pixel.value = pixel;
    const rt = this.water.getRenderTarget();
    rt.setSize(Math.round(w * 0.7), Math.round(h * 0.7));
  }

  render(t) {
    const cam = this.camera;
    const pos = new THREE.Vector3();
    const look = new THREE.Vector3();

    this.sky.material.uniforms.time.value = t;
    this.water.material.uniforms.time.value = t;
    this.flyUniforms.time.value = t;
    this.heart.particleUniforms.time.value = t;

    // --- the main move: glide forward over the water as the rose rises ---
    const glide = ease.inOutSine(span(t, 0, 16.5));
    const above = Math.sin(Math.PI * span(t, 5.5, 15.5)) ** 2; // peek down into the opening rose
    pos.set(Math.sin(t * 0.18) * 0.35 * (1 - glide), lerp(1.0, HEART_Y, ease.inOutSine(span(t, 1.5, 15))) + 3.6 * above, lerp(15, 6.4, glide));
    look.set(0, lerp(0.6, HEART_Y, ease.inOutCubic(span(t, 2.4, 10.5))) - 0.6 * above, 0);

    this.swingSeat.rotation.x = 0.05 * Math.sin(t * 1.3);

    // --- rose ---
    const rise = ease.inOutCubic(span(t, T.riseStart, T.riseEnd));
    const rose = this.rose;
    rose.group.position.y = lerp(-4.2, HEART_Y - 0.15, rise) + Math.sin(t * 0.9) * 0.03 * rise;
    rose.group.rotation.y = t * 0.12;
    rose.group.rotation.z = Math.sin(t * 0.7) * 0.02;
    const bloom = span(t, T.bloomStart, T.bloomEnd);
    if (this._lastBloom !== bloom) { rose.setOpen(bloom); this._lastBloom = bloom; }
    const glowUp = span(t, T.bloomEnd - 1, T.dissolve + 0.6);
    rose.material.emissiveIntensity = 0.04 + 0.9 * ease.inCubic(glowUp);
    const fade = ease.inOutCubic(span(t, T.dissolve + 0.2, T.dissolve + 2.8));
    rose.material.opacity = 1 - fade;
    rose.material.depthWrite = fade < 0.5;
    rose.head.scale.setScalar(1 - 0.5 * fade);
    // after the petals go, the stem slips back under the water
    rose.group.position.y -= 5.5 * ease.inCubic(span(t, T.dissolve + 1.2, T.formEnd));
    rose.group.visible = t < T.formEnd + 0.2;

    // water glow and splash
    const wu = this.water.material.uniforms;
    wu.glow.value = 0.8 * span(t, T.riseStart - 1.4, T.riseStart + 0.6) * (1 - span(t, T.riseEnd, T.riseEnd + 3)) + 0.25 * span(t, T.dissolve, T.formEnd);
    this.under.intensity = 40 * wu.glow.value;
    this.dropUniforms.age.value = t - (T.riseStart + 1.1);

    // --- heart: particles fly off the petals and settle into a heart ---
    const heart = this.heart;
    if (t >= T.dissolve && !this.seeded) {
      heart.group.rotation.set(0, 0, 0);
      heart.spin.rotation.set(0, 0, 0);
      heart.seed(rose.samplePoints(heart.n));
      this.seeded = true;
    }
    if (t < T.dissolve && this.seeded) this.seeded = false; // scrubbing backwards
    const form = span(t, T.dissolve, T.formEnd);
    heart.particleUniforms.progress.value = form * 1.05;
    heart.particleUniforms.opacity.value = span(t, T.dissolve, T.dissolve + 0.6) * (1 - 0.85 * span(t, T.formEnd - 1.2, T.formEnd + 0.8));
    heart.particles.visible = t >= T.dissolve;
    const solid = ease.inOutCubic(span(t, T.formEnd - 2.2, T.formEnd + 0.6));
    const beatT = Math.max(0, t - T.formEnd + 1);
    const beat = Heart.beat(beatT) * solid;
    heart.setSolid(solid);
    heart.setGlow(0.12 + 0.5 * beat);
    heart.group.scale.setScalar(1 + 0.05 * beat);
    heart.spin.rotation.y = 0.6 * Math.max(0, t - T.dissolve) + 0.25 * ease.inOutCubic(span(t, T.dissolve, T.formEnd)) * 6;
    heart.setOpen(0);
    this.key.intensity = 26;
    this.warm.intensity = 0;
    this.bloom.strength = 0.55 + 0.3 * beat + 0.35 * glowUp * (1 - solid);

    // --- endings ---
    const te = t - T.ending;
    let flash = 0;
    if (this.mode === 'couple') flash = this.coupleEnding(te, t, pos, look);
    else flash = this.friendEnding(te, t, pos, look);

    cam.position.copy(pos);
    cam.lookAt(look);
    heart.updateClipping();
    this.composer.render();
    this.renderIds();
    return { flash, color: this.composer.readBuffer.texture, id: this.idTarget.texture };
  }

  // heart opens like a locket, camera passes inside, finds the ring, then
  // sweeps from the side up over the top and closes in on the diamond.
  coupleEnding(te, t, pos, look) {
    const heart = this.heart, ring = this.ring;
    if (te < -0.5) { ring.group.visible = false; return 0; }
    // settle the spin so the heart faces us before it opens
    const settle = ease.inOutCubic(span(te, -0.5, 1.2));
    const spinNow = heart.spin.rotation.y;
    const facing = Math.ceil(spinNow / TAU) * TAU;
    heart.spin.rotation.y = lerp(spinNow, facing, settle);
    const open = ease.inOutCubic(span(te, 1.2, 3.4));
    heart.setOpen(open);
    const halves = 1 - span(te, 3.6, 5.0);
    heart.setSolid(halves);
    heart.particleUniforms.spread.value = 0.6 * ease.outCubic(span(te, 1.2, 4.5));
    heart.particleUniforms.opacity.value = 0.15 * (1 - span(te, 1.5, 3.5));

    ring.group.visible = te > 1.0;
    const appear = ease.outBack(span(te, 1.2, 3.4), 1.1);
    ring.group.scale.setScalar(Math.max(0.001, appear) * 0.62);
    ring.group.rotation.y = lerp(-2.2, 0, ease.outCubic(span(te, 1.2, 4.0))) + 0.08 * Math.sin(t * 0.5);
    ring.group.position.y = HEART_Y - 0.15 + 0.04 * Math.sin(t * 1.1);
    ring.glow.material.opacity = 0.55 * span(te, 1.4, 3) * (1 - span(te, 6, 9));
    this.warm.position.set(0.6, HEART_Y + 1.2, 1.2);
    this.warm.intensity = 9 * span(te, 1.2, 3);
    this.key.intensity = 26 + 20 * span(te, 2, 5);
    ring.update(t, span(te, 2.5, 4));

    const center = ring.group.position.clone();
    const stone = ring.stoneWorld.clone();
    if (te < 5) {
      // push in through the opening
      const k = ease.inOutCubic(span(te, 1.5, 5));
      pos.set(0, HEART_Y, lerp(6.4, 2.6, k));
      look.copy(center);
    } else {
      // orbit around the stone: side, then up over the top, then close in
      const k = ease.inOutCubic(span(te, 5, 9.2));
      const close = ease.inCubic(span(te, 8.6, 10.8));
      const start = new THREE.Vector3(0, HEART_Y, 2.6).sub(stone);
      const r0 = start.length();
      const el0 = Math.asin(start.y / r0);
      const el = lerp(el0, THREE.MathUtils.degToRad(78), k) + THREE.MathUtils.degToRad(8) * close;
      const az = lerp(0, 0.7, k);
      const r = lerp(lerp(r0, 1.45, k), 0.85, close);
      pos.set(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r).add(stone);
      look.copy(center).lerp(stone, ease.inOutCubic(span(te, 5, 6.2)));
    }
    this.bloom.strength = 0.45 + 0.6 * span(te, 9.2, 10.8);
    return ease.inCubic(span(te, 9.8, 11.0));
  }

  // heart glows, an envelope slides out, the flap lifts, the letter rises
  // and comes to the camera.
  friendEnding(te, t, pos, look) {
    const heart = this.heart, env = this.envelope;
    if (te < -0.5) { env.group.visible = false; return 0; }
    const settle = ease.inOutCubic(span(te, -0.5, 1.4));
    const spinNow = heart.spin.rotation.y;
    heart.spin.rotation.y = lerp(spinNow, Math.ceil(spinNow / TAU) * TAU, settle);
    const out = ease.inOutCubic(span(te, 1.4, 3.8));
    const shrink = ease.inOutCubic(span(te, 1.2, 2.6));
    heart.group.scale.multiplyScalar(1 - 0.55 * shrink);
    heart.setSolid(1 - shrink);
    heart.particleUniforms.spread.value = 0.8 * ease.outCubic(span(te, 1.8, 4.5));
    heart.particleUniforms.opacity.value = 0.15 * (1 - span(te, 2.0, 4.0));
    heart.setGlow(0.3 + 1.2 * span(te, 0.8, 2.2) * (1 - shrink));

    env.group.visible = te > 1.3;
    const s = lerp(0.1, 0.72, ease.outCubic(span(te, 1.4, 3.6)));
    env.group.scale.setScalar(s);
    env.group.position.set(0, lerp(HEART_Y, HEART_Y + 0.05, out), lerp(0, 1.3, out));
    env.group.rotation.set(lerp(-0.6, 0, out) + 0.03 * Math.sin(t * 1.4), lerp(1.2, 0, out), lerp(0.35, 0, out) + 0.02 * Math.sin(t));
    const flapK = ease.inOutCubic(span(te, 3.8, 5.0));
    env.flap.rotation.x = -Math.PI * 0.96 * flapK;
    env.flap.position.z = flapK > 0.5 ? -0.02 : 0.016;
    const slide = ease.inOutCubic(span(te, 4.8, 6.4));
    const come = ease.inOutCubic(span(te, 6.2, 8.0));
    env.letter.position.set(0, 0.78 * slide - 0.78 * come * 0.2, lerp(0, 0.03, slide) + come * 0.9);
    env.letter.material.emissiveIntensity = 0.2 + 0.3 * come;
    env.setOpacity(1 - span(te, 6.4, 7.6));
    this.warm.position.set(0, HEART_Y + 0.8, 3.6);
    this.warm.intensity = 14 * span(te, 1.4, 3);
    this.key.intensity = 26 + 24 * span(te, 2, 4);

    const k = ease.inOutCubic(span(te, 1.4, 4.2));
    const letterWorld = new THREE.Vector3();
    env.letter.getWorldPosition(letterWorld);
    pos.set(0, HEART_Y + 0.1 * k, lerp(6.4, 5.6, k));
    look.set(0, HEART_Y, 0).lerp(env.group.position, k);
    const close = ease.inOutCubic(span(te, 5.8, 8.4));
    if (close > 0) {
      const dist = lerp(3.2, 0.9, close);
      const target = new THREE.Vector3(letterWorld.x, letterWorld.y, letterWorld.z + dist);
      pos.lerp(target, close);
      look.lerp(letterWorld, close);
    }
    this.bloom.strength = lerp(0.45, 0.12, span(te, 1.0, 2.6));
    return ease.inCubic(span(te, 7.6, 8.6));
  }

  hudLine(t) {
    const pct = (a, b) => String(Math.round(100 * span(t, a, b))).padStart(3, '0');
    if (t < T.riseStart) return `lake ripple ${(t * 1.6).toFixed(2)}`;
    if (t < T.bloomStart) return `rose rising ${pct(T.riseStart, T.riseEnd)}%`;
    if (t < T.dissolve) return `rose bloom ${pct(T.bloomStart, T.bloomEnd)}%   petals 30`;
    if (t < T.formEnd) return `heart forming ${pct(T.dissolve, T.formEnd)}%   points ${this.heart.n.toLocaleString('en')}`;
    if (t < T.ending + 1) return `heart <3 64 bpm`;
    const te = t - T.ending;
    if (this.mode === 'couple') {
      if (te < 5) return `heart open ${pct(T.ending + 1.2, T.ending + 3.4)}%`;
      return `ring 18k gold   stone 1.00 ct   ior 2.42`;
    }
    if (te < 3.8) return `letter rising ${pct(T.ending + 1.4, T.ending + 3.8)}%`;
    return `envelope open ${pct(T.ending + 3.8, T.ending + 5)}%`;
  }

  dispose() {
    this.renderer.dispose();
  }
}
