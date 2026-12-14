// Semi-rigide : le pont autovideur doit se voir d'en haut (triangles tournés vers le haut), sinon on voit l'eau à travers la coque.
import * as THREE from 'three';
import { BOATS } from '../src/physics/boats.js';
import { createRibModel } from '../src/render/ribModel.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const rib = BOATS.find(b => b.id === 'rib10'), m = createRibModel(rib, { dynamic: false });
const DECK = new THREE.Color(0xc9ccc8);   // couleur du pont dans ribModel.js (même conversion de couleur)
let up = 0, down = 0, area = 0, minY = 9, maxY = -9;
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
m.traverse(o => {
  const g = o.isMesh && o.geometry, pos = g && g.attributes.position, col = g && g.attributes.color; if (!pos || !col) return;
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const same = [0, 1, 2].every(k => Math.abs(col.getX(i + k) - DECK.r) < 1e-3 && Math.abs(col.getY(i + k) - DECK.g) < 1e-3 && Math.abs(col.getZ(i + k) - DECK.b) < 1e-3);
    if (!same) continue;
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)); const ar = n.length() / 2; if (ar < 1e-9) continue;
    n.normalize(); if (n.y > 0.5) { up++; area += ar; } else down++; minY = Math.min(minY, a.y, b.y, c.y); maxY = Math.max(maxY, a.y, b.y, c.y);
  }
});
ok('pont : tous les triangles tournés vers le haut', up > 100 && down === 0, up + ' vers le haut, ' + down + ' vers le bas');
ok('pont : surface plausible pour 10 m', area > 8 && area < 30, area.toFixed(1) + ' m²');
ok('pont : au-dessus de la flottaison, sous le haut des flotteurs', minY > 0.1 && maxY < 0.6, minY.toFixed(2) + ' à ' + maxY.toFixed(2) + ' m');
process.exit(fail ? 1 : 0);
