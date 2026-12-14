// Les 8 pare-battages du bateau du joueur : suspendus à la filière (voilier) ou à la main courante du flotteur (semi-rigide),
// repositionnables à tout moment. Une position = { side: -1 bâbord | 1 tribord, f: abscisse / longueur (+ vers l'avant), on }.
import * as THREE from 'three';

export const FENDER_COUNT = 8;
export const F_MIN = -0.46, F_MAX = 0.4;               // zone accrochable (fraction de la longueur)
const EVEN = [-0.34, -0.13, 0.08, 0.29];                 // 4 par bord, répartis sur la partie droite de la coque
export const evenLayout = () => [...EVEN.map(f => ({ side: -1, f, on: true })), ...EVEN.map(f => ({ side: 1, f, on: true }))];
export const presetLayout = side => Array.from({ length: FENDER_COUNT }, (_, i) => ({ side, f: F_MIN + 0.04 + (F_MAX - F_MIN - 0.08) * i / (FENDER_COUNT - 1), on: true }));
// position physique (sim.js) des pare-battages sortis
export const fenderBodies = (cfg, L) => cfg.out ? cfg.slots.filter(s => s.on).map(s => ({ side: s.side, x: s.f * L })) : [];

export function createFenders(model, L) {
  const mount = model.userData.fenderMount, sc = Math.min(1.15, Math.max(0.8, L / 12.4));
  const r = 0.1 * sc, len = 0.42 * sc;
  const body = new THREE.CapsuleGeometry(r, len, 6, 14), mat = new THREE.MeshStandardMaterial({ color: 0xf0643a, roughness: 0.45 });   // corail, comme dans le panneau : bien visibles sur l'eau et sur la coque
  const cap = new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.05, 10), capMat = new THREE.MeshStandardMaterial({ color: 0x1f2c3b, roughness: 0.6 });
  const lineG = new THREE.CylinderGeometry(0.007, 0.007, 1, 4), lineMat = new THREE.MeshStandardMaterial({ color: 0xf0ece0, roughness: 0.8 });
  const items = [];
  for (let i = 0; i < FENDER_COUNT; i++) {
    const g = new THREE.Group(), b = new THREE.Mesh(body, mat), c1 = new THREE.Mesh(cap, capMat), c2 = new THREE.Mesh(cap, capMat), ln = new THREE.Mesh(lineG, lineMat);
    b.castShadow = true; c1.position.y = len / 2 + r; c2.position.y = -len / 2 - r; g.add(b, c1, c2); g.visible = false;
    ln.visible = false; model.add(g, ln); items.push({ g, ln, sway: Math.random() * 6 });
  }
  const A = new THREE.Vector3(), Bv = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
  return {
    set(cfg) {
      items.forEach((it, i) => {
        const s = cfg.slots[i], vis = cfg.out && s.on; it.g.visible = it.ln.visible = vis; if (!vis) return;
        const x = s.f * L, m = mount(x), z = s.side * (m.z + r * 0.85), yc = m.yTop - r - len / 2;
        it.g.position.set(x, yc, z);
        A.set(x, m.ry, s.side * m.rz); Bv.set(x, m.yTop + r * 0.6, z * 0.995); D.subVectors(Bv, A);
        it.ln.position.addVectors(A, Bv).multiplyScalar(0.5); it.ln.scale.set(1, D.length(), 1); it.ln.quaternion.setFromUnitVectors(Y, D.normalize());
      });
    },
    // léger balancement avec le roulis (les pare-battages pendent librement contre la coque)
    update(t, roll) { for (const it of items) if (it.g.visible) it.g.rotation.x = 0.04 * Math.sin(t * 1.3 + it.sway) - roll * 0.3; },
    dispose() { body.dispose(); mat.dispose(); cap.dispose(); capMat.dispose(); lineG.dispose(); lineMat.dispose(); },
  };
}
