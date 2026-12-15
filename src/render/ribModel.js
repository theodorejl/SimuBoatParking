// Semi-rigide procédural (console centrale, T-top, hors-bord orientable). Axes locaux : +x avant, +y haut, +z tribord ;
// origine au centre, y=0 = flottaison. Même interface que createBoatModel : userData.wheels / lever / anchors / fb / fenderMount.
import * as THREE from 'three';
import { Batch, mat4, matDir } from './batch.js';

const WHITE = 0xf4f3ef, TUBE = 0x59636c, RUB = 0xe8573a, ANTIF = 0x1f2c3b, DECK = 0xc9ccc8, CUSHION = 0xe9e3d6, CANVAS = 0x24344c,
  STEEL = 0xe4e8ec, BLACK = 0x1b1d20, COWL = 0x202326;

// géométrie du flotteur (vue de dessus) : droit à l'arrière, refermé en ellipse vers l'étrave
export function ribShape(boat) {
  const L = boat.loa, B = boat.beam, tr = 0.29, W = B / 2 - tr, xs = 0.1 * L, xb = L / 2 - 0.35, x0 = -L / 2 - 0.3;
  const w = x => x <= xs ? W : W * Math.sqrt(Math.max(0, 1 - ((x - xs) / (xb - xs)) ** 2));
  const y = x => 0.62 + 0.36 * Math.pow(Math.max(0, (x - xs) / (xb - xs)), 1.8);
  return { L, B, tr, W, xs, xb, x0, w, y, deck: 0.3 };
}

const M = {};
function mats() {
  if (M.gel) return M;
  M.gel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.14 });
  M.tube = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });   // hypalon : satiné
  M.matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  M.metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.26 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0x0d1a24, roughness: 0.05, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.55 });
  M.red = new THREE.MeshBasicMaterial({ color: 0xff3030 }); M.green = new THREE.MeshBasicMaterial({ color: 0x30ff70 }); M.white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  return M;
}

// coque en V sous les flotteurs (bordé + tableau), couleurs par sommet
function hullGeometry(S) {
  const N = 40, x1 = S.xb + 0.12, xa = -S.L / 2;
  const rows = x => {
    const t = (x - xa) / (x1 - xa), w = Math.max(0.02, S.w(Math.min(x, S.xb - 0.02))), yt = S.y(x);
    const keel = t < 0.6 ? -0.42 : -0.42 + (yt - 0.15 + 0.42) * Math.pow((t - 0.6) / 0.4, 1.6);
    return [[w * 0.98, yt - S.tr * 0.55, WHITE], [w * 0.9, yt - S.tr * 0.95, WHITE], [w * 0.84, 0.06, WHITE], [w * 0.84, 0.06, ANTIF], [w * 0.8, 0.0, ANTIF], [w * 0.42, (keel + 0.0) * 0.55, ANTIF], [0, keel, ANTIF]];
  };
  const pos = [], col = [], idx = [], tmp = new THREE.Color(), K = rows(xa).length;
  for (const sg of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) { const x = xa + (x1 - xa) * i / N; for (const [z, y, c] of rows(x)) { pos.push(x, y, z * sg); tmp.set(c); col.push(tmp.r, tmp.g, tmp.b); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < K - 1; j++) { const a = base + i * K + j, b = a + 1, c = a + K, d = c + 1; if (sg > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  }
  // tableau arrière (éventail)
  const r0 = rows(xa), ring = [...r0, ...r0.slice(0, -1).reverse().map(([z, y, c]) => [-z, y, c])], c0 = pos.length / 3;
  pos.push(xa, -0.15, 0); tmp.set(WHITE); col.push(tmp.r, tmp.g, tmp.b);
  for (const [z, y] of ring) { pos.push(xa, y, z); tmp.set(y > 0.06 ? WHITE : ANTIF); col.push(tmp.r, tmp.g, tmp.b); }
  for (let i = 1; i < ring.length; i++) idx.push(c0, c0 + i + 1, c0 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g.toNonIndexed();
}

const CACHE = new Map();
export function createRibModel(boat, opts = {}) {
  const m = mats(), S = ribShape(boat), L = S.L, dynamic = !!opts.dynamic, dk = S.deck;
  const cx = -0.02 * L, cw = 1.1, ch = 1.15;     // console
  const wheelX = cx - 0.62, wheelY = dk + 1.0, wr = 0.2;
  const g = new THREE.Group();
  let geos = CACHE.get(boat.id + '|' + dynamic);
  if (!geos) {
    const gel = new Batch(), tube = new Batch(), matte = new Batch(), metal = new Batch(), glass = new Batch();
    gel.list.push(hullGeometry(S));
    // flotteur : tube continu bâbord -> étrave -> tribord, cônes arrière, liston corail
    const pts = [], rub = [];
    const pt = (x, sg) => new THREE.Vector3(x, S.y(x), sg * S.w(x));
    for (let i = 0; i <= 24; i++) { const x = S.x0 + (S.xb - 0.01 - S.x0) * i / 24; pts.push(pt(x, -1)); }
    for (let i = 24; i >= 0; i--) { const x = S.x0 + (S.xb - 0.01 - S.x0) * i / 24; if (i < 24) pts.push(pt(x, 1)); }
    // décalage du liston vers l'extérieur (radial autour du centre de l'arrondi d'étrave)
    for (const p of pts) {
      const ox = p.x > S.xs ? p.x - S.xs : 0, oz = p.x > S.xs ? p.z : Math.sign(p.z) || 1, n = Math.hypot(ox, oz) || 1;
      rub.push(new THREE.Vector3(p.x + ox / n * S.tr * 0.96, p.y - S.tr * 0.22, p.z + oz / n * S.tr * 0.96));
    }
    tube.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, S.tr, 16), TUBE);
    for (const sg of [-1, 1]) tube.add(new THREE.SphereGeometry(S.tr, 16, 10), TUBE, mat4(S.x0, S.y(S.x0), sg * S.W, 0, 0, 0, 1.25, 1, 1));
    tube.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rub), 220, 0.05, 6), RUB);
    // pont autovideur
    const dp = [], di = [], N = 30, Z = [-1, -0.5, 0, 0.5, 1];
    for (let i = 0; i <= N; i++) { const x = -L / 2 + (S.xb - 0.25 + L / 2) * i / N, hw = Math.max(0.05, S.w(x) - S.tr * 0.75), y = dk + Math.max(0, S.y(x) - 0.62) * 0.8; for (const z of Z) dp.push(x, y, z * hw); }
    for (let i = 0; i < N; i++) for (let j = 0; j < Z.length - 1; j++) { const a = i * Z.length + j, b = a + 1, c = a + Z.length, d = c + 1; di.push(a, b, c, b, d, c); }   // normale vers le haut : le pont se voit d'en haut (avant : à l'envers, on voyait l'eau à travers)
    const deck = new THREE.BufferGeometry(); deck.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); deck.setIndex(di); deck.computeVertexNormals();
    matte.add(deck, DECK);
    // console centrale : profil extrudé (face avant inclinée), pare-brise, tableau de bord
    const sh = new THREE.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(0.55, 0); sh.lineTo(0.55, 0.5); sh.lineTo(0.02, ch); sh.lineTo(-0.38, ch); sh.lineTo(-0.5, ch - 0.2); sh.lineTo(-0.5, 0);
    const cg = new THREE.ExtrudeGeometry(sh, { depth: cw, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
    cg.translate(0, 0, -cw / 2); gel.add(cg, WHITE, mat4(cx, dk, 0));
    glass.add(new THREE.BoxGeometry(0.03, 0.5, cw * 0.96), 0, mat4(cx - 0.06, dk + ch + 0.2, 0, 0, 0, 0.55));
    metal.add(new THREE.TorusGeometry(cw * 0.5, 0.015, 5, 20, Math.PI), STEEL, mat4(cx - 0.2, dk + ch + 0.42, 0, 0, Math.PI / 2, 0, 1, 0.5, 1));
    matte.add(new THREE.BoxGeometry(0.34, 0.03, 0.7), BLACK, mat4(cx - 0.2, dk + ch + 0.01, 0, 0, 0, 0.3));      // écrans
    matte.add(new THREE.BoxGeometry(0.9, 0.55, 0.06), CUSHION, mat4(cx + 0.62, dk + 0.32, 0, 0, Math.PI / 2, 0));    // coussin avant de console
    // leaning post (siège pilote debout) + banquette arrière + bain de soleil avant
    const lp = cx - 1.45;
    matte.add(new THREE.BoxGeometry(0.55, 0.16, 1.3), CUSHION, mat4(lp, dk + 0.78, 0));
    matte.add(new THREE.BoxGeometry(0.12, 0.45, 1.3), CUSHION, mat4(lp - 0.24, dk + 1.12, 0, 0, 0, -0.12));
    gel.add(new THREE.BoxGeometry(0.5, 0.7, 1.1), WHITE, mat4(lp + 0.02, dk + 0.35, 0));
    for (const sg of [-1, 1]) metal.add(new THREE.TorusGeometry(0.3, 0.018, 5, 14, Math.PI), STEEL, mat4(lp - 0.1, dk + 0.86, sg * 0.66, 0, 0, 0, 1, 1.1, 1));
    const sx = -L / 2 + 0.75;
    matte.add(new THREE.BoxGeometry(0.55, 0.14, 2 * (S.W - S.tr * 0.8)), CUSHION, mat4(sx, dk + 0.48, 0));
    matte.add(new THREE.BoxGeometry(0.12, 0.42, 2 * (S.W - S.tr * 0.8)), CUSHION, mat4(sx - 0.28, dk + 0.72, 0, 0, 0, 0.12));
    gel.add(new THREE.BoxGeometry(0.6, 0.42, 2 * (S.W - S.tr * 0.8)), WHITE, mat4(sx, dk + 0.2, 0));
    const bx0 = 0.12 * L, bx1 = S.xb - 0.7;
    matte.add(new THREE.BoxGeometry(bx1 - bx0, 0.12, 1.5), CUSHION, mat4((bx0 + bx1) / 2, dk + 0.5 + Math.max(0, S.y((bx0 + bx1) / 2) - 0.62) * 0.8, 0));
    gel.add(new THREE.BoxGeometry(bx1 - bx0, 0.42, 1.5), WHITE, mat4((bx0 + bx1) / 2, dk + 0.22 + Math.max(0, S.y((bx0 + bx1) / 2) - 0.62) * 0.8, 0));
    // T-top : 4 montants, toile, feu de mouillage
    const tH = dk + 2.25, tz = 0.62;
    for (const ex of [-0.55, 0.45]) for (const sg of [-1, 1]) metal.add(new THREE.CylinderGeometry(1, 1, 1, 8), STEEL, matDir(new THREE.Vector3(cx + ex * 0.8, dk + ch * (ex < 0 ? 0.85 : 0.35), sg * (cw / 2 + 0.03)), new THREE.Vector3(cx + ex, tH, sg * tz), 0.025));
    matte.add(new THREE.BoxGeometry(1.9, 0.07, 1.7), CANVAS, mat4(cx - 0.05, tH + 0.03, 0));
    for (const sg of [-1, 1]) { metal.add(new THREE.BoxGeometry(1.95, 0.035, 0.035), STEEL, mat4(cx - 0.05, tH - 0.02, sg * 0.86)); metal.add(new THREE.BoxGeometry(0.035, 0.035, 1.72), STEEL, mat4(cx - 0.05 + sg * 0.96, tH - 0.02, 0)); }
    metal.add(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), STEEL, mat4(cx - 0.3, tH + 0.25, 0));
    // taquets, main courante sur flotteurs
    for (const sg of [-1, 1]) {
      for (const x of [-L / 2 + 0.3, 0.1 * L]) metal.add(new THREE.BoxGeometry(0.2, 0.05, 0.05), STEEL, mat4(x, S.y(x) + S.tr * 0.98, sg * S.w(x)));
      const rope = []; for (let i = 0; i <= 10; i++) { const x = -L / 2 + 0.3 + (0.12 * L + L / 2 - 0.3) * i / 10; rope.push(new THREE.Vector3(x, S.y(x) + S.tr * 0.5 + (i % 2 ? -0.06 : 0), sg * (S.w(x) + S.tr * 0.86))); }
      matte.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope), 40, 0.012, 4), 0x2a2f36);
    }
    // chaise de moteur
    metal.add(new THREE.BoxGeometry(0.22, 0.5, 0.5), STEEL, mat4(-L / 2 - 0.08, 0.45, 0));
    // colonne de direction sans roue (la roue est animée)
    if (!dynamic) { const W = mat4(wheelX, wheelY, 0, 0, 0, -0.55); const rim = new THREE.TorusGeometry(wr, 0.02, 8, 24); rim.rotateY(Math.PI / 2); matte.add(rim, BLACK, W); }
    geos = { gel: gel.geometry(), tube: tube.geometry(), matte: matte.geometry(), metal: metal.geometry(), glass: glass.geometry() };
    CACHE.set(boat.id + '|' + dynamic, geos);
  }
  for (const [k, mt] of [['gel', m.gel], ['tube', m.tube], ['matte', m.matte], ['metal', m.metal], ['glass', m.glass]]) {
    if (!geos[k]) continue; const mesh = new THREE.Mesh(geos[k], mt); mesh.castShadow = k !== 'glass'; mesh.receiveShadow = true; g.add(mesh);
  }
  // hors-bord : pivote sur son axe (rotation.y = angle de barre), hélice qui tourne
  const ob = new THREE.Group(); ob.position.set(-L / 2 - 0.2, 0, 0); g.add(ob);
  const cowlMat = new THREE.MeshPhysicalMaterial({ color: COWL, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }), legMat = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5 });
  const csh = new THREE.Shape(); csh.moveTo(-0.42, 0); csh.lineTo(0.22, 0); csh.quadraticCurveTo(0.34, 0.05, 0.32, 0.4); csh.quadraticCurveTo(0.28, 0.78, 0.02, 0.82); csh.quadraticCurveTo(-0.36, 0.84, -0.46, 0.55); csh.quadraticCurveTo(-0.5, 0.2, -0.42, 0);
  const cowl = new THREE.ExtrudeGeometry(csh, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 10 }); cowl.translate(0, 0, -0.22);
  const cm = new THREE.Mesh(cowl, cowlMat); cm.position.y = 0.78; cm.castShadow = true; ob.add(cm);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.57), new THREE.MeshStandardMaterial({ color: RUB, roughness: 0.4 })); stripe.position.set(-0.08, 1.2, 0); ob.add(stripe);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.0, 0.16), legMat); leg.position.set(-0.1, 0.3, 0); leg.castShadow = true; ob.add(leg);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.36), legMat); plate.position.set(-0.15, -0.12, 0); ob.add(plate);
  const gear = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 4, 10), legMat); gear.rotation.z = Math.PI / 2; gear.position.set(-0.12, -0.42, 0); ob.add(gear);
  const skeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.025), legMat); skeg.position.set(-0.16, -0.56, 0); ob.add(skeg);
  const prop = new THREE.Group(); prop.position.set(-0.42, -0.42, 0); ob.add(prop);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c6, metalness: 0.9, roughness: 0.3 });
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.09), bladeMat); b.position.y = 0.1; const hb = new THREE.Group(); hb.rotation.x = i * 2 * Math.PI / 3; b.rotation.y = 0.5; hb.add(b); prop.add(hb); }
  // roue + manette animées
  const wheels = [];
  if (dynamic) {
    const holder = new THREE.Group(); holder.position.set(wheelX, wheelY, 0); holder.rotation.z = -0.55; g.add(holder);
    const w = new THREE.Group(); holder.add(w);
    const rimG = new THREE.TorusGeometry(wr, 0.022, 10, 32); rimG.rotateY(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.6 }), spokeMat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.9, roughness: 0.25 });
    w.add(new THREE.Mesh(rimG, rimMat));
    for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, wr * 2, 0.018), spokeMat); sp.rotation.x = i * Math.PI / 3; w.add(sp); }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd94a30 })); knob.position.y = wr; w.add(knob);
    wheels.push(w);
    const lever = new THREE.Group(); lever.position.set(cx - 0.3, dk + ch - 0.05, 0.36);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), spokeMat); arm.position.y = 0.1; lever.add(arm);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), rimMat); kn.position.y = 0.21; lever.add(kn);
    g.add(lever); g.userData.lever = lever;
    for (const [mt, z] of [[m.red, -1], [m.green, 1]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mt); l.position.set(cx + 0.3, dk + 0.8, z * (cw / 2 + 0.05)); g.add(l); }
    const aw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), m.white); aw.position.set(cx - 0.3, dk + 2.25 + 0.47, 0); g.add(aw);
  }
  g.userData.wheels = wheels;
  // masque d'eau : prisme sans couleur, posé sur le fond du bateau, qui écrit seulement la profondeur ; l'eau (dessinée après) ne peut pas apparaître
  // au-dessus du pont quand le bateau gîte ou tangue et que le clapot dépasse les 30 cm de franc-bord
  { const sh = new THREE.Shape(), hw = x => Math.max(0.03, S.w(Math.min(x, S.xb - 0.05)) - S.tr * 0.75), xa = -L / 2 + 0.02, xe = S.xb - 0.15, N = 26;
    sh.moveTo(xa, -hw(xa)); for (let i = 1; i <= N; i++) { const x = xa + (xe - xa) * i / N; sh.lineTo(x, -hw(x)); } for (let i = N; i >= 0; i--) { const x = xa + (xe - xa) * i / N; sh.lineTo(x, hw(x)); } sh.closePath();
    const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.78, bevelEnabled: false }); pg.rotateX(-Math.PI / 2); pg.translate(0, S.deck - 0.04, 0);
    const plug = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ colorWrite: false })); plug.renderOrder = 5; plug.frustumCulled = false; g.add(plug); g.userData.plug = plug; }
  g.userData.outboard = ob; g.userData.prop = prop;
  g.userData.fb = S.y(0) + S.tr;
  // pare-battages : posés contre le flotteur, bout frappé sur la main courante
  g.userData.fenderMount = x => { const w = S.w(Math.min(x, S.xb - 0.3)), y = S.y(x); return { z: w + S.tr, yTop: y + 0.05, ry: y + S.tr * 0.95, rz: w + S.tr * 0.3 }; };
  g.userData.outline = [...Array.from({ length: 31 }, (_, i) => { const x = S.x0 + (S.xb - S.x0) * i / 30; return [x, S.w(x) + S.tr]; }), [S.xb + S.tr, 0]];
  g.userData.anchors = {
    helm: new THREE.Vector3(wheelX - 0.55, dk + 1.62, 0),
    sternS: new THREE.Vector3(-0.36 * L, S.y(0) + S.tr + 0.88, S.W),   // assis sur le flotteur
    sternP: new THREE.Vector3(-0.36 * L, S.y(0) + S.tr + 0.88, -S.W),
    bow: new THREE.Vector3(0.36 * L, S.y(0.36 * L) + 1.3, 0),
    mast: new THREE.Vector3(cx - 0.1, dk + 2.25 + 0.85, 0),          // sur le T-top
  };
  return g;
}
