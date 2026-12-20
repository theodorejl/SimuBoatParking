// Modèle 3D du catamaran électro-solaire SeaZen SRE 23, dessiné d'après les photos de la brochure SRE (vue aérienne de
// l'arrière, trois-quarts bâbord, vue d'étrave, table). Les deux photos de profil du dossier « Photos seazen » (version
// de location, même coque) donnent les proportions que la brochure ne montre pas.
// Brochure : 7 × 2,5 m, 10 personnes ; deux coques fines blanches à fond bleu marine ; plateforme pleine largeur en teck
// clair, bord en bois, avant arrondi en U ; pavois gris ; banquettes à coussins beiges et boudins de dossier ; table ovale
// sur deux pieds ; siège baquet blanc et petite console à bâbord ; coffre à batteries à tribord ; toit plat de 2 × 4
// panneaux souples dans un cadre alu sur quatre montants fins ; mât de feu et pavillon à bâbord arrière ; pont arrière
// dégagé ; puits moteur au centre du tableau ; échelle de bain à tribord.
// Mesures sur les profils, ramenées aux 7 m : coque ≈ 0,6 m au-dessus de l'eau, pont ≈ 0,75 m, pavois ≈ 0,55 m, toit
// ≈ 2,05 m au-dessus du pont ; étraves inversées (le haut de la coque finit ≈ 0,6 m en arrière de la pointe, à la
// flottaison, que l'avant arrondi du pont recouvre) ; hors-bord au centre du tableau, capot au niveau du pont.
// Écarts voulus : un gros hors-bord central (≈ 50 kW, hypothèse du jeu ; la brochure annonce 3 ou 6 kW) ; aucun nom,
// aucune immatriculation, aucun lettrage (« SIGEL Nice », « NICE », « seaZen », « SunSeaRider », numéros) ; personne à bord.
// Repère : x vers l'avant, y vers le haut, z vers tribord ; flottaison au repos y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const clamp01 = v => Math.min(1, Math.max(0, v));

// coque fine : flancs droits, bouchain arrondi, fond en V, tableau plat, étrave inversée (pointe à la flottaison).
// Deux couleurs à bord net (une rangée de sommets sur la ligne peinte) : blanc au-dessus, bleu marine en dessous.
function sreHullGeo(L, b, top, cols) {
  const NS = 56, x0 = -L / 2, xTip = L / 2 + 0.3, xTop = xTip - 0.85, xKeel = xTip - 2.6, yTip = -0.14, keel0 = -0.3, rows = [];   // pointe = point le plus avancé, au niveau du fond ; l'étrave penche vers l'arrière en montant (photos)
  for (let i = 0; i <= NS; i++) {
    const x = x0 + i / NS * (xTip - x0);
    const fb = clamp01((x - xTop) / (xTip - xTop)), fk = clamp01((x - xKeel) / (xTip - xKeel));
    const yT = top - (top - yTip) * Math.pow(fb, 1.1);                        // étrave inversée : ligne presque droite, du haut de coque (en arrière) à la pointe (en bas, en avant)
    const yK = keel0 + (yTip - keel0) * Math.pow(fk, 2.4);                    // fond presque plat, qui remonte légèrement vers la pointe (relevé d'étrave)
    const fw = clamp01((x - 0.9) / (xTip - 0.9)), hw = Math.max(0.004, b / 2 * Math.pow(1 - fw * fw, 0.55));
    const h = Math.max(0.001, yT - yK), yBil = yK + Math.min(0.17, 0.45 * h), yBot = yK + Math.min(0.06, 0.18 * h);
    const yBand = Math.min(yT, Math.max(yBil, 0.1 + 0.1 * clamp01((x - 0.5) / 3)));
    rows.push([[x, yT, -hw], [x, yBand, -hw], [x, yBil, -hw], [x, yBot, -hw * 0.62], [x, yK, 0],
      [x, yBot, hw * 0.62], [x, yBil, hw], [x, yBand, hw], [x, yT, hw]]);
  }
  const pos = [], col = [], idx = [], cW = new THREE.Color(cols.top), cN = new THREE.Color(cols.bottom);
  const vtx = (p, c) => { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  for (let j = 0; j < 9; j++) {                                   // bandes longitudinales ; la 9e ferme le dessus
    const a = j, bb = (j + 1) % 9, c = j === 0 || j >= 7 ? cW : cN, base = pos.length / 3;
    for (let i = 0; i <= NS; i++) { vtx(rows[i][a], c); vtx(rows[i][bb], c); }
    for (let i = 0; i < NS; i++) { const A = base + 2 * i, B = A + 1, An = A + 2, Bn = A + 3; idx.push(A, An, B, B, An, Bn); }
  }
  const r0 = rows[0], q = [0, 1, 7, 8].map(k => vtx(r0[k], cW));  // tableau : haut blanc, bas bleu
  idx.push(q[0], q[1], q[3], q[3], q[1], q[2]);
  const cc = vtx([r0[1][0], r0[1][1], 0], cN), lo = [1, 2, 3, 4, 5, 6, 7].map(k => vtx(r0[k], cN));
  for (let k = 0; k < 6; k++) idx.push(cc, lo[k], lo[k + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

// coque fine à bouchain rond (utilisée par le modèle du SP80)
export function hullGeo(L, wMax, draft, deck, sign) {
  const NS = 28, NA = 10, pts = [], idx = [];
  for (let i = 0; i <= NS; i++) {
    const u = -1 + 2 * i / NS, t = Math.abs(u);
    const wp = u >= 0 ? Math.pow(Math.max(0, 1 - Math.pow(u, 1.7)), 0.8) : Math.pow(Math.max(0, 1 - Math.pow(-u, 2.6)), 0.6);   // finesse : étrave plus pointue que l'arrière
    const w = Math.max(0.01, wMax * wp), d = Math.max(0.02, draft * (1 - Math.pow(t, 3.2)) * (u > 0 ? 1 - 0.35 * u * u : 1)), top = deck + 0.22 * u * u * (u > 0 ? 1 : 0.4);
    const x = u * L / 2, row = [];
    row.push([x, top, -w]);
    for (let k = 0; k <= NA; k++) { const a = Math.PI * k / NA; row.push([x, -d * Math.sin(a), -w * Math.cos(a)]); }
    row.push([x, top, w]); pts.push(row);
  }
  const M = pts[0].length, pos = [];
  for (const r of pts) for (const p of r) pos.push(p[0], p[1], p[2]);
  for (let i = 0; i < NS; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = (i + 1) * M + j, d = (i + 1) * M + (j + 1) % M; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.translate(0, 0, 0); return g;
}

// plan du pont : rectangle à avant en U (grand rayon), coins arrière arrondis, puits moteur au centre du tableau
function deckShape(L, B, Rb, Rs, wn, dn) {
  const xs = -L / 2, xf = L / 2, hb = B / 2, s = new THREE.Shape();
  s.moveTo(xs, wn); s.lineTo(xs, hb - Rs); s.quadraticCurveTo(xs, hb, xs + Rs, hb); s.lineTo(xf - Rb, hb);
  s.absarc(xf - Rb, hb - Rb, Rb, Math.PI / 2, 0, true); s.lineTo(xf, -hb + Rb);
  s.absarc(xf - Rb, -hb + Rb, Rb, 0, -Math.PI / 2, true); s.lineTo(xs + Rs, -hb);
  s.quadraticCurveTo(xs, -hb, xs, -hb + Rs); s.lineTo(xs, -wn); s.lineTo(xs + dn, -wn); s.lineTo(xs + dn, wn); s.closePath();
  return s;
}

// teck clair : lattes de 10 cm dans le sens de la longueur, joints noirs, aboutements décalés ; 1 m par répétition
function teakTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ph = 512 / 10;
  const rect = (u, v, w, h) => { x.fillRect(u, v, w, h); if (u + w > 512) x.fillRect(u - 512, v, w, h); if (u < 0) x.fillRect(u + 512, v, w, h); };
  for (let j = 0; j < 10; j++) {
    const u0 = -rnd() * 256; let u = u0;
    while (u < u0 + 511) {                                           // la rangée boucle sur 512 px
      const w = Math.min(160 + rnd() * 120, u0 + 512 - u), l = 62 + rnd() * 8, s = 34 + rnd() * 8;
      x.fillStyle = `hsl(${31 + rnd() * 4},${s}%,${l}%)`; rect(u, j * ph, w, ph);
      for (let t = 0; t < 7; t++) {                                  // fil du bois
        x.fillStyle = `hsla(28,40%,${rnd() < 0.5 ? 50 : 72}%,${0.12 + rnd() * 0.12})`;
        rect(u, j * ph + 4 + rnd() * (ph - 8), w, 1 + rnd() * 1.5);
      }
      x.fillStyle = '#2f2a25'; rect(u + w - 2, j * ph, 2, ph);      // about
      u += w;
    }
    x.fillStyle = '#2b2622'; rect(0, j * ph + ph - 3, 512, 3);       // joint
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// panneau souple : cellules monocristallines gris anthracite, fines lignes blanches
function panelTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d');
  x.fillStyle = '#d6dade'; x.fillRect(0, 0, 256, 192);
  const nx = 12, ny = 8, m = 5, cw = (256 - 2 * m) / nx, ch = (192 - 2 * m) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const gr = x.createLinearGradient(m + i * cw, m + j * ch, m + (i + 1) * cw, m + (j + 1) * ch);
    gr.addColorStop(0, '#323944'); gr.addColorStop(1, '#262c35'); x.fillStyle = gr;
    x.fillRect(m + i * cw + 0.8, m + j * ch + 0.8, cw - 1.6, ch - 1.6);
    x.fillStyle = 'rgba(210,218,230,.35)'; for (let k = 1; k < 3; k++) x.fillRect(m + i * cw + k * cw / 3, m + j * ch + 1, 0.7, ch - 2);
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}

function flagTexture() {
  const c = document.createElement('canvas'); c.width = 96; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#002395'; x.fillRect(0, 0, 32, 64); x.fillStyle = '#f4f4f4'; x.fillRect(32, 0, 32, 64); x.fillStyle = '#ed2939'; x.fillRect(64, 0, 32, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createSolarCatModel(opts = {}) {
  const L = 7.0, B = 2.5, b = 0.68, zc = B / 2 - b / 2 - 0.04, deckY = 0.75, dk = 0.15, g = new THREE.Group(), tilt = new THREE.Group(); g.add(tilt);
  const M = (color, roughness = 0.5, metalness = 0.05, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.04 });
  const white = M(0xf2f4f3, 0.32), whiteD = M(0xf2f4f3, 0.35, 0.05, { side: THREE.DoubleSide });
  const rim = M(0xb98a58, 0.55), greyPanel = M(opts.bulwark ?? 0xa3adb7, 0.5, 0.1), alu = M(0xd5dade, 0.28, 0.85);
  const steel = M(0xc9ced3, 0.22, 0.9), cushion = M(0xdccfb4, 0.9), lid = M(0xb48c5e, 0.7), dark = M(0x2b3035, 0.5, 0.3);
  const cowl = M(0xc4c9ce, 0.35, 0.25), sand = M(0xcdb68d, 0.65), screen = M(0x0e1620, 0.15, 0.4, { emissive: 0x0c1c2c });
  const teakTex = teakTexture(), teak = M(0xffffff, 0.82, 0, { map: teakTex });
  const add = (m, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; m.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);
  const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 32, r, 8);
  const cylX = (r, len, mat, x, y, z, parent = tilt) => { const o = add(parent, new THREE.CylinderGeometry(r, r, len, 12), mat, x, y, z); o.rotation.z = Math.PI / 2; return o; };

  // coques
  for (const sg of [-1, 1]) add(tilt, sreHullGeo(L, b, deckY - dk, { top: opts.hull ?? 0xf4f6f5, bottom: opts.bottom ?? 0x1e3557 }), hullMat, 0, 0, sg * zc);

  // plateforme : dessus en teck, chant en bois, dessous blanc ; puits moteur gainé d'inox
  const wn = 0.42, dn = 0.6, shp = deckShape(L, B, 1.0, 0.3, wn, dn);
  const plat = new THREE.ExtrudeGeometry(shp, { depth: dk, bevelEnabled: false, curveSegments: 24 }); plat.rotateX(Math.PI / 2);
  const lids = plat.groups[0], half = lids.count / 2; lids.count = half; plat.addGroup(lids.start + half, half, 2);   // dessus teck, dessous blanc
  add(tilt, plat, [teak, rim, white], 0, deckY, 0);
  const xw = -L / 2 + dn;
  add(tilt, box(0.012, 0.34, 2 * wn), steel, xw, deckY - 0.17, 0);
  for (const sg of [-1, 1]) add(tilt, box(dn, 0.34, 0.012), steel, xw - dn / 2, deckY - 0.17, sg * wn);
  // pavois gris le long des bords, bas à l'avant ; main courante sur le dessus
  const bw0 = -3.18, bw1 = 2.45, bh = 0.55, bt = 0.04, bwF = bw1 - 0.55;
  const bs = new THREE.Shape(); bs.moveTo(bw0, 0); bs.lineTo(bw0, bh * 0.55); bs.quadraticCurveTo(bw0, bh, bw0 + 0.45, bh);
  bs.lineTo(bwF, bh); bs.bezierCurveTo(bw1 - 0.3, bh, bw1 - 0.2, 0.05, bw1, 0); bs.closePath();
  const bgeo = new THREE.ExtrudeGeometry(bs, { depth: bt, bevelEnabled: false, curveSegments: 14 }); bgeo.translate(0, 0, -bt / 2);
  for (const sg of [-1, 1]) {
    add(tilt, bgeo, greyPanel, 0, deckY, sg * (B / 2 - bt / 2 - 0.004));
    cylX(0.022, bwF - (bw0 + 0.45), alu, (bwF + bw0 + 0.45) / 2, deckY + bh + 0.01, sg * (B / 2 - 0.024));
  }

  // banquettes avant (coussins beiges) et boudins de dossier sur le pavois
  const bx0 = 1.15, bx1 = -0.15, bl = bx0 - bx1, bxc = (bx0 + bx1) / 2;
  for (const sg of [-1, 1]) {
    add(tilt, box(bl, 0.4, 0.46), white, bxc, deckY + 0.2, sg * (B / 2 - 0.04 - 0.23));
    add(tilt, rbox(bl - 0.04, 0.08, 0.45, 0.03), cushion, bxc, deckY + 0.44, sg * (B / 2 - 0.04 - 0.23));
    cylX(0.085, bl - 0.1, cushion, bxc, deckY + bh + 0.17, sg * (B / 2 - 0.12));
    for (const px of [bx1 + 0.2, bx0 - 0.2]) add(tilt, new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), alu, px, deckY + bh + 0.08, sg * (B / 2 - 0.1));
  }
  // coffre à batteries à tribord, sous le même coussin que la banquette avant (pas de banc derrière le poste de barre)
  const rx = -1.15, rl = 1.7, rz = B / 2 - 0.04 - 0.23;                                          // banc arrière tribord, derrière la banquette avant
  add(tilt, box(rl, 0.4, 0.46), white, rx, deckY + 0.2, rz);                                      // coffre à batteries : mêmes coussins que le banc avant
  add(tilt, rbox(rl - 0.04, 0.08, 0.45, 0.03), cushion, rx, deckY + 0.44, rz);
  cylX(0.085, rl - 0.1, cushion, rx, deckY + bh + 0.17, B / 2 - 0.12);                             // boudin de dossier sur le pavois, comme à l'avant
  for (const px of [rx - rl / 2 + 0.2, rx + rl / 2 - 0.2]) add(tilt, new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), alu, px, deckY + bh + 0.08, B / 2 - 0.1);

  // table ovale sur deux pieds
  const ta = 0.865, tr = 0.31, ts = new THREE.Shape();
  ts.moveTo(-ta, -tr); ts.lineTo(ta, -tr); ts.absarc(ta, 0, tr, -Math.PI / 2, Math.PI / 2, false); ts.lineTo(-ta, tr); ts.absarc(-ta, 0, tr, Math.PI / 2, Math.PI * 1.5, false);
  const tg = new THREE.ExtrudeGeometry(ts, { depth: 0.04, bevelEnabled: false, curveSegments: 18 }); tg.rotateX(Math.PI / 2);
  const txc = 0.35;                                                                       // table reculée d'1 m
  add(tilt, tg, sand, txc, deckY + 0.76, 0);
  for (const dx of [-0.75, 0.75]) {
    add(tilt, new THREE.CylinderGeometry(0.035, 0.035, 0.72, 12), alu, txc + dx, deckY + 0.36, 0);
    add(tilt, new THREE.CylinderGeometry(0.11, 0.12, 0.015, 18), alu, txc + dx, deckY + 0.008, 0);
  }

  // poste de barre à bâbord : console blanche, tableau incliné avec écran, volant ; siège baquet blanc
  const hz = -0.75;
  add(tilt, rbox(0.42, 0.78, 0.56, 0.04), white, -0.45, deckY + 0.39, hz);
  const dash = add(tilt, box(0.26, 0.03, 0.46), M(0x9aa0a6, 0.85), -0.57, deckY + 0.8, hz); dash.rotation.z = 0.6;
  const scr = add(tilt, box(0.13, 0.012, 0.2), screen, -0.575, deckY + 0.818, hz + 0.1); scr.rotation.z = 0.6;
  const wheel = new THREE.Group(); wheel.position.set(-0.74, deckY + 0.86, hz - 0.08); wheel.rotation.z = 2.1; tilt.add(wheel);
  const wi = new THREE.Group(); wi.rotation.y = Math.PI / 2; wheel.add(wi);
  const spin = new THREE.Group(); wi.add(spin);                                           // la couronne tourne autour de l'axe de la colonne
  add(spin, new THREE.TorusGeometry(0.17, 0.017, 8, 28), white, 0, 0, 0);
  add(spin, new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), dark, 0, 0, 0).rotation.x = Math.PI / 2;
  add(spin, box(0.03, 0.012, 0.012), alu, 0.17, 0, 0.0);                                  // repère de milieu de course (haut de la couronne)
  for (let k = 0; k < 3; k++) { const sp = add(spin, box(0.17, 0.014, 0.014), white, 0, 0, 0); sp.geometry.translate(0.085, 0, 0); sp.rotation.z = k * 2.094 + 0.52; }
  add(wheel, new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), steel, -0.08, 0, 0).rotation.z = Math.PI / 2;
  // manette des gaz sur le dessus de la console : embase, fente, levier qui bascule avec les gaz
  const thrBase = new THREE.Group(); thrBase.position.set(-0.33, deckY + 0.79, hz + 0.16); tilt.add(thrBase);
  add(thrBase, box(0.2, 0.016, 0.075), dark, 0, 0, 0); add(thrBase, box(0.16, 0.018, 0.016), M(0x0a0c0e, 0.9), 0, 0.004, 0);
  const lever = new THREE.Group(); lever.position.set(0, 0.012, 0); thrBase.add(lever);
  add(lever, new THREE.CylinderGeometry(0.011, 0.011, 0.15, 8), steel, 0, 0.075, 0);
  add(lever, new THREE.SphereGeometry(0.03, 14, 10), M(0x1f2328, 0.45, 0.2), 0, 0.165, 0);
  add(tilt, box(0.36, 0.38, 0.38), white, -1.2, deckY + 0.19, hz);
  add(tilt, rbox(0.5, 0.1, 0.5, 0.04), white, -1.2, deckY + 0.42, hz);
  const back = add(tilt, rbox(0.07, 0.58, 0.48, 0.03), white, -1.46, deckY + 0.76, hz); back.rotation.z = 0.12;   // dossier plat, légèrement incliné vers l'arrière

  // toit : cadre alu, 2 × 4 panneaux souples, montants fins
  const roofL = 3.9, roofW = 2.46, roofX = -0.5, roofY = deckY + 2.05, roof = new THREE.Group(); roof.position.set(roofX, roofY, 0); tilt.add(roof);
  for (const sg of [-1, 1]) { add(roof, box(roofL, 0.07, 0.05), alu, 0, 0, sg * (roofW / 2 - 0.025)); add(roof, box(0.05, 0.07, roofW), alu, sg * (roofL / 2 - 0.025), 0, 0); }
  add(roof, box(roofL, 0.05, 0.035), alu, 0, 0, 0);
  const gap = 0.03, pl = (roofL - 0.1 - 3 * gap) / 4, pw = (roofW - 0.1 - gap) / 2;
  for (let r = 1; r < 4; r++) add(roof, box(0.035, 0.05, roofW), alu, -roofL / 2 + 0.05 + r * (pl + gap) - gap / 2, 0, 0);
  const pTop = new THREE.MeshStandardMaterial({ map: panelTexture(), roughness: 0.22, metalness: 0.35 }), pBot = M(0xe9ecee, 0.6);
  for (let r = 0; r < 4; r++) for (const sg of [-1, 1]) {
    const p = new THREE.Mesh(box(pl, 0.022, pw), [alu, alu, pTop, pBot, alu, alu]);
    p.position.set(-roofL / 2 + 0.05 + pl / 2 + r * (pl + gap), 0.046, sg * (gap / 2 + pw / 2)); p.castShadow = true; roof.add(p);
  }
  const postH = roofY - 0.035 - deckY, posts = [[-2.3, 1.19], [1.25, 1.16]];
  for (const [px, pz] of posts) for (const sg of [-1, 1]) add(tilt, new THREE.CylinderGeometry(0.028, 0.03, postH, 10), alu, px, deckY + postH / 2, sg * pz);
  // pavillon français accroché directement au pied arrière bâbord du toit
  const fpx = posts[0][0], fpz = -posts[0][1];
  for (const dy of [1.82, 1.58]) add(tilt, new THREE.TorusGeometry(0.024, 0.006, 6, 12), steel, fpx, deckY + dy, fpz);
  const flagGeo = new THREE.PlaneGeometry(0.45, 0.3, 10, 1); flagGeo.translate(0.225, -0.15, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTexture(), roughness: 0.85, side: THREE.DoubleSide }));
  flag.position.set(fpx - 0.03, deckY + 1.85, fpz); flag.rotation.y = Math.PI; flag.castShadow = true; tilt.add(flag);
  const flagX = Float32Array.from({ length: flagGeo.attributes.position.count }, (_, i) => flagGeo.attributes.position.getX(i));

  // échelle de bain inox sur le tableau tribord, dépliée
  for (const dz of [-0.17, 0.17]) add(tilt, tube([[-3.56, -0.45, zc + dz], [-3.56, deckY + 0.32, zc + dz], [-3.48, deckY + 0.46, zc + dz], [-3.32, deckY + 0.42, zc + dz], [-3.26, deckY + 0.2, zc + dz], [-3.26, deckY, zc + dz]], 0.016), steel, 0, 0, 0);
  for (const y of [0.45, 0.16, -0.12, -0.4]) add(tilt, box(0.08, 0.02, 0.34), steel, -3.565, y, zc);

  // gros hors-bord électrique au centre du tableau : pivot de barre (y) puis pivot de trim (z)
  const motors = [], steer = new THREE.Group(); steer.position.set(xw - 0.08, deckY - 0.05, 0); tilt.add(steer);
  const trim = new THREE.Group(); steer.add(trim);
  const ext = opts.foils ? 1.9 : 0;   // sur foils la coque vole à ≈ 1 m : embase allongée pour que l'hélice reste dans l'eau
  add(trim, box(0.12, 0.3, 0.3), dark, 0.02, -0.05, 0);                                  // chaise de fixation
  add(trim, rbox(0.62, 0.5, 0.42, 0.08), cowl, -0.33, 0.3, 0);                           // capot
  add(trim, box(0.56, 0.12, 0.36), dark, -0.33, 0.0, 0);                                 // bas de capot
  add(trim, rbox(0.22, 0.9 + ext, 0.1, 0.03), dark, -0.3, -0.5 - ext / 2, 0);                            // embase
  add(trim, box(0.44, 0.015, 0.27), dark, -0.34, -0.98, 0);                              // plaque anti-ventilation
  add(trim, new THREE.CapsuleGeometry(0.08, 0.34, 6, 12), cowl, -0.3, -1.1 - ext, 0).rotation.z = Math.PI / 2;
  add(trim, box(0.18, 0.2, 0.025), dark, -0.32, -1.25 - ext, 0);                               // aileron
  const prop = new THREE.Group(); prop.position.set(-0.56, -1.1 - ext, 0); trim.add(prop);
  cylX(0.05, 0.12, dark, 0, 0, 0, prop);
  for (let k = 0; k < 3; k++) { const bl2 = add(prop, box(0.025, 0.17, 0.11), steel, 0, 0, 0); bl2.geometry.translate(0, 0.1, 0); bl2.rotation.set(k * 2.094, 0.4, 0); }
  motors.push({ steer, trim, prop });

  let ft = 0, fph = 0;
  if (opts.foils) {   // foils : deux mâts et deux ailes sous chaque coque (carbone sombre), qui sortent de l'eau quand le bateau vole
    const carbon = M(0x20262d, 0.35, 0.4);
    for (const sg of [-1, 1]) for (const [fx, ch] of [[1.3, 0.3], [-2.5, 0.4]]) {
      add(tilt, box(0.07, 1.75, 0.24), carbon, fx, -0.75, sg * zc);                        // mât
      add(tilt, box(ch, 0.045, 1.5), carbon, fx - 0.02, -1.62, sg * zc);                  // aile
    }
  }
  g.userData = {
    tilt, motors, roof, L, B, b, zc, deckY, roofY, roofX, roofL, roofW,
    anchors: { helm: new THREE.Vector3(-1.3, deckY + 1.28, hz), bow: new THREE.Vector3(L / 2 - 0.7, deckY + 1.0, 0), stern: new THREE.Vector3(-L / 2 + 0.5, deckY + 1.3, 0) },
    // rud : angle de barre (rad), trimDeg : trim du moteur (°), thr : gaz −1..1
    animate(rud, trimDeg, thr, dt, speed = 0) {
      spin.rotation.z = -rud / (30 * Math.PI / 180) * 4.2;   // ≈ 2/3 de tour de chaque côté ; sens horaire vu du pilote quand on vire à tribord
      lever.rotation.z = -thr * 0.75;                           // vers l'avant pour les gaz, vers l'arrière pour la marche arrière
      for (const m of motors) { m.steer.rotation.y = rud; m.trim.rotation.z = -trimDeg * Math.PI / 180; m.prop.rotation.x += thr * 55 * dt; }
      if (dt > 0) {
        // vitesse faible : grandes ondulations amples et lentes, le drapeau pend ; vitesse élevée : petites vibrations très rapides, drapeau tendu
        const k = Math.min(1, Math.max(0, speed / 12)), kk = Math.sqrt(k), amp = 0.12 - 0.10 * kk, freq = 2.6 + 26 * k * k + 6 * kk, kx = 6 + 17 * kk;
        fph += dt * freq; flag.rotation.z = -0.45 * (1 - k) * (1 - k);
        ft += dt; const P = flagGeo.attributes.position;
        for (let i = 0; i < P.count; i++) { const x = flagX[i]; P.setZ(i, amp * (x / 0.45) * Math.sin(fph - x * kx) + 0.25 * amp * (x / 0.45) * Math.sin(1.9 * fph - x * kx * 1.7 + 1.3)); }
        P.needsUpdate = true;
      }
    },
  };
  return g;
}
