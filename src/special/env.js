// Décor d'océan sans fin partagé par les modes « voile » et « bateaux spéciaux » : îles, phare, couronne de montagnes.
// Le décor se répète tous les 3 km (chaque amer est replacé à son image la plus proche du bateau).
import * as THREE from 'three';
export const PERIOD = 3000;
export function makeIsland(rx, rz, h, col, seed) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, c = new Float32Array(p.count * 3); let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.18 * (rnd() - 0.5) + 0.12 * Math.sin(x * 4 + seed);
    p.setXYZ(i, x * rx * n, Math.max(y, -0.05) * h * (y > 0 ? n : 1), z * rz * n);
    const hh = Math.max(0, y), cc = new THREE.Color(hh < 0.08 ? 0xd9c9a0 : hh < 0.55 ? col : 0x8d8a82); c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
}
export function buildOcean(scene) {
  const grp = new THREE.Group(), marks = [];
  const defs = [[-900, -700, 160, 110, 70, 0x5f8f4e], [1100, -300, 220, 150, 120, 0x7a9a55], [300, 1200, 120, 90, 55, 0x6b8b4c], [-1200, 900, 260, 160, 160, 0x4f7f58], [1300, 1100, 90, 80, 40, 0x93a35e], [-300, -1300, 140, 90, 90, 0x5a8450], [700, 400, 60, 50, 28, 0x8a9a5a]];
  defs.forEach(([x, y, rx, rz, h, col], i) => { const m = makeIsland(rx, rz, h, col, 7 + i * 13); grp.add(m); marks.push({ m, x, y }); });
  const light = new THREE.Group(); const tw = new THREE.Mesh(new THREE.CylinderGeometry(3, 5, 28, 10), new THREE.MeshStandardMaterial({ color: 0xf2f0ea })); tw.position.y = 14; light.add(tw);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4, 8, 10), new THREE.MeshStandardMaterial({ color: 0xc23b2e })); band.position.y = 16; light.add(band);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); lamp.position.y = 30; light.add(lamp);
  light.position.y = 70 * 0.9; const base = new THREE.Group(); base.add(light); grp.add(base); marks.push({ m: base, x: 1100 - 40, y: -300 + 30 });
  const mtn = new THREE.Group(), mm = new THREE.MeshStandardMaterial({ color: 0x7d8ba3, flatShading: true, roughness: 1, fog: true });
  for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, h = 180 + 260 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)), m = new THREE.Mesh(new THREE.ConeGeometry(240 + 60 * Math.sin(i * 3.1), h, 6), mm); m.position.set(Math.cos(a) * 2900, h / 2 - 20, Math.sin(a) * 2900); mtn.add(m); }
  scene.add(grp, mtn);
  return { kind: 'ocean', grp, marks, mtn, dispose() { scene.remove(grp, mtn); grp.traverse(o => { o.geometry && o.geometry.dispose(); }); mtn.traverse(o => { o.geometry && o.geometry.dispose(); }); } };
}

// Côte lointaine, douce et continue (inspirée du plan d'eau de Leucate où s'entraîne le SP80) : plage et cordon de dunes,
// station basse, falaise du cap avec son phare, collines des Corbières puis silhouette des Pyrénées dans la brume.
// Remplace la couronne de « montagnes pyramides » et les îles flottantes. zc : distance de la plage au couloir (côté nord).
export function buildCoast(scene, { zc = -950, x0 = -5000, x1 = 5000 } = {}) {
  const grp = new THREE.Group(), L = x1 - x0, mats = [];
  const ridge = (w, d, nx, nz, hFn, color, z, y0 = 0) => {
    const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), zz = p.getZ(i), t = (zz + d / 2) / d; p.setY(i, y0 + hFn(x, 1 - t)); }
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: false }); mats.push(m);
    const mesh = new THREE.Mesh(g, m); mesh.position.set((x0 + x1) / 2, 0, z); mesh.receiveShadow = true; grp.add(mesh); return mesh;
  };
  const sm = x => x * x * (3 - 2 * x);
  // plage (pente douce qui sort de l'eau) puis dunes basses ondulées
  ridge(L, 70, 200, 6, (x, t) => -0.6 + t * 2.4, 0xe3d3ac, zc - 35);
  ridge(L, 120, 300, 8, (x, t) => 1.8 + Math.max(0, Math.sin(t * Math.PI)) * (4 + 2.5 * Math.sin(x * 0.011) + 1.5 * Math.sin(x * 0.037 + 1)), 0xb9b48a, zc - 130);
  // arrière-pays plat (étang, vignes) puis Corbières et Pyrénées : formes lissées, couleurs de plus en plus pâles (perspective)
  ridge(L * 1.4, 1400, 120, 10, (x, t) => 2 + t * 6, 0x9aa57c, zc - 900);
  ridge(L * 1.8, 1600, 160, 14, (x, t) => sm(Math.min(1, t * 1.2)) * (140 + 90 * Math.sin(x * 0.0011 + 0.5) + 60 * Math.sin(x * 0.0029 + 2) + 25 * Math.sin(x * 0.009)), 0x7f8f84, zc - 2500);
  ridge(L * 2.4, 2000, 200, 16, (x, t) => sm(Math.min(1, t * 1.1)) * (520 + 360 * Math.sin(x * 0.00055 + 1.2) + 180 * Math.sin(x * 0.0017 + 0.4) + 70 * Math.sin(x * 0.006)), 0xa3b0bf, zc - 5200);
  // station basse : bâtiments clairs alignés derrière la plage
  const bx = new THREE.BoxGeometry(1, 1, 1), bm = new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.9 }); mats.push(bm);
  const N = 90, inst = new THREE.InstancedMesh(bx, bm, N), M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(); let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { const x = -1600 + rnd() * 1700, w = 12 + rnd() * 26, h = 6 + rnd() * (rnd() < 0.15 ? 26 : 9); S.set(w, h, 10 + rnd() * 18); P.set(x, h / 2 + 3, zc - 230 - rnd() * 180); M.compose(P, Qn, S); inst.setMatrixAt(i, M); }
  grp.add(inst);
  // falaise du cap (plateau calcaire) et son phare
  ridge(1500, 500, 60, 12, (x, t) => sm(clamp01((x + 750) / 250)) * sm(clamp01(t * 1.6)) * (55 + 6 * Math.sin(x * 0.02)), 0xc8b99a, zc - 300).position.x = 3200;
  const lh = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2f0ea }), red = new THREE.MeshStandardMaterial({ color: 0xc23b2e }); mats.push(white, red);
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 22, 12), white); tw.position.y = 11; lh.add(tw);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.0, 5, 12), red); band.position.y = 19; lh.add(band);
  lh.position.set(3350, 55, zc - 330); grp.add(lh);
  scene.add(grp);
  return { kind: 'coast', grp, dispose() { scene.remove(grp); grp.traverse(o => { o.geometry && o.geometry.dispose(); }); mats.forEach(m => m.dispose()); } };
}
const clamp01 = x => Math.max(0, Math.min(1, x));
