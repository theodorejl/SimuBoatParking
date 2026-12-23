// Mode « réglage des voiles » : croiseur de 50 pieds sans moteur, océan infini (tutoriels) ou carte du port (navigation libre).
import * as THREE from 'three';
import './sail.css';
import { BOATS, KN } from '../physics/boats.js';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { waveSet, waveHeight, shelterAt } from '../physics/wave.js';
import { createSailState, stepSail, wrap } from '../physics/sailsim.js';
import { defaultTrim, sailForces } from '../physics/sails.js';
import { createDyn, stepDyn } from '../physics/dynamics.js';
import { buildLayout } from '../world/layout.js';
import { buildWorld } from '../world/scene.js';
import { createSky, TOD } from '../render/sky.js';
import { createWater, setWaves, bakeShore } from '../render/water.js';
import { createPost } from '../render/post.js';
import { FloatMotion } from '../render/float.js';
import { createFoam } from '../render/effects.js';
import { createBoatModel } from '../render/boatModel.js';
import { createSailRig, NC, NF } from '../render/sailRig.js';
import { LINE, WINCHES, HAND_MAX, TAP, HOLD_DELAY, lineLoad, createControl, actOnLine, winchFor } from './lines.js';
import { LESSONS, BOAT_TYPES, settleStart } from './lessons.js';
import { trimRows, rowForKey, leeJib, leeCar, winchName, HAS_BAND, bandFor, bandState, stateWords, trimEnds, VERBS } from './trim.js';
import { createGraph, drawWindRose, drawHeel } from './hud.js';
import { createFlow } from './flow.js';
import { createFlow3d, REGIME_LABEL } from './flow3d.js';

const $ = id => document.getElementById(id), D2R = Math.PI / 180, DT = 1 / 120, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const BOAT = BOATS.find(b => b.id === 'c50'), PERIOD = 3000;
const cfg = { mode: 'tuto', lesson: 0, wdir: 0, wkn: 12, gust: 25, wave: 20, tod: 'midi', q: 'haut', flow: false, graph: false };

// ---------- rendu ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 6000); scene.add(camera); camera.layers.enable(1);
const foam = createFoam(scene); foam.mesh.layers.set(1);
let ENV = null, R = null, T = 0, paused = true, inMenu = true, viewIdx = 0, lookYaw = 0, lookPitch = 0, zoom = 1, chaseYaw = 0, flowT = 0;
window.__sail = () => R; window.__ctx = ctxNow; window.__r = renderer;
const keys = new Set(), flowCanvas = $('cFlow'), flow = createFlow(flowCanvas), graph = createGraph($('cGraph'));
const dummyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dummyTex.needsUpdate = true;

function ensureEnv() {
  if (ENV && ENV.tod === cfg.tod) return;
  if (ENV) { ENV.sky.dispose(); scene.remove(ENV.water); ENV.water.dispose(); ENV.post.dispose(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
  const sky = createSky(renderer, scene, cfg.tod, cfg.q), t = sky.t; renderer.toneMappingExposure = t.expo;
  const water = createWater(cfg.q, renderer.getDrawingBufferSize(new THREE.Vector2())); water.renderOrder = 20; scene.add(water);
  const U = water.material.uniforms;
  U.uSunDir.value.copy(sky.dir); U.uSunCol.value.set(t.sun).multiplyScalar(t.sunI * 0.4); U.uFogCol.value.set(t.hor); U.uFogNear.value = 220; U.uFogFar.value = 1700;
  U.uDeep.value.set(t.deep); U.uShallow.value.set(t.shal); U.uShore.value = dummyTex; U.uShoreRect.value.set(1e7, 1e7, 1, 1);
  const post = createPost(renderer, scene, camera, cfg.q); post.setSize(innerWidth, innerHeight);
  if (t.night) { post.grade.uniforms.uWarm.value.set(0.93, 0.98, 1.07); post.bloom.strength = 0.55; post.bloom.threshold = 1.0; }
  ENV = { tod: cfg.tod, sky, water, post, night: !!t.night, light: t.night ? 0.3 : 0.55 + 0.15 * t.sunI };
}
function resize() { if (R && R.flow3d) R.flow3d.resize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (!ENV) return; ENV.post.setSize(innerWidth, innerHeight); const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); ENV.water.getRenderTarget().setSize(Math.round(sz.x * ENV.water.userData.scale), Math.round(sz.y * ENV.water.userData.scale)); }
addEventListener('resize', resize);

// ---------- décors ----------
function makeIsland(rx, rz, h, col, seed) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, c = new Float32Array(p.count * 3); let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.18 * (rnd() - 0.5) + 0.12 * Math.sin(x * 4 + seed);
    p.setXYZ(i, x * rx * n, Math.max(y, -0.05) * h * (y > 0 ? n : 1), z * rz * n);
    const hh = Math.max(0, y), cc = new THREE.Color(hh < 0.08 ? 0xd9c9a0 : hh < 0.55 ? col : 0x8d8a82); c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
}
function buildOcean() {
  const grp = new THREE.Group(), marks = [];
  const defs = [[-900, -700, 160, 110, 70, 0x5f8f4e], [1100, -300, 220, 150, 120, 0x7a9a55], [300, 1200, 120, 90, 55, 0x6b8b4c], [-1200, 900, 260, 160, 160, 0x4f7f58], [1300, 1100, 90, 80, 40, 0x93a35e], [-300, -1300, 140, 90, 90, 0x5a8450], [700, 400, 60, 50, 28, 0x8a9a5a]];
  defs.forEach(([x, y, rx, rz, h, col], i) => { const m = makeIsland(rx, rz, h, col, 7 + i * 13); grp.add(m); marks.push({ m, x, y }); });
  const light = new THREE.Group(); const tw = new THREE.Mesh(new THREE.CylinderGeometry(3, 5, 28, 10), new THREE.MeshStandardMaterial({ color: 0xf2f0ea })); tw.position.y = 14; light.add(tw);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4, 8, 10), new THREE.MeshStandardMaterial({ color: 0xc23b2e })); band.position.y = 16; light.add(band);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); lamp.position.y = 30; light.add(lamp);
  light.position.y = 70 * 0.9; const base = new THREE.Group(); base.add(light); grp.add(base); marks.push({ m: base, x: 1100 - 40, y: -300 + 30 });
  const mtn = new THREE.Group(), mm = new THREE.MeshStandardMaterial({ color: 0x7d8ba3, flatShading: true, roughness: 1, fog: true });
  for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, h = 180 + 260 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)), m = new THREE.Mesh(new THREE.ConeGeometry(240 + 60 * Math.sin(i * 3.1), h, 6), mm); m.position.set(Math.cos(a) * 2900, h / 2 - 20, Math.sin(a) * 2900); mtn.add(m); }
  scene.add(grp, mtn);
  return { kind: 'ocean', grp, marks, mtn, dispose() { scene.remove(grp, mtn); grp.traverse(o => { o.geometry && o.geometry.dispose(); }); mtn.traverse(o => { o.geometry && o.geometry.dispose(); }); } };
}
function buildPort() {
  const layout = buildLayout(1 + Math.floor(Math.random() * 1e6) % 50, BOAT), shore = bakeShore(layout), U = ENV.water.material.uniforms;
  U.uShore.value = shore.tex; U.uShoreRect.value.copy(shore.rect);
  const world = buildWorld(scene, layout, { tod: ENV.sky.t, sunDir: ENV.sky.dir, quality: cfg.q, target: null });
  const dyn = createDyn(layout), floats = dyn.boats.map(b => new FloatMotion(b.boat.loa, b.boat.beam, { Th: 2.0 + 0.03 * b.boat.loa, Tr: 2.8 + 0.08 * b.boat.loa }));
  return { kind: 'port', layout, shore, world, dyn, floats, dispose() { world.dispose(); shore.tex.dispose(); U.uShore.value = dummyTex; U.uShoreRect.value.set(1e7, 1e7, 1, 1); } };
}
// ---------- messages passagers (2 au plus, en bas au centre) ----------
const toasts = [];
function say(t, dur = 3.5, kind = '') {
  const box = $('toasts'); let e = toasts.find(x => x.text === t);
  if (!e) { const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = t; box.appendChild(el); e = { text: t, el, t: 0 }; toasts.push(e); }
  e.t = dur; e.el.style.opacity = 1;
  while (toasts.length > 2) { const o = toasts.shift(); o.el.remove(); }
}
function tickToasts(dt) { for (let i = toasts.length - 1; i >= 0; i--) { const e = toasts[i]; e.t -= dt; if (e.t < 0.4) e.el.style.opacity = Math.max(0, e.t / 0.4); if (e.t <= 0) { e.el.remove(); toasts.splice(i, 1); } } }

// ---------- partie ----------
function disposeRun() {
  if (!R) return; scene.remove(R.boat); R.world.dispose(); if (R.flow3d) { R.flow3d.group.removeFromParent(); R.flow3d.dispose(); R.flow3d = null; } if (R.rig) R.rig.group.traverse(o => { o.geometry && o.geometry.dispose(); });
}
function startRun() {
  const les = cfg.mode === 'tuto' ? LESSONS[cfg.lesson] : null;
  if (les) { Object.assign(cfg, { wdir: 0, wkn: les.cond.wkn, wave: les.cond.wave, gust: 15 }); }
  disposeRun(); ensureEnv(); resize();
  const world = cfg.mode === 'free' ? buildPort() : buildOcean();
  const fogFar = world.kind === 'ocean' ? 4500 : 1700; scene.fog.far = fogFar; scene.fog.near = world.kind === 'ocean' ? 500 : 220; ENV.water.material.uniforms.uFogFar.value = fogFar; ENV.water.material.uniforms.uFogNear.value = scene.fog.near;
  const g = { world, lesson: les, ctl: createControl(), t: 0, acc: 0, emitT: 0, events: { tacks: 0, gybes: 0, sev: 0 }, prevSide: 0, prevGybe: null, hudT: 0, bandT: 0, bands: {}, hold: 0, step: 0, done: false, side: 1, spiGoal: null, press: null };
  g.wind = createWind({ fromDeg: cfg.wdir, kn: cfg.wkn, gustPct: cfg.gust, shiftDeg: les ? 4 : 9 }); updateWind(g.wind, 0.01);
  g.ws = waveSet(cfg.wdir, cfg.wkn, cfg.wave); if (world.kind === 'port') g.ws.shelter = { y0: 150, y1: 240, k: 0.18 }; setWaves(ENV.water, g.ws);
  // bateau
  g.model = createBoatModel(BOAT, { hull: 0xf8f8f4, accent: 0x1d3557, dynamic: false, bare: true, twin: true });
  g.boat = new THREE.Group(); g.tilt = new THREE.Group(); g.boat.add(g.tilt); g.tilt.add(g.model); scene.add(g.boat);
  g.rig = createSailRig(g.model); g.tilt.add(g.rig.group); g.flow3d = createFlow3d(g.rig, innerWidth, innerHeight); g.tilt.add(g.flow3d.group);
  g.float = new FloatMotion(BOAT.loa, BOAT.beam, { Th: 2.6, Tr: 1.3, Tp: 2.4, zeta: 0.55 });
  // cap de départ : le vent vrai vient de l'angle demandé (tribord > 0) ; le bateau part établi (vitesse et gîte d'équilibre)
  const th = cfg.wdir * D2R, fromA = th - Math.PI / 2, twa0 = (les ? les.start.twa : 90) * D2R;
  const sp = world.kind === 'port' ? { x: 95, y: 330 } : { x: 0, y: 0 };
  g.s = createSailState(sp.x, sp.y, fromA - twa0); g.s.u = (les ? les.start.kn : 4) * KN;
  Object.assign(g.s.trim, defaultTrim(), les ? les.start.trim : { ms: 0.5, jsP: 0.5, jsS: 0.5 });
  g.s.sideM = Math.sign(twa0) || 1; g.prevSide = g.s.sideM; g.side = g.s.sideM; g.seen = new Set();
  g.wv = windVector(windAt(g.wind, g.s.x, g.s.y));
  if (les) settleStart(g.s, g.wv);
  if (!les || les.start.pilot) g.s.pilot = { mode: 'heading', target: g.s.h };
  g.ctl.sel = null; graph.clear(); chaseYaw = g.s.h; lookYaw = 0; lookPitch = 0; zoom = 1;
  R = g; panelKey = ''; buildTrimPanel(); setView(0); refreshLessonCard(); syncTools();
  $('shud').classList.remove('hidden'); $('smenu').classList.add('hidden'); $('sresume').classList.remove('hidden'); paused = false; inMenu = false;
  say(les ? `Leçon ${les.n} : ${les.title}` : 'Navigation libre : sortez du port et réglez vos voiles', 4);
  updateHelp();
}

// ---------- caméras ----------
// Poursuite et travers : cadrage calculé à chaque image sur les points du bateau (tête de mât, étrave, tableau, bout de bôme,
// point d'écoute, voiles) : tête de mât vers 14 % de la hauteur, flottaison vers 70 %, et le tout entre les panneaux de gauche
// et de droite. Les autres vues sont fixées au bateau.
const VIEWS = ['Poursuite', 'Poste de barre', 'Étrave, vers l\'arrière', 'Haut de mât', 'Vue du dessus', 'Travers, côté au vent'];
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
const FR = { d: 40, ty: 9, tx: 0, free: { xl: -0.5, xr: 0.5 }, freeT: 0 };
const TOP = 0.72, BOT = -0.40;                                         // ndc : 14 % et 70 % de la hauteur (messages en dessous)
function setView(i) { viewIdx = ((i % VIEWS.length) + VIEWS.length) % VIEWS.length; lookYaw = 0; lookPitch = 0; $('viewName').textContent = `Vue : ${VIEWS[viewIdx]}`; FR.snap = true; }
function keyPoints() {
  const ud = R.model.userData.rig, rg = R.rig, pts = {}; R.tilt.updateWorldMatrix(true, true);
  const mw = R.model.matrixWorld, P = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(mw);
  const vtx = (mesh, j, i) => { const a = mesh.geometry.attributes.position.array, k = (j * (NC + 1) + i) * 3; return new THREE.Vector3(a[k], a[k + 1], a[k + 2]).applyMatrix4(mesh.matrixWorld); };
  pts.mastHead = P(ud.mx, ud.mBase + ud.mH, 0); pts.stem = P(ud.stem.x, ud.stem.y, 0); pts.stern = P(-ud.L / 2, ud.fbAt(-ud.L / 2), 0);
  pts.bowWL = P(ud.L * 0.46, 0, 0); pts.sternWLp = P(-ud.L / 2, 0, -ud.B * 0.42); pts.sternWLs = P(-ud.L / 2, 0, ud.B * 0.42);
  pts.boomEnd = vtx(rg.main, 0, NC); pts.mainC = vtx(rg.main, NF >> 1, NC >> 1); pts.mainLeech = vtx(rg.main, NF >> 1, NC);
  if (rg.jib.visible) { pts.jibClew = vtx(rg.jib, 0, NC); pts.jibC = vtx(rg.jib, NF >> 2, NC >> 1); }
  if (rg.spi.visible) { pts.spiClew = vtx(rg.spi, 0, 0); pts.spiTack = vtx(rg.spi, 0, NC); pts.spiC = vtx(rg.spi, NF >> 1, NC >> 1); }
  return pts;
}
function freeBand() {   // zone libre de panneaux dans la bande verticale du bateau, en ndc
  let xl = -0.96, xr = 0.96; const H = innerHeight, y0 = H * 0.12, y1 = H * 0.74;
  for (const e of document.querySelectorAll('#left > *, #shud > .glass')) {
    if (e.classList.contains('hidden') || !e.offsetWidth) continue; const r = e.getBoundingClientRect();
    if (r.bottom < y0 || r.top > y1) continue;
    if (r.left + r.width / 2 < innerWidth / 2) xl = Math.max(xl, (r.right + 12) / innerWidth * 2 - 1); else xr = Math.min(xr, (r.left - 12) / innerWidth * 2 - 1);
  }
  FR.free = { xl, xr };
}
function solveFrame(ang, el, dt) {
  const s = R.s, pts = Object.values(keyPoints()), th = Math.tan(camera.fov * D2R / 2);
  for (let it = 0; it < (FR.snap ? 30 : 1); it++) {
    const ch = Math.cos(el), dir = V3.set(Math.cos(ang) * ch, Math.sin(el), Math.sin(ang) * ch), right = V2.set(-Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(-1);
    const tgt = V1.set(s.x, FR.ty, s.y).addScaledVector(right, FR.tx);
    camera.position.copy(tgt).addScaledVector(dir, FR.d); camera.lookAt(tgt); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of pts) { const q = V2.copy(p).project(camera); if (q.z > 1) continue; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const { xl, xr } = FR.free, k = Math.max((y1 - y0) / (TOP - BOT), (x1 - x0) / Math.max(0.3, xr - xl));
    const g = FR.snap ? 1 : Math.min(1, dt * 3);
    FR.d = clamp(FR.d * (1 + (k - 1) * g), 14, 140);
    FR.ty += ((y1 + y0) / 2 - (TOP + BOT) / 2) * th * FR.d * g * 0.9;
    FR.tx += ((x1 + x0) / 2 - (xl + xr) / 2) * th * camera.aspect * FR.d * g * 0.9;
    FR.ty = clamp(FR.ty, -10, 30); FR.tx = clamp(FR.tx, -40, 40);
  }
  FR.snap = false;
  // vue finale : le zoom de la molette s'applique par-dessus le cadrage
  const ch = Math.cos(el), dir = V3.set(Math.cos(ang) * ch, Math.sin(el), Math.sin(ang) * ch), right = V2.set(Math.sin(ang), 0, -Math.cos(ang));
  const tgt = V1.set(s.x, FR.ty, s.y).addScaledVector(right, FR.tx);
  camera.position.copy(tgt).addScaledVector(dir, FR.d * zoom); camera.lookAt(tgt);
}
function cameras(dt) {
  const s = R.s, ud = R.model.userData, fov0 = 50; let fov = fov0;
  R.tilt.updateWorldMatrix(true, false);
  FR.freeT -= dt; if (FR.freeT <= 0) { FR.freeT = 0.5; freeBand(); }
  if (viewIdx === 1 || viewIdx === 2 || viewIdx === 3) {
    const a = viewIdx === 1 ? ud.anchors.helm : viewIdx === 2 ? ud.anchors.bow : ud.anchors.mast; camera.position.copy(a).applyMatrix4(R.tilt.matrixWorld);
    R.tilt.getWorldQuaternion(Q1); camera.quaternion.copy(Q1);
    const yaw = (viewIdx === 1 ? 0 : Math.PI) - Math.PI / 2 - lookYaw, pitch = (viewIdx === 1 ? -0.02 : viewIdx === 2 ? 0.28 : -1.0) + lookPitch;   // haut de mât : regard vers l'arrière et le pont
    camera.quaternion.multiply(new THREE.Quaternion().setFromEuler(E1.set(pitch, yaw, 0, 'YXZ'))); fov = (viewIdx === 3 ? 74 : 72) / zoom;
  } else if (viewIdx === 4) {
    const eye = V1.set(s.x, 55 * zoom + 14, s.y + 0.01); camera.position.copy(eye); M4.lookAt(eye, V2.set(s.x, 0, s.y), UP); camera.quaternion.setFromRotationMatrix(M4); fov = 55;
  } else {
    if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
    chaseYaw += wrap(s.h - chaseYaw) * Math.min(1, dt * 1.5);
    // poursuite : trois-quarts arrière, côté au vent (on voit le pont, la bôme et les voiles qui débordent sous le vent) ; travers :
    // par le travers, côté au vent
    const ang = viewIdx === 0 ? chaseYaw + Math.PI + 0.62 * (s.sideM || 1) + lookYaw : s.h + Math.PI / 2 * -(s.sideM || 1) + lookYaw;
    solveFrame(ang, clamp((viewIdx === 0 ? 0.2 : 0.1) + lookPitch, -0.05, 1.2), dt);
  }
  if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const wy = waveHeight(R.ws, camera.position.x, camera.position.z, T) + 0.3; if (camera.position.y < wy) camera.position.y = wy;
}
// contrôle d'occultation (tests sans tête) : points clés du bateau à l'écran
window.__proj = () => { const out = {}; for (const [n, p] of Object.entries(keyPoints())) { const q = p.project(camera); out[n] = { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight, z: q.z }; } return out; };
window.__cam = () => camera;

// ---------- panneau « Réglages » ----------
let panelKey = '';
const spiOn = () => R.s.trim.spiUp > 0.05;
const pos01 = (l, v) => l.haul > 0 ? (v - l.lo) / (l.hi - l.lo) : (l.hi - v) / (l.hi - l.lo);   // ↑ (border) va toujours vers la droite
function buildTrimPanel() {
  const key = `${spiOn()}|${R.side}`; if (key === panelKey) return; panelKey = key;
  let h = '';
  for (const g of trimRows(spiOn(), R.side)) {
    h += `<div class="grp">${g.title}</div>`;
    for (const r of g.rows) { const l = LINE[r.id]; h += `<button class="tr" data-id="${r.id}" title="${l.name} : ${l.what}"><kbd>${r.k}</kbd><i class="rope" style="background:${l.color}"></i><span class="nm">${r.label}</span><span class="tk">${HAS_BAND.has(r.id) ? '<i class="bd"></i>' : '<i class="fl"></i>'}<i class="cu"></i></span><span class="st"></span></button><div class="det hidden" data-for="${r.id}"></div>`; }
  }
  $('rows').innerHTML = h;
  $('rows').querySelectorAll('.tr').forEach(e => { e.onclick = () => selectLine(R.ctl.sel === e.dataset.id ? null : e.dataset.id); });
  // la ligne choisie a changé (virement : écoute de l'autre bord ; spi envoyé ou affalé) : on garde la même touche
  const sel = R.ctl.sel; let next = sel;
  if (sel && !$('rows').querySelector(`.tr[data-id="${sel}"]`)) { const r = R.selKey && rowForKey(spiOn(), R.side, R.selKey); next = r ? r.id : null; }
  R.bands = {}; selectLine(next);
}
function selectLine(id) {
  if (id && !$('rows').querySelector(`.tr[data-id="${id}"]`)) id = null;
  R.ctl.sel = id; R.ctl.reefT = 0; if (id) R.selKey = $('rows').querySelector(`.tr[data-id="${id}"] kbd`).textContent;
  $('rows').querySelectorAll('.tr').forEach(e => e.classList.toggle('sel', e.dataset.id === id));
  $('rows').querySelectorAll('.det').forEach(e => { const on = e.dataset.for === id; e.classList.toggle('hidden', !on); if (!on) e.innerHTML = ''; });
  if (!id) return; const l = LINE[id], d = $('rows').querySelector(`.det[data-for="${id}"]`), [lft, rgt] = trimEnds(id), [vUp, vDn] = VERBS[id] || ['Border', 'Choquer'];
  d.innerHTML = `<div class="ends"><span>← ${lft}</span><span class="pc"></span><span>${rgt} →</span></div><div class="verdict"><b></b></div><div class="load"><div class="lb"><i></i></div><span class="lv"></span><span class="w"></span></div><div class="hb"><button data-d="-1">↓ ${vDn}</button><button data-d="1">↑ ${vUp}</button></div>`;
  d.querySelectorAll('.hb button').forEach(b => { b.onpointerdown = e => { e.preventDefault(); press(+b.dataset.d); }; b.onpointerup = b.onpointerleave = () => release(); });
  if (!R.seen) R.seen = new Set(); if (!R.seen.has(id)) { R.seen.add(id); say(`${l.name} : ${l.what.split(/(?<=\.)\s/)[0].replace(/^./, c => c.toLowerCase())}`, 4); }   // ce que fait la ligne, la première fois
  updateTrimPanel(true);
}
function refreshBands(dt) {
  R.bandT -= dt; if (R.bandT > 0) return; R.bandT = 0.25;
  const s = R.s, env = { wx: R.wv.x, wy: R.wv.y, h: s.h, u: s.u, v: s.v, phi: s.phi, sideM: s.sideM };
  for (const g of trimRows(spiOn(), R.side)) for (const r of g.rows) {
    if (!HAS_BAND.has(r.id)) continue; const b = bandFor(r.id, env, s.trim), o = R.bands[r.id];
    if (!b) { delete R.bands[r.id]; continue; }
    if (o && !o.flat && !b.flat) { b.lo = o.lo + (b.lo - o.lo) * 0.4; b.hi = o.hi + (b.hi - o.hi) * 0.4; }   // lissé (~0,5 s) : les rafales ne font pas sauter la plage
    R.bands[r.id] = b;
  }
}
// Ordre de réglage : l'écoute d'abord (génois puis grand-voile), puis chariots et hale-bas ; au spi, le bras puis l'écoute. Tant
// que la ligne principale d'une voile est hors plage, les flèches des lignes secondaires de cette voile restent grisées. Exception :
// surtoilé (écoute de GV trop bordée), le chariot de GV est le premier outil pour dépuissancer, il reste en couleur.
const PRIMARY = { trav: 'ms', vang: 'ms', jcP: 'jsP', jcS: 'jsS', spiSheet: 'spiGuy' };
const dimmed = (id, stOf) => !!PRIMARY[id] && (id === 'trav' ? stOf('ms') === 'out' : stOf(PRIMARY[id]) !== 'ok');
function updateTrimPanel() {
  const F = R.s.last, tr = R.s.trim, side = R.side, stOf = id => { const b = R.bands[id]; return b && !b.flat ? bandState(id, { ...b, cur: tr[LINE[id].key] }) : 'ok'; };
  for (const e of $('rows').querySelectorAll('.tr')) {
    const id = e.dataset.id, l = LINE[id], b = R.bands[id], cu = e.querySelector('.cu'), st = e.querySelector('.st'), v = tr[l.key];
    cu.style.left = (100 * clamp(pos01(l, v), 0, 1)) + '%';
    const fl = e.querySelector('.fl'); if (fl) fl.style.width = (100 * clamp(pos01(l, v), 0, 1)) + '%';
    const bd = e.querySelector('.bd');
    if (bd) { if (b && !b.flat) { const p0 = pos01(l, b.lo), p1 = pos01(l, b.hi); bd.style.left = (100 * Math.min(p0, p1)) + '%'; bd.style.width = Math.max(3, 100 * Math.abs(p1 - p0)) + '%'; bd.style.display = ''; } else bd.style.display = 'none'; }
    const state = b ? bandState(id, { ...b, cur: v }) : null;
    st.className = 'st ' + (state || '') + (dimmed(id, stOf) ? ' dim' : ''); st.textContent = !b || b.flat ? '' : state === 'ok' ? '✓' : state === 'in' ? '↓' : '↑';   // 'in' = trop bordé, quel que soit le sens de la ligne
    st.title = state ? stateWords(id, state) : '';
    if (id === R.ctl.sel) {
      const d = $('rows').querySelector(`.det[data-for="${id}"]`); if (!d || !d.firstChild) continue;
      const load = lineLoad(id, tr, F, side), wid = winchFor(id, side), w = wid && WINCHES.find(x => x.id === wid), cap = w ? w.cap : HAND_MAX, k = clamp(load / cap, 0, 1);
      const vb = d.querySelector('.verdict b');
      if (b && !b.flat) { const act = state === 'ok' ? '' : state === 'in' ? ` : ${VERBS[id] ? VERBS[id][1].toLowerCase() : 'choquez'} (↓)` : ` : ${VERBS[id] ? VERBS[id][0].toLowerCase() : 'bordez'} (↑)`; vb.textContent = stateWords(id, state) + act; vb.className = state; }
      else { vb.textContent = b && b.flat ? 'agit peu ici en ce moment' : HAS_BAND.has(id) ? '' : 'se juge à la gîte et à la vitesse'; vb.className = ''; }
      d.querySelector('.w').textContent = w ? winchName(wid) : 'à la main, au palan';
      d.querySelector('.pc').textContent = l.step ? `${v} ris` : `${Math.round(100 * clamp(pos01(l, v), 0, 1))} %`;
      const li = d.querySelector('.lb i'); li.style.width = (k * 100) + '%'; li.style.background = k < 0.6 ? 'var(--mint)' : k < 0.9 ? 'var(--amber)' : 'var(--red)';
      d.querySelector('.lv').textContent = `${load.toFixed(1).replace('.', ',')} kN`;
    }
  }
}
// ↑/↓ : un appui bref donne un cran (TAP), maintenu au-delà de HOLD_DELAY la ligne défile
function press(dir) {
  if (!R || inMenu) return;
  if (!R.ctl.sel) { say('Choisissez d\'abord un réglage : touches 1 à 9 et 0, ou clic sur une ligne du panneau.', 3); return; }
  if (R.press && R.press.dir === dir) return;
  R.press = { dir, t0: T }; act(dir, TAP);
  const l = LINE[R.ctl.sel]; graph.mark(R.t, (dir > 0 ? '↑ ' : '↓ ') + l.short, l.color);
}
function release() { if (R) R.press = null; }
function act(dir, dt) {
  const s = R.s, r = actOnLine(R.ctl, s.trim, s.last, R.side, dir, dt);
  if (r && r.msg) say(r.msg, 4, 'bad');
}

// ---------- tutoriel ----------
function ctxNow() {
  const s = R.s, F = s.last || { awa: 0, aws: 0, side: 1 }, wl = windAt(R.wind, s.x, s.y), wv = windVector(wl), from = Math.atan2(-wv.y, -wv.x), twa = wrap(from - s.h) / D2R;
  const kn = s.speed / KN;
  return { s, F: s.last, a: Math.abs(twa), twa, awa: F.awa, aws: F.aws, tws: wl.kn, kn, vmg: kn * Math.cos(twa * D2R), heel: Math.abs(s.phi) / D2R, side: Math.sign(twa) || 1, tr: s.trim, tacks: R.events.tacks, gybes: R.events.gybes, gybeSev: R.events.sev };
}
function refreshLessonCard() {
  const el = $('lessonCard'), les = R && R.lesson; el.classList.toggle('hidden', !les); if (!les) return;
  const sm = R.step, st = les.steps[sm];
  let h = `<h3>Leçon ${les.n} · ${les.title}<em>${les.fam} · étape ${Math.min(sm + 1, les.steps.length)} sur ${les.steps.length}</em></h3>`;
  if (!R.done) h += `<div class="now">${st.t}</div><div class="hold"><i id="holdBar"></i></div>`;
  h += `<div class="dots">${les.steps.map((_, i) => `<i class="${i < sm ? 'done' : i === sm && !R.done ? 'cur' : ''}"></i>`).join('')}</div>`;
  if (R.done) {
    h += `<div class="okline">Leçon réussie.</div>`;
    if (les.manoeuvre) h += `<details class="bt"><summary>Selon le type de bateau</summary><div>${BOAT_TYPES[les.manoeuvre]}</div></details>`;
    h += `<div class="btns">${cfg.lesson < LESSONS.length - 1 ? '<button id="nextL">Leçon suivante</button>' : ''}<button id="retryL">Recommencer</button></div>`;
  } else {
    h += `<details ${sm === 0 ? 'open' : ''}><summary>Le principe</summary><div>${les.intro}</div></details>`;
    if (st.why) h += `<details><summary>Pourquoi ?</summary><div>${st.why}</div></details>`;
  }
  el.innerHTML = h; const n = $('nextL'); if (n) n.onclick = () => { cfg.lesson++; startRun(); }; const r = $('retryL'); if (r) r.onclick = () => startRun();
}
function stepLesson(dt) {
  const les = R.lesson; if (!les || R.done) return; const st = les.steps[R.step], c = ctxNow();
  if (st.check(c)) { R.hold += dt; if (R.hold >= (st.hold || 0)) { R.step++; R.hold = 0; if (R.step >= les.steps.length) { R.done = true; say('Leçon réussie !', 5, 'good'); } else say('Étape validée', 2, 'good'); refreshLessonCard(); } } else R.hold = Math.max(0, R.hold - dt * 0.5);
}

// ---------- entrées ----------
const POSNAME = a => a < 35 ? 'zone interdite' : a < 60 ? 'près' : a < 80 ? 'bon plein' : a < 100 ? 'travers' : a < 130 ? 'largue' : a < 160 ? 'grand largue' : 'vent arrière';
function syncTools() {
  $('bFlow').classList.toggle('on', cfg.flow); $('bGraph').classList.toggle('on', cfg.graph); $('bPilot').classList.toggle('on', !!(R && R.s.pilot));
  $('flowp').classList.toggle('hidden', !cfg.flow); $('cGraph').classList.toggle('hidden', !cfg.graph);
  $('left').style.bottom = ($('speed').offsetHeight + 28) + 'px'; FR.freeT = 0;
}
function command(k, shift) {
  if (k === 'h') toggleHelp(); else if (k === 'm') openMenu();
  else if (k === 'v') setView(viewIdx + (shift ? -1 : 1));
  else if (k === 'f') { cfg.flow = !cfg.flow; syncTools(); }
  else if (k === 'g') { cfg.graph = !cfg.graph; syncTools(); }
  else if (k === 'p' && R) { R.s.pilot = R.s.pilot ? null : { mode: 'heading', target: R.s.h }; say(R.s.pilot ? 'Pilote automatique : cap tenu (la barre reprend la main).' : 'Pilote désactivé.'); syncTools(); }
}
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
  if (inMenu) return;
  keys.add(k);
  // chiffres lus par position de touche (e.code) : sur un clavier AZERTY, la rangée du haut donne « & é " ' ( … » sans Maj
  const dg = (/^(?:Digit|Numpad)([0-9])$/.exec(e.code) || [])[1];
  if (dg && R && !e.repeat) { const r = rowForKey(spiOn(), R.side, dg); if (r) selectLine(r.id); return; }
  if ((k === 'arrowup' || k === 'arrowdown') && !e.repeat) { press(k === 'arrowup' ? 1 : -1); return; }
  if (e.repeat) return;
  if (k === 'escape') { if (R && R.ctl.sel) selectLine(null); else openMenu(); }
  else if (k === 'k' && R) { R.spiGoal = R.s.trim.spiUp < 0.5 ? 1 : 0; say(R.spiGoal ? 'Envoi du spinnaker (le génois s\'enroule)…' : 'Affalage du spinnaker…', 3); }
  else if (k === 'c' && R) R.s.wheel = 0;
  else if (k === 'r' && R) startRun();
  else if (k === ' ' && R) paused = !paused;
  else if (k === 'tab' && R) { const ids = trimRows(spiOn(), R.side).flatMap(g => g.rows.map(r => r.id)), i = ids.indexOf(R.ctl.sel), d = e.shiftKey ? -1 : 1; selectLine(ids[(i + d + ids.length) % ids.length]); }
  else command(k, e.shiftKey);
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys.delete(k); if (k === 'arrowup' || k === 'arrowdown') release(); });
addEventListener('blur', () => { keys.clear(); release(); });
document.querySelectorAll('.tbtns button').forEach(b => { b.onclick = () => command(b.dataset.k, false); });
let drag = null; $('c').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag || inMenu) return; lookYaw -= (e.clientX - drag.x) * 0.005; lookPitch = clamp(lookPitch + (e.clientY - drag.y) * 0.004, -0.8, 0.8); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('wheel', e => { if (inMenu || e.target.closest('#trim,#speed,#left,#tools,#helpov')) return; zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.4, 2.5); }, { passive: true });

// ---------- aide, menu ----------
function updateHelp() {
  $('shelp').innerHTML = `<h2>Aide : réglage des voiles</h2>
<h3>Commandes</h3><table>
<tr><td><kbd>1</kbd> … <kbd>9</kbd> <kbd>0</kbd></td><td>choisir un réglage (le numéro est à gauche de chaque ligne du panneau) ; <kbd>Tab</kbd> : réglage suivant ; <kbd>Échap</kbd> : aucun</td></tr>
<tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td><b>border</b> (tirer) / <b>choquer</b> (relâcher) le réglage choisi. Un appui bref donne un cran fin (2 % d'une écoute) ; maintenu, la ligne défile.</td></tr>
<tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>barre ; <kbd>C</kbd> remet la barre au centre ; <kbd>P</kbd> pilote automatique (cap tenu)</td></tr>
<tr><td><kbd>K</kbd></td><td>envoyer ou affaler le spinnaker (le génois s'enroule) ; ses lignes prennent les touches 7, 8 et 9</td></tr>
<tr><td><kbd>V</kbd></td><td>vue suivante (<kbd>Maj</kbd>+<kbd>V</kbd> : précédente) ; glisser la souris : orienter ; molette : zoom</td></tr>
<tr><td><kbd>F</kbd> <kbd>G</kbd></td><td>écoulement du vent sur les voiles · graphique de vitesse sur 20 s (vos réglages y sont marqués)</td></tr>
<tr><td><kbd>R</kbd> <kbd>Espace</kbd> <kbd>M</kbd> <kbd>H</kbd></td><td>recommencer · pause · menu · cette aide</td></tr></table>
<h3>Lire le panneau « Réglages »</h3>
<p>Chaque ligne a la couleur de son cordage. Le trait foncé est la position du réglage : vers la droite, c'est bordé (ou serré, hissé). La <b>plage verte</b> est l'endroit où la voile pousse le mieux en ce moment, calculée avec la même physique que le bateau (on y retire la gîte au-delà de 15°, qui freine). Le signe à droite dit quoi faire : <b>✓</b> bien réglé, <b>↑</b> border, <b>↓</b> choquer. Cunningham, bordure, pataras, ris et enrouleur règlent la forme et la surface : ils se jugent à la gîte et à la vitesse, pas de plage verte pour eux.</p>
<p>Choisir une ligne ouvre son bloqueur et la met au winch qui lui revient (écoutes de génois et de spi sur le winch de cockpit sous le vent, bras au vent, le reste aux winches de rouf). Le winch peine sous forte charge et refuse au-delà de sa capacité. Le <b>chariot de grand-voile</b> se règle à la main, au palan : au-delà d'environ 1,5 kN on ne le monte plus au vent, et choqué sous charge il file sous le vent.</p>
<h3>Lire les instruments</h3>
<p>Vent vrai (TWA, TWS) : angle et force du vent réel. Apparent (AWA, AWS) : celui que reçoivent les voiles, composé avec la vitesse du bateau. VMG : vitesse utile vers le vent (au près) ou contre lui (au portant). La gîte est verte jusqu'à 15°, ambre jusqu'à 25°.</p>
<h3>Vocabulaire</h3><p><b>Border</b> = tirer ; <b>choquer</b> = relâcher ; <b>lofer</b> = se rapprocher du vent ; <b>abattre</b> = s'en éloigner ; <b>faseyer</b> : la voile bat parce qu'elle est trop choquée ; <b>pataras</b> : câble arrière du mât ; <b>hale-bas</b> : tient la bôme vers le bas ; <b>cunningham</b> : tend le guindant ; <b>bordure</b> (étarque-point) : tend le bas de la grand-voile ; <b>chariot</b> : rail qui déplace le point de tire ; <b>vrillage</b> : le haut de la voile s'ouvre plus que le bas ; <b>creux</b> : profondeur de la voile.</p>
<h3>Hypothèses du modèle</h3><p>Croiseur de 50 pieds de 15,5 t, sans moteur ; aérodynamique par tranches avec gradient de vent, vrillage, creux, faseyement et décrochage ; spinnaker symétrique avec tangon. Les chiffres sont calés pour des ordres de grandeur plausibles, pas pour reproduire un bateau précis. Détails dans JOURNAL.md.</p>`;
}
function toggleHelp() { $('helpov').classList.toggle('hidden'); paused = !$('helpov').classList.contains('hidden'); }
$('helpov').onclick = e => { if (e.target === $('helpov')) toggleHelp(); };
function openMenu() { inMenu = true; paused = true; release(); $('smenu').classList.remove('hidden'); $('shud').classList.add('hidden'); refreshMenu(); }
const modes = [{ v: 'tuto', t: 'Tutoriel', d: 'Dix leçons guidées, par famille de réglages et par cas de vent, dans un océan sans fin avec îles et phare pour repères.' }, { v: 'free', t: 'Navigation libre', d: 'La carte du simulateur de port : sortez de la marina et réglez tout comme vous le souhaitez.' }];
function mk(parent, items, key, render) { const el = $(parent); el.innerHTML = ''; items.forEach((it, i) => { const d = document.createElement('button'); d.className = 'opt'; d.innerHTML = render(it, i); d._v = it.v ?? i; d._k = key; d.onclick = () => { cfg[key] = d._v; refreshMenu(); }; el.appendChild(d); }); }
mk('modes', modes, 'mode', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('lessons', LESSONS, 'lesson', l => `<i>Leçon ${l.n} · ${l.fam}</i><b>${l.title}</b>`);
mk('tods', Object.entries(TOD).map(([k, t]) => ({ v: k, t: t.n })), 'tod', o => o.t);
function refreshMenu() {
  document.querySelectorAll('#smenu .opt').forEach(d => d.classList.toggle('on', cfg[d._k] === d._v));
  const tuto = cfg.mode === 'tuto'; $('lessonsWrap').classList.toggle('hidden', !tuto); document.querySelector('.sliders').classList.toggle('off', tuto);
  if (tuto) { const c = LESSONS[cfg.lesson].cond; $('sknv').textContent = c.wkn + ' nd'; $('sdirv').textContent = 'plein nord (0°)'; $('sgustv').textContent = 'faibles'; $('swavev').textContent = c.wave < 100 ? c.wave + ' cm' : (c.wave / 100) + ' m'; $('lnote').textContent = ': conditions imposées par la leçon'; }
  else { $('sdirv').textContent = cfg.wdir + '°'; $('sknv').textContent = cfg.wkn + ' nd'; $('sgustv').textContent = cfg.gust + ' %'; $('swavev').textContent = cfg.wave < 100 ? cfg.wave + ' cm' : (cfg.wave / 100).toFixed(2).replace('.', ',') + ' m'; $('lnote').textContent = ''; }
}
[['sdir', 'wdir'], ['skn', 'wkn'], ['sgust', 'gust'], ['swave', 'wave']].forEach(([id, k]) => { $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
$('sgo').onclick = () => startRun(); $('sresume').onclick = () => { inMenu = false; paused = false; $('smenu').classList.add('hidden'); $('shud').classList.remove('hidden'); };
refreshMenu();

// ---------- boucle ----------
const clock = new THREE.Clock();
function collide(s, layout) {   // carte du port : on ne traverse ni quais, ni digue, ni rochers ; mur doux au large
  for (const o of layout.obstacles) {
    if (o.kind === 'limite') continue;
    const m = 2.2; if (s.x > o.x0 - m && s.x < o.x1 + m && s.y > o.y0 - m && s.y < o.y1 + m) {
      const dl = s.x - (o.x0 - m), dr = o.x1 + m - s.x, dt2 = s.y - (o.y0 - m), db = o.y1 + m - s.y, mn = Math.min(dl, dr, dt2, db);
      if (mn === dl) s.x = o.x0 - m; else if (mn === dr) s.x = o.x1 + m; else if (mn === dt2) s.y = o.y0 - m; else s.y = o.y1 + m;
      if (s.speed > 0.5) { say('Contact avec un obstacle !', 2.5, 'bad'); } s.u *= 0.3; s.v *= 0.3;
    }
  }
  const sea = layout.sea; if (sea) { if (s.x < sea.x0) { s.x = sea.x0; s.u *= 0.5; } if (s.x > sea.x1) { s.x = sea.x1; s.u *= 0.5; } if (s.y > sea.y1) { s.y = sea.y1; s.u *= 0.5; } }
}
const fmt = (x, n = 1) => x.toFixed(n).replace('.', ',');
function frame() {
  requestAnimationFrame(frame);
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1);
  if (!R || !ENV) { return; }
  const run = !paused && !inMenu; if (run) { T += dt; flowT += dt; R.t += dt; }
  const g = R, s = g.s;
  if (run) {
    const steer = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
    if (steer && s.pilot) { s.pilot = null; say('Pilote désactivé.'); syncTools(); }
    g.acc += dt;
    while (g.acc >= DT) {
      updateWind(g.wind, DT); g.wv = windVector(windAt(g.wind, s.x, s.y));
      stepSail(s, g.wv, { steer, center: false }, DT);
      if (g.world.kind === 'port') { collide(s, g.world.layout); stepDyn(g.world.dyn, g.wind, DT); }
      g.acc -= DT;
    }
    if (g.press && g.ctl.sel && T - g.press.t0 > HOLD_DELAY) act(g.press.dir, dt);
    if (g.spiGoal !== null) { const d = g.spiGoal - s.trim.spiUp, mv = LINE.spiUp.rate * dt; s.trim.spiUp = Math.abs(d) <= mv ? g.spiGoal : s.trim.spiUp + Math.sign(d) * mv;
      if (s.trim.spiUp === g.spiGoal) { say(g.spiGoal ? 'Spinnaker en tête : réglez le bras (8) puis l\'écoute (7).' : 'Spinnaker affalé, génois déroulé.', 4, 'good'); g.spiGoal = null; } }
    // événements : virements et empannages ; l'écoute de génois du panneau suit le bord
    if (s.sideM !== g.prevSide) { if (s.gybe && s.gybe !== g.prevGybe) { g.events.gybes++; g.events.sev = s.gybe.sev; say(s.gybe.sev > 4 ? `Empannage violent ! (choc ${fmt(s.gybe.sev)})` : `Empannage maîtrisé (choc ${fmt(s.gybe.sev)})`, 4, s.gybe.sev > 4 ? 'bad' : 'good'); g.prevGybe = s.gybe; } else { g.events.tacks++; say('Virement de bord !', 2.5); } g.prevSide = s.sideM; graph.mark(g.t, s.gybe && s.gybe === g.prevGybe && g.events.gybes && s.gybe.t < 1 ? 'empannage' : 'virement', '#4d9be6'); }
    stepLesson(dt);
    tickToasts(dt);
  }
  // côté des voiles (pour le panneau) : celui du vent apparent, comme la physique
  const side = s.last ? s.last.side : g.side;
  if (side !== g.side || (spiOn() + '|' + side) !== panelKey) { const was = g.side; g.side = side; buildTrimPanel(); if (was !== side && /^j/.test(g.ctl.sel || '')) say(`Génois à ${side > 0 ? 'bâbord' : 'tribord'} : la touche 7 règle maintenant son écoute de ce bord.`, 3.5); }
  // ----- scène -----
  const f = g.float.update(dt, g.ws, T, s.x, s.y, s.h, s.phi, 0);
  g.boat.position.set(s.x, f.z, s.y); g.boat.rotation.y = -s.h; g.tilt.rotation.set(f.r, 0, f.p);
  const ctx = s.last ? ctxNow() : null;
  g.rig.update(s.trim, s.sideM || 1, s.last ? s.last.side : 1, s.last, T, run ? dt : 0);
  const f3 = g.flow3d ? g.flow3d.update(cfg.flow && !inMenu, s.last, spiOn(), T) : null;
  if (g.world.kind === 'ocean') {   // repères : l'espace se répète tous les 3 km, on place chaque île à l'image la plus proche
    for (const m of g.world.marks) { const dx = ((m.x - s.x) % PERIOD + PERIOD * 1.5) % PERIOD - PERIOD / 2, dy = ((m.y - s.y) % PERIOD + PERIOD * 1.5) % PERIOD - PERIOD / 2; m.m.position.set(s.x + dx, -2, s.y + dy); }
    g.world.mtn.position.set(s.x, 0, s.y);
  } else {
    const w = g.wind; g.world.dyn.boats.forEach((b, i) => g.world.floats[i].update(dt, g.ws, T, b.x, b.y, b.h, 0, 0));
    g.world.world.update({ t: T, wind: w, dyn: g.world.dyn, moorFloats: g.world.floats, buoyBob: (x, y) => waveHeight(g.ws, x, y, T), focus: V2.set(s.x, 0, s.y), light: ENV.light, cam: camera.position });
  }
  // écume : étrave et sillage
  g.emitT -= dt; if (run && g.emitT <= 0 && s.speed > 0.4) { g.emitT = 0.05; const c = Math.cos(s.h), sn = Math.sin(s.h), L = BOAT.loa, se = Math.min(s.speed, 7);
    for (const sg of [-1, 1]) foam.emit(T, s.x + c * L * 0.4 - sn * sg * 0.9, s.y + sn * L * 0.4 + c * sg * 0.9, -sn * sg * se * 0.3, c * sg * se * 0.3, 0.6 + se * 0.2, 2.2, 3.5 + se, Math.min(0.5, se * 0.12));
    foam.emit(T, s.x - c * L * 0.5, s.y - sn * L * 0.5, c * s.u * 0.15, sn * s.u * 0.15, 0.9, 2.4, 6, 0.3); }
  foam.update(T, ENV.light);
  cameras(dt);
  // eau et ciel
  const U = ENV.water.material.uniforms, w = g.wind, th = w.cfg.fromDeg * Math.PI / 180;
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100; U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = ENV.night ? 0.55 : 1;
  U.uBoat.value.set(s.x, s.y, Math.cos(s.h), Math.sin(s.h)); U.uBoatDim.value.set(BOAT.loa / 2, BOAT.beam / 2, s.speed); U.uTwin.value = 0;
  ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  ENV.sky.update(camera.position, V2.set(s.x, 0, s.y), U.uWindT.value, w.kn * KN, T);
  // ----- instruments et panneau (10 Hz ; plages vertes à 4 Hz) -----
  if (ctx) refreshBands(dt);
  g.hudT -= dt; if (g.hudT <= 0 && ctx) {
    g.hudT = 0.1; if (run) graph.push(g.t, ctx.kn, Math.max(0, ctx.vmg), ctx.heel);
    $('dSog').textContent = fmt(ctx.kn); $('dVmg').textContent = fmt(ctx.vmg); $('dTwa').textContent = Math.abs(ctx.twa).toFixed(0) + '°'; $('dTws').textContent = ctx.tws.toFixed(0) + ' nd';
    $('dAwa').textContent = Math.abs(ctx.awa).toFixed(0) + '°'; $('dAws').textContent = (ctx.aws / KN).toFixed(0) + ' nd'; $('dLee').textContent = fmt(Math.abs(s.leeway)) + '°'; $('dPos').textContent = POSNAME(ctx.a);
    $('dHeel').textContent = `gîte ${(Math.abs(s.phi) / D2R).toFixed(0)}°`; $('dHelm').textContent = `barre ${Math.abs(s.helm).toFixed(0)}°${s.pilot ? ' · pilote' : ''}`;
    $('helmKnob').style.left = (50 + clamp(s.helm / 35, -1, 1) * 46) + '%';
    updateTrimPanel();
    const hb = $('holdBar'); if (hb && g.lesson && !g.done) { const st = g.lesson.steps[g.step]; hb.style.width = (100 * clamp(g.hold / Math.max(0.1, st.hold || 0.1), 0, 1)) + '%'; }
    drawWindRose($('cRose'), ctx.twa, ctx.awa, ctx.tws * KN, ctx.aws); drawHeel($('cHeel'), s.phi / D2R); if (cfg.graph) graph.draw();
  }
  if (cfg.flow && ctx && s.last) { const fn = $('flowNote'); flow.draw({ tr: s.trim, F: s.last, sgM: g.rig ? Math.sign(s.sideM) : 1, sgJ: s.last.side, aws: s.last.aws, awa: s.last.awa }, run ? dt : 0, T);
    if (!fn._t || T - fn._t > 0.4) { fn._t = T; const reg = f3 ? Object.entries(f3).map(([k, v]) => `${{ main: 'GV', jib: 'génois', spi: 'spi' }[k]} haut ${REGIME_LABEL(v[0])}, milieu ${REGIME_LABEL(v[1])}, bas ${REGIME_LABEL(v[2])}`).join('<br>') : ''; const word = x => x.luff ? 'faseye' : x.att < 0.6 ? 'décroche' : 'attaché'; const m = s.last.main.secs[1], j = s.last.jib && s.last.jib.secs[1], sp = s.last.spi;
      fn.innerHTML = `Grand-voile : incidence <b>${m.alpha.toFixed(0)}°</b>, ${word(m)}` + (j && !spiOn() ? ` · génois <b>${j.alpha.toFixed(0)}°</b>, ${word(j)}` : '') + (sp && spiOn() ? ` · tangon <b>${sp.poleDeg.toFixed(0)}°</b> (idéal ${sp.poleOpt.toFixed(0)}°)` : '') + '<div class="f3"><i class="f3bar"></i><span>lent</span><span>vitesse de l\'air</span><span>rapide</span></div>' + (reg ? '<div class="f3r">' + reg + '</div>' : ''); } }
  ENV.post.render(dt);
}
frame();
