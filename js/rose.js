// A procedural rose. Petals are curved sheets laid out on a golden-angle
// spiral; open(t) bends them outward, outer petals first.
import * as THREE from 'three';
import { clamp, lerp, ease, rng } from './util.js';

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const NU = 10; // across a petal
const NV = 14; // along a petal

export class Rose {
  constructor(colors) {
    this.group = new THREE.Group();
    this.head = new THREE.Group();
    this.group.add(this.head);
    const r = rng(42);
    const count = 30;
    this.petals = [];
    const cPetal = new THREE.Color(colors.petal);
    const cEdge = new THREE.Color(colors.edge);
    const cBase = new THREE.Color(colors.base);

    this.material = new THREE.MeshPhysicalMaterial({
      vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, metalness: 0,
      sheen: 0.5, sheenColor: cEdge.clone().multiplyScalar(0.6), sheenRoughness: 0.5,
      emissive: new THREE.Color(colors.glow), emissiveIntensity: 0.04,
      transparent: true, opacity: 1, envMapIntensity: 0.4,
    });

    for (let i = 0; i < count; i++) {
      const f = i / (count - 1); // 0 = innermost
      const p = {
        az: i * GOLDEN + (r() - 0.5) * 0.2,
        f,
        r0: 0.03 + 0.2 * f ** 0.8,
        len: 0.42 + 0.95 * f ** 0.7,
        width: 0.32 + 0.55 * f ** 0.8,
        closed: 0.03 + 0.28 * f ** 1.4,
        opened: 0.18 + 1.25 * f ** 1.15,
        curl: 0.1 + 0.9 * f ** 1.5,
        cup: 0.55 - 0.25 * f,
        delay: (1 - f) * 0.55 + r() * 0.06,
        lift: -0.12 * f,
      };
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array((NU + 1) * (NV + 1) * 3);
      const col = new Float32Array((NU + 1) * (NV + 1) * 3);
      const idx = [];
      for (let v = 0; v <= NV; v++) {
        for (let u = 0; u <= NU; u++) {
          const k = v * (NU + 1) + u;
          const uu = (u / NU) * 2 - 1, vv = v / NV;
          const edge = Math.max(Math.abs(uu) ** 3, vv ** 4);
          const shade = 0.6 + 0.4 * f; // inner petals sit in shadow
          const c = cBase.clone().lerp(cPetal, clamp(vv * 1.8)).lerp(cEdge, clamp(edge * 0.75)).multiplyScalar(shade);
          col.set([c.r, c.g, c.b], k * 3);
          if (u < NU && v < NV) idx.push(k, k + 1, k + NU + 1, k + 1, k + NU + 2, k + NU + 1);
        }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, this.material);
      this.head.add(mesh);
      p.mesh = mesh;
      this.petals.push(p);
    }

    // sepals
    const green = new THREE.MeshStandardMaterial({ color: 0x2f5a26, roughness: 0.7, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.8, 4, 1, true), green);
      s.geometry.translate(0, -0.4, 0);
      const a = (i / 5) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.12, -0.05, Math.sin(a) * 0.12);
      s.rotation.set(0, -a, 0);
      s.rotateZ(-2.2);
      s.scale.set(1, 1, 0.3);
      this.head.add(s);
    }
    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), green);
    hip.scale.set(1, 0.8, 1); hip.position.y = -0.1;
    this.head.add(hip);

    // stem and leaves
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, -6.5, 0.1), new THREE.Vector3(0.12, -4.5, -0.05),
      new THREE.Vector3(-0.1, -2.2, 0.08), new THREE.Vector3(0.05, -0.8, 0), new THREE.Vector3(0, -0.15, 0),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 60, 0.075, 10), new THREE.MeshStandardMaterial({ color: 0x2c5a23, roughness: 0.6 }));
    this.group.add(stem);
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.25, 0.2, 0.3, 0.6, 0, 1);
    leafShape.bezierCurveTo(-0.3, 0.6, -0.25, 0.2, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3d7a2c, roughness: 0.55, side: THREE.DoubleSide });
    [[-1.6, 0.9, 1], [-2.6, -2.2, 0.8]].forEach(([y, a, s]) => {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.copy(stemCurve.getPoint((y + 6.5) / 6.35));
      leaf.rotation.set(0.4, a, 1.1 * Math.sign(a));
      leaf.scale.setScalar(s * 0.9);
      this.group.add(leaf);
    });
    this.setOpen(0);
  }

  // b: 0 = tight bud, 1 = fully open
  setOpen(b) {
    const dir = new THREE.Vector3();
    for (const p of this.petals) {
      const k = ease.inOutCubic(clamp((b - p.delay * 0.55) / 0.55));
      const base = lerp(p.closed, p.opened, k);
      const curl = p.curl * k;
      const R = new THREE.Vector3(Math.cos(p.az), 0, Math.sin(p.az));
      const T = new THREE.Vector3(-Math.sin(p.az), 0, Math.cos(p.az));
      const pos = p.mesh.geometry.attributes.position.array;
      const width = p.width * lerp(0.7, 1, k);
      for (let u = 0; u <= NU; u++) {
        const uu = (u / NU) * 2 - 1;
        const vmax = 1 - 0.16 * uu * uu; // rounded top edge
        // walk up the spine, bending as we go
        let x = R.x * p.r0, y = p.lift * k, z = R.z * p.r0;
        for (let v = 0; v <= NV; v++) {
          const vv = (v / NV) * vmax;
          const half = width * Math.sqrt(Math.max(0, vv * (1.12 - vv))) / 0.56;
          const a = base + curl * vv * vv * 1.4;
          dir.set(R.x * Math.sin(a), Math.cos(a), R.z * Math.sin(a));
          const nx = R.x * Math.cos(a), ny = -Math.sin(a), nz = R.z * Math.cos(a);
          // edges cup toward the centre; open petals roll their edges back
          const cup = -p.cup * uu * uu * half * (1 - 0.8 * k) + 0.35 * k * uu * uu * vv * vv * half;
          const i = (v * (NU + 1) + u) * 3;
          pos[i] = x + T.x * uu * half + nx * cup;
          pos[i + 1] = y + ny * cup;
          pos[i + 2] = z + T.z * uu * half + nz * cup;
          const step = (p.len * vmax) / NV;
          x += dir.x * step; y += dir.y * step; z += dir.z * step;
        }
      }
      p.mesh.geometry.attributes.position.needsUpdate = true;
      p.mesh.geometry.computeVertexNormals();
      p.mesh.geometry.computeBoundingSphere();
    }
  }

  // world positions of petal vertices, used to seed the heart particles
  samplePoints(n, seed = 9) {
    const r = rng(seed);
    const out = [];
    const v = new THREE.Vector3();
    this.group.updateMatrixWorld(true);
    for (let i = 0; i < n; i++) {
      const p = this.petals[Math.floor(r() * this.petals.length)];
      const arr = p.mesh.geometry.attributes.position.array;
      const k = Math.floor(r() * (arr.length / 3)) * 3;
      v.set(arr[k], arr[k + 1], arr[k + 2]).applyMatrix4(p.mesh.matrixWorld);
      out.push(v.x, v.y, v.z);
    }
    return out;
  }
}
