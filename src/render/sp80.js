// Maquettes 3D du kiteboat : trimaran SP80 (coque centrale, deux flotteurs, bras de kite pivotant, grande dérive inclinée,
// safran en T), aile de kite à caissons orientée selon sa trajectoire, 4 lignes colorées par la tension, trace, et fenêtre de vol
// aux couleurs du jeu Aether Swiss Kite (5-Code). Repère de la maquette : x avant, y haut, z tribord.
import * as THREE from 'three';
import { hullGeo } from './solarCat.js';

const DEG = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const COL = { white: 0xf3f4f1, ink: 0x1d222b, red: 0xe0353b, carbon: 0x2b2f37, grey: 0x9aa1a9 };
// longueur de lignes affichée : comme dans 5-Code (Lvis = 18 + 0,27·L), on raccourcit les lignes à l'écran pour garder
// le bateau et l'aile dans la même image. La physique, elle, utilise la vraie longueur.
export const lineVis = L => 18 + 0.27 * L;
export const kiteSpan = area => 1.7 * Math.sqrt(area);

function decal(text, w, h, { fg = '#1d222b', bg = null, font = 800 } = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
  x.fillStyle = fg; x.font = `${font} ${Math.round(c.height * 0.72)}px "Avenir Next", "Inter Tight", system-ui, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height * 0.54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}
function finGeo(span, chord0, chord1, thick) {          // lame effilée (dérive, safran) : du pied (y = 0) vers la pointe (y = −span)
  const s = new THREE.Shape(); s.moveTo(-chord0 * 0.3, 0); s.lineTo(chord0 * 0.7, 0); s.lineTo(chord1 * 0.6, -span); s.lineTo(-chord1 * 0.4, -span); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.4, bevelSize: thick * 0.4, bevelSegments: 2 });
  g.translate(0, 0, -thick / 2); return g;
}

export function createSP80Model() {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const mWhite = new THREE.MeshStandardMaterial({ color: COL.white, roughness: 0.35, metalness: 0.05 });
  const mInk = new THREE.MeshStandardMaterial({ color: COL.ink, roughness: 0.45 });
  const mRed = new THREE.MeshStandardMaterial({ color: COL.red, roughness: 0.4 });
  const mCarbon = new THREE.MeshStandardMaterial({ color: COL.carbon, roughness: 0.3, metalness: 0.25 });
  const mGlass = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.72 });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = tilt) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  // coque centrale : longue, fine, étrave en pointe ; bandeau noir de pont, liseré rouge
  const hull = add(hullGeo(10.5, 0.62, 0.42, 0.5, 1), mWhite, 0, 0.12, 0);
  const deck = add(new THREE.BoxGeometry(7.2, 0.05, 0.5), mInk, -0.6, 0.66, 0);
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(8.6, 0.09, 0.02), mRed, -0.2, 0.42, sz * 0.6);
  // cockpit : deux pilotes en tandem sous une verrière fumée
  const canopy = add(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mGlass, -1.7, 0.66, 0); canopy.scale.set(1.6, 0.55, 0.42);
  for (const px of [-1.0, -2.3]) { add(new THREE.SphereGeometry(0.17, 12, 8), mRed, px, 0.98, 0); add(new THREE.BoxGeometry(0.34, 0.3, 0.36), mInk, px, 0.78, 0); }
  // flotteurs et bras de liaison (profil d'aile en carbone)
  for (const sz of [-1, 1]) {
    add(hullGeo(6.2, 0.36, 0.28, 0.34, 1), mWhite, -1.2, 0.08, sz * 3.55);
    add(new THREE.BoxGeometry(0.9, 0.08, 0.74), mRed, 1.4, 0.43, sz * 3.55);
    const lab = decal('SP80', 1.6, 0.42, { fg: '#1d222b' }); lab.position.set(-1.4, 0.3, sz * (3.55 + 0.37)); lab.rotation.y = sz > 0 ? 0 : Math.PI; tilt.add(lab);
  }
  const beam = add(new THREE.BoxGeometry(0.55, 0.12, 7.1), mCarbon, 0.2, 0.62, 0);
  add(new THREE.BoxGeometry(0.4, 0.1, 7.1), mCarbon, -3.4, 0.55, 0);
  const lab = decal('SP80', 2.2, 0.55, { fg: '#e0353b' }); lab.position.set(1.4, 0.36, 0.63); tilt.add(lab);
  const lab2 = decal('SP80', 2.2, 0.55, { fg: '#e0353b' }); lab2.position.set(1.4, 0.36, -0.63); lab2.rotation.y = Math.PI; tilt.add(lab2);
  // module de puissance : tourelle + bras incliné qui pivote vers le kite ; les lignes s'attachent au bout
  const arm = new THREE.Group(); arm.position.set(0.5, 0.7, 0); tilt.add(arm);
  add(new THREE.CylinderGeometry(0.32, 0.4, 0.3, 16), mInk, 0, 0.15, 0, arm);
  const boom = add(new THREE.CylinderGeometry(0.07, 0.11, 2.3, 10), mCarbon, 0, 0, 0, arm);
  boom.position.set(0.85 * 0.5 * 2.3 * Math.cos(50 * DEG) / 0.85, 0.3 + 0.5 * 2.3 * Math.sin(50 * DEG), 0); boom.rotation.z = -40 * DEG;
  const tipLocal = new THREE.Vector3(2.3 * Math.cos(50 * DEG), 0.3 + 2.3 * Math.sin(50 * DEG), 0);
  add(new THREE.SphereGeometry(0.12, 10, 8), mRed, tipLocal.x, tipLocal.y, tipLocal.z, arm);
  // dérive superventilée sous le module : grande lame inclinée (elle encaisse la traction latérale et plaque le bateau)
  const fin = new THREE.Group(); fin.position.set(0.5, 0.1, 0); tilt.add(fin);
  add(finGeo(1.7, 0.62, 0.34, 0.05), mInk, 0, 0, 0, fin);
  // safran en T à l'arrière
  const rud = new THREE.Group(); rud.position.set(-5.05, 0.25, 0); tilt.add(rud);
  add(finGeo(1.05, 0.34, 0.24, 0.035), mInk, 0, 0, 0, rud);
  add(new THREE.BoxGeometry(0.28, 0.025, 0.9), mInk, 0.02, -1.0, 0, rud);
  root.userData = { tilt, arm, fin, rud, tipLocal, hull, deck, beam, canopy, anchors: { helm: new THREE.Vector3(-1.25, 1.6, 0.12), bow: new THREE.Vector3(4.6, 0.9, 0) } };
  root.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  return root;
}
// position du bout du bras (point d'attache des lignes) dans le repère de la maquette, bras tourné de armYaw (rad, + = tribord)
export function anchorLocal(model, armYaw, out = new THREE.Vector3()) {
  const u = model.userData; u.arm.rotation.y = -armYaw;
  return out.copy(u.tipLocal).applyAxisAngle(new THREE.Vector3(0, 1, 0), -armYaw).add(u.arm.position);
}

// --- aile de kite à caissons ---
function kiteTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), N = 22;
  for (let i = 0; i < N; i++) { x.fillStyle = i % 2 ? '#f6f7f4' : '#e9ebe7'; x.fillRect(i * c.width / N, 0, c.width / N + 1, c.height); }
  x.fillStyle = '#e0353b'; x.fillRect(0, 0, c.width, 34);                           // bord d'attaque rouge
  x.fillStyle = '#1d222b'; x.fillRect(0, c.height - 18, c.width, 18);               // bord de fuite noir
  for (const cx of [0.08, 0.92]) { x.fillStyle = '#1d222b'; x.fillRect(c.width * cx - 40, 34, 80, c.height - 52); }
  x.fillStyle = '#e0353b'; x.font = '800 92px "Avenir Next", "Inter Tight", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SP80', c.width / 2, c.height * 0.56);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function kiteGeometry(span) {
  const NS = 24, NC = 8, R = span * 0.62, c0 = span * 0.27, pos = [], uv = [], idx = [];
  for (let i = 0; i <= NS; i++) {
    const u = i / NS * 2 - 1, a = u * 68 * DEG, chord = c0 * Math.sqrt(1 - 0.55 * u * u);
    const px = R * Math.sin(a), py = -R * (1 - Math.cos(a)), nx = Math.sin(a), ny = Math.cos(a);
    for (let j = 0; j <= NC; j++) {
      const v = j / NC, zc = chord * (0.5 - v), camb = chord * 0.09 * Math.sin(Math.PI * Math.pow(v, 0.8));   // profil cambré, bord d'attaque vers +z
      pos.push(px + nx * camb, py + ny * camb, zc); uv.push(1 - i / NS, 1 - v);   // logo lisible depuis le bateau (intrados)
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const a = i * (NC + 1) + j, b = a + 1, c = a + NC + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return { g, R, c0 };
}
const TENS = [new THREE.Color(0x5fc9a8), new THREE.Color(0xf2c14e), new THREE.Color(0xf07d9c)];
export const tensionColor = (t01, out = new THREE.Color()) => out.copy(t01 < 0.6 ? TENS[0] : t01 < 0.85 ? TENS[1] : TENS[2]);

export function createKite(area) {
  const grp = new THREE.Group(), wing = new THREE.Group(); grp.add(wing);
  const tex = kiteTexture();
  let span = kiteSpan(area), built = kiteGeometry(span);
  const mesh = new THREE.Mesh(built.g, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.6 })); mesh.castShadow = true; wing.add(mesh);
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(8 * 3), 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x5fc9a8, transparent: true, opacity: 0.9 })); lines.frustumCulled = false; grp.add(lines);
  const TR = 140, trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TR * 3), 3));
  trailGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(TR * 3), 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false })); trail.frustumCulled = false; grp.add(trail);
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), skyC = new THREE.Color(0xbfd8ee), wC = new THREE.Color(1, 1, 1);
  const tips = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // point de la fenêtre (az, el en degrés, cap du vent « bearing » en rad dans le repère three) → monde
  const winPoint = (A, bearing, az, el, r, out) => { const b = bearing + az * DEG, e = el * DEG; return out.set(A.x + r * Math.cos(e) * Math.cos(b), A.y + r * Math.sin(e), A.z + r * Math.cos(e) * Math.sin(b)); };
  return {
    grp,
    setArea(a) { span = kiteSpan(a); mesh.geometry.dispose(); built = kiteGeometry(span); mesh.geometry = built.g; },
    // A : point d'attache (monde) ; bearing : direction monde (rad, three : 0 = +x, + vers +z) du lit du vent ; k : état du kite ; r : lignes affichées
    update(k, A, bearing, r, showTrail) {
      const flying = k.dep > 0.02, dep = Math.max(0.04, k.dep);
      grp.visible = flying;
      if (!flying) return null;
      const rr = r * dep, el = k.state === 'crashed' ? 0.4 : k.el;
      winPoint(A, bearing, k.az, el, rr, P);
      // repère de l'aile : Y vers l'extérieur de la fenêtre, Z = sens de vol (bord d'attaque), X = envergure
      const b = bearing + k.az * DEG, e = el * DEG;
      Y.set(Math.cos(e) * Math.cos(b), Math.sin(e), Math.cos(e) * Math.sin(b));
      const eEl = Q.set(-Math.sin(e) * Math.cos(b), Math.cos(e), -Math.sin(e) * Math.sin(b)), eAz = X.set(-Math.sin(b), 0, Math.cos(b));
      const d = (k.state === 'crashed' ? 180 : k.dir) * DEG;
      Z.copy(eEl).multiplyScalar(Math.cos(d)).addScaledVector(eAz, Math.sin(d)).normalize();
      X.crossVectors(Y, Z).normalize();
      M.makeBasis(X, Y, Z); wing.quaternion.setFromRotationMatrix(M); wing.position.copy(P);
      const sc = 0.35 + 0.65 * Math.min(1, k.dep / 0.6); wing.scale.setScalar(sc);
      // lignes : 2 avant (bord d'attaque au centre), 2 arrière (bouts d'aile, bord de fuite)
      const R = built.R * sc, c0 = built.c0 * sc, ta = 60 * DEG;
      tips[0].copy(P).addScaledVector(X, -R * 0.35).addScaledVector(Y, -R * 0.06).addScaledVector(Z, c0 * 0.35);
      tips[1].copy(P).addScaledVector(X, R * 0.35).addScaledVector(Y, -R * 0.06).addScaledVector(Z, c0 * 0.35);
      tips[2].copy(P).addScaledVector(X, -R * Math.sin(ta)).addScaledVector(Y, -R * (1 - Math.cos(ta))).addScaledVector(Z, -c0 * 0.3);
      tips[3].copy(P).addScaledVector(X, R * Math.sin(ta)).addScaledVector(Y, -R * (1 - Math.cos(ta))).addScaledVector(Z, -c0 * 0.3);
      const lp = lineGeo.attributes.position;
      for (let i = 0; i < 4; i++) { lp.setXYZ(i * 2, A.x, A.y, A.z); lp.setXYZ(i * 2 + 1, tips[i].x, tips[i].y, tips[i].z); }
      lp.needsUpdate = true; tensionColor(k.T / k.tmax, lines.material.color);
      // trace : dans la fenêtre (elle suit le bateau et le vent), effacée de l'ancien au récent
      const tp = trailGeo.attributes.position, tc = trailGeo.attributes.color, n = Math.min(TR, k.trail.length);
      trail.visible = !!showTrail && n > 1;
      for (let i = 0; i < n; i++) {
        const [az, el2] = k.trail[k.trail.length - n + i]; winPoint(A, bearing, az, el2, rr, Q); tp.setXYZ(i, Q.x, Q.y, Q.z);
        const f = i / Math.max(1, n - 1); tc.setXYZ(i, skyC.r + (wC.r - skyC.r) * f, skyC.g + (wC.g - skyC.g) * f, skyC.b + (wC.b - skyC.b) * f);
      }
      trailGeo.setDrawRange(0, n); tp.needsUpdate = true; tc.needsUpdate = true;
      return P;
    },
    dispose() { mesh.geometry.dispose(); mesh.material.dispose(); tex.dispose(); lineGeo.dispose(); trailGeo.dispose(); },
  };
}

// --- fenêtre de vol en 3D (5-Code : quart de sphère teinté selon la puissance, grille, bord pointillé, repères) ---
const STOPS = [[0, new THREE.Color('#a8e6d3')], [0.3, new THREE.Color('#f7e3a1')], [0.6, new THREE.Color('#ffc9a8')], [1, new THREE.Color('#f58ea8')]];
function stopColor(t, out) { t = clamp(t, 0, 1); for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) { const [t0, c0] = STOPS[i - 1], [t1, c1] = STOPS[i]; return out.copy(c0).lerp(c1, (t - t0) / (t1 - t0)); } return out.copy(STOPS[3][1]); }
function label(text, scale) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.font = '600 52px "Avenir Next", "Inter Tight", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = 'rgba(29,42,68,.35)'; x.strokeText(text, 256, 50); x.fillStyle = '#ffffff'; x.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); s.scale.set(scale, scale * 96 / 512, 1); s.renderOrder = 30; return s;
}
export function createWindow(win = 88) {
  const grp = new THREE.Group(), NA = 36, NE = 16, pos = [], col = [], idx = [], C = new THREE.Color();
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NE; j++) {
    const az = -win + 2 * win * i / NA, el = 88 * j / NE, a = az * DEG, e = el * DEG;
    pos.push(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
    stopColor(Math.cos(e) * Math.cos(a), C); col.push(C.r, C.g, C.b);
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NE; j++) { const a = i * (NE + 1) + j, b = a + 1, c = a + NE + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const shell = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  shell.renderOrder = 25; grp.add(shell);
  // grille : méridiens tous les 30°, parallèles tous les 20°
  const gp = [];
  for (let az = -90; az <= 90; az += 30) { if (Math.abs(az) > win) continue; for (let el = 0; el < 88; el += 4) { for (const e2 of [el, el + 4]) { const a = az * DEG, e = e2 * DEG; gp.push(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)); } } }
  for (let el = 20; el < 88; el += 20) for (let az = -win; az < win; az += 4) for (const a2 of [az, Math.min(win, az + 4)]) { const a = a2 * DEG, e = el * DEG; gp.push(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)); }
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
  grid.renderOrder = 26; grp.add(grid);
  // bord pointillé : les deux bords et le pied de la fenêtre
  const ep = [];
  for (const s of [-1, 1]) for (let el = 0; el <= 88; el += 2) { const a = s * win * DEG, e = el * DEG; ep.push(new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a))); }
  const edgeA = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ep.slice(0, ep.length / 2)), new THREE.LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, dashSize: 0.03, gapSize: 0.02, depthWrite: false, fog: false }));
  const edgeB = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ep.slice(ep.length / 2)), edgeA.material);
  const fp = []; for (let az = -win; az <= win; az += 2) fp.push(new THREE.Vector3(Math.cos(az * DEG), 0.002, Math.sin(az * DEG)));
  const foot = new THREE.Line(new THREE.BufferGeometry().setFromPoints(fp), edgeA.material);
  for (const l of [edgeA, edgeB, foot]) { l.computeLineDistances(); l.renderOrder = 27; grp.add(l); }
  const labs = [[label('Zone de puissance', 0.42), 0, 22], [label('Bord', 0.16), -win + 7, 30], [label('Bord', 0.16), win - 7, 30], [label('Zénith', 0.2), 0, 82]];
  for (const [s, az, el] of labs) { const a = az * DEG, e = el * DEG; s.position.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)); grp.add(s); }
  let fade = 1;
  return {
    grp,
    // f = 1 : fenêtre pleine ; f → 0,15 quand la caméra est dans son secteur (la coque teintée passerait devant le bateau)
    setFade(f) {
      if (Math.abs(f - fade) < 0.01) return; fade = f;
      shell.material.opacity = 0.24 * f; grid.material.opacity = 0.5 * Math.max(0.5, f); edgeA.material.opacity = 0.95 * Math.max(0.6, f);
      for (const [s] of labs) s.material.opacity = f;
    },
    // A : point d'attache (monde), bearing : lit du vent (rad, repère three), r : rayon (lignes affichées)
    update(A, bearing, r) { grp.position.copy(A); grp.rotation.set(0, -bearing, 0); grp.scale.setScalar(r); },
    dispose() { grp.traverse(o => { o.geometry && o.geometry.dispose(); o.material && (o.material.map && o.material.map.dispose(), o.material.dispose()); }); },
  };
}
