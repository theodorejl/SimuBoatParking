// Catamaran solaire SeaZen (page seazen.html, à part des autres bateaux spéciaux depuis l'étape 35).
// Le catamaran déjauge sur ses coques (pas de foils) : ↑ ↓ gaz, ← → barre (le hors-bord pivote), E / D trim du moteur.
// Deux modes sur les mêmes six bouées : course chronométrée (nom du joueur à chaque départ, conditions fixes, classement
// local des 50 meilleurs temps par parcours) et défi énergie (boucler avant le délai en tirant le moins possible sur la
// batterie ; les ombres des nuages coupent les panneaux). Interface en verre clair cantonnée aux coins (comme le kiteboat) ; la caméra cadre le bateau dans
// l'espace laissé libre par les panneaux (contrôle d'occultation : window.__proj).
import * as THREE from 'three';
import './kite.css';
import './solar.css';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { waveSet, waveHeight } from '../physics/wave.js';
import { SOLAR_BOAT as P, createSolarState, stepSolar, wrap, KN, resistance, bestTrim, powerFor, speedFor, leverFor, solarKW } from '../physics/solar.js';
import { TOD } from '../render/sky.js';
import { setWaves } from '../render/water.js';
import { FloatMotion } from '../render/float.js';
import { createSolarCatModel } from '../render/solarCat.js';
import { createSolarSound } from './solarSound.js';
import { loadBay } from './bay/bayLoad.js';
import { buildBayWorld } from './bay/bayWorld.js';
import { createClouds } from './clouds.js';
import { createStage } from './stage.js';
import { createBoard, fmtT10, cleanName, LB_MAX } from './leaderboard.js';
import { createMulti } from './multi.js';

const $ = id => document.getElementById(id), D2R = Math.PI / 180, DT = 1 / 120;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const fr = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',').replace('-', '−');
const sgn = (x, d = 1) => (x >= 0 ? '+' : '−') + fr(Math.abs(x), d);
const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const gapS = d => (d <= 0 ? '−' : '+') + fr(Math.abs(d), 1) + ' s';
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dateFr = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' }); };
function lbTable(list, me, n) {
  const row = (e, i) => `<tr${e === me ? ' class="me"' : ''}><td>${i + 1}</td><td>${esc(e.name)}</td><td>${fmtT10(e.t)}</td><td>${dateFr(e.date)}</td></tr>`;
  let h = list.slice(0, n).map(row).join(''); const mi = me ? list.indexOf(me) : -1;
  if (mi >= n) h += `<tr class="skip"><td colspan="4">…</td></tr>` + row(me, mi);
  return `<table class="lb"><thead><tr><th>#</th><th>Nom</th><th>Temps</th><th>Date</th></tr></thead><tbody>${h}</tbody></table>`;
}
const cfg = { foils: false, motor: 50, mode: 'race', course: 0, tod: 'midi', clouds: 1, wkn: 8, wave: 20, soc: 6, wdir: 200 };
// course : conditions identiques pour tous (les temps se comparent), batterie pleine, rafales tirées d'une graine fixe
const RACE = { wkn: 8, wave: 20, wdir: 200 }, NAME_KEY = 'seazen.player', BOARDS = {};
// Moteur (puissance électrique totale des deux hors-bord) : 4 et 20 kW sont les moteurs de la brochure SeaZen, 50 kW l'hypothèse de base du jeu,
// 1 100 kW = 1 500 ch, la puissance du semi-rigide du mode manœuvre (1 500 ch × 0,7355). Un classement par moteur, pour que les temps se comparent.
const MOTORS = [{ v: 4, t: '4 kW', d: 'dans la gamme de la brochure (3 à 20 kW) : 5 nœuds' }, { v: 20, t: '20 kW', d: 'le plus gros de la brochure : vitesse de coque, 8 nœuds' }, { v: 50, t: '50 kW', d: 'hypothèse du jeu : déjauge, 20 nœuds' }, { v: 1100, t: '1 100 kW', d: 'comme le semi-rigide (1 500 ch) : environ 75 nœuds, batterie vide en 1 minute' }];
const LB = { _b: () => BOARDS[cfg.motor] || (BOARDS[cfg.motor] = createBoard(cfg.motor === 50 ? 'seazen.race.v2' : `seazen.race.v2.${cfg.motor}kw`)), list(c) { return this._b().list(c); }, add(c, e) { return this._b().add(c, e); }, clear(c) { return this._b().clear(c); } };
const MODES = [{ v: 'race', t: 'Course chronométrée', d: 'Les six bouées le plus vite possible ; votre nom au départ, classement des temps' }, { v: 'energy', t: 'Défi énergie', d: 'Les six bouées dans le délai en tirant le moins possible sur la batterie' }];
const PACE = 6;                                                          // délai = parcours à 6 nd de moyenne
// Les six bouées forment un hexagone de rayon Rc centré en c, tourné de rot degrés ; la dernière (au départ) est posée sur le plan d'eau de la baie
// de Beaulieu (centre et rotation choisis pour rester à plus de 200 m de toute côte : voir tests/seazenbay.test.mjs).
const COURSES = [{ n: 'Boucle courte', Rc: 600, c: [500, -500], rot: 0, d: '1,9 mille, délai 19 min', dr: '1,9 mille' }, { n: 'Grand tour', Rc: 1200, c: [1000, -600], rot: 30, d: '3,9 milles, délai 39 min : avec 6 kWh au départ, impossible de tout faire déjaugé', dr: '3,9 milles' },
  { n: 'Rade de Villefranche', Rc: 450, c: [-1750, -300], rot: 30, d: '1,5 mille, délai 15 min : la rade de Villefranche-sur-Mer, à l\'ouest du cap Ferrat', dr: '1,5 mille' }];
const TODS = ['matin', 'midi', 'soir'], CLOUDS = [{ n: 'Aucun nuage', d: 'ciel dégagé' }, { n: 'Nuages rares', d: 'quelques ombres à contourner' }, { n: 'Ciel chargé', d: 'cumulus noirs fréquents' }];
const WARPS = [1, 2, 4, 8], VIEWS = ['Poursuite', 'Poste de barre', 'Travers', 'Vue du dessus'];

const stage = createStage($('c'), { far: 7000, fogNear: 500, fogFar: 4500 }), { scene, camera, foam } = stage;
let ENV = null, R = null, T = 0, paused = true, inMenu = true, viewIdx = 0, lookYaw = 0, lookPitch = 0, zoom = 1, chaseYaw = 0, warpI = 0;
const keys = new Set();
window.__special = () => R; window.__r = stage.renderer;

// ---------- messages ----------
const TOASTS = new Map();
function toast(text, kind = '', key = null, dur = 4) {
  const box = $('toasts'); let el = key && TOASTS.get(key);
  if (!el) { el = document.createElement('div'); box.appendChild(el); if (key) TOASTS.set(key, el); }
  el.className = 'toast ' + kind; el.innerHTML = text; el.style.opacity = 1; clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = 0; setTimeout(() => { el.remove(); if (key && TOASTS.get(key) === el) TOASTS.delete(key); }, 400); }, dur * 1000);
  while (box.children.length > 2) { const f = box.firstChild; for (const [kk, v] of TOASTS) if (v === f) TOASTS.delete(kk); f.remove(); }
}
const once = (g, key, text, kind = '', dur = 6) => { if (g.seen.has(key)) return; g.seen.add(key); toast(text, kind, key, dur); };

// ---------- parcours : six bouées sur un hexagone, la dernière ramène au départ ----------
function buildCourse({ Rc, c, rot }) {
  const pts = []; for (let k = 1; k <= 6; k++) { const th = k * Math.PI / 3 + rot * D2R; pts.push({ x: c[0] + Rc * Math.sin(th), y: c[1] - Rc * Math.cos(th) }); }
  const grp = new THREE.Group(), meshes = [];
  pts.forEach((p, i) => {
    const b = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 2.4, 12), new THREE.MeshStandardMaterial({ color: 0xd9442b, roughness: 0.5 })); body.position.y = 0.9; b.add(body);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.6, 12), new THREE.MeshStandardMaterial({ color: 0xf2f2ee })); top.position.y = 3.4; b.add(top);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd166 })); ball.position.y = 5; b.add(ball);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 160, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 80; b.add(beam);
    b.position.set(p.x, 0, p.y); grp.add(b); meshes.push({ b, body, beam, ball });
  });
  scene.add(grp);
  const S = pts[5]; let L = Math.hypot(pts[0].x - S.x, pts[0].y - S.y); for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return { pts, grp, meshes, dist: L, next: 0, R: 30 };
}
function paintCourse(c) { c.meshes.forEach((m, i) => { const done = i < c.next, cur = i === c.next; m.beam.visible = cur; m.ball.visible = !done; m.body.material.color.setHex(done ? 0x35c27a : 0xd9442b); }); }
// distance restant à parcourir (bouée suivante puis les côtés suivants)
function remaining(g) {
  const c = g.course, s = g.s; if (c.next >= c.pts.length) return 0;
  let d = Math.hypot(c.pts[c.next].x - s.x, c.pts[c.next].y - s.y);
  for (let i = c.next + 1; i < c.pts.length; i++) d += Math.hypot(c.pts[i].x - c.pts[i - 1].x, c.pts[i].y - c.pts[i - 1].y);
  return d;
}

// ---------- partie ----------
// décor de la baie : construit une fois (relief, bâtiments, arbres), gardé d'une partie à l'autre
let BAY = null, WORLD = null; loadBay().then(b => { BAY = b; });
function disposeRun() {
  if (!R) return; scene.remove(R.boat); R.model.traverse(o => { o.geometry && o.geometry.dispose(); });
  R.clouds.dispose(); scene.remove(R.course.grp); R.course.grp.traverse(o => { o.geometry && o.geometry.dispose(); });
}
function startRun(name) {
  if (!BAY) { toast('Chargement de la baie de Beaulieu…', '', 'load', 8); loadBay().then(b => { BAY = b; startRun(name); }); return; }
  const race = cfg.mode === 'race', K = race ? { ...cfg, ...RACE, soc: P.battery } : cfg;   // conditions de la partie
  P.pMax = cfg.motor; P.foil = !!cfg.foils; calcMarks();
  disposeRun(); ENV = stage.ensureEnv(cfg.tod); stage.resize();
  if (!WORLD) WORLD = buildBayWorld(scene, BAY);
  const world = WORLD, C = COURSES[cfg.course], course = buildCourse(C);
  { const U = ENV.water.material.uniforms; U.uShore.value = world.shore.tex; U.uShoreRect.value.copy(world.shore.rect); }
  const g = { world, course, acc: 0, emitT: 0, hudT: 0, t: 0, done: false, seen: new Set(), shadowK: 1, curveT: 0, curve: null, liveWh: null, humpT: 0, regime: '', bestT: null };
  g.deadline = course.dist / (Math.min(PACE, 0.8 * speedFor(P.pMax, 0, 0) / KN) * KN);   // avec le moteur de 4 kW (5 nd maxi), le délai suit une moyenne de 4 nd
  g.mode = race ? 'race' : 'energy'; g.player = name || ''; g.rt = 0; g.rtOn = false; g.splits = []; g.lastGap = null; g.rec = race ? LB.list(cfg.course)[0] || null : null;
  g.wind = createWind({ fromDeg: K.wdir, kn: K.wkn, gustPct: 20, shiftDeg: 6 }, race ? mulberry32(20261216 + cfg.course) : undefined); updateWind(g.wind, 0.01);
  g.ws = waveSet(K.wdir, K.wkn, K.wave); setWaves(ENV.water, g.ws);
  g.model = createSolarCatModel({ foils: cfg.foils }); g.boat = new THREE.Group(); g.tilt = g.model.userData.tilt; g.boat.add(g.model); scene.add(g.boat);
  g.float = new FloatMotion(P.L, P.B, { Th: 1.6, Tr: 1.8, Tp: 1.7, zeta: 0.45 });
  // départ à 12 m à bâbord de la 6e bouée, étrave vers la première
  const S = course.pts[5], a0 = Math.atan2(course.pts[0].y - S.y, course.pts[0].x - S.x), x0 = S.x + 12 * Math.sin(a0), y0 = S.y - 12 * Math.cos(a0), h0 = Math.atan2(course.pts[0].y - y0, course.pts[0].x - x0);
  g.s = createSolarState(x0, y0, h0, K.soc);
  const tod = TOD[cfg.tod];
  g.clouds = createClouds(scene, { density: cfg.clouds, windFromRad: K.wdir * D2R, windMs: K.wkn * KN, sunDir: ENV.sky.dir, elevDeg: tod.elev, seed: 7 + cfg.course });
  if (cfg.clouds > 0) { g.clouds.spawn(0, 0, true, 650); g.clouds.spawn(300, 300, false, 900); }
  g.elev = tod.elev;
  R = g; T = 0; viewIdx = 0; lookYaw = lookPitch = 0; zoom = 1; warpI = 0; chaseYaw = h0; FR.snap = true; FR.freeT = 0;
  paintCourse(course); $('warp').textContent = '×1';
  $('hud').hidden = false; $('pmenu').hidden = true; $('sresume').hidden = false; $('result').hidden = true; $('pausePop').hidden = true;
  paused = false; inMenu = false; updateHelp(); refreshCurve(g); updateHud(true);
  toast(race ? `${esc(g.player)} à la barre. Le chrono part au premier coup de gaz (<kbd>↑</kbd>) ; cap sur la bouée au faisceau jaune.` : 'Cap sur la bouée au faisceau jaune. <kbd>↑</kbd> <kbd>↓</kbd> gaz, <kbd>←</kbd> <kbd>→</kbd> barre, <kbd>E</kbd> <kbd>D</kbd> trim.', '', 'start', 7);
}

// ---------- caméras ----------
// Poursuite et travers : cadrage calculé sur les points du bateau (coins du toit, étraves, tableaux) : toit vers 35 % de la
// hauteur, flottaison vers 67 %, le tout entre les panneaux de gauche et de droite. Le reste est fixé au bateau.
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
const FR = { d: 24, ty: 1.4, tx: 0, free: { xl: -0.96, xr: 0.96 }, freeT: 0, snap: true };
const TOP = 0.30, BOT = -0.34;
function setView(i) { viewIdx = ((i % VIEWS.length) + VIEWS.length) % VIEWS.length; lookYaw = 0; lookPitch = 0; FR.snap = true; toast(`Vue : ${VIEWS[viewIdx]}`, '', 'view', 1.6); }
function keyPoints() {
  const u = R.model.userData; R.tilt.updateWorldMatrix(true, false);
  const mw = R.tilt.matrixWorld, Pt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(mw), pts = {};
  const rx0 = u.roofX - u.roofL / 2, rx1 = u.roofX + u.roofL / 2, ry = u.roofY + 0.03, rz = u.roofW / 2, zo = u.zc + u.b / 2;
  pts.roofFp = Pt(rx1, ry, -rz); pts.roofFs = Pt(rx1, ry, rz); pts.roofAp = Pt(rx0, ry, -rz); pts.roofAs = Pt(rx0, ry, rz);
  pts.bowP = Pt(u.L / 2, u.deckY + 0.18, -u.zc); pts.bowS = Pt(u.L / 2, u.deckY + 0.18, u.zc);
  pts.bowWLp = Pt(u.L / 2 - 0.5, 0, -u.zc); pts.bowWLs = Pt(u.L / 2 - 0.5, 0, u.zc);
  pts.sternWLp = Pt(-u.L / 2, 0, -zo); pts.sternWLs = Pt(-u.L / 2, 0, zo);
  pts.motor = Pt(-u.L / 2 - 0.15, u.deckY + 0.5, 0);                     // capot du hors-bord central
  return pts;
}
function freeBand() {   // zone libre de panneaux dans la bande verticale du bateau, en ndc
  let xl = -0.96, xr = 0.96; const H = innerHeight, y0 = H * (1 - TOP) / 2 - 8, y1 = H * (1 - BOT) / 2 + 8;
  for (const e of document.querySelectorAll('#hud > section.glass')) {
    if (e.hidden || !e.offsetWidth) continue; const r = e.getBoundingClientRect();
    if (r.bottom < y0 || r.top > y1) continue;
    if (r.left + r.width / 2 < innerWidth / 2) xl = Math.max(xl, (r.right + 12) / innerWidth * 2 - 1); else xr = Math.min(xr, (r.left - 12) / innerWidth * 2 - 1);
  }
  FR.free = { xl, xr };
}
function placeCam(ang, el, d) {
  const s = R.s, ch = Math.cos(el), dir = V3.set(Math.cos(ang) * ch, Math.sin(el), Math.sin(ang) * ch), right = V4.set(Math.sin(ang), 0, -Math.cos(ang));
  const tgt = V1.set(s.x, FR.ty, s.y).addScaledVector(right, FR.tx);
  camera.position.copy(tgt).addScaledVector(dir, d); camera.lookAt(tgt);
}
function solveFrame(ang, el, dt) {
  const pts = Object.values(keyPoints()), th = Math.tan(camera.fov * D2R / 2);
  for (let it = 0; it < (FR.snap ? 30 : 1); it++) {
    placeCam(ang, el, FR.d); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of pts) { const q = V2.copy(p).project(camera); if (q.z > 1) continue; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const { xl, xr } = FR.free, k = Math.max((y1 - y0) / (TOP - BOT), (x1 - x0) / Math.max(0.3, xr - xl)), gk = FR.snap ? 1 : Math.min(1, dt * 3);
    const hw = Math.min((x1 - x0) / 2, (xr - xl) / 2), cx = clamp(0, xl + hw, xr - hw);   // centre visé : milieu de l'écran si possible
    FR.d = clamp(FR.d * (1 + (k - 1) * gk), 9, 90);
    FR.ty = clamp(FR.ty + ((y1 + y0) / 2 - (TOP + BOT) / 2) * th * FR.d * gk * 0.9, -4, 10);
    FR.tx = clamp(FR.tx + ((x1 + x0) / 2 - cx) * th * camera.aspect * FR.d * gk * 0.9, -25, 25);
  }
  FR.snap = false;
  placeCam(ang, el, FR.d * zoom);
}
// sensation de vitesse : le champ s'élargit avec la vitesse et l'accélération, comme sur le semi-rigide (vues embarquée et poursuite)
let fovK = 0, fovU = 0;
function speedFov(dt, u) {
  const kn = Math.abs(u) / KN, acc = clamp((Math.abs(u) - fovU) / Math.max(dt, 1e-3), 0, 6); fovU = Math.abs(u);
  const gain = 22 * (1 - Math.exp(-kn / 22)) + acc * 1.2;
  fovK += (gain - fovK) * Math.min(1, dt * 2.2); return fovK;
}
function cameras(dt) {
  const s = R.s, ud = R.model.userData; let fov = 50;
  R.tilt.updateWorldMatrix(true, false);
  FR.freeT -= dt; if (FR.freeT <= 0) { FR.freeT = 0.5; freeBand(); }
  if (viewIdx === 1) {
    camera.position.copy(ud.anchors.helm).applyMatrix4(R.tilt.matrixWorld);
    R.tilt.getWorldQuaternion(Q1); camera.quaternion.copy(Q1);
    camera.quaternion.multiply(new THREE.Quaternion().setFromEuler(E1.set(-0.1 + lookPitch, -Math.PI / 2 - lookYaw, 0, 'YXZ'))); fov = 72 / zoom + speedFov(dt, s.u);
  } else if (viewIdx === 3) {
    const eye = V1.set(s.x, 60 * zoom + 12, s.y + 0.01); camera.position.copy(eye); M4.lookAt(eye, V2.set(s.x, 0, s.y), UP); camera.quaternion.setFromRotationMatrix(M4); fov = 55;
  } else {
    fov += speedFov(dt, s.u); if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
    chaseYaw += wrap(s.h - chaseYaw) * Math.min(1, dt * 1.6);
    // poursuite : trois-quarts arrière bâbord ; travers : par tribord, l'étrave à droite (on voit l'assiette et le déjaugeage)
    const ang = viewIdx === 0 ? chaseYaw + Math.PI + 0.42 + lookYaw : s.h + Math.PI / 2 + lookYaw;
    solveFrame(ang, clamp((viewIdx === 0 ? 0.2 : 0.07) + lookPitch, -0.05, 1.3), dt);
  }
  if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const wy = waveHeight(R.ws, camera.position.x, camera.position.z, T) + 0.3; if (camera.position.y < wy) camera.position.y = wy;
}
window.__proj = () => { const out = {}; for (const [n, p] of Object.entries(keyPoints())) { const q = p.project(camera); out[n] = { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight, z: q.z }; } return out; };
window.__cam = () => camera;

// ---------- régimes de marche ----------
function regimeOf(s) {
  const kn = s.speed / KN, Rr = s.R; if (kn < 0.6 || !Rr) return ['stop', 'À l\'arrêt'];
  if (Rr.wP >= 0.85) return ['plane', 'Déjaugé'];
  if (Rr.wP >= 0.3) return ['lift', 'Déjauge…'];
  if (Rr.Fn >= 0.5) return ['hump', 'Sur la bosse'];
  if (Rr.Fn >= 0.36) return ['hull', 'Vitesse de coque'];
  return ['disp', 'Archimédien'];
}

// ---------- côte et digues : le bateau s'arrête (comme un échouage sans dégâts) s'il avance vers la terre à moins de 1,5 m ----------
function grounded(g, s, px0, py0) {
  const bay = g.world.bay, c = Math.cos(s.h), sn = Math.sin(s.h), half = P.L / 2;
  if (Math.hypot(s.x - 500, s.y + 500) > 4200) return Math.hypot(s.x - 500, s.y + 500) > Math.hypot(px0 - 500, py0 + 500);   // limite du plan d'eau
  for (const k of [-1, -0.5, 0, 0.5, 1]) {
    const x = s.x + c * half * k, y = s.y + sn * half * k;
    if (bay.clearance(x, y) < 1.5 && bay.clearance(x, y) < bay.clearance(px0 + c * half * k, py0 + sn * half * k) + 1e-9) return true;
  }
  return false;
}

// ---------- boucle ----------
const clock = new THREE.Clock();
// multijoueur : un seul rendu partagé ; en partie multijoueur, la boucle solo s'efface et le clavier va au joueur 1
const multi = createMulti({ stage, ensureWorld: async () => { if (!BAY) BAY = await loadBay(); if (!WORLD) WORLD = buildBayWorld(scene, BAY); return WORLD; },
  beginMulti() { disposeRun(); R = null; paused = true; inMenu = true; keys.clear(); $('pmenu').hidden = true; $('hud').hidden = true; $('sresume').hidden = true; $('result').hidden = true; $('pausePop').hidden = true; },
  onExit() { inMenu = true; paused = true; $('pmenu').hidden = false; refreshMenu(); } });
window.__multi = () => multi;
const snd = createSolarSound(); window.__snd = snd;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1); if (multi.active) { snd.update(dt, {}, { run: false }); return multi.frame(dt); } if (!R || !ENV) { snd.update(dt, {}, { run: false }); return; }
  const run = !paused && !inMenu && !R.done, g = R, s = g.s, warp = WARPS[warpI];
  if (run) {
    T += dt; const wdt = dt * warp; g.t += wdt; g.acc += wdt;
    const steer = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), dThr = ((keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0)) * 0.4 / warp;
    const dTrim = ((keys.has('e') || keys.has('pageup') ? 1 : 0) - (keys.has('d') || keys.has('pagedown') ? 1 : 0)) * 2.5 / warp;
    while (g.acc >= DT) {
      updateWind(g.wind, DT); const wv = windVector(windAt(g.wind, s.x, s.y));
      g.clouds.update(DT, s.x, s.y); g.shadowK = g.clouds.shadowK(s.x, s.y);
      const px0 = s.x, py0 = s.y;
      stepSolar(s, { elev: g.elev, cloudK: g.shadowK, wind: wv, waveA: cfg.wave / 200 }, { steer, dThr, thrSet: g.thrSet, dTrim, trimSet: g.trimSet }, DT); g.thrSet = null; g.trimSet = null;
      g.acc -= DT;
      if (grounded(g, s, px0, py0)) { s.x = px0; s.y = py0; s.u = s.v = s.r = 0; s.speed = 0; if (g.t - (g.groundT || -9) > 2.5) { g.groundT = g.t; toast('Contact avec la côte ou la digue : le bateau est arrêté. Reculez (<kbd>↓</kbd>) et changez de cap.', 'bad', 'ground', 3.5); } }
      if (g.mode === 'race') { if (!g.rtOn && Math.abs(s.thrCmd) > 1e-3) { g.rtOn = true; toast('Top chrono !', 'good', 'chrono', 1.6); } if (g.rtOn) g.rt += DT; }
      const c = g.course, p = c.pts[c.next];
      if (p && Math.hypot(s.x - p.x, s.y - p.y) < c.R) {
        c.next++; paintCourse(c);
        if (g.mode === 'race') { g.splits.push(g.rt); const ref = g.rec && Array.isArray(g.rec.splits) ? g.rec.splits[c.next - 1] : null; g.lastGap = Number.isFinite(ref) ? g.rt - ref : null; }
        if (c.next >= c.pts.length) { finish(); break; }
        if (g.mode === 'race') {
          toast(`Bouée ${c.next} / ${c.pts.length} · <b>${fmtT10(g.rt)}</b>` + (g.lastGap != null ? ` · ${gapS(g.lastGap)} sur le record` : ''), g.lastGap > 0 ? 'bad' : 'good', 'buoy', 3);
        } else toast(`Bouée ${c.next} / ${c.pts.length} passée`, 'good', 'buoy', 2.5);
      }
    }
    teach(g, dt);
  }
  // attitude : la coque suit la houle ; déjaugée, elle s'en affranchit en partie, se soulève et prend son assiette de planing
  const wP = s.wP || 0, f = g.float.update(dt, g.ws, T, s.x, s.y, s.h, s.rollExt, 0);
  g.boat.position.set(s.x, f.z * (1 - 0.5 * wP) * (1 - 0.85 * s.fhs) + s.rise + s.fhs * 1.0, s.y); g.boat.rotation.y = -s.h;
  g.tilt.rotation.set(f.r * (1 - 0.5 * wP) * (1 - 0.7 * s.fhs), 0, f.p * (1 - 0.5 * wP) * (1 - 0.7 * s.fhs) + s.tau * D2R + s.fps + clamp(s.ax * 0.004, -0.02, 0.03));
  g.model.userData.animate(s.rud, s.trim, s.thr, run ? dt * warp : 0, s.speed);
  g.world.update(T, camera.position);
  g.course.meshes.forEach(m => { m.b.position.y = waveHeight(g.ws, m.b.position.x, m.b.position.z, T) * 0.6; m.beam.material.opacity = 0.16 + 0.08 * Math.sin(T * 3); });
  emitFoam(g, run, dt);
  foam.update(T, ENV.light);
  cameras(dt);
  snd.update(dt, s, { run, warp, foils: !!P.foil, H: (g.mode === 'race' ? RACE.wave : cfg.wave) / 100, windKn: g.wind.kn });
  const U = ENV.water.material.uniforms, w = g.wind, th = w.cfg.fromDeg * D2R;
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100; U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = 1;
  U.uBoat.value.set(s.x, s.y, Math.cos(s.h), Math.sin(s.h)); U.uBoatDim.value.set(0.01, 0.01, 0); U.uTwin.value = 0;
  ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  ENV.sky.update(camera.position, V2.set(s.x, 0, s.y), U.uWindT.value, w.kn * KN, T);
  g.curveT -= dt; if (g.curveT <= 0) { g.curveT = 0.5; refreshCurve(g); }
  g.hudT -= dt; if (g.hudT <= 0) { g.hudT = 0.1; updateHud(run); }
  ENV.post.render(dt);
}

// écume : vagues d'étrave et sillage en archimédien ; sur la bosse, grosse vague de tableau ; déjaugé, embruns à la racine
// de la zone mouillée (le long du bouchain) et sillage plat derrière les tableaux et les hélices
function emitFoam(g, run, dt) {
  const s = g.s; g.emitT -= dt; if (!run || g.emitT > 0 || s.speed < 0.4) return;
  g.emitT = 0.05; const c = Math.cos(s.h), sn = Math.sin(s.h), kn = s.speed / KN, Rr = s.R, wP = s.wP || 0, ud = g.model.userData, zc = ud.zc;
  const W2 = (xb, zb) => [s.x + c * xb - sn * zb, s.y + sn * xb + c * zb];
  const hump = Rr ? clamp(Rr.wave / (P.m * 9.81) * 9, 0, 1) : 0, xs = -P.L / 2 + Math.min(P.Lwl, (Rr ? Rr.lam : 8) * P.b * 0.8);
  for (const sg of [-1, 1]) {
    const xb = lerp(P.L * 0.42, xs, wP), [bx, by] = W2(xb, sg * (zc + 0.3)), vo = Math.min(kn, 20) * (0.1 + 0.08 * wP);
    foam.emit(T, bx, by, -sn * sg * vo, c * sg * vo, 0.5 + kn * 0.04, 1.3, 1.4 + kn * 0.1, Math.min(0.5, 0.06 + kn * 0.025));
    const [ix, iy] = W2(xb, sg * (zc - 0.3)); foam.emit(T, ix, iy, sn * sg * vo * 0.6, -c * sg * vo * 0.6, 0.4 + kn * 0.03, 1.2, 1.2 + kn * 0.08, Math.min(0.4, 0.05 + kn * 0.02));
    const [tx, ty] = W2(-ud.L / 2 - 0.3, sg * zc);
    foam.emit(T, tx, ty, c * s.u * 0.05, sn * s.u * 0.05, 0.8 + 0.8 * hump, 1.6, 3.5 + kn * 0.25, Math.min(0.6, 0.12 + kn * 0.018 + 0.25 * hump));
  }
  // remous de l'hélice du hors-bord central : troisième sillage, entre les deux coques
  const [mx, my] = W2(-ud.L / 2 - 0.7, 0), th = Math.abs(s.thr || 0);
  foam.emit(T, mx, my, c * s.u * 0.1, sn * s.u * 0.1, 0.35 + 0.5 * th, 1.4, 2.2 + kn * 0.12, Math.min(0.5, 0.06 + 0.3 * th + kn * 0.01));
}

// ---------- conseils au fil de l'eau (une fois chacun) ----------
function teach(g, dt) {
  const s = g.s, [rk] = regimeOf(s); g.humpT = rk === 'hump' ? g.humpT + dt : 0;
  if (rk === 'hull') once(g, 'hull', 'Vitesse de coque (≈ 7 nd) : la coque creuse sa propre vague. Chaque nœud de plus coûte très cher.');
  if (g.humpT > 2) once(g, 'hump', 'Sur la bosse : le mille coûte le plus cher. Trim rentré (<kbd>D</kbd>) et gaz pour passer, ou redescendez sous 6 nd.', 'bad', 7);
  if (rk === 'plane') once(g, 'plane', `Déjaugé : les coques glissent. Vous pouvez réduire la manette jusqu'à ≈ ${Math.round(MIN_PLANE * 100)} % sans retomber sur la bosse.`, 'good', 7);
  if (g.mode !== 'race' && g.shadowK < 0.5) once(g, 'shade', 'Dans l\'ombre d\'un nuage, les panneaux ne donnent plus que 14 % : la batterie paie seule.', 'bad', 6);
  if (s.limp === 1) once(g, 'limp', 'Batterie sous 10 % : le système de gestion bride le moteur à 8 kW. Plus moyen de déjauger.', 'bad', 7);
  if (s.limp === 2) once(g, 'dead', 'Batterie vide : il ne reste que les panneaux. Cherchez le soleil.', 'bad', 7);
}
// repères de manette calculés une fois sur la physique : franchir la bosse, rester déjaugé (au meilleur trim)
let MIN_PLANE, HUMP_KW, HUMP_LEVER, HUMP_OK;
function calcMarks() { MIN_PLANE = (() => { let m = Infinity; for (let k = 13; k <= 19; k += 0.25) m = Math.min(m, powerFor(k * KN, bestTrim(k * KN).best)); return Math.min(1, leverFor(m + 0.6)); })();
  HUMP_OK = P.pMax >= 15 && speedFor(P.pMax, 0, 0) / KN > 13; HUMP_KW = HUMP_OK ? (() => { for (let kw = 15; kw <= P.pMax; kw += 0.5) if (speedFor(kw, 0, 0) / KN > 13) return kw; return P.pMax; })() : P.pMax; HUMP_LEVER = leverFor(HUMP_KW); }
calcMarks();

// ---------- courbe « coût d'un mille » ----------
function refreshCurve(g) {
  const s = g.s, sol = s.pSolar || solarKW(g.elev, g.shadowK), pts = [];
  for (let k = 1; k <= 22.01; k += 0.25) { const u = k * KN, Rr = resistance(u, s.trim); pts.push({ k, wh: (powerFor(u, s.trim) + P.hotel - sol) * 1000 / k, wP: Rr.wP, Fn: Rr.Fn }); }
  // au soleil, rouler très lentement recharge : on marque la vitesse jusqu'à laquelle les panneaux paient tout ; sinon
  // (nuage, soleil bas) la vitesse qui coûte le moins par mille
  let eco = pts[0]; for (const p of pts) if (p.wh < eco.wh) eco = p;
  let free = null; for (const p of pts) { if (p.wh <= 0) free = p; else break; }
  g.curve = { pts, eco, free, sol };
}
function drawCurve(g) {
  const cv = $('cCurve'), x = cv.getContext('2d'), W = cv.width, H = cv.height, k2 = W / 256, C = g.curve; if (!C) return;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.scale(k2, k2);
  const w = W / k2, h = H / k2, L = 26, Rm = 4, Tp = 6, B = 16, maxK = 22, ymin = Math.max(-1000, Math.min(0, Math.floor(Math.min(...C.pts.map(p => p.wh)) / 500) * 500)), ymax = 3500;
  const X = k => L + (w - L - Rm) * k / maxK, Y = v => Tp + (h - Tp - B) * (1 - (clamp(v, ymin, ymax) - ymin) / (ymax - ymin));
  // zones : bosse et déjaugé
  const zone = (test, col, label) => { const ks = C.pts.filter(test).map(p => p.k); if (!ks.length) return; const a = Math.min(...ks), b = Math.max(...ks); x.fillStyle = col; x.fillRect(X(a), Tp, X(b) - X(a), h - Tp - B); x.fillStyle = '#5b6781'; x.font = '600 8.5px Avenir Next, system-ui'; x.textAlign = 'center'; x.fillText(label, (X(a) + X(b)) / 2, Tp + 9); };
  zone(p => p.wP < 0.3 && p.Fn >= 0.5, 'rgba(240,125,156,.16)', 'bosse'); zone(p => p.wP >= 0.85, 'rgba(95,201,168,.16)', 'déjaugé');
  // axes
  x.strokeStyle = 'rgba(29,42,68,.14)'; x.lineWidth = 0.6; x.fillStyle = '#5b6781'; x.font = '8.5px Avenir Next, system-ui'; x.textAlign = 'right';
  for (let v = Math.ceil(ymin / 1000) * 1000; v <= ymax; v += 1000) { x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(w - Rm, Y(v)); x.stroke(); x.fillText(v === 0 ? '0' : fr(v / 1000, 0) + ' k', L - 3, Y(v) + 3); }
  x.textAlign = 'center'; for (const k of [0, 5, 10, 15, 20]) x.fillText(k + (k === 20 ? ' nd' : ''), X(k), h - 5);
  if (ymin < 0) { x.strokeStyle = 'rgba(29,42,68,.35)'; x.beginPath(); x.moveTo(L, Y(0)); x.lineTo(w - Rm, Y(0)); x.stroke(); }
  // allure qu'il faut tenir pour finir dans le délai
  const need = g.needKn; if (need && need > 0.5 && need < maxK) { x.setLineDash([3, 3]); x.strokeStyle = 'rgba(29,42,68,.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(X(need), Tp + 12); x.lineTo(X(need), h - B); x.stroke(); x.setLineDash([]); }
  // courbe : énergie nette par mille au soleil du moment (trim actuel)
  x.beginPath(); C.pts.forEach((p, i) => i ? x.lineTo(X(p.k), Y(p.wh)) : x.moveTo(X(p.k), Y(p.wh))); x.strokeStyle = '#1d2a44'; x.lineWidth = 1.6; x.stroke();
  // vitesse la plus économe
  const ek = C.free ? C.free.k : C.eco.k, ew = C.free ? 0 : C.eco.wh; x.fillStyle = '#2f9d7e'; x.beginPath(); x.arc(X(ek), Y(ew), 3, 0, 7); x.fill();
  $('lgEco').innerHTML = C.free ? `soleil seul jusqu'à <b>${fr(C.free.k, 1)} nd</b>` : `le moins cher : <b>${fr(C.eco.k, 1)} nd</b>`;
  $('lgNeed').innerHTML = g.mode === 'race' ? (need ? `allure du record <b>${fr(need, 1)} nd</b>` : 'premier temps à faire') : need > 30 ? 'délai : <b>dépassé</b>' : `allure du délai <b>${fr(need, 1)} nd</b>`;
  // point du bateau (mesuré)
  const kn = g.s.speed / KN; if (g.liveWh != null && kn > 0.8) { const px = X(Math.min(kn, maxK)), py = Y(g.liveWh); x.fillStyle = '#e4567a'; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, 4.2, 0, 7); x.fill(); x.stroke(); }
}

// ---------- instruments ----------
function updateHud(run) {
  const g = R, s = g.s, kn = s.speed / KN, c = g.course, nm = s.dist / 1852, netWh = s.E.batt * 1000, [rk, rn] = regimeOf(s);
  const live = kn > 0.8 ? (s.pElec + P.hotel - s.pSolar) * 1000 / kn : null; g.liveWh = live == null ? null : g.liveWh == null ? live : lerp(g.liveWh, live, 0.3);
  const rem = remaining(g), left = g.deadline - g.t; g.needKn = g.mode === 'race' ? (g.rec ? c.dist / g.rec.t / KN : null) : left > 1 ? rem / left / KN : 99;
  // vitesse et commandes
  $('dSog').textContent = fr(kn); const chip = $('dRegime'); chip.textContent = rn; chip.className = 'chip ' + rk;
  const tw = 160, z = 60 / tw * 100, a = Math.abs(s.thr) / 1.6 * 100; $('thrFill').style.left = (s.thr >= 0 ? z : z - a) + '%'; $('thrFill').style.width = a + '%';
  $('dThr').textContent = Math.round(s.thrCmd * 100) + ' %'; $('dKw').textContent = fr(s.pElec) + ' kW'; $('dThrust').textContent = Math.round(Math.abs(s.thrust)) + ' N';
  const span = P.trimMax - P.trimMin, tp = v => (v - P.trimMin) / span * 100, bt = kn > 3 ? bestTrim(s.u) : null;
  $('trimMark').style.left = tp(s.trim) + '%'; const band = $('trimBand'); band.hidden = !bt; if (bt) { band.style.left = tp(bt.lo - 0.25) + '%'; band.style.width = (tp(bt.hi + 0.25) - tp(bt.lo - 0.25)) + '%'; }
  $('dTrim').textContent = (s.trimCmd > 0 ? '+' : '') + fr(s.trimCmd, 1).replace(',0', '') + '°';
  $('dTau').textContent = fr(s.tau) + '°'; $('dHdg').textContent = String(Math.round(((s.h / D2R + 90) % 360 + 360) % 360)).padStart(3, '0') + '°';
  // énergie
  $('dWhnm').innerHTML = live == null ? 'à l\'arrêt' : `<b>${Math.round(g.liveWh)}</b> Wh par mille`;
  const pct = s.soc / P.battery * 100; $('batFill').style.width = pct + '%'; $('batFill').style.background = pct < 10 ? '#c8456a' : pct < 25 ? '#f2b84b' : '';
  $('batKwh').textContent = `${fr(s.soc)} kWh · ${Math.round(pct)} %`;
  $('fSol').textContent = sgn(s.pSolar) + ' kW'; $('fMot').textContent = (s.pElec > 0.05 ? '−' + fr(s.pElec) : '0') + ' kW'; $('fHot').textContent = '−' + fr(P.hotel) + ' kW';
  const net = -s.pBatt; $('fNet').textContent = sgn(net) + ' kW'; $('fNet').classList.toggle('chg', net > 0.02);
  const auto = s.pBatt > 0.05 ? s.soc / s.pBatt : Infinity, A = $('dAuto');
  if (!isFinite(auto)) A.innerHTML = s.soc >= P.battery - 0.01 ? 'Batterie pleine : le surplus solaire est perdu.' : `Les panneaux rechargent : <b>${sgn(net)} kW</b>.`;
  else { const rng = auto * kn; A.innerHTML = `À ce rythme : <b>${auto * 60 < 120 ? Math.round(auto * 60) + ' min' : fr(auto) + ' h'}</b>` + (kn > 0.8 ? `, <b>${fr(rng)} milles</b> (reste ${fr(rem / 1852)})` : ''); A.classList.toggle('short', kn > 0.8 && rng < rem / 1852); }
  // parcours
  const nx = c.pts[c.next], dN = nx ? Math.hypot(nx.x - s.x, nx.y - s.y) : 0, sc = score(g), eta = kn > 0.8 ? rem / s.speed : Infinity, late = g.t + eta > g.deadline;
  if (g.mode === 'race') $('run').innerHTML = `<h3>Course · ${COURSES[cfg.course].n}<em>${COURSES[cfg.course].dr}, six bouées</em></h3>
    <div class="chrono">${fmtT10(g.rt)}</div>
    <div class="kv"><span>À la barre</span><b class="who">${esc(g.player)}</b></div>
    <div class="kv"><span>Bouée suivante</span><b>${Math.min(c.next + 1, 6)} / 6 · ${Math.round(dN)} m</b></div>
    <div class="meter"><i style="width:${100 * (1 - rem / c.dist)}%"></i></div>
    ${g.lastGap != null ? `<div class="kv ${g.lastGap > 0 ? 'late' : 'ok'}"><span>Écart au record, bouée ${c.next}</span><b>${gapS(g.lastGap)}</b></div>` : ''}
    <div class="ref">${g.rec ? `Record : <b>${fmtT10(g.rec.t)}</b>, ${esc(g.rec.name)}` : 'Pas encore de temps sur ce parcours.'}${g.rtOn ? '' : '<br>Le chrono part au premier coup de gaz.'}</div>`;
  else $('run').innerHTML = `<h3>${COURSES[cfg.course].n}<em>${fr(c.dist / 1852)} mille${c.dist >= 2 * 1852 ? 's' : ''}, délai ${fmtT(g.deadline)}</em></h3>
    <div class="kv"><span>Bouée suivante</span><b>${Math.min(c.next + 1, 6)} / 6 · ${Math.round(dN)} m</b></div>
    <div class="meter"><i style="width:${100 * (1 - rem / c.dist)}%"></i></div>
    <div class="kv"><span>Temps</span><b>${fmtT(g.t)} <small>/ ${fmtT(g.deadline)}</small></b></div>
    <div class="kv ${late ? 'late' : 'ok'}"><span>À cette allure, arrivée</span><b>${isFinite(eta) ? fmtT(g.t + eta) : '—'}</b></div>
    <div class="kv"><span>Énergie nette tirée</span><b>${Math.round(netWh)} Wh</b></div>
    <div class="kv"><span>Moyenne</span><b>${nm > 0.05 ? Math.round(netWh / nm) + ' Wh/mille' : '—'}</b></div>
    <div class="kv"><span>Score à ce rythme</span><b>${Math.round(sc.total)}</b></div>`;
  // ombre de nuage
  const W = $('cwarn'), na = g.clouds.nearestAhead(s.x, s.y, s.h);
  if (g.mode === 'race') W.hidden = true;                                   // en course, les nuages ne changent pas la vitesse
  else if (g.shadowK < 0.6) { W.hidden = false; W.className = 'glass warn cloud in'; W.textContent = `☁ Sous un nuage : panneaux à ${Math.round(g.shadowK * 100)} %`; }
  else if (na && na.d < 450 && kn > 0.8) { W.hidden = false; W.className = 'glass warn cloud'; W.textContent = `☁ Ombre de nuage à ${Math.round(na.d)} m devant : panneaux ÷ 7`; }
  else W.hidden = true;
  drawCurve(g); drawMini();
}
function drawMini() {
  const cv = $('cMini'), x = cv.getContext('2d'), W = cv.width, H = cv.height, g = R, s = g.s, k = W / 2600, cx = W / 2, cy = H / 2;
  const P2 = (X, Y) => [cx + (X - s.x) * k, cy + (Y - s.y) * k]; x.clearRect(0, 0, W, H);
  x.fillStyle = '#d9e8f1'; x.fillRect(0, 0, W, H);
  for (const cl of g.clouds.list) { const o = g.clouds.shadowCenter(cl), [X, Y] = P2(o.x, o.y); x.fillStyle = cl.dark ? 'rgba(29,42,68,.38)' : 'rgba(29,42,68,.12)'; x.beginPath(); x.arc(X, Y, cl.r * k, 0, 7); x.fill(); }
  const c = g.course; x.strokeStyle = 'rgba(29,42,68,.35)'; x.lineWidth = 2; x.setLineDash([5, 5]); x.beginPath(); x.moveTo(...P2(0, 0)); c.pts.forEach(p => x.lineTo(...P2(p.x, p.y))); x.stroke(); x.setLineDash([]);
  c.pts.forEach((p, i) => { const [X, Y] = P2(p.x, p.y); x.fillStyle = i < c.next ? '#2f9d7e' : i === c.next ? '#e7a72c' : '#d9442b'; x.beginPath(); x.arc(X, Y, i === c.next ? 9 : 6, 0, 7); x.fill(); });
  x.save(); x.translate(cx, cy); x.rotate(s.h); x.fillStyle = '#1d2a44'; x.beginPath(); x.moveTo(15, 0); x.lineTo(-10, -9); x.lineTo(-10, 9); x.closePath(); x.fill(); x.restore();
  const th = g.wind.cfg.fromDeg * D2R, wx = -Math.sin(th), wy = Math.cos(th); x.save(); x.translate(W - 30, 30); x.rotate(Math.atan2(wy, wx)); x.strokeStyle = '#4d9be6'; x.lineWidth = 3; x.beginPath(); x.moveTo(-16, 0); x.lineTo(16, 0); x.lineTo(8, -7); x.moveTo(16, 0); x.lineTo(8, 7); x.stroke(); x.restore();
  x.fillStyle = '#5b6781'; x.font = '600 17px Avenir Next, system-ui'; x.fillText('ombres des nuages', 10, H - 10);
}

// ---------- score : énergie nette par mille, pénalité de retard ----------
// 1000 points si la batterie ne donne rien (panneaux ≥ consommation), 0 à 2000 Wh par mille ; au-delà du délai, le score
// fond de 3 % par % de retard. Parcours non fini : estimation à l'allure du moment.
function score(g) {
  const s = g.s, nm = Math.max(0.05, s.dist / 1852), whnm = s.E.batt * 1000 / nm, base = 1000 * clamp(1 - whnm / 2000, 0, 1);
  const kn = s.speed / KN, eta = g.course.next >= 6 ? 0 : kn > 0.8 ? remaining(g) / s.speed : Infinity, tEnd = g.t + eta;
  const over = Math.max(0, tEnd - g.deadline) / g.deadline, total = isFinite(tEnd) ? base * Math.max(0, 1 - 3 * over) : 0;
  return { whnm, base, over, tEnd, total };
}
function finish() {
  if (R.mode === 'race') return finishRace();
  const g = R; g.done = true; const sc = score(g), s = g.s, stars = sc.total >= 600 ? 3 : sc.total >= 500 ? 2 : sc.total >= 300 ? 1 : 0;
  $('result').querySelector('.card').innerHTML = `<h2>Parcours bouclé</h2><div class="score">${Math.round(sc.total)} <small>/ 1000</small></div><div class="stars" aria-label="${stars} étoiles sur 3">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
  <table><tr><td>Temps</td><td>${fmtT(g.t)} (délai ${fmtT(g.deadline)})</td></tr><tr><td>Distance</td><td>${fr(s.dist / 1852, 2)} milles</td></tr>
  <tr><td>Moteur</td><td>${Math.round(s.E.prop * 1000)} Wh</td></tr><tr><td>Bord (instruments, froid)</td><td>${Math.round(s.E.hotel * 1000)} Wh</td></tr><tr><td>Panneaux solaires</td><td>${Math.round(s.E.solar * 1000)} Wh</td></tr>
  <tr><td>Tiré de la batterie</td><td>${Math.round(s.E.batt * 1000)} Wh, soit ${Math.round(sc.whnm)} Wh par mille</td></tr><tr><td>Batterie à l'arrivée</td><td>${fr(s.soc)} kWh</td></tr></table>
  <p class="mini">Score : 1000 si les panneaux ont tout payé, 0 à 2000 Wh par mille ; ${sc.over > 0 ? `retard de ${Math.round(sc.over * 100)} % : score réduit de ${Math.min(100, Math.round(sc.over * 300))} %.` : 'dans le délai : pas de pénalité.'} Le meilleur compromis est rarement une vitesse constante : alterner une allure lente au soleil et des passages déjaugés coûte moins que de rester sur la bosse.</p>
  <div class="actions"><button class="btn go" id="again">Rejouer <kbd>R</kbd></button><button class="btn" id="tomenu">Menu</button></div>`;
  $('result').hidden = false; $('again').onclick = () => startRun(); $('tomenu').onclick = () => { $('result').hidden = true; openMenu(); };
}

// course : temps au dixième, rang, dix meilleurs temps du parcours (et le vôtre s'il est plus loin)
function finishRace() {
  const g = R; g.done = true; const s = g.s, t = Math.round(g.rt * 10) / 10, prev = g.rec;
  const entry = { name: g.player, t, splits: g.splits.map(x => Math.round(x * 10) / 10), date: new Date().toISOString() };
  const { rank, total, list } = LB.add(cfg.course, entry), C = COURSES[cfg.course];
  const head = rank === 1 ? (prev ? `Nouveau record du parcours, ${gapS(t - prev.t)} sur l'ancien (${esc(prev.name)})` : 'Premier temps du parcours : c\'est le record') : `${rank}<sup>e</sup> sur ${total}` + (prev ? ` · ${gapS(t - prev.t)} sur le record` : '');
  $('result').querySelector('.card').innerHTML = `<h2>Arrivée · ${esc(g.player)}</h2><div class="score">${fmtT10(t)}</div><p class="rank">${head}</p>
  <h3>Classement · ${C.n} <small>${C.dr}</small></h3><div id="lbBox">${lbTable(list, entry, 10)}</div>
  <p class="mini">Temps de ce navigateur seulement (${LB_MAX} meilleurs par parcours). Course : ${fr(s.dist / 1852, 2)} milles parcourus, ${Math.round(s.E.batt * 1000)} Wh tirés de la batterie.</p>
  <div class="actions"><button class="btn go" id="again">Rejouer <kbd>R</kbd></button><button class="btn" id="tomenu">Menu</button><button class="btn quiet" id="lbClear">Effacer le classement</button></div>`;
  $('result').hidden = false; $('again').onclick = () => requestStart(); $('tomenu').onclick = () => { $('result').hidden = true; openMenu(); };
  $('lbClear').onclick = () => { if (!confirm(`Effacer tous les temps du parcours « ${C.n} » dans ce navigateur ?`)) return; LB.clear(cfg.course); $('lbBox').innerHTML = '<p class="mini">Classement effacé.</p>'; $('lbClear').hidden = true; };
}

// ---------- nom du joueur, demandé à chaque départ en course ----------
let nameCtx = null;
function requestStart() {
  if (cfg.mode !== 'race') { startRun(); return; }
  nameCtx = { wasPaused: paused }; paused = true;
  const inp = $('nameIn'); $('nameErr').hidden = true; $('namePop').hidden = false;
  try { inp.value = localStorage.getItem(NAME_KEY) || ''; } catch { inp.value = ''; }
  inp.focus(); inp.select();
}
function closeName(go) {
  $('namePop').hidden = true;
  if (!go && nameCtx && R && !inMenu && !R.done) paused = nameCtx.wasPaused;
  nameCtx = null;
}
$('nameForm').onsubmit = e => {
  e.preventDefault(); const n = cleanName($('nameIn').value);
  if (!n) { $('nameErr').hidden = false; $('nameIn').focus(); return; }
  try { localStorage.setItem(NAME_KEY, n); } catch { /* rien */ }
  closeName(true); startRun(n);
};
$('nameCancel').onclick = () => closeName(false);

// ---------- entrées ----------
function act(k) {
  if (!R) return;
  if (k === 'h') toggleHelp(); else if (k === 'm' || k === 'escape') { if (!$('helpov').hidden) toggleHelp(); else openMenu(); }
  else if (k === 'p') { if (R.done) return; paused = !paused; $('pausePop').hidden = !paused; }
  else if (k === 'v') setView(viewIdx + 1);
  else if (k.length === 5 && k.startsWith('vue') && +k[3] >= 1 && +k[3] <= 4) setView(+k[3] - 1);   // touches & é " ' (AZERTY) ou 1 2 3 4, comme le mode manœuvre
  else if (k === 'x' || k === ' ') R.thrSet = 0;                                                    // Espace : couper le moteur (point mort)
  // une pression brève fait un cran (2 % de manette, 0,5° de trim) ; l'appui maintenu continue ensuite à vitesse constante
  else if (k === 'arrowup' || k === 'arrowdown') R.thrSet = clamp(Math.round((R.s.thrCmd + (k === 'arrowup' ? 0.02 : -0.02)) * 50) / 50, -0.6, 1);
  else if (k === 'e' || k === 'pageup' || k === 'd' || k === 'pagedown') R.trimSet = clamp(Math.round((R.s.trimCmd + (k === 'e' || k === 'pageup' ? 0.5 : -0.5)) * 2) / 2, P.trimMin, P.trimMax);
  else if (k === 't' && R.mode === 'race') toast('En course, le temps ne s\'accélère pas.', '', 'warp', 2);
  else if (k === 't') { warpI = (warpI + 1) % WARPS.length; $('warp').textContent = '×' + WARPS[warpI]; toast(`Temps ×${WARPS[warpI]}`, '', 'warp', 1.5); }
  else if (k === 'r') requestStart();
}
addEventListener('keydown', e => {
  if (!$('namePop').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeName(false); } return; }
  if (e.target.tagName === 'INPUT' && e.target.type === 'range' && e.key.startsWith('Arrow')) e.target.blur();
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'pageup', 'pagedown'].includes(k)) e.preventDefault();
  if (inMenu) return;
  const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);                  // les chiffres se lisent par la position de la touche : sur AZERTY, « & » est la touche 1
  if (dg && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat && +dg[1] <= 4) act('vue' + dg[1] + 'x'); return; }
  keys.add(k); if (!e.repeat) act(k);
  if (!$('namePop').hidden) { e.preventDefault(); keys.clear(); }      // R a ouvert la fenêtre du nom : ne pas y taper « r »
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
document.querySelectorAll('#tools button[data-k]').forEach(b => b.onclick = () => act(b.dataset.k));
// gaz et trim à la souris : cliquer-glisser sur la barre
function barDrag(id, set) {
  const el = $(id); let on = false;
  const go = e => { const r = el.getBoundingClientRect(); set(clamp((e.clientX - r.left) / r.width, 0, 1)); };
  el.addEventListener('pointerdown', e => { on = true; el.setPointerCapture(e.pointerId); go(e); });
  el.addEventListener('pointermove', e => on && go(e)); el.addEventListener('pointerup', () => { on = false; });
}
barDrag('thrBar', f => { if (R) R.thrSet = Math.round((f * 1.6 - 0.6) * 50) / 50; });
barDrag('trimBar', f => { if (R) R.trimSet = Math.round((P.trimMin + f * (P.trimMax - P.trimMin)) * 2) / 2; });
let drag = null; $('c').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag || inMenu) return; lookYaw -= (e.clientX - drag.x) * 0.005; lookPitch = clamp(lookPitch + (e.clientY - drag.y) * 0.004, -0.8, 0.8); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('wheel', e => { if (inMenu || e.target.closest('#hud section, #help')) return; zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.5, 2.5); }, { passive: true });

// ---------- aide ----------
function updateHelp() {
  const e = MIN_PLANE;
  $('help').innerHTML = `<h2>Catamaran solaire</h2>
<h3>Commandes</h3><table>
<tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>manette des gaz, de −60 % (marche arrière) à 100 % ; <kbd>X</kbd> ou <kbd>Espace</kbd> point mort. On peut aussi cliquer-glisser sur la barre « Gaz ». La manette règle le régime des hélices : la puissance suit à peu près son cube (50 % de manette ≈ 12 % de la puissance).</td></tr>
<tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>barre : le hors-bord central pivote. La poussée orientée fait tourner, donc sans gaz on gouverne mal.</td></tr>
<tr><td><kbd>E</kbd> <kbd>D</kbd></td><td>trim du moteur : <kbd>E</kbd> relève, <kbd>D</kbd> rentre. La plage verte montre le meilleur trim à la vitesse du moment.</td></tr>
<tr><td><kbd>V</kbd> · <kbd>&amp;</kbd> <kbd>é</kbd> <kbd>"</kbd> <kbd>'</kbd></td><td>(ou 1 à 4) vues : poursuite, poste de barre, travers (pour voir l'assiette), dessus. Glisser la souris pour regarder autour, molette pour le recul.</td></tr>
<tr><td><kbd>T</kbd></td><td>accélérer le temps ×1, ×2, ×4, ×8 (une boucle lente au soleil dure une demi-heure) ; pas en course.</td></tr>
<tr><td><kbd>P</kbd> <kbd>R</kbd> <kbd>M</kbd></td><td>pause, recommencer, menu. <kbd>Espace</kbd> coupe le moteur (point mort).</td></tr></table>
<h3>Deux modes, mêmes bouées</h3><p>Passez les six bouées dans l'ordre (la suivante porte un faisceau jaune) ; la dernière ramène au départ.</p>
<p><b>Course chronométrée</b> : le plus vite possible. Votre nom est demandé à chaque départ (le dernier est proposé : <kbd>Entrée</kbd> pour le garder). Le chrono part au premier coup de gaz et s'arrête à la sixième bouée ; à chaque bouée, l'écart avec le temps de passage du record. Conditions fixes pour que les temps se comparent : vent de ${RACE.wkn} nœuds, vagues de ${RACE.wave} cm, batterie pleine, mêmes rafales. Classement des ${LB_MAX} meilleurs temps par parcours, gardé dans ce navigateur (il ne suit pas d'un ordinateur à l'autre).</p>
<p><b>Défi énergie</b> : avant le délai, calculé sur une moyenne de ${PACE} nœuds. Score : 1000 si les panneaux ont tout payé, 0 à 2000 Wh tirés de la batterie par mille ; chaque pour-cent de retard retire 3 % du score.</p>
<h3>Ce que montre la courbe « coût d'un mille »</h3>
<p>Énergie nette tirée de la batterie pour parcourir un mille, selon la vitesse, au soleil du moment et avec votre trim. Le point rose est le vôtre, mesuré.</p>
<p><b>Lent, au soleil</b> (3 à 4 nd) : le moteur prend environ 1 kW, autant que les 1,6 kWp de panneaux à midi. On avance presque gratuitement.</p>
<p><b>Vitesse de coque, puis bosse</b> (7 à 12 nd) : la coque creuse sa vague et se cabre, la résistance atteint 14 % du poids. C'est la pire zone : ${HUMP_OK ? `il faut ≈ ${Math.round(HUMP_LEVER * 100)} % de manette (${Math.round(HUMP_KW)} kW) pour la passer.` : `avec ce moteur de ${P.pMax} kW, on ne la passe pas : la vitesse plafonne à ${Math.round(speedFor(P.pMax, 0, 0) / KN)} nœuds.`}</p>
<p><b>Déjaugé</b> (au-delà de 13 nd) : la portance de l'eau sur les fonds soulève les coques, l'assiette retombe vers 3°, la surface mouillée diminue. Une fois déjaugé, ≈ ${Math.round(e * 100)} % de manette suffisent à tenir 14–15 nd. Mille pour mille, c'est moins cher que la bosse, mais près de dix fois plus cher qu'au soleil à 4 nd.</p>
<p><b>Trim</b> : rentrer le moteur (−) baisse l'étrave et aide à passer la bosse ; déjaugé, le meilleur trim est proche du neutre ; à pleine vitesse, un peu relevé. Trop rentré à grande vitesse, l'étrave laboure.</p>
<p><b>Nuages</b> : sous l'ombre d'un cumulus noir, les panneaux tombent à 14 % (lumière diffuse) ; sous un voile, à 55 %. L'ombre est décalée par rapport au nuage, à l'opposé du soleil ; la carte en haut à droite la montre.</p>
<p><b>Batterie</b> : sous 10 %, le système de gestion bride le moteur à 8 kW (impossible de déjauger) ; vide, il ne reste que les panneaux.</p>
<h3>Hypothèses et sources</h3>
<p>Base : <a href="https://seazen.fr/fr/constructeur-bateau-solaire/" target="_blank" rel="noopener">SeaZen</a> SRE 23. Le dessin suit les photos de la brochure du constructeur : coques fines à fond bleu marine, plateforme en teck à avant arrondi, ombrière centrale de 2 × 4 panneaux, poste de barre à bâbord, hors-bord au centre du tableau. La brochure annonce 7 × 2,5 m, 10 personnes, un moteur de 3 ou 6 kW, une batterie de 5,4 kWh et « jusqu'à 7 nœuds » ; la page du site donne 7,5 m, ≈ 1,8 t, 1,6 kWp et une batterie de 5 à 23 kWh. Hypothèses du jeu : un gros hors-bord électrique de 50 kW pour déjauger et tenir 20 nd (la physique le compte comme deux hélices de 25 kW), longueur de 7,5 m pour la physique (7 m au dessin), 1,9 t, coques planantes de 0,85 m au bouchain avec un V de 15°. Physique : frottement ITTC-57 et vague (bosse vers Froude 0,6) en archimédien, méthode de Savitsky (1964) une fois déjaugé ; hélices par la quantité de mouvement ; panneaux à plat, 82 % de rendement global. Coefficients calés, pas des essais du constructeur : détails dans JOURNAL.md §8.3.</p>`;
}
function toggleHelp() { const ov = $('helpov'); ov.hidden = !ov.hidden; if (R && !R.done) { paused = !ov.hidden; $('pausePop').hidden = true; } }
$('helpov').onclick = e => { if (e.target === $('helpov')) toggleHelp(); };

// ---------- menu ----------
function openMenu() { inMenu = true; paused = true; $('pmenu').hidden = false; $('hud').hidden = true; $('helpov').hidden = true; refreshMenu(); }
function mk(parent, items, key, render) {
  const el = $(parent); el.innerHTML = '';
  items.forEach((it, i) => {
    const d = document.createElement('button'); d.type = 'button'; d.className = 'opt' + (it.off ? ' off' : '') + (it.href ? ' link' : ''); d.innerHTML = render(it, i);
    d._v = it.v ?? i; d._k = key; if (it.off) d.disabled = true;
    d.onclick = () => { if (it.href) { location.href = it.href; return; } if (it.off || !key) return; cfg[key] = d._v; refreshMenu(); };
    el.appendChild(d);
  });
}
mk('modes', MODES, 'mode', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('tods', TODS.map(k => ({ v: k, t: TOD[k].n, d: `soleil à ${TOD[k].elev}°, ${fr(solarKW(TOD[k].elev), 1)} kW` })), 'tod', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('motors', MOTORS, 'motor', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('foilOpt', [{ v: false, t: 'Sans foils', d: 'sur ses coques (planant)' }, { v: true, t: 'Avec foils', d: 'vol à ≈ 1 m au-dessus de 17 nd, moins de traînée' }], 'foils', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('cloudsOpt', CLOUDS, 'clouds', o => `<b>${o.n}</b><span>${o.d}</span>`);
function refreshMenu() {
  const race = cfg.mode === 'race';
  mk('courses', COURSES.map((o, i) => { const b = LB.list(i)[0]; return { v: i, n: o.n, d: race ? `${o.dr} · ${b ? `record ${fmtT10(b.t)}, ${esc(b.name)}` : 'pas encore de temps'}` : o.d }; }), 'course', o => `<b>${o.n}</b><span>${o.d}</span>`);
  const L = LB.list(cfg.course); $('board').hidden = !race;
  $('board').innerHTML = L.length ? `<h2>Meilleurs temps · ${COURSES[cfg.course].n}</h2>${lbTable(L, null, 5)}` : `<h2>Meilleurs temps · ${COURSES[cfg.course].n}</h2><p class="mini">Aucun temps sur ce parcours : le premier sera le record.</p>`;
  $('raceCond').hidden = !race; $('sliders').hidden = race;
  document.querySelectorAll('#pmenu .opt').forEach(d => d.classList.toggle('on', !!d._k && cfg[d._k] === d._v));
  $('sknv').textContent = cfg.wkn + ' nd'; $('swavev').textContent = cfg.wave + ' cm'; $('ssocv').textContent = fr(cfg.soc) + ' kWh'; $('sdirv').textContent = cfg.wdir + '°';
}
[['skn', 'wkn'], ['swave', 'wave'], ['ssoc', 'soc'], ['sdir', 'wdir']].forEach(([id, k]) => { $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
$('sgo').onclick = () => { snd.unlock(); requestStart(); };
addEventListener('pointerdown', () => snd.unlock(), { once: true }); addEventListener('keydown', () => snd.unlock(), { once: true });
$('smulti').hidden = !multi.available; $('smulti').onclick = () => { $('pmenu').hidden = true; multi.open(); };
if (location.hash === '#multi' && multi.available) setTimeout(() => $('smulti').click(), 300);   // lien « Multijoueur » de l'accueil
$('sresume').onclick = () => { if (!R) return; inMenu = false; paused = R.done; $('pmenu').hidden = true; $('hud').hidden = false; };
refreshMenu();
frame();
