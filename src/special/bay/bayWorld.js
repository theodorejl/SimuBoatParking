// Décor three.js de la baie de Beaulieu / Saint-Jean-Cap-Ferrat pour SeaZen, construit à partir des données cuites (bayData.js) :
// relief par tuiles de 384 m, relief lointain, bâtiments en trois typologies répétées (villa, immeuble, grand bloc), piscines,
// routes, jetées, arbres, pontons et bateaux au mouillage, feux et balises relevés dans OpenStreetMap.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SLOPE } from './bayData.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (i, j, s = 0) => { let h = (i * 374761393 + j * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), tx = x - i, ty = y - j, u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hex = h => new THREE.Color(h);

// ---------- couleurs du sol ----------
const COL = { forest: hex(0x405e34), pine: hex(0x56713c), maquis: hex(0x74824b), grass: hex(0x78a152), sand: hex(0xe1d4ab), rock: hex(0xb9b09c), crop: hex(0x9aa65a), urban: hex(0xbdb094), rim: hex(0xd3cbb8), dry: hex(0x9a9a62), cliff: hex(0xa59d8a), scree: hex(0xc7bfae) };
function groundColor(out, cl, h, slope, s, x, y) {
  const n1 = vnoise(x * 0.02, y * 0.02, 1), n2 = vnoise(x * 0.09, y * 0.09, 2), n3 = vnoise(x * 0.4, y * 0.4, 3), c = cl & 127;
  if (c === 4) out.copy(COL.sand); else if (c === 5) out.copy(COL.rock); else if (c === 1) out.copy(COL.forest).lerp(COL.pine, n1); else if (c === 2) out.copy(COL.maquis).lerp(COL.dry, n1 * 0.6);
  else if (c === 3) out.copy(COL.grass).lerp(COL.maquis, n1 * 0.5); else if (c === 6) out.copy(COL.crop).lerp(COL.grass, n1);
  else if (c === 7) out.copy(COL.urban).lerp(COL.grass, 0.25 + 0.5 * n1).lerp(COL.maquis, 0.2 * n2);
  else out.copy(COL.pine).lerp(COL.maquis, 0.3 + 0.5 * n1).lerp(COL.dry, 0.25 * n2);                                  // sol non classé : pinède et maquis
  if (slope > 0.75 && c !== 4) out.lerp(COL.cliff, clamp((slope - 0.75) / 0.6, 0, 0.85));                              // falaises, éboulis
  if (h > 450) out.lerp(COL.scree, clamp((h - 450) / 500, 0, 0.7));
  if (s < 2.5 && c !== 4) out.lerp(COL.rim, 0.7 * (1 - s / 2.5));                                                       // liseré de roche et de quai à la ligne d'eau
  out.multiplyScalar(0.9 + 0.2 * n3);
}

// ---------- géométries des typologies de bâtiments ----------
function roofHip(ridge, hgt) {   // toit à quatre pans : base unité (x, z ∈ ±0,5), faîte le long de x de longueur ridge
  const a = -ridge / 2, b = ridge / 2, p = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5], [a, hgt, 0], [b, hgt, 0]];
  const f = [[0, 1, 5, 4], [2, 3, 4, 5], [1, 2, 5], [3, 0, 4]]; return polyGeo(p, f);
}
function roofGable(hgt) {
  const p = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5], [-.5, hgt, 0], [.5, hgt, 0]];
  const f = [[0, 1, 5, 4], [2, 3, 4, 5], [3, 0, 4], [1, 2, 5]]; return polyGeo(p, f);
}
function polyGeo(p, faces) {
  const pos = []; for (const f of faces) { for (let k = 1; k + 1 < f.length; k++) for (const q of [f[0], f[k], f[k + 1]]) pos.push(...p[q]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const unitBox = () => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; };
const FACADE = [0xe9cf9a, 0xe4ad87, 0xf1e5c6, 0xdca664, 0xe8bba5, 0xf4efe4, 0xd9cdb0, 0xeab97f].map(hex);
const ROOF_T = [0xb4553a, 0xa6492f, 0xc4663f, 0xb85f42].map(hex), ROOF_S = [0x6c7078, 0x5d626b].map(hex);

function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; varying vec3 vNr;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLoc = position * isc; vNr = normal;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; varying vec3 vNr;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (abs(vNr.y) < 0.5) {
          float qx = abs(vNr.x) > 0.5 ? vLoc.z : vLoc.x, qy = vLoc.y - 5.0;
          vec2 cell = vec2(fract(qx / 3.4), fract((qy - 0.7) / 3.1));
          float win = step(0.30, cell.x) * step(cell.x, 0.70) * step(0.22, cell.y) * step(cell.y, 0.82) * step(1.2, qy);
          float shu = (step(0.15, cell.x) * step(cell.x, 0.30) + step(0.70, cell.x) * step(cell.x, 0.85)) * step(0.2, cell.y) * step(cell.y, 0.85) * step(1.2, qy);
          float fade = 1.0 - smoothstep(0.18, 0.5, fwidth(qx / 3.4) * 2.0 + fwidth(qy / 3.1) * 2.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.17, 0.24), win * fade * 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.66, 0.58), shu * fade * 0.8);
        }`);
  };
  return m;
}

// ---------- coque simple de bateau de plaisance (voilier avec mât, ou vedette), instanciée ----------
function hullGeo(withMast) {
  // longueur 1 (x de -0,5 à 0,5), largeur 0,3, franc-bord 0,09 ; échelle uniforme = longueur du bateau
  const s = new THREE.Shape(); s.moveTo(-0.5, -0.13); s.lineTo(0.18, -0.15); s.quadraticCurveTo(0.42, -0.1, 0.5, 0); s.quadraticCurveTo(0.42, 0.1, 0.18, 0.15); s.lineTo(-0.5, 0.13); s.lineTo(-0.5, -0.13);
  const col = (g, v) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); return g.index ? g.toNonIndexed() : g; };
  const hull = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }); hull.rotateX(-Math.PI / 2); hull.translate(0, -0.02, 0);
  const parts = [col(hull, 0.97)];
  const cab = new THREE.BoxGeometry(withMast ? 0.34 : 0.4, withMast ? 0.05 : 0.09, withMast ? 0.17 : 0.22); cab.translate(withMast ? -0.08 : -0.06, 0.1 + (withMast ? 0.025 : 0.045), 0); parts.push(col(cab, 0.9));
  { const win = new THREE.BoxGeometry(withMast ? 0.3 : 0.34, 0.022, withMast ? 0.176 : 0.226); win.translate(withMast ? -0.08 : -0.06, 0.1 + (withMast ? 0.03 : 0.05), 0); parts.push(col(win, 0.12)); }
  if (withMast) { const mast = new THREE.CylinderGeometry(0.003, 0.004, 1.15, 5); mast.translate(0.06, 0.1 + 0.575, 0); parts.push(col(mast, 0.7)); }
  else { const fly = new THREE.BoxGeometry(0.2, 0.05, 0.16); fly.translate(-0.12, 0.1 + 0.115, 0); parts.push(col(fly, 0.85)); }
  return mergeGeometries(parts, false);
}

export function buildBayWorld(scene, bay) {
  const J = bay.json, G = bay.grid, nx = G.nx, ny = G.ny, C = G.c, X0 = G.x0, Y0 = G.y0, grp = new THREE.Group(), disposables = [], chunks = [];
  const H = bay.height, CLS = bay.cls, hF = (i, j) => H[j * nx + i] / 20;
  const track = o => { disposables.push(o); return o; };

  // ===== masque des routes (pas d'arbres sur la chaussée) =====
  const roadMask = new Uint8Array(nx * ny);
  for (const r of J.roads) for (let k = 0; k + 3 < r.p.length; k += 2) { const ax = r.p[k], ay = r.p[k + 1], bx = r.p[k + 2], by = r.p[k + 3], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
    for (let t = 0; t <= n; t++) { const i = Math.round((ax + (bx - ax) * t / n - X0) / C), j = Math.round((ay + (by - ay) * t / n - Y0) / C); if (i >= 0 && j >= 0 && i < nx && j < ny) roadMask[j * nx + i] = 1; } }

  // ===== terrain fin par tuiles =====
  const CH = 64, terrMat = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })), tmp = new THREE.Color();
  const normalAt = (i, j) => { const a = hF(Math.max(0, i - 1), j), b = hF(Math.min(nx - 1, i + 1), j), c = hF(i, Math.max(0, j - 1)), d = hF(i, Math.min(ny - 1, j + 1)); return [(a - b) / (2 * C), (c - d) / (2 * C)]; };
  const trees = { pine: [], cyp: [], round: [] };
  for (let cj = 0; cj * CH < ny - 1; cj++) for (let ci = 0; ci * CH < nx - 1; ci++) {
    const i0 = ci * CH, j0 = cj * CH, i1 = Math.min(nx - 1, i0 + CH), j1 = Math.min(ny - 1, j0 + CH), w = i1 - i0 + 1, hh = j1 - j0 + 1; let mx = -1e9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) mx = Math.max(mx, hF(i, j)); if (mx < -1) continue;     // tuile de pleine mer : absente
    const pos = new Float32Array(w * hh * 3), col = new Float32Array(w * hh * 3), nor = new Float32Array(w * hh * 3), idxs = [];
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
      const ii = i0 + i, jj = j0 + j, k = j * w + i, h = hF(ii, jj), x = X0 + ii * C, y = Y0 + jj * C, [gx, gy] = normalAt(ii, jj), sl = Math.hypot(gx, gy), sd = h / SLOPE;
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = y; const nl = Math.hypot(gx, 1, gy); nor[k * 3] = gx / nl; nor[k * 3 + 1] = 1 / nl; nor[k * 3 + 2] = gy / nl;
      if (h < 0) tmp.setRGB(0.62, 0.6, 0.45); else groundColor(tmp, CLS[jj * nx + ii], h, sl, sd, x, y);
      col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
    }
    for (let j = 0; j + 1 < hh; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if ((i + j) & 1) idxs.push(a, c, b, b, c, d); else idxs.push(a, c, d, a, d, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idxs);
    g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, terrMat); grp.add(mesh); disposables.push(g);
    const ck = { cx: X0 + (i0 + i1) / 2 * C, cy: Y0 + (j0 + j1) / 2 * C, meshes: [mesh], mesh };
    chunks.push(ck);
    // arbres de la tuile
    const rng = mulberry(ci * 733 + cj * 91 + 5), tr = { pine: [], cyp: [], round: [] };
    for (let jj = j0; jj < j1; jj++) for (let ii = i0; ii < i1; ii++) {
      const k = jj * nx + ii, h = hF(ii, jj); if (h < 1.2 || (CLS[k] & 128) || roadMask[k]) continue;
      const c = CLS[k] & 127, [gx, gy] = normalAt(ii, jj), sl = Math.hypot(gx, gy); if (sl > 1.15 || h / SLOPE < 5) continue;
      const p = c === 1 ? 0.55 : c === 2 ? 0.32 : c === 3 ? 0.18 : c === 7 ? 0.17 : c === 0 ? 0.5 : 0; if (rng() > p) continue;
      const x = X0 + (ii + rng()) * C, y = Y0 + (jj + rng()) * C, r = rng(), kind = c === 1 || c === 0 ? (r < 0.62 ? 'pine' : r < 0.7 ? 'cyp' : 'round') : c === 7 || c === 3 ? (r < 0.3 ? 'pine' : r < 0.55 ? 'cyp' : 'round') : 'round';
      tr[kind].push([x, bay.hAt(x, y), y, 0.6 + rng() * 0.45, rng() * 6.28, 0.85 + rng() * 0.3]);
    }
    ck.trees = tr;
    for (const kk of Object.keys(tr)) for (const t of tr[kk]) trees[kk].push(t);
    ck.tr = tr;
  }
  // arbres : un InstancedMesh par type et par tuile (le test de visibilité se fait par tuile)
  const crown = (r, sy, y, c) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, sy, 1); g.translate(0, y, 0); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.toNonIndexed(); };
  const trunk = (rt, hgt) => { const g = new THREE.CylinderGeometry(rt * 0.7, rt, hgt, 5); g.translate(0, hgt / 2, 0); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = hex(0x5b4632); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.toNonIndexed(); };
  const cone = (r, hgt, y, c) => { const g = new THREE.ConeGeometry(r, hgt, 6); g.translate(0, y + hgt / 2, 0); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.toNonIndexed(); };
  const TG = {
    pine: mergeGeometries([trunk(0.28, 5.2), crown(3.6, 0.42, 6.2, hex(0x4a6a35)), crown(2.4, 0.4, 7.2, hex(0x557a3b))]),
    cyp: mergeGeometries([trunk(0.2, 1.2), cone(1.15, 8.5, 0.8, hex(0x2f4a2d))]),
    round: mergeGeometries([trunk(0.26, 2.6), crown(2.9, 0.9, 4.2, hex(0x5f8340))]),
  };
  const treeMat = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Vv = new THREE.Vector3(), Sc = new THREE.Vector3(), Yv = new THREE.Vector3(0, 1, 0), cc = new THREE.Color();
  for (const ck of chunks) for (const kk of Object.keys(TG)) {
    const list = ck.tr[kk]; if (!list.length) continue; const im = new THREE.InstancedMesh(TG[kk], treeMat, list.length);
    list.forEach((t, n) => { Q.setFromAxisAngle(Yv, t[4]); Vv.set(t[0], t[1] - 0.3, t[2]); Sc.set(t[3], t[3] * (0.9 + 0.2 * hash(n, 3)), t[3]); M4.compose(Vv, Q, Sc); im.setMatrixAt(n, M4); cc.setScalar(t[5]); cc.r *= 0.96 + 0.1 * hash(n, 7); im.setColorAt(n, cc); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); grp.add(im); ck.meshes.push(im); if (kk !== 'round') ck.treeMeshes = (ck.treeMeshes || []).concat(im); else ck.treeMeshes = (ck.treeMeshes || []).concat(im);
  }
  for (const k of Object.values(TG)) disposables.push(k);

  // ===== relief lointain =====
  { const CO = bay.coarseGrid, cn = CO.nx, cm = CO.ny, pos = new Float32Array(cn * cm * 3), col = new Float32Array(cn * cm * 3), idxs = [];
    const fx0 = X0 - 30, fx1 = X0 + (nx - 1) * C + 30, fy0 = Y0 - 30, fy1 = Y0 + (ny - 1) * C + 30;
    for (let j = 0; j < cm; j++) for (let i = 0; i < cn; i++) {
      const x = CO.x0 + i * CO.c, y = CO.y0 + j * CO.c, k = j * cn + i; let h = bay.coarse[k] / 10; const inside = x > fx0 && x < fx1 && y > fy0 && y < fy1;
      pos[k * 3] = x; pos[k * 3 + 1] = inside ? Math.min(h, bay.hAt(x, y)) - 12 : h; pos[k * 3 + 2] = y;
      const sl = Math.hypot((bay.coarse[j * cn + Math.min(cn - 1, i + 1)] - bay.coarse[j * cn + Math.max(0, i - 1)]) / 10, (bay.coarse[Math.min(cm - 1, j + 1) * cn + i] - bay.coarse[Math.max(0, j - 1) * cn + i]) / 10) / (2 * CO.c);
      if (h < 0) tmp.setRGB(0.55, 0.55, 0.45); else { groundColor(tmp, 0, h, sl, 99, x, y); const dens = vnoise(x * 0.004, y * 0.004, 9); if (dens > 0.62 && h < 300) tmp.lerp(COL.urban, 0.5); }
      col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
    }
    for (let j = 0; j + 1 < cm; j++) for (let i = 0; i + 1 < cn; i++) { const a = j * cn + i, b = a + 1, c = a + cn, d = c + 1; if ((i + j) & 1) idxs.push(a, c, b, b, c, d); else idxs.push(a, c, d, a, d, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idxs); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, terrMat); m.frustumCulled = false; grp.add(m); disposables.push(g); }

  // ===== bâtiments : trois typologies =====
  const bodyG = unitBox(), hipG = roofHip(0.45, 1), gabG = roofGable(1), flatG = unitBox();
  const facMat = track(facadeMaterial()), roofMat = track(new THREE.MeshStandardMaterial({ roughness: 0.9 })), bld = [[], [], []];
  for (const b of J.buildings) bld[b[6]].push(b);
  const bodies = new THREE.InstancedMesh(bodyG, facMat, J.buildings.length); let nb = 0;
  const roofs = [new THREE.InstancedMesh(hipG, roofMat, bld[0].length), new THREE.InstancedMesh(gabG, roofMat, bld[1].length), new THREE.InstancedMesh(flatG, roofMat, bld[2].length)];
  const lowRoof = (b, ty) => ty === 0 ? 0 : 0;
  bld.forEach((list, ty) => list.forEach((b, n) => {
    const [x, y, th, w, d, hgt, , cidx] = b, g0 = bay.hAt(x, y), base = g0 - 5; Q.setFromAxisAngle(Yv, -th);
    // le toit à deux pans suit le grand côté : th porte déjà le grand axe ; hauteur de toit proportionnelle à la plus petite dimension
    Vv.set(x, base, y); Sc.set(w, hgt + 5, d); M4.compose(Vv, Q, Sc); bodies.setMatrixAt(nb, M4); cc.copy(FACADE[cidx % FACADE.length]).multiplyScalar(0.92 + 0.14 * hash(nb, 5)); if (ty === 2) cc.lerp(hex(0xe9e6de), 0.5); bodies.setColorAt(nb, cc); nb++;
    const rh = ty === 0 ? Math.min(3.2, 0.45 * Math.min(w, d) + 0.6) : ty === 1 ? Math.min(3.8, 0.35 * Math.min(w, d)) : 0.6;
    Vv.set(x, g0 + hgt, y); Sc.set(w + (ty === 2 ? 0.4 : 0.6), ty === 2 ? 0.6 : rh, d + (ty === 2 ? 0.4 : 0.6)); if (ty === 0 || ty === 1) { if (w < d) { Q.setFromAxisAngle(Yv, -th + Math.PI / 2); Sc.set(d + 0.6, rh, w + 0.6); } }
    M4.compose(Vv, Q, Sc); roofs[ty].setMatrixAt(n, M4);
    cc.copy(ty === 2 ? hex(0xcfcdc6) : ty === 1 && hash(n, 11) < 0.4 ? ROOF_S[n % 2] : ROOF_T[n % ROOF_T.length]).multiplyScalar(0.92 + 0.16 * hash(n, 13)); roofs[ty].setColorAt(n, cc);
  }));
  bodies.instanceMatrix.needsUpdate = true; bodies.instanceColor.needsUpdate = true; bodies.frustumCulled = false; grp.add(bodies);
  for (const r of roofs) { r.instanceMatrix.needsUpdate = true; if (r.instanceColor) r.instanceColor.needsUpdate = true; r.frustumCulled = false; grp.add(r); }
  [bodyG, hipG, gabG].forEach(g => disposables.push(g));

  // ===== piscines =====
  { const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); const pm = track(new THREE.MeshStandardMaterial({ color: 0x3fb7c9, roughness: 0.15, emissive: 0x0a3a44 })), im = new THREE.InstancedMesh(pg, pm, J.pools.length);
    J.pools.forEach((p, n) => { Q.setFromAxisAngle(Yv, -p[2]); Vv.set(p[0], bay.hAt(p[0], p[1]) + 0.12, p[1]); Sc.set(p[3], 1, p[4]); M4.compose(Vv, Q, Sc); im.setMatrixAt(n, M4); }); im.frustumCulled = false; grp.add(im); disposables.push(pg); }

  // ===== routes =====
  { const pos = [], idxs = []; let v = 0;
    for (const r of J.roads) { const P = r.p, hw = r.w / 2; const pts = []; for (let k = 0; k + 1 < P.length / 2; k++) { const ax = P[k * 2], ay = P[k * 2 + 1], bx = P[k * 2 + 2], by = P[k * 2 + 3], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 8)); for (let t = (k ? 1 : 0); t <= n; t++) pts.push([ax + (bx - ax) * t / n, ay + (by - ay) * t / n]); }
      if (pts.length < 2) continue;
      for (let k = 0; k < pts.length; k++) { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nxn = -dy / L * hw, nyn = dx / L * hw, [x, y] = pts[k];
        for (const sg of [-1, 1]) { const px = x + sg * nxn, py = y + sg * nyn; pos.push(px, Math.max(0.2, bay.hAt(px, py)) + 0.16, py); } }
      for (let k = 0; k + 1 < pts.length; k++) { const a = v + k * 2; idxs.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } v += pts.length * 2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idxs); g.computeVertexNormals();
    const m = track(new THREE.MeshStandardMaterial({ color: 0x6a6a68, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; grp.add(mesh); disposables.push(g); }

  // ===== jetées et pontons =====
  const ribbonBox = (pl, hw, top, bot, color, hwTop = hw) => {
    const pos = [], idxs = []; let v = 0;
    for (let k = 0; k + 1 < pl.length; k++) { const [ax, ay] = pl[k], [bx, by] = pl[k + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const o = (x, y, h, w) => [x - uy * w, y + ux * w, h];
      const c = [o(ax, ay, top, -hwTop), o(ax, ay, top, hwTop), o(bx, by, top, hwTop), o(bx, by, top, -hwTop), o(ax, ay, bot, -hw * 1.35), o(ax, ay, bot, hw * 1.35), o(bx, by, bot, hw * 1.35), o(bx, by, bot, -hw * 1.35)];
      for (const [x, y, h] of c) pos.push(x, h, y);
      const q = (a, b, c2, d) => idxs.push(v + a, v + b, v + c2, v + a, v + c2, v + d); q(0, 1, 2, 3); q(0, 4, 5, 1); q(1, 5, 6, 2); q(2, 6, 7, 3); q(3, 7, 4, 0); v += 8; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idxs); g.computeVertexNormals();
    const m = track(new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide })), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; grp.add(mesh); disposables.push(g); return mesh; };
  for (const pl of J.breakwaters) ribbonBox(pl, 4.5, 3.4, -3, 0x908d86, 3);
  for (const pl of J.piers) if (pl.length >= 2) ribbonBox(pl, 1.1, 0.9, 0.3, 0x8b7355);

  // ===== bateaux au mouillage le long des pontons =====
  { const geoS = hullGeo(true), geoM = hullGeo(false), mat = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); const listS = [], listM = []; const rng = mulberry(77);
    for (const pl of J.piers) for (let k = 0; k + 1 < pl.length; k++) {
      const [ax, ay] = pl[k], [bx, by] = pl[k + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy); if (L < 14) continue; const ux = dx / L, uy = dy / L;
      for (const sg of [-1, 1]) for (let t = 3; t < L - 3; t += 4.4) { if (rng() < 0.12) continue; const len = [7.5, 9, 10.5, 12, 14][Math.floor(rng() * 5)], beam = len * 0.3, off = 1.1 + beam / 2 + 0.4;
        const x = ax + ux * t + -uy * sg * (off + len * 0.05), y = ay + uy * t + ux * sg * (off + len * 0.05); if (bay.hAt(x, y) > -0.5) continue;
        const heading = Math.atan2(uy * 0 + ux * sg, -uy * sg) + 0; // étrave vers le large, perpendiculaire au ponton
        (rng() < 0.65 ? listS : listM).push([x, y, Math.atan2(ux * sg, -uy * sg), len, beam]); }
    }
    for (const [list, g] of [[listS, geoS], [listM, geoM]]) { if (!list.length) continue; const im = new THREE.InstancedMesh(g, mat, list.length);
      list.forEach((b, n) => { Q.setFromAxisAngle(Yv, -b[2]); Vv.set(b[0], 0.08, b[1]); Sc.set(b[3], b[3], b[3]); M4.compose(Vv, Q, Sc); im.setMatrixAt(n, M4); { const r = rng(); if (r < 0.7) cc.setScalar(0.88 + 0.12 * rng()); else if (r < 0.85) cc.setRGB(0.25, 0.32, 0.5); else if (r < 0.95) cc.setRGB(0.55, 0.57, 0.6); else cc.setRGB(0.7, 0.2, 0.18); } im.setColorAt(n, cc); });
      im.frustumCulled = false; grp.add(im); disposables.push(g); } }

  // ===== feux et balises relevés dans OpenStreetMap =====
  const lamps = [], mk = new THREE.Group(); grp.add(mk);
  const lampMat = col => track(new THREE.MeshBasicMaterial({ color: col }));
  // Caractéristiques relevées sur la liste des feux de France (ibiblio.org/lighthouse/fralp.htm) : cap Ferrat Fl W 3 s, tour octogonale de 32 m,
  // lanterne verte, toit blanc ; Saint-Jean Fl(4) W 12 s, tour blanche de 9 m, lanterne rouge ; tête NE de la digue de Beaulieu : éclats rapides
  // rouges, tour blanche de 5 m à bande rouge ; tête SW : tour blanche à bande verte ; Villefranche : éclats rapides, lanterne rouge.
  const PAT = { Q: t => (t % 1) < 0.5, F3: t => (t % 3) < 0.4, F4: t => { const u = t % 12; return u < 5.4 && (u % 1.5) < 0.3; }, G4: t => (t % 4) < 0.6 };
  const mat = c => track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })), WHITE = mat(0xf3f1ea);
  for (const m of J.marks) {
    const g = new THREE.Group(), y0 = Math.max(bay.hAt(m.x, m.y), 0), cyl = (r0, r1, h, y, mt, seg = 12) => { const c = new THREE.Mesh(track(new THREE.CylinderGeometry(r0, r1, h, seg)), mt); c.position.y = y; g.add(c); return c; };
    const lamp = (y, col, pat, r = 0.7) => { const l = new THREE.Mesh(track(new THREE.SphereGeometry(r, 10, 8)), lampMat(col)); l.position.y = y; g.add(l); lamps.push({ m: l, pat: PAT[pat], col }); };
    if (m.type === 'light_major') {   // phare du cap Ferrat (1952) : tour octogonale de pierre blanche de 32 m, galerie, lanterne verte à toit blanc
      cyl(2.9, 3.6, 32, 16, mat(0xe9e3d3), 8); cyl(3.8, 3.8, 0.5, 32.2, mat(0x6e6a62), 8); cyl(1.6, 1.6, 3, 34, mat(0x3f6b4a), 8); lamp(34, 0xfff1b0, 'F3', 1.1); cyl(0.2, 2.2, 1.6, 36.3, WHITE, 8);
    } else if (m.type === 'beacon_cardinal') {   // Le Voet : cardinale ouest, jaune-noir-jaune, deux cônes pointes réunies
      const yel = mat(0xe8c21e), blk = mat(0x151515);
      for (const [a, b, mt] of [[0, 2.2, yel], [2.2, 4.4, blk], [4.4, 6.6, yel]]) cyl(0.38, 0.5, b - a, (a + b) / 2, mt, 10);
      for (const [yy, flip] of [[7.0, false], [8.1, true]]) { const c = new THREE.Mesh(track(new THREE.ConeGeometry(0.55, 1, 10)), blk); c.position.y = yy; c.rotation.z = flip ? Math.PI : 0; g.add(c); }
    } else if (/Saint Jean/.test(m.name)) {   // tête du môle de Saint-Jean : tour blanche de 9 m, lanterne rouge, 4 éclats blancs / 12 s
      cyl(1.7, 2.1, 7.5, 3.75, WHITE); cyl(1.4, 1.4, 1.8, 8.4, mat(0xb8312a)); lamp(8.4, 0xffffff, 'F4', 0.8); cyl(0.1, 1.5, 1, 9.8, mat(0xb8312a));
    } else if (/Villefranche/.test(m.name)) {   // môle de Villefranche : lanterne rouge posée sur un bâtiment blanc, éclats rapides
      cyl(1.8, 2.0, 7, 3.5, WHITE); cyl(1.3, 1.3, 1.8, 7.9, mat(0xb8312a)); lamp(7.9, 0xff6a5a, 'Q', 0.7);
    } else {   // tourelles de la digue de Beaulieu : 5 m, tour blanche à bande rouge (éclats rapides) ou verte
      const red = m.colour === 'red'; cyl(1.0, 1.25, 4, 2, WHITE); cyl(1.0, 1.0, 1.1, 4.5, mat(red ? 0xc9302c : 0x2f9e55)); lamp(5.5, red ? 0xff4a3a : 0x3dff88, red ? 'Q' : 'G4', 0.55);
    }
    g.position.set(m.x, y0, m.y); mk.add(g);
  }

  // ===== texture de distance à la côte (écume et couleur de l'eau près du bord), pixel de 3 m =====
  const SR = 3, sw = Math.ceil(nx * C / SR), sh = Math.ceil(ny * C / SR), sdat = new Uint8Array(sw * sh);
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { const x = X0 - C / 2 + (i + 0.5) * SR, y = Y0 - C / 2 + (j + 0.5) * SR, h = bay.hAt(x, y); sdat[j * sw + i] = h >= 0 ? 0 : h > -3.1 ? Math.round(clamp(-h / SLOPE / 12, 0, 1) * 255) : 255; }
  const shoreTex = new THREE.DataTexture(sdat, sw, sh, THREE.RedFormat, THREE.UnsignedByteType); shoreTex.unpackAlignment = 1; shoreTex.magFilter = shoreTex.minFilter = THREE.LinearFilter; shoreTex.needsUpdate = true;

  scene.add(grp);
  const api = {
    kind: 'bay', grp, bay, marks: [], mtn: { position: { set() {} } }, shore: { tex: shoreTex, rect: new THREE.Vector4(X0 - C / 2, Y0 - C / 2, sw * SR, sh * SR) },
    update(T, cam, range = 2600) {
      for (const l of lamps) l.m.material.color.setHex(l.pat(T) ? l.col : 0x222222);
      for (const ck of chunks) { const d = Math.hypot(ck.cx - cam.x, ck.cy - cam.z), vis = d < range; for (let k = 1; k < ck.meshes.length; k++) ck.meshes[k].visible = vis; }
    },
    dispose() { scene.remove(grp); disposables.forEach(o => o.dispose && o.dispose()); shoreTex.dispose(); },
  };
  return api;
}
