// Catamaran de croisière procédural. Axes locaux : +x avant, +y haut, +z tribord ; origine au centre, y=0 = flottaison.
// Même interface que createBoatModel : userData.wheels / levers (2 manettes) / anchors / fb / fenderMount / outline (+ plan).
// Deux coques fines (axe à ±d, comme la physique : catGeom), nacelle et carré entre les deux, poste de barre surélevé
// contre la cloison arrière tribord, bimini rigide, trampoline à l'avant entre les étraves, jupes arrière en escalier.
import * as THREE from 'three';
import { Batch, mat4, matDir } from './batch.js';
import { catGeom } from '../physics/boats.js';

const M = {};
function mats() {
  if (M.gel) return M;
  M.gel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.14 });
  M.matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  M.metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.26 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0x0d1a24, roughness: 0.05, metalness: 0.4, clearcoat: 1 });
  M.red = new THREE.MeshBasicMaterial({ color: 0xff3030 }); M.green = new THREE.MeshBasicMaterial({ color: 0x30ff70 });
  return M;
}
const WHITE = 0xf7f6f2, NONSKID = 0xe6e2d6, TEAK = 0xb3875a, ANTIF = 0x1f2c3b, CANVAS = 0x24344c, STEEL = 0xe4e8ec, ALU = 0xd5dae0, BLACK = 0x1b1d20, NET = 0x2c3238;

function hullData(boat) {
  const L = boat.loa, B = boat.beam, { d, rh } = catGeom(boat);
  const fbMid = 0.5 + 0.06 * L, hd = Math.min(0.5 * boat.draft, 0.04 * L + 0.1);   // franc-bord ; creux de la coque (sans la quille)
  const st = t => {   // t : 0 = arrière, 1 = étrave
    const w = rh * (t < 0.5 ? 0.86 + 0.14 * Math.sin(t / 0.5 * Math.PI / 2) : Math.max(0.006, 1 - Math.pow((t - 0.5) / 0.5, 1.9)));
    const fb = fbMid * (1 + 0.1 * t * t) * (t < 0.07 ? 0.5 + 0.5 * t / 0.07 : 1);   // jupe arrière plus basse (marches)
    const dep = hd * (t < 0.9 ? 1 : Math.max(0.15, 1 - (t - 0.9) / 0.1 * 0.85));
    return { t, x: (t - 0.5) * L, w, fb, d: dep };
  };
  const clampT = x => Math.max(0, Math.min(1, x / L + 0.5));
  return { L, B, d, rh, fbMid, hd, st, wAt: x => st(clampT(x)).w, fbAt: x => st(clampT(x)).fb };
}

// une demi-coque lofée (bordé extérieur + intérieur, pont, tableau), centrée en z = zc
function hullGeo(H, zc, hullCol, accent) {
  const N = 48, S = []; for (let i = 0; i <= N; i++) S.push(H.st(i / N));
  const rows = s => {
    const R = [[s.w, s.fb, hullCol], [s.w, s.fb * 0.86, hullCol], [s.w, s.fb * 0.86, accent], [s.w, s.fb * 0.8, accent], [s.w, s.fb * 0.8, hullCol],
      [s.w * 0.97, 0.1, hullCol], [s.w * 0.97, 0.1, accent], [s.w * 0.96, 0.035, accent], [s.w * 0.96, 0.035, ANTIF]];
    for (let k = 1; k <= 7; k++) { const ph = k / 7 * Math.PI / 2; R.push([s.w * 0.96 * Math.pow(Math.cos(ph), 0.8), -s.d * Math.pow(Math.sin(ph), 1.4), ANTIF]); }
    return R;
  };
  const K = rows(S[0]).length, tmp = new THREE.Color(), pos = [], col = [], idx = [];
  const mk = (p, c, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g.toNonIndexed(); };
  for (const sg of [1, -1]) {
    const base = pos.length / 3;
    for (const s of S) for (const [z, y, c] of rows(s)) { pos.push(s.x, y, zc + z * sg); tmp.set(c); col.push(tmp.r, tmp.g, tmp.b); }
    for (let i = 0; i < N; i++) for (let j = 0; j < K - 1; j++) { const a = base + i * K + j, b = a + 1, c = a + K, e = c + 1; if (sg > 0) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e); }
  }
  const out = [mk(pos, col, idx)];
  // tableau arrière
  const r0 = rows(S[0]), ring = [...r0.map(r => [r[0], r[1]]), ...r0.slice(0, -1).reverse().map(r => [-r[0], r[1]])];
  const tp = [S[0].x, (S[0].fb - S[0].d) / 2, zc]; tmp.set(hullCol); const tcol = [tmp.r, tmp.g, tmp.b], ti = [];
  ring.forEach(([z, y]) => { tp.push(S[0].x, y, zc + z); tmp.set(y > 0.035 ? hullCol : ANTIF); tcol.push(tmp.r, tmp.g, tmp.b); });
  for (let i = 1; i < ring.length; i++) ti.push(0, i + 1, i); ti.push(0, 1, ring.length);
  out.push(mk(tp, tcol, ti));
  // pont de la coque
  const dp = [], dc = [], di = []; tmp.set(NONSKID);
  for (const s of S) for (const z of [-1, 0, 1]) { dp.push(s.x, s.fb + 0.02 * (1 - z * z), zc + z * s.w * 0.995); dc.push(tmp.r, tmp.g, tmp.b); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 1, c = a + 3, e = c + 1; di.push(a, b, c, b, e, c); }
  out.push(mk(dp, dc, di));
  return out;
}

const CACHE = new Map();
export function createCatModel(boat, opts = {}) {
  const m = mats(), hullCol = opts.hull ?? WHITE, accent = opts.accent ?? 0x1d3557, dynamic = !!opts.dynamic;
  const key = `${boat.id}|${hullCol}|${accent}|${dynamic}`;
  const H = hullData(boat), L = H.L, B = H.B, d = H.d, sc = L / 12.4, fbAt = H.fbAt, wAt = H.wAt, fb = H.fbMid;
  const inner = x => d - wAt(x);                        // bord intérieur d'une coque (vers l'axe)
  const xs0 = -0.24 * L, xs1 = 0.13 * L, sH = 1.0 + 0.055 * L, Ws = d + 0.25 * H.rh;     // carré : arrière / avant / hauteur / demi-largeur
  const roof = fb + sH, xr = xs1 - 0.07 * L;               // toit (pare-brise incliné vers l'arrière)
  const xc0 = -0.45 * L;                                    // fond du cockpit
  const bridgeY = fb - 0.04, under = Math.max(0.55, 0.42 * fb + 0.12);   // plancher de la nacelle / dessous de nacelle
  // poste de barre : debout en xs0 - 0,95, roue devant lui, console contre la cloison arrière du carré
  const helmZ = Ws - 0.5, platY = fb + 0.8, wr = Math.min(0.42, 0.014 * L + 0.2), plL = 1.25 * sc;
  const helmX = xs0 - 0.95, wheelX = xs0 - 0.5, wheelY = platY + 0.95;
  const mx = 0.03 * L, mH = boat.mast, mBase = roof + 0.1;
  const g = new THREE.Group();
  let geos = CACHE.get(key);
  if (!geos) {
    const gel = new Batch(), matte = new Batch(), metal = new Batch(), glass = new Batch();
    for (const sg of [-1, 1]) gel.list.push(...hullGeo(H, sg * d, hullCol, accent));
    // quilles (une par coque)
    for (const sg of [-1, 1]) {
      const ks = new THREE.Shape(); ks.moveTo(-0.24 * L, 0); ks.lineTo(0.16 * L, 0); ks.lineTo(0.05 * L, -(boat.draft - H.hd)); ks.lineTo(-0.2 * L, -(boat.draft - H.hd)); ks.lineTo(-0.24 * L, 0);
      const kg = new THREE.ExtrudeGeometry(ks, { depth: 0.12 * sc, bevelEnabled: false }); kg.translate(0, -H.hd + 0.05, -0.06 * sc); matte.add(kg, ANTIF, mat4(0, 0, sg * d));
    }
    // nacelle (pont entre les coques) : du cockpit à la poutre avant
    const xb1 = xs1 + 0.02 * L;
    gel.add(new THREE.BoxGeometry(xb1 - xc0, bridgeY - under, 2 * (d - 0.2 * H.rh)), WHITE, mat4((xc0 + xb1) / 2, (bridgeY + under) / 2, 0));
    // carré : profil latéral extrudé (pare-brise incliné), vitrages
    const sh = new THREE.Shape(); sh.moveTo(xs0, 0); sh.lineTo(xs1, 0); sh.lineTo(xr, sH); sh.lineTo(xs0, sH); sh.lineTo(xs0, 0);
    const cg = new THREE.ExtrudeGeometry(sh, { depth: 2 * Ws, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
    cg.translate(0, fb, -Ws); gel.add(cg, WHITE);
    const ang = Math.atan2(sH, xs1 - xr), wsL = Math.hypot(sH, xs1 - xr) * 0.62;
    glass.add(new THREE.BoxGeometry(0.03, wsL, 2 * Ws * 0.86), 0, mat4((xs1 + xr) / 2 + 0.05, fb + sH * 0.55, 0, 0, 0, -(Math.PI / 2 - ang)));
    for (const sg of [-1, 1]) {
      glass.add(new THREE.BoxGeometry((xr - xs0) * 0.78, sH * 0.42, 0.03), 0, mat4(xs0 + (xr - xs0) * 0.52, fb + sH * 0.6, sg * (Ws + 0.065)));
      glass.add(new THREE.BoxGeometry(0.03, sH * 0.7, Ws * 0.55), 0, mat4(xs0 - 0.065, fb + sH * 0.45, sg * -Ws * 0.33));   // porte coulissante arrière
    }
    matte.add(new THREE.BoxGeometry((xr - xs0) * 0.9, 0.02, 2 * Ws * 0.8), NONSKID, mat4(xs0 + (xr - xs0) * 0.47, roof + 0.07, 0));
    // bimini rigide au-dessus du cockpit (ouvert au-dessus du poste de barre), montants
    const btW0 = -Ws - 0.1, btW1 = helmZ - 0.7;
    gel.add(new THREE.BoxGeometry(xs0 - xc0 + 0.3, 0.09, btW1 - btW0), WHITE, mat4((xc0 + xs0) / 2 - 0.15, roof + 0.04, (btW0 + btW1) / 2));
    for (const z of [btW0 + 0.12, btW1 - 0.12]) metal.add(new THREE.CylinderGeometry(0.05, 0.05, roof - bridgeY, 10), ALU, mat4(xc0 + 0.25, (roof + bridgeY) / 2, z));
    // cockpit : plancher teck, banquette arrière, table, jupes en escalier
    matte.add(new THREE.BoxGeometry(xs0 - xc0, 0.04, 2 * (d - 0.1 * H.rh)), TEAK, mat4((xc0 + xs0) / 2, bridgeY + 0.02, 0));
    matte.add(new THREE.BoxGeometry(0.5 * sc, 0.42, 2 * d * 0.7), TEAK, mat4(xc0 + 0.3 * sc, bridgeY + 0.23, 0));
    matte.add(new THREE.BoxGeometry((xs0 - xc0) * 0.35, 0.05, d * 0.6), TEAK, mat4(xs0 - (xs0 - xc0) * 0.45, bridgeY + 0.72, -d * 0.25));
    metal.add(new THREE.CylinderGeometry(0.04, 0.04, 0.68, 8), ALU, mat4(xs0 - (xs0 - xc0) * 0.45, bridgeY + 0.36, -d * 0.25));
    for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) {
      const x = -L / 2 + 0.07 * L * (k + 0.5) / 3, y = fbAt(x) + 0.02;
      matte.add(new THREE.BoxGeometry(0.07 * L / 3 * 0.9, 0.04, H.rh * 1.6), TEAK, mat4(x, y, sg * d));
    }
    // poste de barre surélevé contre la cloison arrière tribord : plateforme, siège, console
    gel.add(new THREE.BoxGeometry(plL, platY - bridgeY, 1.15), WHITE, mat4(xs0 - plL / 2, (platY + bridgeY) / 2, helmZ));
    matte.add(new THREE.BoxGeometry(plL, 0.03, 1.15), TEAK, mat4(xs0 - plL / 2, platY + 0.015, helmZ));
    gel.add(new THREE.BoxGeometry(0.3, 0.95, 1.0), WHITE, mat4(xs0 - 0.15, platY + 0.47, helmZ));                 // console
    glass.add(new THREE.BoxGeometry(0.02, 0.2, 0.3), 0, mat4(xs0 - 0.31, platY + 0.82, helmZ + 0.18, 0, 0, 0.45));   // écran
    metal.add(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), STEEL, mat4(wheelX + 0.11, wheelY - 0.04, helmZ, 0, 0, Math.PI / 2 - 0.35));
    for (const sg of [-1, 1]) metal.add(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 6), STEEL, mat4(xs0 - plL + 0.05, platY + 0.45, helmZ + sg * 0.52));   // garde-corps de la plateforme
    // poutre avant, trampoline, guindeau
    const xbeam = 0.4 * L, ybeam = fbAt(xbeam) + 0.02;
    metal.add(new THREE.CylinderGeometry(0.08 * sc, 0.08 * sc, 2 * d, 12), ALU, mat4(xbeam, ybeam, 0, Math.PI / 2));
    const xt0 = xs1 + 0.02 * L;
    matte.add(new THREE.BoxGeometry(xbeam - xt0, 0.03, 2 * inner(xbeam)), NET, mat4((xt0 + xbeam) / 2, ybeam - 0.03, 0));
    gel.add(new THREE.BoxGeometry(0.06 * L, 0.18, 0.5 * sc), WHITE, mat4(xt0 + 0.03 * L, fb + 0.05, 0));
    // gréement : mât sur le roof, bôme au-dessus du bimini + lazy-bag, génois enroulé, haubans vers les coques
    metal.add(new THREE.CylinderGeometry(0.075 * sc, 0.11 * sc, mH, 12), ALU, mat4(mx, mBase + mH / 2, 0));
    for (const [f, w] of [[0.38, 0.55], [0.68, 0.38]]) metal.add(new THREE.BoxGeometry(0.07, 0.05, 2 * w * d), ALU, mat4(mx - 0.05, mBase + mH * f, 0));
    const boomL = 0.44 * L, boomY = roof + 0.9 + 0.02 * L;
    metal.add(new THREE.CylinderGeometry(0.06 * sc, 0.06 * sc, boomL, 10), ALU, mat4(mx - boomL / 2, boomY, 0, 0, 0, Math.PI / 2));
    matte.add(new THREE.CylinderGeometry(0.22 * sc, 0.22 * sc, boomL * 0.95, 14), CANVAS, mat4(mx - boomL / 2 - 0.05, boomY + 0.26 * sc, 0, 0, 0, Math.PI / 2, 1.45, 1, 1));
    const tack = new THREE.Vector3(xbeam, ybeam + 0.1, 0), head = new THREE.Vector3(mx + 0.05, mBase + mH * 0.93, 0);
    matte.add(new THREE.CylinderGeometry(0.05 * sc, 0.16 * sc, 1, 12), 0xf2f0ea, matDir(tack, head, 1));
    matte.add(new THREE.CylinderGeometry(0.056 * sc, 0.168 * sc, 1, 12, 1, false, 0.3, 1.1), accent === 0xf1efe6 ? 0x1d3557 : accent, matDir(tack.clone().lerp(head, 0.02), head, 1));
    const rig = (a, b, r = 0.008) => metal.add(new THREE.CylinderGeometry(1, 1, 1, 5), STEEL, matDir(a, b, r));
    const mt = new THREE.Vector3(mx, mBase + mH - 0.15, 0);
    for (const sg of [-1, 1]) {
      const chain = new THREE.Vector3(mx - 0.4, fbAt(mx - 0.4) + 0.05, sg * (d + 0.45 * H.rh));
      const s2 = new THREE.Vector3(mx - 0.05, mBase + mH * 0.68, sg * 0.38 * d), s1 = new THREE.Vector3(mx - 0.05, mBase + mH * 0.38, sg * 0.55 * d);
      rig(mt, s2); rig(s2, s1); rig(s1, chain); rig(new THREE.Vector3(mx, mBase + mH * 0.38, 0), chain.clone().add(new THREE.Vector3(-0.8 * sc, 0, -sg * 0.2)));
      // bridle d'étai vers chaque étrave
      rig(tack, new THREE.Vector3(L / 2 - 0.25, fbAt(L / 2) + 0.12, sg * d), 0.01);
    }
    // filières (bord extérieur de chaque coque), chandeliers, balcons d'étrave, taquets, feux
    for (const sg of [-1, 1]) {
      const pts = [], pts2 = [];
      for (let i = 0; i <= 12; i++) { const t = 0.12 + 0.78 * i / 12, s = H.st(t); pts.push(new THREE.Vector3(s.x, s.fb + 0.62, sg * (d + s.w * 0.95))); pts2.push(new THREE.Vector3(s.x, s.fb + 0.34, sg * (d + s.w * 0.95))); }
      metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.008, 4), STEEL); metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 48, 0.006, 4), STEEL);
      pts.forEach((p, i) => { if (i % 2 === 0) rig(new THREE.Vector3(p.x, p.y - 0.62, p.z), p, 0.013); });
      const bx = L / 2 - 1.0 * sc;
      metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(bx, fbAt(bx) + 0.66, sg * (d + wAt(bx) * 0.9)), new THREE.Vector3(L / 2 - 0.35, fbAt(L / 2) + 0.7, sg * d), new THREE.Vector3(bx, fbAt(bx) + 0.66, sg * (d - wAt(bx) * 0.9))]), 16, 0.016, 5), STEEL);
      for (const z of [d + wAt(bx) * 0.9, d - wAt(bx) * 0.9]) rig(new THREE.Vector3(bx, fbAt(bx), sg * z), new THREE.Vector3(bx, fbAt(bx) + 0.66, sg * z), 0.016);
      for (const xc of [L / 2 - 0.8, -L / 2 + 0.9, 0.05 * L]) metal.add(new THREE.BoxGeometry(0.24, 0.05, 0.05), STEEL, mat4(xc, fbAt(xc) + 0.06, sg * (d + wAt(xc) * 0.8)));
      // hublots de coque (bandeaux allongés, côté extérieur)
      for (const xc of [-0.12 * L, 0.12 * L]) glass.add(new THREE.BoxGeometry(0.17 * L, 0.11, 0.02), 0, mat4(xc, fbAt(xc) * 0.62, sg * (d + wAt(xc) * 0.985 + 0.01)));
    }
    geos = { gel: gel.geometry(), matte: matte.geometry(), metal: metal.geometry(), glass: glass.geometry() };
    CACHE.set(key, geos);
  }
  for (const [k, mt] of [['gel', m.gel], ['matte', m.matte], ['metal', m.metal], ['glass', m.glass]]) {
    if (!geos[k]) continue; const mesh = new THREE.Mesh(geos[k], mt); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
  }
  // roue et deux manettes animées (bateau du joueur)
  const wheels = [], levers = [];
  if (dynamic) {
    const rimG = new THREE.TorusGeometry(wr, 0.024, 10, 40); rimG.rotateY(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.6 }), spokeMat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.9, roughness: 0.25 });
    const holder = new THREE.Group(); holder.position.set(wheelX, wheelY, helmZ); holder.rotation.z = 0.35;
    const w = new THREE.Group(); holder.add(w); w.add(new THREE.Mesh(rimG, rimMat));
    for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, wr * 2, 0.02), spokeMat); sp.rotation.x = i * Math.PI / 3; w.add(sp); }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd94a30 })); knob.position.y = wr; w.add(knob);
    g.add(holder); wheels.push(w);
    // manettes bâbord (rouge) et tribord (verte), à gauche de la roue, sur la console
    for (const [i, kc] of [[0, 0xc0392b], [1, 0x2a9d4f]]) {
      const lv = new THREE.Group(); lv.position.set(xs0 - 0.2, platY + 0.95, helmZ - wr - 0.1 + i * 0.09);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), spokeMat); arm.position.y = 0.12; lv.add(arm);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: kc, roughness: 0.5 })); kn.position.y = 0.25; lv.add(kn);
      g.add(lv); levers.push(lv);
    }
    for (const [mt, sg] of [[m.red, -1], [m.green, 1]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mt); l.position.set(L / 2 - 0.45, fbAt(L / 2) + 0.72, sg * d); g.add(l); }
    // feu de poupe (bord arrière du bimini) et feu de tête de mât « moteur »
    M.white ||= new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const [x, y] of [[xc0 + 0.05, roof + 0.14], [mx + 0.12 * sc, mBase + mH * 0.45]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M.white); l.position.set(x, y, 0); g.add(l); }
  }
  g.userData.wheels = wheels; g.userData.levers = levers;
  g.userData.fb = fb;
  // pare-battages : pendus à la filière basse, contre le bordé extérieur de chaque coque
  g.userData.fenderMount = x => { const f = fbAt(x), w = wAt(x); return { z: d + w, yTop: f * 0.72, ry: f + 0.34, rz: d + w * 0.95 }; };
  g.userData.outline = Array.from({ length: 41 }, (_, i) => { const s = H.st(i / 40); return [s.x, d + s.w]; });
  // vue en plan pour le panneau des pare-battages : deux coques, nacelle, trampoline ([z, x] en m)
  const hullPoly = sg => { const a = []; for (let i = 0; i <= 30; i++) { const s = H.st(i / 30); a.push([sg * d + s.w, s.x]); } for (let i = 30; i >= 0; i--) { const s = H.st(i / 30); a.push([sg * d - s.w, s.x]); } return a; };
  const xbm = 0.4 * L, xt = xs1 + 0.02 * L, zi = d - 0.2 * H.rh;
  g.userData.plan = [
    { pts: [[-zi, xc0], [zi, xc0], [zi, xt], [-zi, xt]], fill: 'rgba(255,255,255,.16)' },
    { pts: [[-inner(xbm), xt], [inner(xbm), xt], [inner(xbm), xbm], [-inner(xbm), xbm]], fill: 'rgba(255,255,255,.06)', dash: true },
    { pts: hullPoly(-1), fill: 'rgba(255,255,255,.16)' }, { pts: hullPoly(1), fill: 'rgba(255,255,255,.16)' },
  ];
  g.userData.anchors = {
    helm: new THREE.Vector3(helmX, platY + 1.62, helmZ),
    sternS: new THREE.Vector3(-0.44 * L, fbAt(-0.44 * L) + 1.25, d + 0.6 * H.rh),    // sur la jupe, à l'extérieur du poste de barre
    sternP: new THREE.Vector3(-0.44 * L, fbAt(-0.44 * L) + 1.25, -(d + 0.6 * H.rh)),
    bow: new THREE.Vector3(0.43 * L, fbAt(0.43 * L) + 1.4, 0),                       // sur la poutre avant, devant le génois enroulé
    mast: new THREE.Vector3(mx, mBase + mH * 0.55, 0),
  };
  return g;
}
