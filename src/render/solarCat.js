// Modèle 3D du catamaran solaire (type SeaZen SRE23 « Powercat ») : deux coques fines, pont, rouf, grand toit photovoltaïque,
// deux moteurs-pods, deux foils en T rétractables. Repère : x vers l'avant, y vers le haut, z vers tribord ; flottaison y = 0.
import * as THREE from 'three';

export function hullGeo(L, wMax, draft, deck, sign) {
  const NS = 28, NA = 10, pts = [], idx = [];
  for (let i = 0; i <= NS; i++) {
    const u = -1 + 2 * i / NS, t = Math.abs(u);
    const wp = u >= 0 ? Math.pow(Math.max(0, 1 - Math.pow(u, 1.7)), 0.8) : Math.pow(Math.max(0, 1 - Math.pow(-u, 2.6)), 0.6);   // finesse : étrave plus pointue que l'arrière
    const w = Math.max(0.01, wMax * wp), d = Math.max(0.02, draft * (1 - Math.pow(t, 3.2)) * (u > 0 ? 1 - 0.35 * u * u : 1)), top = deck + 0.22 * u * u * (u > 0 ? 1 : 0.4);
    const x = u * L / 2, row = [];
    row.push([x, top, -w]);
    for (let k = 0; k <= NA; k++) { const a = Math.PI * k / NA; row.push([x, -d * Math.sin(a), -w * Math.cos(a)]); }
    row.push([x, top, w]); pts.push(row);
  }
  const M = pts[0].length, pos = [];
  for (const r of pts) for (const p of r) pos.push(p[0], p[1], p[2]);
  for (let i = 0; i < NS; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = (i + 1) * M + j, d = (i + 1) * M + (j + 1) % M; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.translate(0, 0, 0); return g;
}

function panelTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#0d1c3d'; x.fillRect(0, 0, 512, 256);
  const cw = 512 / 12, ch = 256 / 6;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) {
    const g = x.createLinearGradient(i * cw, j * ch, (i + 1) * cw, (j + 1) * ch); g.addColorStop(0, '#1d3a78'); g.addColorStop(1, '#10224f');
    x.fillStyle = g; x.fillRect(i * cw + 2, j * ch + 2, cw - 4, ch - 4);
    x.strokeStyle = 'rgba(190,205,235,.35)'; x.lineWidth = 1; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(i * cw + 2 + k * (cw - 4) / 4, j * ch + 2); x.lineTo(i * cw + 2 + k * (cw - 4) / 4, (j + 1) * ch - 2); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createSolarCatModel(opts = {}) {
  const L = 7.5, B = 2.5, hullW = 0.34, g = new THREE.Group(), tilt = new THREE.Group(); g.add(tilt);
  const white = new THREE.MeshStandardMaterial({ color: opts.hull ?? 0xf4f6f4, roughness: 0.35, metalness: 0.05 });
  const accent = new THREE.MeshStandardMaterial({ color: opts.accent ?? 0x1f8a8a, roughness: 0.4 });
  const teak = new THREE.MeshStandardMaterial({ color: 0xb48a56, roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.6, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x223a4a, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.8 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xc9d0d6, roughness: 0.3, metalness: 0.8 });
  const add = (m, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; m.add(o); return o; };
  const zc = B / 2 - hullW - 0.05, deckY = 0.62;
  for (const sg of [-1, 1]) {
    const h = hullGeo(L, hullW, 0.42, deckY, sg); h.computeVertexNormals(); const m = add(tilt, h, white, 0, 0, sg * zc);
    add(tilt, new THREE.BoxGeometry(L * 0.62, 0.05, 0.05), accent, -L * 0.04, 0.34, sg * (zc + hullW * 0.97));   // liseré de coque
  }
  // pont-nacelle entre les coques, plancher teck
  add(tilt, new THREE.BoxGeometry(L * 0.74, 0.12, B - 2 * hullW + 0.5), white, -0.15, deckY + 0.06, 0);
  add(tilt, new THREE.BoxGeometry(L * 0.56, 0.03, B - 2 * hullW + 0.2), teak, -0.5, deckY + 0.135, 0);
  // rouf de pilotage vitré
  const roof0 = 2.55;
  add(tilt, new THREE.BoxGeometry(2.2, 0.9, 1.45), white, 0.85, deckY + 0.62, 0);
  add(tilt, new THREE.BoxGeometry(0.05, 0.55, 1.35), glass, 1.98, deckY + 0.92, 0).rotation.z = -0.5;
  for (const sg of [-1, 1]) add(tilt, new THREE.BoxGeometry(1.7, 0.4, 0.04), glass, 0.9, deckY + 0.85, sg * 0.74);
  // poste de barre et banquettes
  add(tilt, new THREE.BoxGeometry(0.45, 0.5, 0.9), dark, 0.2, deckY + 0.4, 0);
  for (const sg of [-1, 1]) add(tilt, new THREE.BoxGeometry(1.8, 0.35, 0.34), teak, -1.9, deckY + 0.3, sg * 0.82);
  // montants et grand toit photovoltaïque
  const roofL = 6.3, roofW = B + 0.25, roofY = roof0 + 0.42;
  for (const [x, z] of [[2.7, -1.0], [2.7, 1.0], [-0.1, -1.1], [-0.1, 1.1], [-2.9, -1.0], [-2.9, 1.0]]) add(tilt, new THREE.CylinderGeometry(0.035, 0.035, roofY - deckY - 0.1, 8), alu, x, (roofY + deckY) / 2, z);
  const tex = panelTexture(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2.2, 1.1);
  const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.18, metalness: 0.5 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(roofL, 0.07, roofW), [alu, alu, topMat, alu, alu, alu]); roof.position.set(-0.05, roofY, 0); roof.castShadow = true; tilt.add(roof);
  add(tilt, new THREE.BoxGeometry(roofL - 0.1, 0.05, roofW - 0.1), white, -0.05, roofY - 0.04, 0);
  // moteurs-pods électriques à l'arrière de chaque coque
  const pods = [];
  for (const sg of [-1, 1]) {
    const pod = new THREE.Group(); pod.position.set(-L / 2 + 0.55, 0.25, sg * zc); tilt.add(pod);
    add(pod, new THREE.BoxGeometry(0.28, 0.5, 0.2), dark, 0, 0.1, 0);
    add(pod, new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), dark, 0, -0.35, 0);
    const torp = add(pod, new THREE.CapsuleGeometry(0.075, 0.35, 4, 8), alu, 0, -0.62, 0); torp.rotation.z = Math.PI / 2;
    const prop = new THREE.Group(); prop.position.set(-0.28, -0.62, 0); pod.add(prop);
    for (let k = 0; k < 3; k++) { const b = add(prop, new THREE.BoxGeometry(0.01, 0.24, 0.05), alu, 0, 0, 0); b.rotation.x = k * 2.094; }
    pods.push({ pod, prop });
  }
  // foils en T rétractables (un par coque, au centre de gravité)
  const foils = [];
  for (const sg of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(-0.45, 0, sg * zc); tilt.add(f);
    add(f, new THREE.BoxGeometry(0.16, 1.0, 0.035), alu, 0, -0.5, 0);
    add(f, new THREE.BoxGeometry(0.22, 0.03, 1.0), alu, 0, -1.0, 0);
    foils.push(f);
  }
  g.userData = {
    tilt, foils, pods, roof, L, B, hullW, zc, deckY,
    anchors: { helm: new THREE.Vector3(1.55, deckY + 1.38, 0.0), bow: new THREE.Vector3(L / 2 - 0.6, deckY + 0.9, 0), stern: new THREE.Vector3(-L / 2 + 0.3, deckY + 1.3, 0) },
    // foils : fd 0 = rentrés (remontés dans la coque), 1 = sortis ; phi = fraction du poids portée
    animate(fd, phi, thr, dt) {
      for (const f of foils) { f.position.y = (1 - fd) * 1.05; f.visible = fd > 0.02; }
      for (const p of pods) p.prop.rotation.x += thr * 40 * dt;
    },
  };
  return g;
}
