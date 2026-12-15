// Voilier procédural. Axes locaux : +x avant, +y haut, +z tribord ; origine au centre, y=0 = flottaison.
// Toute la géométrie statique est fusionnée en 4 maillages (gelcoat, mat, métal, vitrage) — peu d'appels de dessin.
import * as THREE from 'three';
import { Batch, mat4, matDir } from './batch.js';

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
const WHITE = 0xf7f6f2, NONSKID = 0xe6e2d6, TEAK = 0xb3875a, ANTIF = 0x1f2c3b, CANVAS = 0x24344c, STEEL = 0xe4e8ec, ALU = 0xd5dae0, BLACK = 0x1b1d20;

function hullData(boat) {
  const L = boat.loa, B = boat.beam;
  const fbMid = 0.55 + 0.055 * L, hd = 0.04 * L;
  const st = t => {
    const hb = t < 0.45 ? 0.9 + 0.1 * Math.sin(t / 0.45 * Math.PI / 2) : Math.max(0, 1 - Math.pow((t - 0.45) / 0.55, 2.1));
    const b = Math.max(0.005, hb * B / 2);
    const fb = fbMid * (1 + 0.26 * Math.pow(t, 2.4) + 0.04 * Math.pow(1 - t, 2));
    const d = hd * (t < 0.85 ? 0.78 + 0.22 * Math.sin(Math.min(1, t / 0.6) * Math.PI / 2) : Math.max(0.12, 1 - (t - 0.85) / 0.15 * 0.88));
    return { t, x: (t - 0.5) * L, b, bd: b * 0.965, fb, d, ne: 2.8 - 1.3 * t * t };
  };
  return { L, B, fbMid, hd, st, fbAt: x => st(x / L + 0.5).fb, bAt: x => st(Math.max(0, Math.min(1, x / L + 0.5))).b };
}

function hullGeometries(H, hullCol, accent) {
  const N = 56, S = []; for (let i = 0; i <= N; i++) S.push(H.st(i / N));
  const yc = -0.06;
  const rows = s => {
    const sTop = s.fb * 0.80, sBot = s.fb * 0.69;
    const top = y => s.bd + (s.b - s.bd) * Math.sqrt(Math.max(0, (s.fb - y) / (s.fb - yc)));
    const R = [[top(s.fb), s.fb, hullCol], [top(sTop), sTop, hullCol], [top(sTop), sTop, accent], [top(sBot), sBot, accent], [top(sBot), sBot, hullCol],
      [top(0.11), 0.11, hullCol], [top(0.11), 0.11, accent], [top(0.035), 0.035, accent], [top(0.035), 0.035, ANTIF], [s.b, yc, ANTIF]];
    for (let k = 1; k <= 8; k++) { const ph = k / 8 * Math.PI / 2; R.push([s.b * Math.pow(Math.max(0, Math.cos(ph)), 2 / s.ne), yc - (yc + s.d) * Math.pow(Math.sin(ph), 2 / s.ne), ANTIF]); }
    return R;
  };
  const K = rows(S[0]).length, tmp = new THREE.Color();
  const mk = (pos, col, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g.toNonIndexed(); };
  // bordé
  const pos = [], col = [], idx = [];
  for (const sg of [1, -1]) {
    const base = pos.length / 3;
    for (const s of S) for (const [z, y, c] of rows(s)) { pos.push(s.x, y, z * sg); tmp.set(c); col.push(tmp.r, tmp.g, tmp.b); }
    for (let i = 0; i < N; i++) for (let j = 0; j < K - 1; j++) {
      const a = base + i * K + j, b = a + 1, c = a + K, d = c + 1;
      if (sg > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  const hull = mk(pos, col, idx);
  // tableau arrière
  const r0 = rows(S[0]), ring = [...r0.map(r => [r[0], r[1], r[2]]), ...r0.slice(0, -1).reverse().map(r => [-r[0], r[1], r[2]])];
  const tc = []; tmp.set(hullCol); const cpos = [S[0].x, (S[0].fb - S[0].d) / 2, 0], ccol = [tmp.r, tmp.g, tmp.b];
  ring.forEach(([z, y, c]) => { cpos.push(S[0].x, y, z); tmp.set(y > 0.035 ? hullCol : ANTIF); ccol.push(tmp.r, tmp.g, tmp.b); });
  for (let i = 1; i < ring.length; i++) tc.push(0, i + 1, i);
  tc.push(0, 1, ring.length);
  const transom = mk(cpos, ccol, tc);
  // pont (bombé)
  const dp = [], dc = [], di = []; tmp.set(NONSKID);
  const Z = [-1, -0.6, -0.25, 0, 0.25, 0.6, 1];
  for (const s of S) for (const z of Z) { dp.push(s.x, s.fb + 0.05 * (1 - z * z) * Math.min(1, s.b * 2 / H.B * 1.4), z * s.bd); dc.push(tmp.r, tmp.g, tmp.b); }
  for (let i = 0; i < N; i++) for (let j = 0; j < Z.length - 1; j++) { const a = i * Z.length + j, b = a + 1, c = a + Z.length, d = c + 1; di.push(a, b, c, b, d, c); }
  const deck = mk(dp, dc, di);
  return { hull, transom, deck };
}

// opts : { hull, accent, twin (2 barres à roue), fenders, dynamic (roue/manette animées + feux) }
const CACHE = new Map();
export function createBoatModel(boat, opts = {}) {
  const m = mats(), hullCol = opts.hull ?? WHITE, accent = opts.accent ?? 0x1d3557, twin = !!opts.twin, dynamic = !!opts.dynamic;
  const bare = !!opts.bare, key = `${boat.id}|${hullCol}|${accent}|${twin}|${opts.fenders}|${dynamic}|${bare}`;
  const H = hullData(boat), L = H.L, B = H.B, sc = L / 12.4, fbAt = H.fbAt, bAt = H.bAt;
  const deckY = x => fbAt(x) + 0.05;
  const x0 = -0.08 * L, x1 = 0.24 * L, w0 = 0.31 * B, w1 = 0.2 * B, xa = x1 - 0.07 * L;
  const roofH = 0.3 + 0.012 * L, roofBase = Math.max(fbAt(x0), fbAt(x1)) + 0.03, roofTop = roofBase + roofH + 0.07;
  const mx = 0.1 * L, mH = boat.mast, mBase = roofTop;
  const wheelX = -0.36 * L, wz = twin ? [-0.24 * B, 0.24 * B] : [0], wr = Math.min(0.48, 0.016 * L + 0.22) * (twin ? 0.82 : 1);
  const cockY = deckY(-0.3 * L);
  const g = new THREE.Group();
  let geos = CACHE.get(key);
  if (!geos) {
    const gel = new Batch(), matte = new Batch(), metal = new Batch(), glass = new Batch();
    const hg = hullGeometries(H, hullCol, accent);
    gel.list.push(hg.hull, hg.transom, hg.deck);
    // rouf
    const sh = new THREE.Shape(); sh.moveTo(x0, -w0); sh.lineTo(xa, -w1); sh.quadraticCurveTo(x1, -w1 * 0.95, x1, 0); sh.quadraticCurveTo(x1, w1 * 0.95, xa, w1); sh.lineTo(x0, w0); sh.lineTo(x0, -w0);
    const cg = new THREE.ExtrudeGeometry(sh, { depth: roofH, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 3, curveSegments: 12 });
    cg.rotateX(-Math.PI / 2); cg.translate(0, roofBase, 0); gel.add(cg, WHITE);
    matte.add(new THREE.BoxGeometry((x1 - x0) * 0.7, 0.02, w1 * 1.5), NONSKID, mat4(x0 + (x1 - x0) * 0.45, roofTop + 0.005, 0));
    for (const f of [0.35, 0.62]) glass.add(new THREE.BoxGeometry(0.5 * sc, 0.03, 0.5 * sc), 0, mat4(x0 + (x1 - x0) * f, roofTop + 0.02, 0));
    const lw = (x1 - x0) * 0.55, xm = x0 + (x1 - x0) * 0.42, wm = w0 + (w1 - w0) * (xm - x0) / (xa - x0);
    for (const sg of [-1, 1]) glass.add(new THREE.BoxGeometry(lw, 0.15, 0.02), 0, mat4(xm, roofBase + roofH * 0.55, sg * (wm + 0.07), 0, sg * Math.atan2(w0 - w1, xa - x0), 0));
    // hublots de coque (allongés)
    for (const sg of [-1, 1]) for (const xc of [-0.02 * L, 0.12 * L]) glass.add(new THREE.BoxGeometry(0.1 * L, 0.09, 0.02), 0, mat4(xc, fbAt(xc) * 0.5, sg * (bAt(xc) + 0.006)));
    // capote de descente
    const dh = new THREE.CylinderGeometry(0.27 * B, 0.27 * B, 1.0 * sc, 20, 1, false, 0, Math.PI); dh.rotateZ(Math.PI / 2);
    matte.add(dh, CANVAS, mat4(x0 - 0.45 * sc, roofBase + 0.05, 0, 0, 0, 0, 1, 0.7 / (0.27 * B), 1));
    // cockpit : plancher, bancs, hiloires, table, plateforme de bain
    const xs0 = -0.47 * L + 0.3, xs1 = x0 - 0.05, cl = xs1 - xs0;
    matte.add(new THREE.BoxGeometry(cl, 0.04, 0.5 * B), TEAK, mat4((xs0 + xs1) / 2, cockY + 0.02, 0));
    for (const sg of [-1, 1]) {
      matte.add(new THREE.BoxGeometry(cl * 0.62, 0.42, 0.16 * B), TEAK, mat4(xs1 - cl * 0.31, cockY + 0.21, sg * 0.3 * B));
      gel.add(new THREE.BoxGeometry(cl * 0.78, 0.55, 0.07), WHITE, mat4(xs1 - cl * 0.39, cockY + 0.27, sg * 0.41 * B));
    }
    matte.add(new THREE.BoxGeometry(cl * 0.3, 0.05, 0.18 * B), TEAK, mat4(xs1 - cl * 0.32, cockY + 0.72, 0));
    metal.add(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8), ALU, mat4(xs1 - cl * 0.32, cockY + 0.36, 0));
    if (twin) for (const sg of [-1, 1]) matte.add(new THREE.BoxGeometry(0.5 * sc, 0.4, 0.5 * sc), TEAK, mat4(-0.455 * L + 0.3, cockY + 0.2, sg * 0.33 * B));
    else matte.add(new THREE.BoxGeometry(0.45 * sc, 0.4, 0.55 * B), TEAK, mat4(-0.455 * L + 0.28, cockY + 0.2, 0));
    matte.add(new THREE.BoxGeometry(0.6, 0.05, 0.62 * B), TEAK, mat4(-L / 2 - 0.27, 0.34, 0));
    // gréement : mât, barres de flèche, bôme + lazy-bag, génois enroulé (bande UV), haubans, pataras
    metal.add(new THREE.CylinderGeometry(0.065 * sc, 0.095 * sc, mH, 12), ALU, mat4(mx, mBase + mH / 2, 0));
    for (const [f, w] of [[0.4, 0.36], [0.7, 0.26]]) metal.add(new THREE.BoxGeometry(0.06, 0.04, 2 * w * B), ALU, mat4(mx - 0.05, mBase + mH * f, 0));
    const boomL = 0.37 * L, boomY = mBase + 1.9 + 0.02 * L;
    if (!bare) metal.add(new THREE.CylinderGeometry(0.055 * sc, 0.055 * sc, boomL, 10), ALU, mat4(mx - boomL / 2, boomY, 0, 0, 0, Math.PI / 2));
    if (!bare) matte.add(new THREE.CylinderGeometry(0.2 * sc, 0.2 * sc, boomL * 0.95, 14), CANVAS, mat4(mx - boomL / 2 - 0.05, boomY + 0.24 * sc, 0, 0, 0, Math.PI / 2, 1.45, 1, 1));
    const stem = new THREE.Vector3(L / 2 - 0.12, fbAt(L / 2) + 0.25, 0), head = new THREE.Vector3(mx + 0.05, mBase + mH * 0.93, 0);
    if (!bare) { matte.add(new THREE.CylinderGeometry(0.05 * sc, 0.15 * sc, 1, 12), 0xf2f0ea, matDir(stem, head, 1));
    matte.add(new THREE.CylinderGeometry(0.056 * sc, 0.158 * sc, 1, 12, 1, false, 0.3, 1.1), accent === 0xf1efe6 ? 0x1d3557 : accent, matDir(stem.clone().lerp(head, 0.02), head, 1)); }
    const rig = (a, b, r = 0.007) => metal.add(new THREE.CylinderGeometry(1, 1, 1, 5), STEEL, matDir(a, b, r));
    const mt = new THREE.Vector3(mx, mBase + mH - 0.15, 0);
    for (const sg of [-1, 1]) {
      const chain = new THREE.Vector3(mx - 0.1, fbAt(mx) + 0.06, sg * bAt(mx) * 0.93);
      const s2 = new THREE.Vector3(mx - 0.05, mBase + mH * 0.7, sg * 0.26 * B), s1 = new THREE.Vector3(mx - 0.05, mBase + mH * 0.4, sg * 0.36 * B);
      rig(mt, s2); rig(s2, s1); rig(s1, chain); rig(new THREE.Vector3(mx, mBase + mH * 0.4, 0), chain.clone().add(new THREE.Vector3(-0.6 * sc, 0, 0)));
      if (twin) rig(mt, new THREE.Vector3(-L / 2 + 0.35, fbAt(-L / 2) + 0.3, sg * 0.3 * B));
    }
    if (!twin) rig(mt, new THREE.Vector3(-L / 2 + 0.2, fbAt(-L / 2) + 0.3, 0));
    // filières, chandeliers, balcons
    for (const sg of [-1, 1]) {
      const pts = [], pts2 = [];
      for (let i = 0; i <= 12; i++) { const t = 0.07 + 0.78 * i / 12, s = H.st(t); pts.push(new THREE.Vector3(s.x, s.fb + 0.66, sg * s.bd * 0.97)); pts2.push(new THREE.Vector3(s.x, s.fb + 0.36, sg * s.bd * 0.97)); }
      metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.008, 4), STEEL); metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 48, 0.006, 4), STEEL);
      pts.forEach((p, i) => { if (i % 2 === 0) rig(new THREE.Vector3(p.x, p.y - 0.66, p.z), p, 0.013); });
      const bx = L / 2 - 1.1 * sc;
      metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(bx, fbAt(bx) + 0.7, sg * bAt(bx) * 0.9), new THREE.Vector3(L / 2 - 0.45, fbAt(L / 2) + 0.72, sg * 0.18), new THREE.Vector3(L / 2 - 0.2, fbAt(L / 2) + 0.7, 0)]), 16, 0.016, 5), STEEL);
      rig(new THREE.Vector3(bx, fbAt(bx), sg * bAt(bx) * 0.9), new THREE.Vector3(bx, fbAt(bx) + 0.7, sg * bAt(bx) * 0.9), 0.016);
      const px = -L / 2 + 0.95 * sc;
      metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(px, fbAt(px) + 0.7, sg * bAt(px) * 0.92), new THREE.Vector3(-L / 2 + 0.3, fbAt(-L / 2) + 0.72, sg * bAt(-L / 2) * 0.85), new THREE.Vector3(-L / 2 + 0.25, fbAt(-L / 2) + 0.7, sg * 0.25 * B)]), 16, 0.016, 5), STEEL);
      rig(new THREE.Vector3(-L / 2 + 0.3, fbAt(-L / 2), sg * bAt(-L / 2) * 0.85), new THREE.Vector3(-L / 2 + 0.3, fbAt(-L / 2) + 0.72, sg * bAt(-L / 2) * 0.85), 0.016);
      // winches + taquets
      metal.add(new THREE.CylinderGeometry(0.08 * sc, 0.1 * sc, 0.16, 14), STEEL, mat4(xs0 + 0.6 * sc, cockY + 0.6, sg * 0.41 * B));
      metal.add(new THREE.CylinderGeometry(0.06 * sc, 0.08 * sc, 0.13, 12), STEEL, mat4(x0 + 0.3, roofTop + 0.06, sg * (w0 - 0.15)));
      for (const xc of [L / 2 - 0.7, -L / 2 + 0.5, 0]) metal.add(new THREE.BoxGeometry(0.22, 0.05, 0.05), STEEL, mat4(xc, fbAt(xc) + 0.08, sg * bAt(xc) * 0.85));
    }
    metal.add(new THREE.BoxGeometry(0.45, 0.08, 0.12), STEEL, mat4(L / 2 + 0.1, fbAt(L / 2) + 0.12, 0));
    // défenses (côté catways)
    if (opts.fenders) for (const sg of [-1, 1]) for (const xc of [-0.22 * L, -0.02 * L, 0.18 * L]) {
      const z = sg * (bAt(xc) + 0.12 * sc), yt = fbAt(xc) * 0.72, fl = 0.5 * sc;
      matte.add(new THREE.CylinderGeometry(0.11 * sc, 0.11 * sc, fl, 12), 0x1f3b63, mat4(xc, yt - fl / 2, z));
      for (const e of [-1, 1]) matte.add(new THREE.SphereGeometry(0.11 * sc, 10, 6), 0x1f3b63, mat4(xc, yt - fl / 2 + e * fl / 2, z));
      matte.add(new THREE.CylinderGeometry(0.008, 0.008, fbAt(xc) + 0.66 - yt, 4), 0xf0ece0, mat4(xc, (yt + fbAt(xc) + 0.66) / 2, z * 0.98));
    }
    // colonnes de barre (+ roues si bateau statique)
    for (const z of wz) {
      metal.add(new THREE.CylinderGeometry(0.08, 0.1, 0.8, 12), STEEL, mat4(wheelX, cockY + 0.4, z));
      if (!twin) glass.add(new THREE.SphereGeometry(0.1, 12, 8), 0, mat4(wheelX + 0.05, cockY + 0.85, z));
      if (!dynamic) {
        const W = mat4(wheelX - 0.05, cockY + 0.8 + wr * 0.6, z, 0, 0, 0.35);
        const rim = new THREE.TorusGeometry(wr, 0.022, 8, 32); rim.rotateY(Math.PI / 2); matte.add(rim, BLACK, W);
        for (let i = 0; i < 3; i++) metal.add(new THREE.BoxGeometry(0.02, wr * 2, 0.02), STEEL, W.clone().multiply(mat4(0, 0, 0, i * Math.PI / 3)));
      }
    }
    geos = { gel: gel.geometry(), matte: matte.geometry(), metal: metal.geometry(), glass: glass.geometry() };
    CACHE.set(key, geos);
  }
  for (const [k, mt] of [['gel', m.gel], ['matte', m.matte], ['metal', m.metal], ['glass', m.glass]]) {
    if (!geos[k]) continue; const mesh = new THREE.Mesh(geos[k], mt); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
  }
  // roues et manette animées (bateau du joueur)
  const wheels = [];
  if (dynamic) {
    const rimG = new THREE.TorusGeometry(wr, 0.024, 10, 40); rimG.rotateY(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.6 }), spokeMat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.9, roughness: 0.25 });
    for (const z of wz) {
      const holder = new THREE.Group(); holder.position.set(wheelX - 0.05, cockY + 0.8 + wr * 0.6, z); holder.rotation.z = 0.35;
      const w = new THREE.Group(); holder.add(w); w.add(new THREE.Mesh(rimG, rimMat));
      for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, wr * 2, 0.02), spokeMat); sp.rotation.x = i * Math.PI / 3; w.add(sp); }
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd94a30 })); knob.position.y = wr; w.add(knob);
      g.add(holder); wheels.push(w);
    }
    const lever = new THREE.Group(); lever.position.set(wheelX + 0.02, cockY + 0.68, wz[wz.length - 1] + 0.12);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), spokeMat); arm.position.y = 0.12; lever.add(arm);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), rimMat); kn.position.y = 0.25; lever.add(kn);
    g.add(lever); g.userData.lever = lever;
    for (const [mt, z] of [[m.red, -1], [m.green, 1]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mt); l.position.set(L / 2 - 0.5, fbAt(L / 2) + 0.72, z * 0.2); g.add(l); }
    // feu de poupe (blanc, sur le balcon arrière) et feu de tête de mât « moteur » (blanc, face avant du mât)
    M.white ||= new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const [x, y] of [[-L / 2 + 0.28, fbAt(-L / 2) + 0.78], [mx + 0.1 * sc, mBase + mH * 0.45]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), M.white); l.position.set(x, y, 0); g.add(l); }
  }
  g.userData.wheels = wheels;
  g.userData.fb = H.fbMid;
  g.userData.rig = { L, B, mx, mBase, mH, boomY: mBase + 1.9 + 0.02 * L, boomL: 0.37 * L, stem: new THREE.Vector3(L / 2 - 0.12, fbAt(L / 2) + 0.25, 0), head: new THREE.Vector3(mx + 0.05, mBase + mH * 0.93, 0), cockY, wheelX, xs0: -0.47 * L + 0.3, xs1: x0 - 0.05, roofTop, deckY, fbAt, bAt };
  // pare-battages mobiles (joueur) : pendus à la filière basse, contre le bordé
  g.userData.fenderMount = x => { const fb = fbAt(x), b = bAt(x); return { z: b, yTop: fb * 0.72, ry: fb + 0.36, rz: b * 0.965 * 0.97 }; };
  g.userData.outline = Array.from({ length: 41 }, (_, i) => { const st = H.st(i / 40); return [st.x, st.b]; });
  g.userData.anchors = {
    helm: new THREE.Vector3(wheelX - 0.6, cockY + 1.62, wz[wz.length - 1]),
    sternS: new THREE.Vector3(-0.47 * L + 0.3, cockY + 1.25, (twin ? 0.43 : 0.36) * B),   // 2 roues : assis sur le balcon, à l'extérieur de la roue
    sternP: new THREE.Vector3(-0.47 * L + 0.3, cockY + 1.25, -(twin ? 0.43 : 0.36) * B),
    bow: new THREE.Vector3(L / 2 - 1.3, fbAt(L / 2 - 1.3) + 1.5, 0),
    mast: new THREE.Vector3(mx, mBase + mH * 0.55, 0),
  };
  return g;
}
