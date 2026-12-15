// Modèle 3D du catamaran solaire à moteurs (d'après le SeaZen SRE 23 « Powercat », console centrale) : deux coques
// planantes à bouchain et tableau arrière, nacelle, console de barre avec pare-brise, grand toit photovoltaïque sur montants,
// deux hors-bord électriques qui pivotent (barre) et se relèvent (trim). Pas de foils.
// Repère : x vers l'avant, y vers le haut, z vers tribord ; flottaison au repos y = 0.
import * as THREE from 'three';

// coque planante : bordé de muraille de la lisse au bouchain, fond en V (bouchain → quille), étrave fine, tableau plat.
// Couleurs par sommet : blanc au-dessus de la flottaison, antifouling en dessous, liseré au bouchain.
export function planingHullGeo(L, b, deadrise, deck, cols = { top: 0xf3f5f3, bottom: 0x23456b }) {
  const NS = 30, pts = [], tb = Math.tan(deadrise * Math.PI / 180);
  for (let i = 0; i <= NS; i++) {
    const u = i / NS, x = -L / 2 + u * L;                                       // u = 0 au tableau, 1 à l'étrave
    const fwd = Math.max(0, (u - 0.55) / 0.45);                                  // avant de la coque : affinement
    const half = b / 2 * Math.max(0.02, Math.sqrt(Math.max(0, 1 - fwd * fwd)) * (1 - 0.06 * (1 - u)));
    const chineY = -0.16 + 0.34 * Math.pow(fwd, 1.8);                            // le bouchain remonte vers l'étrave
    const keelY = chineY - half * tb - 0.10 * fwd * (1 - fwd) - 0.02;            // V plus creux à l'avant
    const top = deck + 0.18 * fwd * fwd, flare = 1 + 0.12 * fwd;
    pts.push([
      [x, top, -half * flare * 1.04], [x, chineY + 0.04, -half], [x, chineY, -half * 0.96], [x, keelY, 0],
      [x, chineY, half * 0.96], [x, chineY + 0.04, half], [x, top, half * flare * 1.04],
    ]);
  }
  const M = pts[0].length, pos = [], idx = [];
  for (const r of pts) for (const p of r) pos.push(...p);
  for (let i = 0; i < NS; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b2 = a + 1, c = a + M, d = c + 1; idx.push(a, c, b2, b2, c, d); }
  const cT = pos.length / 3; pos.push(-L / 2, (pts[0][0][1] + pts[0][3][1]) / 2, 0);          // tableau arrière (plat)
  for (let j = 0; j < M - 1; j++) idx.push(cT, j + 1, j);
  for (let i = 0; i < NS; i++) { const a = i * M, b2 = i * M + M - 1, c = (i + 1) * M, d = (i + 1) * M + M - 1; idx.push(a, b2, c, c, b2, d); }   // pont
  const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setIndex(idx);
  const g = g0.toNonIndexed(); g.computeVertexNormals();
  const P = g.attributes.position, C = new Float32Array(P.count * 3), cTop = new THREE.Color(cols.top), cBot = new THREE.Color(cols.bottom);
  for (let i = 0; i < P.count; i += 3) {                                         // couleur par triangle (bord net)
    const y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, c = y < 0.05 ? cBot : cTop;
    for (let k = 0; k < 3; k++) { C[(i + k) * 3] = c.r; C[(i + k) * 3 + 1] = c.g; C[(i + k) * 3 + 2] = c.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}

// coque fine à bouchain rond (utilisée par le modèle du SP80)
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
  x.fillStyle = '#c8ced6'; x.fillRect(0, 0, 512, 256);
  const cw = 512 / 10, ch = 256 / 5;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) {
    const g = x.createLinearGradient(i * cw, j * ch, (i + 1) * cw, (j + 1) * ch); g.addColorStop(0, '#1f3b74'); g.addColorStop(1, '#122451');
    x.fillStyle = g; x.fillRect(i * cw + 2, j * ch + 2, cw - 4, ch - 4);
    x.strokeStyle = 'rgba(190,205,235,.28)'; x.lineWidth = 1;
    for (let k = 1; k < 6; k++) { const yy = j * ch + 2 + k * (ch - 4) / 6; x.beginPath(); x.moveTo(i * cw + 2, yy); x.lineTo((i + 1) * cw - 2, yy); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createSolarCatModel(opts = {}) {
  const L = 7.5, B = 2.5, b = 0.85, g = new THREE.Group(), tilt = new THREE.Group(); g.add(tilt);
  const hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.05 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f5f3, roughness: 0.32, metalness: 0.05 });
  const accent = new THREE.MeshStandardMaterial({ color: opts.accent ?? 0x2a9d8f, roughness: 0.4 });
  const teak = new THREE.MeshStandardMaterial({ color: 0xc49a66, roughness: 0.8 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.55, metalness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc4d6, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xd3d8dd, roughness: 0.3, metalness: 0.85 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.9 });
  const add = (m, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; m.add(o); return o; };
  const zc = B / 2 - b / 2 - 0.02, deckY = 0.62;
  for (const sg of [-1, 1]) {
    add(tilt, planingHullGeo(L, b, 15, deckY, { top: opts.hull ?? 0xf3f5f3, bottom: opts.bottom ?? 0x23456b }), hullMat, 0, 0, sg * zc);
    add(tilt, new THREE.BoxGeometry(L * 0.7, 0.045, 0.02), accent, -L * 0.05, 0.3, sg * (zc + b / 2 + 0.03));   // liseré
  }
  // nacelle : pont entre les coques, plancher teck, bordé de fermeture avant
  const tw = 2 * zc;
  add(tilt, new THREE.BoxGeometry(L * 0.78, 0.14, tw + b * 0.7), white, -0.2, deckY + 0.02, 0);
  add(tilt, new THREE.BoxGeometry(L * 0.66, 0.03, tw + b * 0.45), teak, -0.45, deckY + 0.105, 0);
  add(tilt, new THREE.BoxGeometry(0.06, 0.28, tw + b * 0.8), white, L * 0.37, deckY + 0.12, 0);
  // console centrale, pare-brise, volant, siège de barre ; banquettes arrière, bain de soleil avant
  add(tilt, new THREE.BoxGeometry(0.95, 0.95, 0.95), white, 0.55, deckY + 0.58, 0);
  add(tilt, new THREE.BoxGeometry(0.5, 0.06, 0.7), dark, 0.25, deckY + 1.07, 0).rotation.z = 0.35;
  add(tilt, new THREE.BoxGeometry(0.03, 0.45, 0.98), glass, 0.98, deckY + 1.25, 0).rotation.z = -0.45;
  add(tilt, new THREE.TorusGeometry(0.17, 0.02, 6, 18), dark, 0.18, deckY + 1.18, 0).rotation.y = Math.PI / 2 - 0.4;
  add(tilt, new THREE.BoxGeometry(0.55, 0.5, 0.75), white, -0.55, deckY + 0.36, 0);
  add(tilt, new THREE.BoxGeometry(0.5, 0.12, 0.72), cushion, -0.55, deckY + 0.67, 0);
  for (const sg of [-1, 1]) { add(tilt, new THREE.BoxGeometry(1.6, 0.42, 0.42), white, -2.2, deckY + 0.28, sg * 0.78); add(tilt, new THREE.BoxGeometry(1.55, 0.1, 0.4), cushion, -2.2, deckY + 0.54, sg * 0.78); }
  add(tilt, new THREE.BoxGeometry(1.2, 0.3, tw + 0.2), white, 2.1, deckY + 0.2, 0);
  add(tilt, new THREE.BoxGeometry(1.15, 0.09, tw + 0.1), cushion, 2.1, deckY + 0.39, 0);
  for (const sg of [-1, 1]) { const r = add(tilt, new THREE.CylinderGeometry(0.018, 0.018, 2.4, 6), alu, 2.3, deckY + 0.62, sg * (zc + 0.25)); r.rotation.z = Math.PI / 2; }
  // toit photovoltaïque (T-top) sur quatre montants
  const roofL = 5.0, roofW = B + 0.1, roofY = deckY + 2.12, roofX = -0.55;
  for (const [x, z] of [[1.15, -0.9], [1.15, 0.9], [-2.6, -1.0], [-2.6, 1.0]]) add(tilt, new THREE.CylinderGeometry(0.035, 0.035, roofY - deckY, 8), alu, x, (roofY + deckY) / 2, z);
  const tex = panelTexture(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1.6, 1);
  const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.16, metalness: 0.45 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(roofL, 0.06, roofW), [alu, alu, topMat, white, alu, alu]); roof.position.set(roofX, roofY, 0); roof.castShadow = true; tilt.add(roof);
  add(tilt, new THREE.BoxGeometry(roofL + 0.04, 0.05, roofW + 0.04), accent, roofX, roofY - 0.05, 0);
  // hors-bord électriques sur chaque tableau : pivot de barre (y) puis pivot de trim (z)
  const motors = [];
  for (const sg of [-1, 1]) {
    const steer = new THREE.Group(); steer.position.set(-L / 2 - 0.05, deckY - 0.05, sg * zc); tilt.add(steer);
    const trim = new THREE.Group(); steer.add(trim);
    add(trim, new THREE.BoxGeometry(0.42, 0.42, 0.34), dark, -0.22, 0.12, 0);
    add(trim, new THREE.BoxGeometry(0.36, 0.05, 0.3), accent, -0.22, -0.11, 0);
    add(trim, new THREE.BoxGeometry(0.14, 0.62, 0.08), dark, -0.2, -0.42, 0);
    const torp = add(trim, new THREE.CapsuleGeometry(0.07, 0.3, 4, 10), grey, -0.2, -0.78, 0); torp.rotation.z = Math.PI / 2;
    add(trim, new THREE.BoxGeometry(0.2, 0.2, 0.02), dark, -0.2, -0.93, 0);
    const prop = new THREE.Group(); prop.position.set(-0.42, -0.78, 0); trim.add(prop);
    for (let k = 0; k < 3; k++) { const bl = add(prop, new THREE.BoxGeometry(0.02, 0.3, 0.09), alu, 0, 0, 0); bl.rotation.x = k * 2.094; bl.rotation.y = 0.35; }
    motors.push({ steer, trim, prop });
  }
  g.userData = {
    tilt, motors, roof, L, B, b, zc, deckY, roofY, roofX, roofL, roofW,
    anchors: { helm: new THREE.Vector3(-0.2, deckY + 1.72, 0.0), bow: new THREE.Vector3(L / 2 - 0.9, deckY + 0.9, 0), stern: new THREE.Vector3(-L / 2 + 0.3, deckY + 1.3, 0) },
    // rud : angle de barre (rad), trimDeg : trim des moteurs (°), thr : gaz −1..1
    animate(rud, trimDeg, thr, dt) {
      for (const m of motors) { m.steer.rotation.y = -rud; m.trim.rotation.z = -trimDeg * Math.PI / 180; m.prop.rotation.x += thr * 55 * dt; }
    },
  };
  return g;
}
