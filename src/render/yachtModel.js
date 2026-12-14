// Yacht à moteur de 30 m procédural, avec un hélicoptère léger posé sur le pont supérieur arrière.
// Axes locaux : +x avant, +y haut, +z tribord ; origine au centre, y = 0 = flottaison.
// Même interface que createBoatModel : userData.wheels / levers (2 manettes) / anchors / fb / fenderMount / outline / plan.
// Coque lofée en V (bouchains), plage de bain en teck, salon du pont principal, passavants avec garde-corps,
// pont supérieur en surplomb sur le cockpit arrière : timonerie vitrée à l'avant, aire d'hélicoptère à l'arrière.
import * as THREE from 'three';
import { Batch, mat4, matDir } from './batch.js';

const M = {};
function mats() {
  if (M.gel) return M;
  M.gel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  M.matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  M.metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.25 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1620, roughness: 0.04, metalness: 0.5, clearcoat: 1 });
  // vitrages de la timonerie : transparents (on voit dehors depuis le poste de barre)
  M.clear = new THREE.MeshPhysicalMaterial({ color: 0x2a4658, roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  M.red = new THREE.MeshBasicMaterial({ color: 0xff3030 }); M.green = new THREE.MeshBasicMaterial({ color: 0x30ff70 }); M.white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  return M;
}
const WHITE = 0xf6f6f3, TEAK = 0xb3875a, ANTIF = 0x1c2733, STEEL = 0xe4e8ec, DARK = 0x1a222c, CUSH = 0xe9e4d8, YEL = 0xf2c230;
const HELI = 0x22324a, HELI2 = 0xf2f2ee;

function hullData(boat) {
  const L = boat.loa, B = boat.beam, pl = 1.8, xT = -L / 2 + pl, Lh = L - pl;   // plage de bain de 1,8 m derrière le tableau
  const st = t => {   // t : 0 = tableau arrière, 1 = étrave
    const w = B / 2 * (t < 0.15 ? 0.93 + 0.07 * t / 0.15 : t < 0.55 ? 1 : Math.max(0.012, 1 - Math.pow((t - 0.55) / 0.45, 1.8)));
    const fb = 2.25 + 1.0 * Math.pow(t, 2.2);
    const d = 1.25 * (t < 0.15 ? 0.84 + 0.16 * t / 0.15 : t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2 * 0.7);
    return { t, x: xT + t * Lh, w, fb, d };
  };
  const tOf = x => Math.max(0, Math.min(1, (x - xT) / Lh));
  return { L, B, xT, Lh, st, wAt: x => st(tOf(x)).w, fbAt: x => st(tOf(x)).fb };
}

function hullGeo(H, accent) {
  const N = 60, S = []; for (let i = 0; i <= N; i++) S.push(H.st(i / N));
  const rows = s => {
    const R = [[s.w, s.fb, WHITE], [s.w, 0.34, WHITE], [s.w * 0.995, 0.34, accent], [s.w * 0.99, 0.15, accent], [s.w * 0.99, 0.15, ANTIF], [s.w * 0.96, -0.08, ANTIF]];
    for (let k = 1; k <= 6; k++) { const f = k / 6; R.push([s.w * 0.96 * (1 - f), -0.08 - (s.d - 0.08) * Math.pow(f, 1.25), ANTIF]); }
    return R;
  };
  const K = rows(S[0]).length, tmp = new THREE.Color(), pos = [], col = [], idx = [];
  const mk = (p, c, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g.toNonIndexed(); };
  for (const sg of [1, -1]) {
    const base = pos.length / 3;
    for (const s of S) for (const [z, y, c] of rows(s)) { pos.push(s.x, y, z * sg); tmp.set(c); col.push(tmp.r, tmp.g, tmp.b); }
    for (let i = 0; i < N; i++) for (let j = 0; j < K - 1; j++) { const a = base + i * K + j, b = a + 1, c = a + K, e = c + 1; if (sg > 0) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e); }
  }
  const out = [mk(pos, col, idx)];
  // tableau arrière (vu de l'arrière : face vers -x)
  const r0 = rows(S[0]), ring = [...r0.map(r => [r[0], r[1]]), ...r0.slice(0, -1).reverse().map(r => [-r[0], r[1]])];
  const tp = [S[0].x, S[0].fb * 0.4, 0]; tmp.set(WHITE); const tc = [tmp.r, tmp.g, tmp.b], ti = [];
  ring.forEach(([z, y]) => { tp.push(S[0].x, y, z); tmp.set(y > 0.15 ? WHITE : ANTIF); tc.push(tmp.r, tmp.g, tmp.b); });
  for (let i = 1; i < ring.length; i++) ti.push(0, i + 1, i); ti.push(0, 1, ring.length);
  out.push(mk(tp, tc, ti));
  // pont principal : teck à l'arrière (cockpit), blanc ailleurs ; face vers le haut
  const dp = [], dc = [], di = [], xTeak = H.xT + 0.2 * H.Lh;
  for (const s of S) for (const z of [-1, 0, 1]) { dp.push(s.x, s.fb + 0.015 * (1 - z * z), z * s.w * 0.998); tmp.set(s.x < xTeak ? TEAK : 0xeeeae2); dc.push(tmp.r, tmp.g, tmp.b); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 1, c = a + 3, e = c + 1; di.push(a, b, c, b, e, c); }
  out.push(mk(dp, dc, di));
  return out;
}

// hélicoptère léger (classe Robinson R44 : rotor ~10 m, longueur ~9 m) ; origine = centre des patins au sol, nez vers +x
function helicopter(gel, matte, metal, glass, x0, y0) {
  const at = (x, y, z) => [x0 + x, y0 + y, z];
  // patins et jambes
  for (const sg of [-1, 1]) {
    metal.add(new THREE.CylinderGeometry(0.045, 0.045, 3.0, 8), STEEL, mat4(...at(0.1, 0.05, sg * 0.95), 0, 0, Math.PI / 2));
    for (const x of [-0.6, 0.7]) metal.add(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 6), STEEL, matDir(new THREE.Vector3(...at(x, 0.05, sg * 0.95)), new THREE.Vector3(...at(x * 0.8, 0.62, sg * 0.45)), 0.035));
  }
  // cellule (ovoïde), bande claire, verrière
  gel.add(new THREE.SphereGeometry(1, 24, 16), HELI, mat4(...at(0.15, 1.25, 0), 0, 0, 0, 1.65, 0.78, 0.7));
  gel.add(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16), HELI2, mat4(...at(0.15, 1.25, 0), 0, 0, 0, 1.67, 0.8, 0.72));
  glass.add(new THREE.SphereGeometry(1, 20, 12, -Math.PI / 2, Math.PI, 0, Math.PI * 0.55), 0, mat4(...at(0.85, 1.32, 0), 0, -Math.PI / 2, 0, 1.0, 0.72, 0.66));
  // poutre de queue, dérive, stabilisateur, rotor anticouple
  gel.add(new THREE.CylinderGeometry(0.09, 0.24, 4.3, 12), HELI, mat4(...at(-3.4, 1.45, 0), 0, 0, Math.PI / 2 + 0.05));
  gel.add(new THREE.BoxGeometry(0.5, 0.55, 1.4), HELI2, mat4(...at(-3.0, 1.43, 0)));
  gel.add(new THREE.BoxGeometry(0.7, 1.1, 0.06), HELI, mat4(...at(-5.45, 1.85, 0), 0, 0, -0.35));
  gel.add(new THREE.BoxGeometry(0.5, 0.05, 1.3), HELI, mat4(...at(-5.2, 1.4, 0)));
  for (const a of [0, Math.PI / 2]) matte.add(new THREE.BoxGeometry(0.1, 1.25, 0.03), DARK, mat4(...at(-5.6, 2.05, 0.12), a, 0, 0));
  // mât et rotor principal (2 pales, au repos dans l'axe)
  metal.add(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 10), STEEL, mat4(...at(0.1, 2.15, 0)));
  matte.add(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12), DARK, mat4(...at(0.1, 2.42, 0)));
  for (const sg of [-1, 1]) matte.add(new THREE.BoxGeometry(4.9, 0.035, 0.26), DARK, mat4(...at(0.1 + sg * 2.55, 2.45 - 0.04, 0), 0, 0, -sg * 0.015));
}

const CACHE = new Map();
export function createYachtModel(boat, opts = {}) {
  const m = mats(), accent = opts.accent ?? 0x2b3a4a, dynamic = !!opts.dynamic;
  const key = `${boat.id}|${accent}|${dynamic}`;
  const H = hullData(boat), L = H.L, B = H.B, fbAt = H.fbAt, wAt = H.wAt, xT = H.xT;
  // superstructure : salon du pont principal, pont supérieur (aire d'hélicoptère + timonerie), mât radar
  const xS0 = -0.30 * L, xS1 = 0.18 * L, side = 0.85, sH = 2.35;            // salon : arrière / avant / passavant / hauteur
  const fbS = fbAt(xS0), Ws = wAt(xS0) - side;
  const xU0 = -0.40 * L, xU1 = 0.13 * L, yU = fbAt(0) + 2.5, Wu = wAt(-0.2 * L) - 0.45;   // pont supérieur (sol), en surplomb sur le cockpit
  const xW0 = -0.06 * L, xW1 = 0.12 * L, wH = 2.4, Ww = Wu - 0.6;           // timonerie
  const xHeli = (xU0 + xW0) / 2 + 0.2;
  const helmZ = 0.6, wheelX = xW1 - 1.15, wheelY = yU + 1.12, wr = 0.32;
  const g = new THREE.Group();
  let geos = CACHE.get(key);
  if (!geos) {
    const gel = new Batch(), matte = new Batch(), metal = new Batch(), glass = new Batch(), clear = new Batch();
    gel.list.push(...hullGeo(H, accent));
    // plage de bain en teck, marches
    matte.add(new THREE.BoxGeometry(-L / 2 - xT, 0.18, 2 * wAt(xT) * 0.92), TEAK, mat4((xT - L / 2) / 2, 0.45, 0));
    for (const sg of [-1, 1]) matte.add(new THREE.BoxGeometry(0.5, 0.18, 0.9), TEAK, mat4(xT + 0.2, 1.1, sg * (wAt(xT) - 0.6)));
    // vitrages de coque (bandeaux sombres) de part et d'autre
    for (const sg of [-1, 1]) for (const [xc, len] of [[-0.05 * L, 0.2 * L], [0.2 * L, 0.1 * L]]) glass.add(new THREE.BoxGeometry(len, 0.42, 0.03), 0, mat4(xc, fbAt(xc) - 0.95, sg * (wAt(xc) + 0.012)));
    // salon du pont principal : profil latéral extrudé (pare-brise incliné), vitrages
    const sh = new THREE.Shape(); sh.moveTo(xS0, 0); sh.lineTo(xS1, 0); sh.lineTo(xS1 - 2.0, sH); sh.lineTo(xS0, sH); sh.lineTo(xS0, 0);
    const sg0 = new THREE.ExtrudeGeometry(sh, { depth: 2 * Ws, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
    sg0.translate(0, fbS, -Ws); gel.add(sg0, WHITE);
    for (const sg of [-1, 1]) glass.add(new THREE.BoxGeometry(xS1 - xS0 - 3.2, 1.25, 0.03), 0, mat4((xS0 + xS1) / 2 - 0.9, fbS + 1.25, sg * (Ws + 0.07)));
    glass.add(new THREE.BoxGeometry(0.03, 1.9, 2 * Ws * 0.8), 0, mat4(xS0 - 0.07, fbS + 1.1, 0));                 // baie vitrée arrière
    glass.add(new THREE.BoxGeometry(0.03, 1.6, 2 * Ws * 0.85), 0, mat4(xS1 - 1.0, fbS + 1.3, 0, 0, 0, Math.atan2(2.0, sH)));   // pare-brise
    // cockpit arrière (sous le surplomb) : banquette en U et table
    matte.add(new THREE.BoxGeometry(0.7, 0.45, 2 * Ws * 0.9), CUSH, mat4(xT + 1.2, fbAt(xT) + 0.23, 0));
    matte.add(new THREE.BoxGeometry(1.4, 0.06, 1.2), TEAK, mat4(xT + 2.6, fbAt(xT) + 0.72, 0));
    // pont supérieur : plancher (surplomb en porte-à-faux), pavois vitré
    gel.add(new THREE.BoxGeometry(xU1 - xU0, 0.22, 2 * Wu), WHITE, mat4((xU0 + xU1) / 2, yU - 0.11, 0));
    matte.add(new THREE.BoxGeometry(xW0 - xU0 - 0.1, 0.02, 2 * Wu - 0.2), 0xd9d6cf, mat4((xU0 + xW0) / 2, yU + 0.01, 0));
    for (const sg of [-1, 1]) {
      glass.add(new THREE.BoxGeometry(xW0 - xU0 - 0.4, 0.8, 0.04), 0, mat4((xU0 + xW0) / 2 + 0.1, yU + 0.4, sg * (Wu - 0.02)));
    }
    // aire d'hélicoptère : cercle jaune, « H » blanc
    const ring = new THREE.RingGeometry(2.45, 2.65, 48); ring.rotateX(-Math.PI / 2); matte.add(ring, YEL, mat4(xHeli, yU + 0.025, 0));
    for (const z of [-0.6, 0.6]) matte.add(new THREE.BoxGeometry(1.7, 0.02, 0.3), WHITE, mat4(xHeli, yU + 0.03, z));
    matte.add(new THREE.BoxGeometry(0.3, 0.02, 1.2), WHITE, mat4(xHeli, yU + 0.03, 0));
    helicopter(gel, matte, metal, glass, xHeli - 0.2, yU + 0.02);
    // timonerie : murs, toit en débord, vitrages transparents (pare-brise incliné, côtés), console
    // montants seuls : le volume de la timonerie est fait de poteaux + toit, les vitres sont transparentes
    for (const sg of [-1, 1]) {
      gel.add(new THREE.BoxGeometry(xW1 - xW0, 0.95, 0.08), WHITE, mat4((xW0 + xW1) / 2, yU + 0.47, sg * Ww));               // allège
      for (const x of [xW0 + 0.1, xW1 - 1.15]) gel.add(new THREE.BoxGeometry(0.16, wH - 0.95, 0.12), WHITE, mat4(x, yU + 0.95 + (wH - 0.95) / 2, sg * Ww));
      clear.add(new THREE.BoxGeometry(xW1 - xW0 - 1.4, wH - 1.05, 0.02), 0, mat4((xW0 + xW1 - 1.15) / 2, yU + 1.5, sg * Ww));
    }
    gel.add(new THREE.BoxGeometry(0.12, wH, 2 * Ww), WHITE, mat4(xW0, yU + wH / 2, 0));                 // cloison arrière
    gel.add(new THREE.BoxGeometry(0.4, 0.95, 2 * Ww), WHITE, mat4(xW1 - 0.2, yU + 0.47, 0));            // allège avant
    const wsA = Math.atan2(1.1, wH - 0.95), wsL = Math.hypot(1.1, wH - 0.95);
    clear.add(new THREE.BoxGeometry(0.02, wsL, 2 * Ww - 0.2), 0, mat4(xW1 - 0.55, yU + 0.95 + (wH - 0.95) / 2, 0, 0, 0, wsA));
    for (const sg of [-1, 1]) metal.add(new THREE.CylinderGeometry(0.05, 0.05, wsL, 8), STEEL, mat4(xW1 - 0.55, yU + 0.95 + (wH - 0.95) / 2, sg * (Ww - 0.05), 0, 0, wsA));
    gel.add(new THREE.BoxGeometry(xW1 - xW0 + 1.4, 0.16, 2 * Ww + 0.5), WHITE, mat4((xW0 + xW1) / 2 - 0.7 - 0.55, yU + wH + 0.08, 0));   // toit en débord vers l'arrière
    gel.add(new THREE.BoxGeometry(0.7, 1.0, 2 * Ww - 0.4), DARK, mat4(xW1 - 0.75, yU + 0.5, 0));       // console de barre
    glass.add(new THREE.BoxGeometry(0.02, 0.32, 1.4), 0, mat4(xW1 - 1.08, yU + 1.12, helmZ - 0.1, 0, 0, 0.5));   // écrans
    matte.add(new THREE.BoxGeometry(0.6, 0.55, 0.6), CUSH, mat4(wheelX - 0.75, yU + 0.3, helmZ));      // siège du pilote
    // mât radar sur le toit : arceau, radar à antenne ouverte, dôme, antennes
    const yR = yU + wH + 0.16, xR = xW0 + 1.6;
    for (const sg of [-1, 1]) gel.add(new THREE.BoxGeometry(0.5, 1.7, 0.22), WHITE, mat4(xR, yR + 0.85, sg * 0.9, sg * 0.12, 0, 0));
    gel.add(new THREE.BoxGeometry(0.6, 0.22, 2.2), WHITE, mat4(xR, yR + 1.75, 0));
    matte.add(new THREE.BoxGeometry(0.16, 0.12, 2.2), DARK, mat4(xR + 0.1, yR + 2.05, 0));
    gel.add(new THREE.CylinderGeometry(0.33, 0.33, 0.35, 16), WHITE, mat4(xR - 0.1, yR + 2.05, 0.7));
    for (const z of [-0.6, -0.3]) metal.add(new THREE.CylinderGeometry(0.02, 0.03, 1.4, 6), WHITE, mat4(xR - 0.1, yR + 2.55, z));
    // proue : coussins de bain de soleil, guindeau, ancre
    matte.add(new THREE.BoxGeometry(2.8, 0.25, 2.6), CUSH, mat4(0.29 * L, fbAt(0.29 * L) + 0.14, 0));
    metal.add(new THREE.BoxGeometry(0.5, 0.3, 0.4), STEEL, mat4(0.42 * L, fbAt(0.42 * L) + 0.15, 0));
    metal.add(new THREE.BoxGeometry(0.5, 0.35, 0.08), STEEL, mat4(L / 2 - 0.35, fbAt(L / 2) - 0.4, 0));
    // garde-corps inox du pont principal (des deux bords, de l'arrière à l'étrave), balcon d'étrave
    for (const sg of [-1, 1]) {
      const top = [], mid = [];
      for (let i = 0; i <= 16; i++) { const t = 0.05 + 0.9 * i / 16, s = H.st(t); top.push(new THREE.Vector3(s.x, s.fb + 0.95, sg * s.w * 0.97)); mid.push(new THREE.Vector3(s.x, s.fb + 0.5, sg * s.w * 0.97)); }
      metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top), 64, 0.025, 6), STEEL); metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mid), 64, 0.012, 4), STEEL);
      top.forEach((p, i) => { if (i % 2 === 0) metal.add(new THREE.CylinderGeometry(1, 1, 1, 6), STEEL, matDir(new THREE.Vector3(p.x, p.y - 0.95, p.z), p, 0.018)); });
      for (const xc of [xT + 0.6, 0.1 * L, 0.38 * L]) metal.add(new THREE.BoxGeometry(0.35, 0.08, 0.08), STEEL, mat4(xc, fbAt(xc) + 0.06, sg * wAt(xc) * 0.85));   // taquets
    }
    geos = { gel: gel.geometry(), matte: matte.geometry(), metal: metal.geometry(), glass: glass.geometry(), clear: clear.geometry() };
    CACHE.set(key, geos);
  }
  for (const [k, mt] of [['gel', m.gel], ['matte', m.matte], ['metal', m.metal], ['glass', m.glass], ['clear', m.clear]]) {
    if (!geos[k]) continue; const mesh = new THREE.Mesh(geos[k], mt); mesh.castShadow = k !== 'clear'; mesh.receiveShadow = k !== 'clear'; if (k === 'clear') mesh.renderOrder = 2; g.add(mesh);
  }
  // roue et deux manettes animées (bateau du joueur), feux de navigation
  const wheels = [], levers = [];
  if (dynamic) {
    const rimG = new THREE.TorusGeometry(wr, 0.022, 10, 36); rimG.rotateY(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.5 }), spokeMat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.9, roughness: 0.25 });
    const holder = new THREE.Group(); holder.position.set(wheelX, wheelY, helmZ); holder.rotation.z = 0.45;
    const w = new THREE.Group(); holder.add(w); w.add(new THREE.Mesh(rimG, rimMat));
    for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, wr * 2, 0.02), spokeMat); sp.rotation.x = i * Math.PI / 3; w.add(sp); }
    g.add(holder); wheels.push(w);
    for (const [i, kc] of [[0, 0xc0392b], [1, 0x2a9d4f]]) {
      const lv = new THREE.Group(); lv.position.set(xW1 - 1.0, yU + 1.0, helmZ + wr + 0.2 + i * 0.1);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), spokeMat); arm.position.y = 0.11; lv.add(arm);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: kc, roughness: 0.5 })); kn.position.y = 0.23; lv.add(kn);
      g.add(lv); levers.push(lv);
    }
    for (const [mt, sg] of [[m.red, -1], [m.green, 1]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mt); l.position.set(xW1 - 0.6, yU + 1.0, sg * (Ww + 0.08)); g.add(l); }
    for (const [x, y] of [[xW0 + 1.6, yU + wH + 2.4], [xT + 0.05, fbAt(xT) + 0.3]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), m.white); l.position.set(x, y, 0); g.add(l); }
  }
  g.userData.wheels = wheels; g.userData.levers = levers;
  g.userData.fb = fbAt(0.3 * L);
  // pare-battages : pendus au garde-corps, contre le bordé, bas sur l'eau (franc-bord de 2,3 m)
  g.userData.fenderMount = x => { const w = wAt(x), f = fbAt(x); return { z: w, yTop: 1.25, ry: f + 0.95, rz: w * 0.97 }; };
  g.userData.outline = Array.from({ length: 41 }, (_, i) => { const s = H.st(i / 40); return [s.x, s.w]; });
  // vue en plan pour le panneau des pare-battages ([z, x] en m) : coque, salon, pont supérieur et aire d'hélicoptère
  const hull = []; for (let i = 0; i <= 30; i++) { const s = H.st(i / 30); hull.push([s.w, s.x]); } for (let i = 30; i >= 0; i--) { const s = H.st(i / 30); hull.push([-s.w, s.x]); }
  const circ = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; circ.push([2.55 * Math.sin(a), xHeli + 2.55 * Math.cos(a)]); }
  g.userData.plan = [
    { pts: [[-wAt(xT) * 0.92, -L / 2], [wAt(xT) * 0.92, -L / 2], [wAt(xT) * 0.92, xT], [-wAt(xT) * 0.92, xT]], fill: 'rgba(255,255,255,.08)' },
    { pts: hull, fill: 'rgba(255,255,255,.16)' },
    { pts: [[-Wu, xU0], [Wu, xU0], [Wu, xU1], [-Wu, xU1]], fill: 'rgba(255,255,255,.08)', dash: true },
    { pts: circ, fill: 'rgba(242,194,48,.18)' },
  ];
  g.userData.anchors = {
    helm: new THREE.Vector3(wheelX - 0.6, yU + 1.66, helmZ),                          // timonerie, derrière la roue
    sternS: new THREE.Vector3(xT + 1.0, fbAt(xT + 1.0) + 1.65, wAt(xT + 1.0) - 0.5),   // poste de manœuvre arrière (sous le surplomb)
    sternP: new THREE.Vector3(xT + 1.0, fbAt(xT + 1.0) + 1.65, -(wAt(xT + 1.0) - 0.5)),
    bow: new THREE.Vector3(0.4 * L, fbAt(0.4 * L) + 1.6, 0),
    mast: new THREE.Vector3(xW0 + 1.0, yU + wH + 2.6, 0),                               // au-dessus du mât radar
  };
  g.userData.heli = { x: xHeli, y: yU };
  return g;
}
