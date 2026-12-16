// Maquette 3D d'un IMOCA à foils (d'après Initiatives-Cœur, plan Manuard 2022) : coque « scow » à étrave ronde et fond plat,
// roof et cockpit fermé à l'arrière, quille pendulaire à bulbe (elle bascule), deux foils en C qui sortent du flanc (ils sortent
// et rentrent, leur rake tourne), deux safrans, mât-aile tournant de ≈ 29 m, grand-voile à corne carrée, voile d'avant de la
// garde-robe (gennaker sur bout-dehors, FR0, J2, J3). Décoration générique : un cœur rouge, le nom sur la coque (aucun visage ni
// dessin repris de la vraie grand-voile). Couleurs paramétrables (concurrents).
// Repère de la maquette : x avant, y haut, z tribord ; ORIGINE AU CENTRE DE GRAVITÉ (sous l'eau à l'arrêt, à cause du bulbe).
// Mêmes cotes que src/physics/imoca.js.
import * as THREE from 'three';
import { IMOCA } from '../physics/imoca.js';

const DEG = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const Z0 = IMOCA.z0;
export const NC = 8, NF = 12;
const HX = [-8.6, -4.3, 0, 4.3, 8.4], KC = [0.36, 0.2, 0.14, 0.26, 0.62];   // quille de la bande centrale (cotes de la physique)
const keelAt = x => {
  if (x <= HX[0]) return KC[0] + (HX[0] - x) * 0.05;
  if (x >= HX[4]) return KC[4] + (x - HX[4]) * 0.9;                       // étrave « scow » : le fond remonte en cuillère
  let i = 0; while (x > HX[i + 1]) i++;
  const t = (x - HX[i]) / (HX[i + 1] - HX[i]), k = t * t * (3 - 2 * t); return KC[i] + (KC[i + 1] - KC[i]) * k;
};

// coque scow : fond presque plat, bouchains arrondis, flancs légèrement évasés, étrave large et ronde, tableau droit
function scowHull(top, bottom, deck, L = 18.3, x0 = -9.15) {
  const NS = 40, prof = [[-1, 1], [-0.985, 0.62], [-0.9, 0.36], [-0.6, 0.12], [-0.3, 0.03], [0, 0], [0.3, 0.03], [0.6, 0.12], [0.9, 0.36], [0.985, 0.62], [1, 1]];
  const NR = prof.length - 1, pos = [], idx = [], M = NR + 1;
  const deckY = u => IMOCA.deck + 0.18 * clamp((u - 0.6) / 0.4, 0, 1);
  for (let i = 0; i <= NS; i++) {
    const u = i / NS, x = x0 + u * L, fwd = clamp((u - 0.62) / 0.38, 0, 1), aft = clamp((0.2 - u) / 0.2, 0, 1);
    const hb = 2.65 - 0.2 * aft - 1.05 * Math.pow(fwd, 2.2), kY = keelAt(x) - 0.05, dY = deckY(u) - 0.1;
    for (const [zz, hh] of prof) pos.push(x, hh >= 1 ? dY : kY + (dY - kY) * hh * (0.75 + 0.25 * fwd), zz * hb);
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(a, c, b, b, c, d); }
  // pont bombé : bord bâbord → axe → bord tribord
  const dk = pos.length / 3;
  for (let i = 0; i <= NS; i++) { const u = i / NS; pos.push(x0 + u * L, deckY(u) + 0.12, 0); }
  for (let i = 0; i < NS; i++) {
    const p0 = i * M, s0 = i * M + NR, c0 = dk + i;
    idx.push(p0, c0, p0 + M, p0 + M, c0, c0 + 1, s0, s0 + M, c0, s0 + M, c0 + 1, c0);
  }
  // tableau et étrave fermés
  const cT = pos.length / 3; pos.push(x0, (keelAt(x0) + deckY(0)) / 2, 0); for (let j = 0; j < NR; j++) idx.push(cT, j + 1, j);
  const cB = pos.length / 3, lastI = NS * M; pos.push(x0 + L + 0.05, deckY(1) - 0.35, 0); for (let j = 0; j < NR; j++) idx.push(cB, lastI + j, lastI + j + 1);
  // couleurs : carène sombre sous la flottaison (≈ 0,55 m au-dessus du centre de gravité, plus haut à l'étrave), coque au-dessus
  const col = [], cT0 = new THREE.Color(top), cB0 = new THREE.Color(bottom), cD0 = new THREE.Color(deck);
  for (let k = 0; k < pos.length / 3; k++) { const x = pos[3 * k], y = pos[3 * k + 1], c = k >= dk && k < dk + NS + 1 ? cD0 : y < -Z0 + 0.12 + Math.max(0, x - 5) * 0.05 ? cB0 : cT0; col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.computeVertexNormals(); return g;
}
function decal(draw, w, h) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(16, Math.round(1024 * h / w)); draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}
function heartPath(x, cx, cy, r) {                                       // cœur stylisé (deux lobes et une pointe)
  x.beginPath(); x.moveTo(cx, cy + r * 0.95);
  x.bezierCurveTo(cx - r * 1.35, cy + r * 0.05, cx - r * 1.05, cy - r * 1.05, cx, cy - r * 0.42);
  x.bezierCurveTo(cx + r * 1.05, cy - r * 1.05, cx + r * 1.35, cy + r * 0.05, cx, cy + r * 0.95); x.closePath();
}
function blade(span, chord, thick) { const g = new THREE.BoxGeometry(chord, span, thick); g.translate(0, -span / 2, 0); return g; }
function sailGeo(nc, nf) {
  const g = new THREE.BufferGeometry(), n = (nc + 1) * (nf + 1), idx = [], uv = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (let j = 0; j <= nf; j++) for (let i = 0; i <= nc; i++) uv.push(i / nc, j / nf);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  for (let j = 0; j < nf; j++) for (let i = 0; i < nc; i++) { const a = j * (nc + 1) + i, b = a + 1, c = a + nc + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  g.setIndex(idx); return g;
}
// toile de grand-voile : blanche ; le joueur porte un cœur rouge, les concurrents une large bande de leur couleur
function mainTexture(o) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#f3f3ef'; x.fillRect(0, 0, 256, 1024);
  x.strokeStyle = 'rgba(40,45,55,.10)'; x.lineWidth = 2; for (let y = 90; y < 1024; y += 120) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y - 30); x.stroke(); }
  if (o.heart) { x.fillStyle = o.css; heartPath(x, 112, 560, 72); x.fill(); }
  else { x.fillStyle = o.css; x.beginPath(); x.moveTo(0, 470); x.lineTo(256, 400); x.lineTo(256, 520); x.lineTo(0, 600); x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// opts : { hull, deck, accent, css, heart, name, lod }
export function createImocaModel(opts = {}) {
  const P = IMOCA, o = { hull: 0xf4f4f1, deck: 0xdfe3e6, accent: 0xd52b3a, css: '#d52b3a', heart: false, name: 'IMOCA', ...opts };
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const mHull = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.35, metalness: 0.05 });
  const mDeck = new THREE.MeshStandardMaterial({ color: o.deck, roughness: 0.6 });
  const mCarbon = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.35, metalness: 0.3 });
  const mAcc = new THREE.MeshStandardMaterial({ color: o.accent, roughness: 0.45 });
  const mLead = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.4, metalness: 0.5 });
  const mGlass = new THREE.MeshStandardMaterial({ color: 0x1d2a36, roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.8 });
  const mMain = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mainTexture(o), roughness: 0.8, side: THREE.DoubleSide });
  const mJib = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.75, side: THREE.DoubleSide });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = tilt) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  // coque, fond sombre (sous la flottaison), liseré de couleur
  const hullG = scowHull(o.hull, 0x2a2f36, o.deck); hullG.computeVertexNormals();
  const hull = add(hullG, mHull);
  for (const sg of [-1, 1]) add(new THREE.BoxGeometry(15.5, 0.22, 0.03), mAcc, -0.6, 1.15, sg * 2.67);
  if (o.lod !== 'low') for (const sg of [-1, 1]) {
    const d = decal((x, W, H) => {
      x.fillStyle = '#1f2630'; x.font = `800 ${Math.round(H * 0.62)}px "Avenir Next", "Inter Tight", system-ui, sans-serif`; x.textAlign = 'left'; x.textBaseline = 'middle';
      let tx = 8; if (o.heart) { x.fillStyle = o.css; heartPath(x, H * 0.5, H * 0.52, H * 0.42); x.fill(); tx = H * 1.1; x.fillStyle = '#1f2630'; }
      x.fillText(o.name, tx, H * 0.54);
    }, 7.5, 0.75);
    d.position.set(-1.2, 1.55, sg * 2.69); d.rotation.y = sg > 0 ? 0 : Math.PI; tilt.add(d);
  }
  // roof, cockpit fermé, vitrage, poste de barre
  add(new THREE.BoxGeometry(5.2, 0.55, 3.4), mDeck, -2.6, P.deck + 0.32, 0);
  add(new THREE.BoxGeometry(0.06, 0.4, 3.0), mGlass, 0.02, P.deck + 0.36, 0).rotation.z = -0.5;
  add(new THREE.BoxGeometry(3.0, 0.3, 3.8), mDeck, -6.2, P.deck + 0.05, 0);
  // bout-dehors (amure du gennaker)
  add(new THREE.CylinderGeometry(0.08, 0.11, 2.4, 8), mCarbon, 10.2, P.deck + 0.15, 0).rotation.z = Math.PI / 2;
  // mât-aile tournant ; tête à ≈ 29,5 m au-dessus de l'eau
  const mastX = 1.6, mastTop = 29.5 - Z0, mast = new THREE.Group(); mast.position.set(mastX, P.deck + 0.1, 0); tilt.add(mast);
  const mh = mastTop - P.deck - 0.1, mastG = new THREE.CylinderGeometry(0.14, 0.22, mh, 10); mastG.translate(0, mh / 2, 0); mastG.scale(1.9, 1, 0.8);
  add(mastG, mCarbon, 0, 0, 0, mast);
  // bôme
  const boomY = 2.4 - Z0, boom = new THREE.Group(); boom.position.set(mastX, boomY, 0); tilt.add(boom);
  const boomG = new THREE.BoxGeometry(7.3, 0.28, 0.2); boomG.translate(-3.65, 0, 0); add(boomG, mCarbon, 0, 0, 0, boom);
  // voiles
  const main_ = new THREE.Mesh(sailGeo(NC, NF), mMain); main_.castShadow = true; tilt.add(main_);
  const jib = new THREE.Mesh(sailGeo(NC, NF), mJib); jib.castShadow = true; tilt.add(jib);
  // quille pendulaire : fût et bulbe, pivot au pied
  const kl = P.keel, keel = new THREE.Group(); keel.position.set(kl.x, kl.zRoot, 0); tilt.add(keel);
  add(blade(kl.len, kl.c, 0.1), mCarbon, 0, 0, 0, keel);
  const bulb = add(new THREE.SphereGeometry(1, 18, 10), mLead, -0.25, -kl.len, 0, keel); bulb.scale.set(1.45, 0.22, 0.22);
  // foils en C : partie droite qui sort du flanc à 35° sous l'horizontale, pointe recourbée ; le tout glisse dans son puits
  const fo = P.foil, foils = [-1, 1].map(sg => {
    const well = new THREE.Group(); well.position.set(fo.x, fo.zRoot, sg * fo.y); well.rotation.x = -sg * (90 - fo.gam) * DEG; tilt.add(well);
    const g = new THREE.Group(); well.add(g);                              // g : longueur sortie (échelle), rake (rotation autour de l'envergure)
    add(blade(fo.len, fo.c, 0.07), mCarbon, 0, 0, 0, g);
    const tip = add(blade(0.9, fo.c * 0.8, 0.06), mAcc, 0, -fo.len, 0, g); tip.rotation.x = sg * 0.9;
    return { well, g, sg };
  });
  // safrans jumeaux
  const rd = P.rud, ruds = [-1, 1].map(sg => { const g = new THREE.Group(); g.position.set(rd.x, rd.zTop, sg * rd.y); tilt.add(g); add(blade(rd.len, rd.c, 0.06), mCarbon, 0, 0, 0, g); return g; });
  root.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  const ud = root.userData = {
    tilt, hull, mast, boom, main_, jib, keel, foils, ruds, mastX, mastTop,
    L: 18.3, B: 5.3, anchors: { helm: new THREE.Vector3(-6.6, P.deck + 1.5, 0.9), bow: new THREE.Vector3(9.2, P.deck + 0.4, 0), mast: new THREE.Vector3(mastX, mastTop - 1, 0) },
    sailPts: {},
  };
  ud.update = (s, t) => {
    const a = s.act, sa = s.last && s.last.sa, lee = s.lee || 1;
    keel.rotation.x = -a.keel * DEG;                                       // quille > 0 : bulbe vers tribord (z > 0)
    for (const f of foils) { const k = f.sg < 0 ? 'P' : 'S'; f.g.scale.y = Math.max(0.02, a['pos' + k]); f.g.visible = a['pos' + k] > 0.02; f.g.rotation.y = f.sg * a['rake' + k] * 2 * DEG; }
    for (const g of ruds) g.rotation.y = s.helm * DEG;
    const boomA = sa ? sa.boom : 0, jd = sa ? sa.jibAng : 20;
    boom.rotation.y = lee * boomA * DEG;
    mast.rotation.y = lee * clamp(boomA * 0.6, 0, 30) * DEG;
    // grand-voile : guindant sur le mât, chute du bout de bôme à la corne ; ris = têtière plus basse
    const reefK = sa ? sa.mainA / P.rig.main.A : 1, foot = boomY + 0.15, headY = foot + (29 - 2.4) * Math.sqrt(reefK);
    const twist = 3 + 22 * a.ms, camb = 0.1 * (1 - 0.35 * a.ms), luffM = sa && sa.luffM > 0.3, pm = main_.geometry.attributes.position;
    for (let j = 0; j <= NF; j++) {
      const hr = j / NF, y = foot + (headY - foot) * hr, chord = 7.1 - 3.4 * Math.pow(hr, 1.3);
      const b = (boomA + twist * hr) * DEG, dx = -Math.cos(b), dz = lee * Math.sin(b), nx = Math.sin(b), nz = lee * Math.cos(b);
      for (let i = 0; i <= NC; i++) {
        const tt = i / NC, cam = camb * chord * 4 * tt * (1 - tt) * 0.9 * (luffM ? 0.35 + 0.65 * Math.sin(t * 13 + j * 0.9 + i) : 1);
        pm.setXYZ(j * (NC + 1) + i, mastX + 0.25 + dx * chord * tt + nx * cam, y, dz * chord * tt + nz * cam);
      }
    }
    pm.needsUpdate = true; main_.geometry.computeVertexNormals(); main_.geometry.computeBoundingSphere();
    // voile d'avant : amure à l'étrave (au bout-dehors pour le gennaker), têtière sur le mât, point d'écoute selon l'angle d'écoute
    const J = P.rig.jibs[a.jib], jA = a.jibA, gen = a.jib === 0, tack = new THREE.Vector3(gen ? 11.3 : 9.2, P.deck + (gen ? 0.3 : 0.5), 0), head = new THREE.Vector3(mastX + 0.3, J.head - Z0, 0);
    const luff = tack.distanceTo(head), footL = 1.6 * J.A / luff, jr = jd * DEG, clew = new THREE.Vector3(tack.x - Math.cos(jr) * footL, P.deck + 0.6 + 0.12 * footL, lee * Math.sin(jr) * footL);
    const pj = jib.geometry.attributes.position, luffJ = sa && sa.luffJ > 0.3;
    jib.visible = jA > 0.04;
    for (let j = 0; j <= NF; j++) {
      const hr = j / NF, L0 = tack.clone().lerp(head, hr), C0 = clew.clone().lerp(head, hr), roll = jA;
      const tw = (J.twist * hr) * DEG, chord = L0.distanceTo(C0) * roll, bel = J.camber * (gen ? 1.3 : 1);
      const d = C0.clone().sub(L0).normalize(), ang = Math.atan2(d.z, -d.x) + lee * tw, dx = -Math.cos(ang), dz = Math.sin(ang), nx = Math.sin(Math.abs(ang)), nz = lee * Math.cos(ang);
      for (let i = 0; i <= NC; i++) {
        const tt = i / NC, cam = bel * chord * 4 * tt * (1 - tt) * (luffJ ? 0.3 + 0.7 * Math.sin(t * 15 + j + i * 0.7) : 1);
        pj.setXYZ(j * (NC + 1) + i, L0.x + dx * chord * tt + nx * cam, L0.y + (C0.y - L0.y) * tt * roll, L0.z + dz * chord * tt + nz * cam);
      }
    }
    pj.needsUpdate = true; jib.geometry.computeVertexNormals(); jib.geometry.computeBoundingSphere();
    ud.sailPts = { boomEnd: new THREE.Vector3(mastX + 0.25 - Math.cos(boomA * DEG) * 7.1, foot, lee * Math.sin(boomA * DEG) * 7.1), clew, head: new THREE.Vector3(mastX, headY, 0) };
  };
  return root;
}
