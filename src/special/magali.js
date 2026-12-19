// Magali : une passagère en tenue de ville, assise sur le pont à l'étrave. Elle blêmit quand le bateau la secoue, puis se penche
// par-dessus bord ; chaque vomissement dure un peu plus longtemps que le précédent. Figure en volumes simples, sans texture.
import * as THREE from 'three';
const SKIN = new THREE.Color(0xe9b894), GREEN = new THREE.Color(0xb4c97c), HAIR = 0x5a3a24;
export function createMagali(ud) {
  const g = new THREE.Group(), x0 = 2.3, y0 = ud.deckY, M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  g.position.set(x0, y0, 0); g.userData.keep = true; ud.tilt.add(g);
  const jeans = M(0x3b5b8a), top = M(0xd9617a), coat = M(0xd8c8a8), skin = M(SKIN.getHex(), 0.6), shoe = M(0xf4f4f0, 0.5), hair = M(HAIR);
  const cap = (r, l, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 8), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
  for (const z of [-0.1, 0.1]) { g.add(cap(0.085, 0.5, jeans, 0.3, 0.1, z, 0, 0, Math.PI / 2)); const sh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), shoe); sh.scale.set(1.5, 0.8, 1); sh.position.set(0.68, 0.09, z); g.add(sh); }
  const up = new THREE.Group(); up.position.set(0, 0.14, 0); g.add(up);               // le haut du corps pivote au bassin
  up.add(cap(0.17, 0.26, top, 0, 0.3, 0)); up.add(cap(0.19, 0.12, coat, 0, 0.36, 0));      // buste, veste claire
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), skin); head.position.set(0.02, 0.77, 0); up.add(head);
  for (const z of [-0.05, 0.05]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), M(0x20242c, 0.4)); e.position.set(0.115, 0.79, z); up.add(e); }
  const h2 = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hair); h2.position.set(-0.02, 0.8, 0); up.add(h2);
  up.add(cap(0.05, 0.16, hair, -0.17, 0.7, 0, 0, 0, 0.5));                                   // queue de cheval
  for (const z of [-0.2, 0.2]) up.add(cap(0.05, 0.3, coat, 0.1, 0.22, z, 0, 0, -0.5));       // bras vers les genoux
  const mat = new THREE.MeshBasicMaterial({ color: 0xc3cf5a }), geo = new THREE.SphereGeometry(0.045, 6, 5), parts = [];
  for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.userData.keep = true; ud.tilt.add(m); parts.push({ m, v: new THREE.Vector3(), t: 0 }); }
  let vt = 0, vd = 1, ph = 0, acc = 0, nb = 0, k = 0;
  const mouth = new THREE.Vector3();
  return {
    vomit(n) { vt = vd = 1.1 + 0.12 * Math.min(n, 8); nb = 16 + 5 * n; acc = 0; },
    update(dt, vom, nau) {
      ph += dt; const p = clamp01(nau), sick = Math.max(p, vt > 0 ? 1 : 0);
      skin.color.copy(SKIN).lerp(GREEN, clamp01(p * 0.9 + vom * 0.06));
      let lean = 0.1 * p + 0.04 * Math.sin(ph * 1.7), side = 0.05 * Math.sin(ph * 1.1) * (0.4 + p), fw = 0.05 + 0.18 * p;
      if (vt > 0) {
        vt -= dt; const u = 1 - Math.max(0, vt) / vd, bell = Math.sin(Math.PI * Math.min(1, u * 1.15));
        side = 0.15 + 0.4 * bell; fw = 0.55 * bell; lean = 0.15 + 0.2 * bell + 0.06 * Math.sin(ph * 26);
        acc += dt * nb / vd * (u > 0.15 && u < 0.85 ? 1 : 0);
        while (acc >= 1) { acc -= 1; const q = parts[k++ % parts.length]; mouth.set(0.15, 0.78, 0).applyMatrix4(up.matrixWorld); ud.tilt.worldToLocal(mouth); q.m.position.copy(mouth); q.v.set(0.5 + Math.random() * 0.6, 0.9 + Math.random() * 0.8, 1.6 + Math.random() * 1.0); q.t = 1.3; q.m.visible = true; }
      }
      up.rotation.set(side, 0, -fw - lean * 0.2); head.rotation.z = -0.5 * (fw + lean) * (vt > 0 ? 1 : 0.4);
      for (const q of parts) if (q.t > 0) { q.t -= dt; q.v.y -= 9.8 * dt; q.m.position.addScaledVector(q.v, dt); if (q.t <= 0 || q.m.position.y < y0 - 0.35) { q.t = 0; q.m.visible = false; } }
      up.updateMatrixWorld(true);
    },
  };
}
const clamp01 = x => Math.max(0, Math.min(1, x));
