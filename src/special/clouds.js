// Nuages du jeu solaire : des cumulus noirs (production ×0,14) et des voiles minces (×0,55) dérivent avec le vent.
// L'ombre est décalée à l'opposé du soleil : alt / tan(hauteur du soleil). Sous l'ombre, les panneaux produisent moins.
import * as THREE from 'three';
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const DARK_K = 0.14, THIN_K = 0.55;

export function createClouds(scene, { density = 2, windFromRad = 0, windMs = 6, sunDir, elevDeg, seed = 1 } = {}) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const list = [], grp = new THREE.Group(); scene.add(grp);
  const el = Math.max(8, elevDeg) * Math.PI / 180, hs = Math.hypot(sunDir.x, sunDir.z) || 1, sx = sunDir.x / hs, sz = sunDir.z / hs;
  const dirX = -Math.sin(windFromRad) , dirY = Math.cos(windFromRad);          // vers où va le vent (repère monde x, y = z écran)
  const cloudMat = d => new THREE.MeshStandardMaterial({ color: d ? 0x3b4049 : 0xe4e9f0, roughness: 1, flatShading: true, transparent: !d, opacity: d ? 1 : 0.85, fog: true });
  const shGeo = new THREE.CircleGeometry(1, 40);
  function spawn(cx, cy, forceDark, atDist) {
    const dark = forceDark ?? rnd() < 0.62, r = dark ? 110 + rnd() * 140 : 220 + rnd() * 160, alt = 180 + rnd() * 90;
    const ang = rnd() * Math.PI * 2, d = atDist ?? 1100 + rnd() * 500;
    // les nuages arrivent plutôt de face au vent : on les place au vent du bateau
    const bias = Math.atan2(-dirY, -dirX), a = bias + (rnd() - 0.5) * 2.2 + (rnd() < 0.2 ? ang : 0);
    const c = { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r, alt, dark, k: dark ? DARK_K : THIN_K, vx: dirX * windMs * 0.6, vy: dirY * windMs * 0.6, mesh: new THREE.Group() };
    const m = cloudMat(dark);
    for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), m), k = r * (0.35 + 0.25 * rnd()); b.scale.set(k * 1.4, k * (dark ? 0.55 : 0.32), k); b.position.set((rnd() - 0.5) * r * 1.3, (rnd() - 0.3) * r * 0.18, (rnd() - 0.5) * r * 1.0); c.mesh.add(b); }
    c.mesh.position.set(c.x, alt, c.y); grp.add(c.mesh);
    const sh = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: dark ? 0.34 : 0.14, depthWrite: false, fog: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.setScalar(r); sh.renderOrder = 25; grp.add(sh); c.shadow = sh;
    list.push(c); return c;
  }
  const off = c => { const o = c.alt / Math.tan(el); return { x: c.x - sx * o, y: c.y - sz * o }; };
  function place(c) { const o = off(c); c.mesh.position.set(c.x, c.alt, c.y); c.shadow.position.set(o.x, 0.35, o.y); }
  return {
    list, group: grp,
    update(dt, bx, by) {
      // régulation du nombre de nuages autour du bateau
      const want = [0, 2, 4][density] ?? 0, near = list.filter(c => Math.hypot(c.x - bx, c.y - by) < 2200).length;
      if (near < want && rnd() < dt * 0.8) spawn(bx, by);
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i]; c.x += c.vx * dt; c.y += c.vy * dt;
        if (Math.hypot(c.x - bx, c.y - by) > 2700) { grp.remove(c.mesh, c.shadow); c.mesh.traverse(o => o.geometry && o.geometry.dispose()); c.shadow.material.dispose(); list.splice(i, 1); continue; }
        place(c);
      }
    },
    spawn(x, y, dark, dist) { const c = spawn(x, y, dark, dist); place(c); return c; },
    // facteur d'ensoleillement sous les ombres (produit des nuages) et nuage le plus proche (pour l'alerte)
    shadowK(x, y) {
      let k = 1; for (const c of list) { const o = off(c), d = Math.hypot(x - o.x, y - o.y); k *= 1 - (1 - c.k) * (1 - sstep(c.r * 0.7, c.r, d)); } return k;
    },
    shadowCenter: off,
    nearestAhead(x, y, h) {
      let best = null;
      for (const c of list) { if (c.dark === false) continue; const o = off(c), dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) - c.r, ahead = Math.cos(h) * dx + Math.sin(h) * dy;
        if (ahead > 0 && d < 900 && (!best || d < best.d)) best = { d: Math.max(0, d), c }; }
      return best;
    },
    dispose() { scene.remove(grp); grp.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) o.material.dispose(); }); list.length = 0; },
  };
}
