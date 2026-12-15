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
