// A 3D heart: a smooth mesh (a sphere pushed out onto the classic implicit
// heart surface), plus a cloud of glowing particles that fly in from the
// rose petals and settle onto that surface.
import * as THREE from 'three';
import { rng, clamp } from './util.js';

// (x^2 + 9/4 z^2 + y^2 - 1)^3 - x^2 y^3 - 9/80 z^2 y^3 = 0, y up, z towards us
function F(x, y, z) {
  const a = x * x + 2.25 * z * z + y * y - 1;
  return a * a * a - x * x * y * y * y - 0.1125 * z * z * y * y * y;
}

function surfaceRadius(dx, dy, dz) {
  let lo = 0, hi = 0;
  for (let r = 0.02; r < 2.5; r += 0.02) {
    if (F(dx * r, dy * r, dz * r) > 0) { hi = r; break; }
    lo = r;
  }
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (F(dx * m, dy * m, dz * m) > 0) hi = m; else lo = m;
  }
  return (lo + hi) / 2;
}

export function heartGeometry(detail = 96) {
  const geo = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75));
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    // centre the implicit shape a little lower so it sits nicely
    const r = surfaceRadius(v.x, v.y, v.z);
    p.setXYZ(i, v.x * r, v.y * r - 0.1, v.z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

const glowVert = /* glsl */`
  attribute vec3 start;
  attribute vec3 target;
  attribute float delay;
  attribute float size;
  uniform float progress;
  uniform float time;
  uniform float pixel;
  uniform float spread;
  varying float vAlpha;
  void main() {
    float t = clamp((progress - delay) / 0.55, 0.0, 1.0);
    float e = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(start, target, e);
    // swirl while travelling
    float ang = (1.0 - e) * 3.0 * (0.5 + delay);
    float c = cos(ang), s = sin(ang);
    p.xz = mat2(c, -s, s, c) * p.xz;
    p += sin(vec3(time * 1.3 + delay * 40.0, time * 0.9 + delay * 70.0, time * 1.1 + delay * 20.0)) * 0.03 * (1.0 + 4.0 * (1.0 - e));
    p += normalize(target + 1e-4) * spread * (0.6 + delay);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = size * pixel / -mv.z;
    vAlpha = 0.35 + 0.65 * sin(time * 3.0 + delay * 90.0) * 0.5 + 0.5 * (1.0 - e);
  }
`;
const glowFrag = /* glsl */`
  uniform vec3 color;
  uniform float opacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(color * (0.6 + 1.6 * a * a), a * vAlpha * opacity);
  }
`;

export class Heart {
  constructor(colors) {
    this.group = new THREE.Group();
    this.spin = new THREE.Group();
    this.group.add(this.spin);
    const geo = heartGeometry();
    this.geometry = geo;

    this.outerMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colors.petal).multiplyScalar(1.1), roughness: 0.28, metalness: 0,
      clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.6, sheenColor: new THREE.Color(colors.edge),
      emissive: new THREE.Color(colors.glow), emissiveIntensity: 0.12,
      transparent: true, opacity: 0, side: THREE.FrontSide, envMapIntensity: 0.9,
    });
    this.innerMat = new THREE.MeshStandardMaterial({
      color: 0xffd9a8, emissive: 0xffb37a, emissiveIntensity: 0.9, roughness: 0.6,
      side: THREE.BackSide, transparent: true, opacity: 0,
    });

    // two halves, so the heart can open like a locket
    this.halves = [-1, 1].map((side) => {
      const hinge = new THREE.Group();
      hinge.position.x = side * 1.02;
      const holder = new THREE.Group();
      holder.position.x = -side * 1.02;
      const outer = new THREE.Mesh(geo, this.outerMat.clone());
      const inner = new THREE.Mesh(geo, this.innerMat.clone());
      const plane = new THREE.Plane(new THREE.Vector3(side, 0, 0), 0);
      outer.material.clippingPlanes = inner.material.clippingPlanes = [plane.clone()];
      holder.add(outer, inner);
      hinge.add(holder);
      this.spin.add(hinge);
      return { side, hinge, holder, outer, inner, local: plane };
    });

    // particles
    const n = 3600;
    const r = rng(5);
    const target = new Float32Array(n * 3);
    const delay = new Float32Array(n);
    const size = new Float32Array(n);
    const pos = geo.attributes.position;
    for (let i = 0; i < n; i++) {
      const k = Math.floor(r() * pos.count);
      const inward = 0.92 + 0.12 * r();
      target[i * 3] = pos.getX(k) * inward;
      target[i * 3 + 1] = pos.getY(k) * inward;
      target[i * 3 + 2] = pos.getZ(k) * inward;
      delay[i] = r() * 0.45;
      size[i] = 0.025 + 0.05 * r() ** 2;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(target.slice(), 3));
    pg.setAttribute('start', new THREE.BufferAttribute(target.slice(), 3));
    pg.setAttribute('target', new THREE.BufferAttribute(target, 3));
    pg.setAttribute('delay', new THREE.BufferAttribute(delay, 1));
    pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
    this.particleUniforms = {
      progress: { value: 0 }, time: { value: 0 }, pixel: { value: 800 }, spread: { value: 0 },
      color: { value: new THREE.Color(colors.glow).lerp(new THREE.Color('#ffffff'), 0.35) }, opacity: { value: 0 },
    };
    this.particles = new THREE.Points(pg, new THREE.ShaderMaterial({
      uniforms: this.particleUniforms, vertexShader: glowVert, fragmentShader: glowFrag,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.particles.frustumCulled = false;
    this.spin.add(this.particles);
    this.n = n;
  }

  // positions (world) where particles start, converted into heart space
  seed(worldPoints) {
    this.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.spin.matrixWorld).invert();
    const start = this.particles.geometry.attributes.start;
    const v = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      const j = (i % (worldPoints.length / 3)) * 3;
      v.set(worldPoints[j], worldPoints[j + 1], worldPoints[j + 2]).applyMatrix4(inv);
      start.setXYZ(i, v.x, v.y, v.z);
    }
    start.needsUpdate = true;
  }

  setSolid(a) {
    for (const h of this.halves) {
      h.outer.material.opacity = a;
      h.inner.material.opacity = a;
      h.outer.visible = h.inner.visible = a > 0.001;
      h.outer.material.depthWrite = a > 0.95;
    }
  }

  setGlow(e) {
    for (const h of this.halves) h.outer.material.emissiveIntensity = e;
  }

  // 0 closed, 1 wide open
  setOpen(k) {
    for (const h of this.halves) {
      h.hinge.rotation.y = -h.side * k * 1.9;
      h.hinge.position.z = k * 0.15;
    }
  }

  updateClipping() {
    this.group.updateMatrixWorld(true);
    for (const h of this.halves) {
      const world = h.local.clone().applyMatrix4(h.holder.matrixWorld);
      h.outer.material.clippingPlanes[0].copy(world);
      h.inner.material.clippingPlanes[0].copy(world);
    }
  }

  // a lub-dub beat, 0..1
  static beat(t, bpm = 64) {
    const ph = (t * bpm) / 60 % 1;
    const pulse = (c, w) => Math.exp(-(((ph - c) / w) ** 2));
    return clamp(pulse(0.06, 0.05) + 0.6 * pulse(0.24, 0.06));
  }
}
