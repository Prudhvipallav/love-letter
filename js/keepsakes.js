// The two endings: a diamond ring (couple) and an envelope with a letter
// (friends and everyone else).
import * as THREE from 'three';
import { TAU } from './util.js';

function softTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.8)'); grd.addColorStop(0.4, 'rgba(255,255,255,0.18)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function starTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.15, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
  g.globalCompositeOperation = 'lighter';
  for (const [w, a] of [[s, 0], [s * 0.6, Math.PI / 4]]) {
    g.save(); g.translate(s / 2, s / 2); g.rotate(a);
    const l = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,0.9)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = l; g.fillRect(-w / 2, -1.5, w, 3); g.rotate(Math.PI / 2); g.fillRect(-w / 2, -1.5, w, 3);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Ring {
  constructor() {
    this.group = new THREE.Group();
    const gold = new THREE.MeshPhysicalMaterial({ color: 0xf5c77e, metalness: 1, roughness: 0.22, envMapIntensity: 1.3, clearcoat: 0.3 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 40, 160), gold);
    band.scale.set(1, 1, 1.9); // a wider, flatter band
    this.group.add(band);

    // setting: a small basket of six prongs
    const head = new THREE.Group();
    head.position.y = 0.53;
    this.group.add(head);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.08, 32), gold);
    collar.position.y = 0.03;
    head.add(collar);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.24, 8), gold);
      prong.position.set(Math.cos(a) * 0.12, 0.14, Math.sin(a) * 0.12);
      prong.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      head.add(prong);
    }

    // brilliant-cut stone: a faceted lathe
    const profile = [
      [0.0, -0.17], [0.05, -0.12], [0.165, -0.005], [0.172, 0.0], [0.172, 0.018], [0.135, 0.075], [0.09, 0.098], [0.0, 0.098],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const stoneGeo = new THREE.LatheGeometry(profile, 16).toNonIndexed();
    stoneGeo.computeVertexNormals();
    this.stoneMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0, roughness: 0, transmission: 1, thickness: 0.35, ior: 2.42,
      dispersion: 4, specularIntensity: 1, envMapIntensity: 3.5, flatShading: true, attenuationColor: 0xf2f6ff,
    });
    this.stone = new THREE.Mesh(stoneGeo, this.stoneMat);
    this.stone.position.y = 0.24;
    this.stone.scale.setScalar(1.35);
    head.add(this.stone);
    this.stoneWorld = new THREE.Vector3();

    // sparkles that blink on the stone
    const tex = starTexture();
    this.sparkles = Array.from({ length: 7 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: i % 2 ? 0xfff3d6 : 0xe8f0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const a = (i / 7) * TAU;
      s.position.set(Math.cos(a) * 0.1, 0.05 + (i % 3) * 0.02, Math.sin(a) * 0.1);
      s.userData.ph = i * 1.37;
      this.stone.add(s);
      return s;
    });
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: 0xffe2b8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
    this.glow.scale.setScalar(2.4);
    this.group.add(this.glow);
  }

  update(t, intensity = 1) {
    for (const s of this.sparkles) {
      const k = Math.max(0, Math.sin(t * 2.3 + s.userData.ph)) ** 6;
      s.material.opacity = k * intensity;
      s.scale.setScalar(0.05 + 0.22 * k * intensity);
      s.material.rotation = t * 0.6 + s.userData.ph;
    }
    this.stone.getWorldPosition(this.stoneWorld);
  }
}

function letterCanvas(card, w, h, kind) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const paper = g.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, '#fbf3e6'); paper.addColorStop(1, '#efe0c8');
  g.fillStyle = paper; g.fillRect(0, 0, w, h);
  // paper grain
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(120,90,60,${Math.random() * 0.04})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
  if (kind === 'envelope') {
    g.strokeStyle = 'rgba(150,110,80,0.35)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2, h * 0.45); g.lineTo(w, h); g.stroke();
    g.fillStyle = '#5b4636';
    g.font = `${Math.round(h * 0.11)}px "Great Vibes", cursive`;
    g.textAlign = 'center';
    g.fillText(`for ${card.to}`, w / 2, h * 0.86);
  } else {
    g.strokeStyle = 'rgba(160,120,90,0.25)'; g.lineWidth = 2;
    g.strokeRect(w * 0.04, h * 0.06, w * 0.92, h * 0.88);
    g.fillStyle = '#4a3326'; g.textAlign = 'center';
    g.font = `${Math.round(h * 0.16)}px "Great Vibes", cursive`;
    g.fillText(`Dear ${card.to}`, w / 2, h * 0.42);
    g.font = `italic ${Math.round(h * 0.07)}px "Cormorant Garamond", Georgia, serif`;
    g.fillStyle = '#7a5d4a';
    g.fillText('a few words I wanted you to keep', w / 2, h * 0.62);
    g.fillText(`with love, ${card.from}`, w / 2, h * 0.8);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Envelope {
  constructor(card, colors) {
    this.group = new THREE.Group();
    const W = 1.6, H = 1.05;
    const warmPaper = { emissive: new THREE.Color(0x6b4a2a), emissiveIntensity: 0.3 };
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xf4e7d2, roughness: 0.85, side: THREE.DoubleSide, ...warmPaper });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: letterCanvas(card, 1024, 672, 'envelope'), roughness: 0.85, ...warmPaper }));
    front.position.z = 0.012;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), paperMat);
    back.position.z = -0.012;
    // flap: a triangle hinged on the top edge
    const tri = new THREE.Shape();
    tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, -H * 0.58); tri.closePath();
    this.flap = new THREE.Group();
    this.flap.position.set(0, H / 2, 0.016);
    const flapMesh = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: 0xead9bd, roughness: 0.8, side: THREE.DoubleSide, ...warmPaper }));
    this.flap.add(flapMesh);
    // wax seal
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 32), new THREE.MeshStandardMaterial({ color: new THREE.Color(colors.petal), roughness: 0.35, metalness: 0.1, emissive: new THREE.Color(colors.glow), emissiveIntensity: 0.15 }));
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0, -H * 0.55, 0.012);
    this.flap.add(seal);
    this.seal = seal;

    this.letter = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.9, H * 0.92), new THREE.MeshStandardMaterial({ map: letterCanvas(card, 1024, 680, 'letter'), roughness: 0.9, emissive: 0xffe6c4, emissiveIntensity: 0.2 }));
    this.letter.position.z = 0.0;
    this.letterRest = new THREE.Vector3(0, 0, 0);

    this.group.add(back, this.letter, front, this.flap);
    this.all = [front, back, flapMesh, seal];
  }

  setOpacity(a) {
    for (const m of this.all) {
      m.material.transparent = a < 1;
      m.material.opacity = a;
    }
  }
}
