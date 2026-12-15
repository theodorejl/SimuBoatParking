// Modèle 3D du SP80 (trimaran-foiler à kite) et du kite. Repère modèle : x avant, y haut, z tribord.
import * as THREE from 'three';
import { hullGeo } from './solarCat.js';
import { kitePos, DEG } from '../physics/kite.js';

export function createSP80Model(anchorH = 3.0) {
  const g = new THREE.Group(), tilt = new THREE.Group(); g.add(tilt);
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.3 }), red = new THREE.MeshStandardMaterial({ color: 0xc8362c, roughness: 0.4 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.35, metalness: 0.5 }), alu = new THREE.MeshStandardMaterial({ color: 0xcdd3d9, roughness: 0.3, metalness: 0.8 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; tilt.add(m); return m; };
  add(hullGeo(10.5, 0.34, 0.30, 0.55, 1), white, 0, 0.05, 0);
  add(new THREE.BoxGeometry(6.0, 0.06, 0.08), red, 0.2, 0.28, 0.33);
  add(new THREE.BoxGeometry(6.0, 0.06, 0.08), red, 0.2, 0.28, -0.33);
  add(new THREE.SphereGeometry(0.34, 14, 10), carbon, 0.9, 0.62, 0).scale.set(1.6, 0.7, 0.9);                 // bulle du pilote
  const BW = 3.6;                                                                                              // demi-envergure du bras
  add(new THREE.BoxGeometry(0.30, 0.10, 2 * BW), carbon, -0.4, 0.55, 0);                                      // bras en carbone
  for (const sg of [-1, 1]) add(hullGeo(4.2, 0.13, 0.12, 0.2, 1), white, -0.4, 0.02, sg * BW);                // flotteurs
  add(new THREE.CylinderGeometry(0.035, 0.05, anchorH - 0.5, 8), alu, 0.8, (anchorH + 0.5) / 2, 0);           // mât d'attache du kite
  const foils = [];
  for (const sg of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(-0.4, 0, sg * BW); tilt.add(f);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.03), carbon); st.position.y = -0.75; f.add(st);
    const wg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 1.3), carbon); wg.position.y = -1.5; f.add(wg); foils.push(f);
  }
  const rud = new THREE.Group(); rud.position.set(-5.0, 0, 0); tilt.add(rud);
  { const st = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.0, 0.025), carbon); st.position.y = -0.5; rud.add(st); const w = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.8), carbon); w.position.y = -1.0; rud.add(w); }
  g.userData = { tilt, rud, foils, anchor: new THREE.Vector3(0.8, anchorH, 0), anchors: { helm: new THREE.Vector3(1.4, 0.95, 0), bow: new THREE.Vector3(4.6, 0.7, 0) } };
  return g;
}

// Kite : voile courbe (envergure ≈ √(2,6 × surface)), lignes vers le point d'attache, bridage
export function createKiteMesh(area) {
  const span = Math.sqrt(area * 2.6), chord = area / span, NU = 24, NV = 6, grp = new THREE.Group();
  const geo = new THREE.BufferGeometry(), pos = new Float32Array((NU + 1) * (NV + 1) * 3), col = new Float32Array((NU + 1) * (NV + 1) * 3), idx = [];
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const c = (Math.floor(i / 3) % 2) ? [0.9, 0.2, 0.15] : [0.97, 0.97, 0.97], o = (i * (NV + 1) + j) * 3; col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2]; }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide })); mesh.frustumCulled = false; grp.add(mesh);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 3 * 2), 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x20262e })); lines.frustumCulled = false; grp.add(lines);
  const _p = new THREE.Vector3(), l = new THREE.Vector3(), w = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Vector3();
  grp.userData.update = (k, anchor, downDeg, T01) => {
    const [px, py, pz] = kitePos(k); _p.set(anchor.x + px, anchor.y + pz, anchor.z + py);              // kite en repère modèle (z = tribord)
    l.set(px, pz, py).normalize();                                                                     // direction ligne
    const a = downDeg * DEG; w.set(Math.cos(a), 0, Math.sin(a));                                       // sens du vent apparent
    c.copy(w).addScaledVector(l, -w.dot(l)); if (c.lengthSq() < 1e-4) c.set(1, 0, 0); c.normalize();    // corde (vers l'aval du kite)
    s.crossVectors(l, c).normalize();                                                                  // envergure
    const arch = 0.18 * span * (0.6 + 0.4 * T01);
    for (let i = 0; i <= NU; i++) { const u = i / NU * 2 - 1, off = u * span / 2, dip = arch * u * u;
      for (let j = 0; j <= NV; j++) { const v = j / NV - 0.5, shape = 0.07 * chord * Math.sin(Math.PI * (j / NV)) * (1 - u * u), o = (i * (NV + 1) + j) * 3;
        pos[o] = _p.x + s.x * off + c.x * v * chord * -1 - l.x * (dip - shape); pos[o + 1] = _p.y + s.y * off + c.y * v * chord * -1 - l.y * (dip - shape); pos[o + 2] = _p.z + s.z * off + c.z * v * chord * -1 - l.z * (dip - shape); } }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    // lignes : 3 points d'accroche sur l'aile (bord et centre) vers l'ancrage, deux faisceaux
    const lp = lg.attributes.position.array; let q = 0; const tip = (u) => { const i = Math.round((u + 1) / 2 * NU), o = (i * (NV + 1) + NV) * 3; return [pos[o], pos[o + 1], pos[o + 2]]; };
    for (const u of [-1, -0.5, 0, 0.5, 1]) { const t = tip(u); lp[q++] = anchor.x; lp[q++] = anchor.y; lp[q++] = anchor.z; lp[q++] = t[0]; lp[q++] = t[1]; lp[q++] = t[2]; }
    lg.attributes.position.needsUpdate = true; lg.setDrawRange(0, 10);
    return _p;
  };
  return grp;
}

// Fenêtre de vol : quart de sphère de rayon R centré sur le point d'attache, colorée par le facteur de puissance cos(el)·cos(az)
export function createWindowMesh(R) {
  const NA = 30, NE = 15, pos = [], col = [], idx = [];
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NE; j++) {
    const a = (-90 + 180 * i / NA) * DEG, e = (90 * j / NE) * DEG, wf = Math.cos(e) * Math.cos(a);
    pos.push(R * Math.cos(e) * Math.cos(a), R * Math.sin(e), R * Math.cos(e) * Math.sin(a));
    const t = wf, cc = t < 0.5 ? [0.35 + 0.65 * t * 2 * 0.5, 0.85, 0.7 - 0.3 * t * 2] : [0.95, 0.85 - (t - 0.5) * 1.1, 0.4 - (t - 0.5) * 0.2]; col.push(cc[0], cc[1], cc[2]);
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NE; j++) { const a = i * (NE + 1) + j, b = a + 1, c = a + NE + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(g), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, fog: false })); m.add(wire); m.renderOrder = 30; return m;
}
