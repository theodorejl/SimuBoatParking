// Maquette 3D d'un trimaran Ultim (d'après SVR Lazartigue, VPLP 2021) : coque centrale à étrave inversée, flotteurs, bras
// avant en arche et bras arrière, filets, cockpit bas sous bulles, mât-aile de 37 m de tirant d'air qui pivote, grand-voile à
// corne et bôme rase-pont (« deck-sweeper »), voile d'avant J0–J3 sur bout-dehors, foils en L des flotteurs (ils montent et
// descendent, leur rake s'incline), dérive à plan porteur en T, safrans à élévateurs. Couleurs paramétrables (concurrents).
// Repère de la maquette : x avant, y haut, z tribord ; ORIGINE AU CENTRE DE GRAVITÉ (la physique donne sa hauteur au-dessus de
// l'eau). Mêmes cotes que src/physics/ultim.js.
import * as THREE from 'three';
import { ULTIM } from '../physics/ultim.js';

const DEG = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const Z0 = ULTIM.z0;                                         // hauteur du centre de gravité à l'arrêt
export const NC = 8, NF = 12;                                // maillage des voiles : cordes × hauteurs

// coque fine : sections en U évasé, étrave inversée, quille qui remonte vers l'étrave et le tableau
function slenderHull(L, B, keelY, deckY, { bowRise = 0.6, sternRise = 0.15, x0 = -L / 2 } = {}) {
  const NS = 36, NR = 9, pos = [], idx = [];
  for (let i = 0; i <= NS; i++) {
    const u = i / NS, x = x0 + u * L, fwd = clamp((u - 0.55) / 0.45, 0, 1), aft = clamp((0.12 - u) / 0.12, 0, 1);
    const half = B / 2 * Math.max(0.03, Math.sqrt(1 - fwd * fwd)) * (1 - 0.25 * aft);
    const kY = keelY + bowRise * fwd * fwd + sternRise * aft, dY = deckY + 0.25 * fwd;
    for (let j = 0; j <= NR; j++) {
      const a = -Math.PI / 2 + Math.PI * j / NR, sy = Math.sin(a), cz = Math.cos(a);     // de bâbord-pont à tribord-pont par la quille
      const zz = half * (a < 0 ? -1 : 1) * Math.pow(Math.abs(sy), 0.6) * (0.85 + 0.15 * Math.abs(sy));
      pos.push(x, j === 0 || j === NR ? dY : kY + (dY - kY) * (1 - Math.pow(cz, 1.6)), zz);
    }
  }
  const M = NR + 1;
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(a, b, c, b, d, c); }
  for (let i = 0; i < NS; i++) { const a = i * M, b = i * M + NR, c = a + M, d = b + M; idx.push(a, c, b, b, c, d); }   // pont
  const cT = pos.length / 3; pos.push(x0, (keelY + deckY) / 2, 0); for (let j = 0; j < NR; j++) idx.push(cT, j, j + 1);   // tableau
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function decal(text, w, h, fg = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d');
  x.fillStyle = fg; x.font = `800 ${Math.round(c.height * 0.7)}px "Avenir Next", "Inter Tight", system-ui, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height * 0.54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}
function blade(span, chord, thick) {                         // lame (dérive, safran, partie verticale du foil) : y de 0 à −span
  const g = new THREE.BoxGeometry(chord, span, thick); g.translate(0, -span / 2, 0); return g;
}
function sailGeo(nc, nf) {
  const g = new THREE.BufferGeometry(), n = (nc + 1) * (nf + 1), idx = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (let j = 0; j < nf; j++) for (let i = 0; i < nc; i++) { const a = j * (nc + 1) + i, b = a + 1, c = a + nc + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  g.setIndex(idx); return g;
}

// opts : { hull, deck, accent, sail, stripe, name, lod } (lod : 'low' pour les concurrents lointains)
export function createUltimModel(opts = {}) {
  const P = ULTIM, o = { hull: 0x153f8f, deck: 0xf1f3f5, accent: 0x7fd3ff, sail: 0x2e333b, stripe: 0x7fd3ff, name: 'SVR LAZARTIGUE', ...opts };
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const mHull = new THREE.MeshStandardMaterial({ color: o.hull, roughness: 0.32, metalness: 0.1 });
  const mDeck = new THREE.MeshStandardMaterial({ color: o.deck, roughness: 0.5 });
  const mCarbon = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.35, metalness: 0.3 });
  const mAcc = new THREE.MeshStandardMaterial({ color: o.accent, roughness: 0.4 });
  const mNet = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const mGlass = new THREE.MeshStandardMaterial({ color: 0x1d2a36, roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.75 });
  const mSail = new THREE.MeshStandardMaterial({ color: o.sail, roughness: 0.75, side: THREE.DoubleSide });
  const mStripe = new THREE.MeshStandardMaterial({ color: o.stripe, roughness: 0.6, side: THREE.DoubleSide });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = tilt) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  // coques (quilles aux cotes de la physique)
  const mainKeel = P.hulls[0].st[2].zk, floatKeel = P.hulls[1].st[2].zk;
  const main = add(slenderHull(32, 2.6, mainKeel, 0.35, { bowRise: 0.9, x0: -15 }), mHull);
  const floats = [-1, 1].map(sg => add(slenderHull(27, 1.7, floatKeel, 0.15, { bowRise: 0.8, x0: -12.5 }), mHull, 0, 0, sg * P.hulls[2].y));
  // pont de la coque centrale, liseré, nom
  add(new THREE.BoxGeometry(24, 0.06, 1.7), mDeck, 0, 0.38, 0);
  for (const sg of [-1, 1]) add(new THREE.BoxGeometry(26, 0.12, 0.03), mAcc, 0.5, -0.35, sg * 1.18);
  if (o.lod !== 'low') for (const sg of [-1, 1]) { const d = decal(o.name, 9, 0.9); d.position.set(-3, -0.55, sg * 1.25); d.rotation.y = sg > 0 ? 0 : Math.PI; tilt.add(d); }
  // bras : avant en arche (profil d'aile), arrière droit ; filets entre les bras
  for (const sg of [-1, 1]) {
    const arch = new THREE.CatmullRomCurve3([new THREE.Vector3(4.5, 0.4, 0), new THREE.Vector3(4.2, 1.45, sg * 5.2), new THREE.Vector3(3.8, 0.5, sg * 10.5)]);
    add(new THREE.TubeGeometry(arch, 18, 0.32, 8, false), mHull);
    const aft = new THREE.CatmullRomCurve3([new THREE.Vector3(-6.5, 0.4, 0), new THREE.Vector3(-6.8, 1.0, sg * 5.2), new THREE.Vector3(-7.0, 0.35, sg * 10.5)]);
    add(new THREE.TubeGeometry(aft, 18, 0.26, 8, false), mHull);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 8.6), mNet); net.rotation.x = -Math.PI / 2; net.position.set(-1.2, 0.45, sg * 5.6); tilt.add(net);
    const netF = new THREE.Mesh(new THREE.PlaneGeometry(6, 6.5), mNet); netF.rotation.x = -Math.PI / 2; netF.position.set(7.8, 0.4, sg * 4.2); tilt.add(netF);
  }
  // cockpit bas sous deux bulles coulissantes, poste de barre
  add(new THREE.BoxGeometry(5.5, 0.6, 1.9), mDeck, -4.5, 0.55, 0);
  for (const sg of [-1, 1]) { const b = add(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mGlass, -3.6, 0.85, sg * 0.55); b.scale.set(1.5, 0.55, 0.5); }
  // bout-dehors
  add(new THREE.CylinderGeometry(0.1, 0.14, 3.2, 8), mCarbon, 18.3, 0.65, 0).rotation.z = Math.PI / 2;
  // mât-aile (pivote) ; haut à 37 m au-dessus de l'eau à l'arrêt
  const mastX = 2.0, mastTop = 37 - Z0, mast = new THREE.Group(); mast.position.set(mastX, 0.4, 0); tilt.add(mast);
  const mastG = new THREE.CylinderGeometry(0.22, 0.42, mastTop - 0.4, 12); mastG.translate(0, (mastTop - 0.4) / 2, 0); mastG.scale(1.9, 1, 0.75);
  add(mastG, mCarbon, 0, 0, 0, mast);
  // bôme rase-pont
  const boom = new THREE.Group(); boom.position.set(mastX, 1.25, 0); tilt.add(boom);
  const boomG = new THREE.BoxGeometry(12.2, 0.42, 0.28); boomG.translate(-6.1, 0, 0); add(boomG, mCarbon, 0, 0, 0, boom);
  // voiles
  const main_ = new THREE.Mesh(sailGeo(NC, NF), mSail); main_.castShadow = true; tilt.add(main_);
  const jib = new THREE.Mesh(sailGeo(NC, NF), mSail); jib.castShadow = true; tilt.add(jib);
  const stripe = new THREE.Mesh(sailGeo(NC, 1), mStripe); tilt.add(stripe);
  // dérive (main hull) avec plan porteur en T ; safran central à élévateur ; safrans des flotteurs
  const bd = P.board, board = new THREE.Group(); board.position.set(bd.x, mainKeel, 0); tilt.add(board);
  add(blade(bd.len, bd.c, 0.12), mCarbon, 0, 0, 0, board); const bT = add(new THREE.BoxGeometry(bd.S / 2.4, 0.06, 2.4), mCarbon, 0, -bd.len, 0, board);
  const rc = P.rudC, rud = new THREE.Group(); rud.position.set(rc.x, rc.zTop, 0); tilt.add(rud);
  add(blade(rc.len, rc.c, 0.09), mCarbon, 0, 0, 0, rud); const rT = add(new THREE.BoxGeometry(rc.S / 2, 0.05, 2.0), mCarbon, 0, -rc.len, 0, rud);
  const rudF = [-1, 1].map(sg => { const g = new THREE.Group(); g.position.set(P.rudF.x, P.rudF.zTop, sg * P.rudF.y); tilt.add(g); add(blade(P.rudF.len, P.rudF.c, 0.08), mCarbon, 0, 0, 0, g); add(new THREE.BoxGeometry(0.3, 0.04, 1.4), mCarbon, 0, -P.rudF.len, 0, g); return g; });
  // foils en L : partie verticale en S (deux segments), aile horizontale vers l'intérieur ; le groupe glisse dans son puits
  const fo = P.foil, foils = [-1, 1].map(sg => {
    const well = new THREE.Group(); well.position.set(fo.x, fo.zTop, sg * fo.y); tilt.add(well);
    const g = new THREE.Group(); well.add(g);                          // g : descendu de len·pos, incliné du rake
    add(blade(1.6, fo.c, 0.14), mCarbon, 0, 1.6, 0, g);                // partie haute, dans le puits (sort au-dessus du pont quand relevé)
    const s1 = add(blade(2.2, fo.c, 0.14), mCarbon, 0, 0, 0, g); s1.rotation.x = sg * 0.08;
    const s2 = add(blade(1.7, fo.c, 0.14), mCarbon, 0, -2.15, sg * -0.18, g); s2.rotation.x = sg * -0.35;   // coude du S, vers l'intérieur
    const tip = add(new THREE.BoxGeometry(fo.S / fo.span, 0.08, fo.span), mAcc, 0, -fo.len, -sg * fo.span / 2, g);
    return { well, g, sg, tip };
  });
  root.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  const ud = root.userData = {
    tilt, main, floats, mast, boom, main_, jib, stripe, board, rud, rudF, foils, bT, rT, mastX, mastTop,
    L: 32, B: 23, anchors: { helm: new THREE.Vector3(-3.4, 1.9, 0.55), bow: new THREE.Vector3(16.5, 1.4, 0), mast: new THREE.Vector3(mastX, mastTop - 1, 0) },
    sailPts: {},
  };
  // ----- mise à jour à chaque image : foils, safrans, mât, bôme, voiles (forme d'après les réglages et le vent apparent) -----
  ud.update = (s, t) => {
    const a = s.act, sa = s.last && s.last.sa, lee = s.lee || 1;
    for (const f of foils) {
      const k = f.sg < 0 ? 'P' : 'S', pos = a['pos' + k], rake = a['rake' + k];
      f.g.position.y = fo.len * (1 - pos); f.g.rotation.z = rake * DEG;  // tout descendu : 0 ; relevé : remonté de len
    }
    // barre > 0 (on vient sur tribord) : bord de fuite des safrans vers tribord (rotation Y > 0 : l'arrière part vers z > 0)
    rud.rotation.y = s.helm * DEG; rudF.forEach(g => { g.rotation.y = s.helm * DEG; });
    rT.rotation.z = a.elev * DEG; bT.rotation.z = a.flap * 0.55 * DEG;
    const boomA = sa ? sa.boom : 0, jd = sa ? sa.jibAng : 20;
    boom.rotation.y = lee * boomA * DEG;                                  // bôme et mât-aile vers le côté sous le vent (lee : signe de z)
    mast.rotation.y = lee * clamp(boomA * 0.7, 0, 35) * DEG;
    // grand-voile : guindant sur le mât, chute du bout de bôme à la corne ; ris = têtière plus basse
    const reefK = sa ? sa.mainA / P.rig.main.A : 1, foot = 1.25, headY = foot + (mastTop - 1.2 - foot) * Math.pow(reefK, 0.85);
    const twist = 3 + 22 * a.ms, camb = 0.1 * (1 - 0.35 * a.ms), luffM = sa && sa.luffM > 0.3;
    const pm = main_.geometry.attributes.position;
    for (let j = 0; j <= NF; j++) {
      const hr = j / NF, y = foot + (headY - foot) * hr, chord = 12.0 - 7.2 * Math.pow(hr, 1.4) - 1.2 * Math.max(0, hr - 0.92) / 0.08;
      const b = (boomA + twist * hr) * DEG, dx = -Math.cos(b), dz = lee * Math.sin(b), nx = Math.sin(b), nz = lee * Math.cos(b);
      for (let i = 0; i <= NC; i++) {
        const tt = i / NC, cam = camb * chord * 4 * tt * (1 - tt) * 0.9 * (luffM ? 0.35 + 0.65 * Math.sin(t * 13 + j * 0.9 + i) : 1);
        pm.setXYZ(j * (NC + 1) + i, mastX + 0.3 + dx * chord * tt + nx * cam, y, dz * chord * tt + nz * cam);
      }
    }
    pm.needsUpdate = true; main_.geometry.computeVertexNormals(); main_.geometry.computeBoundingSphere();
    // bande de couleur au bas de la grand-voile (repère du concurrent)
    const ps = stripe.geometry.attributes.position;
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= NC; i++) { ps.setXYZ(j * (NC + 1) + i, pm.getX(i + (NC + 1) * (j + 1)) + 0.02 * lee, pm.getY(i + (NC + 1) * (j + 1)), pm.getZ(i + (NC + 1) * (j + 1)) + 0.03 * lee); }
    ps.needsUpdate = true; stripe.geometry.computeBoundingSphere();
    // voile d'avant : point d'amure au bout-dehors, têtière sur le mât, point d'écoute selon l'angle d'écoute ; roulée pendant un changement
    const J = P.rig.jibs[a.jib], jA = a.jibA, tack = new THREE.Vector3(19.6, 0.75, 0), head = new THREE.Vector3(mastX + 0.6, J.head - Z0, 0);
    const footL = Math.sqrt(J.A) * 1.25, jr = jd * DEG, clew = new THREE.Vector3(tack.x - Math.cos(jr) * footL, 1.2 + 0.15 * footL, lee * Math.sin(jr) * footL);
    const pj = jib.geometry.attributes.position, luffJ = sa && sa.luffJ > 0.3;
    jib.visible = jA > 0.04;
    for (let j = 0; j <= NF; j++) {
      const hr = j / NF, L0 = tack.clone().lerp(head, hr), C0 = clew.clone().lerp(head, hr), roll = jA;
      const tw = (J.twist * hr) * DEG, chord = L0.distanceTo(C0) * roll;
      const d = C0.clone().sub(L0).normalize(), ang = Math.atan2(d.z, -d.x) + lee * tw, dx = -Math.cos(ang), dz = Math.sin(ang), nx = Math.sin(Math.abs(ang)), nz = lee * Math.cos(ang);
      for (let i = 0; i <= NC; i++) {
        const tt = i / NC, cam = J.camber * chord * 4 * tt * (1 - tt) * (luffJ ? 0.3 + 0.7 * Math.sin(t * 15 + j + i * 0.7) : 1);
        pj.setXYZ(j * (NC + 1) + i, L0.x + dx * chord * tt + nx * cam, L0.y + (C0.y - L0.y) * tt * roll, L0.z + dz * chord * tt + nz * cam);
      }
    }
    pj.needsUpdate = true; jib.geometry.computeVertexNormals(); jib.geometry.computeBoundingSphere();
    ud.sailPts = { boomEnd: new THREE.Vector3(mastX + 0.3 - Math.cos(boomA * DEG) * 12, foot, lee * Math.sin(boomA * DEG) * 12), clew, head: new THREE.Vector3(mastX, headY, 0) };
  };
  return root;
}
