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
import { createSailRig } from '../render/sailRig.js';
import { LINES, LINE, WINCHES, lineLoad, createControl, actOnLine } from './lines.js';
import { LESSONS, BOAT_TYPES } from './lessons.js';
import { createGraph, drawWindRose, drawHeel } from './hud.js';
import { createFlow } from './flow.js';

const $ = id => document.getElementById(id), D2R = Math.PI / 180, DT = 1 / 120, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const BOAT = BOATS.find(b => b.id === 'c50'), PERIOD = 3000;
const cfg = { mode: 'tuto', lesson: 0, wdir: 0, wkn: 12, gust: 25, wave: 20, tod: 'midi', q: 'haut', flow: false };

// ---------- rendu ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 6000); scene.add(camera); camera.layers.enable(1);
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
function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (!ENV) return; ENV.post.setSize(innerWidth, innerHeight); const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); ENV.water.getRenderTarget().setSize(Math.round(sz.x * ENV.water.userData.scale), Math.round(sz.y * ENV.water.userData.scale)); }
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

// ---------- partie ----------
function say(t, dur = 3.5) { const m = $('smsg'); m.textContent = t; m.style.opacity = 1; R && (R.msgT = dur); }
function disposeRun() {
  if (!R) return; scene.remove(R.boat); R.world.dispose(); if (R.rig) R.rig.group.traverse(o => { o.geometry && o.geometry.dispose(); });
}
function startRun() {
  const les = cfg.mode === 'tuto' ? LESSONS[cfg.lesson] : null;
  if (les) { Object.assign(cfg, { wdir: 0, wkn: les.cond.wkn, wave: les.cond.wave, gust: 15 }); }
  disposeRun(); ensureEnv(); resize();
  const world = cfg.mode === 'free' ? buildPort() : buildOcean();
  const fogFar = world.kind === 'ocean' ? 4500 : 1700; scene.fog.far = fogFar; scene.fog.near = world.kind === 'ocean' ? 500 : 220; ENV.water.material.uniforms.uFogFar.value = fogFar; ENV.water.material.uniforms.uFogNear.value = scene.fog.near;
  const g = { world, lesson: les, ctl: createControl(), t: 0, acc: 0, emitT: 0, msgT: 0, events: { tacks: 0, gybes: 0, sev: 0 }, prevSide: 0, prevGybe: null, hudT: 0, marks: 0, hold: 0, step: 0, done: false, stepFlash: 0 };
  g.wind = createWind({ fromDeg: cfg.wdir, kn: cfg.wkn, gustPct: cfg.gust, shiftDeg: les ? 4 : 9 }); updateWind(g.wind, 0.01);
  g.ws = waveSet(cfg.wdir, cfg.wkn, cfg.wave); if (world.kind === 'port') g.ws.shelter = { y0: 150, y1: 240, k: 0.18 }; setWaves(ENV.water, g.ws);
  // bateau
  g.model = createBoatModel(BOAT, { hull: 0xf8f8f4, accent: 0x1d3557, dynamic: false, bare: true, twin: true });
  g.boat = new THREE.Group(); g.tilt = new THREE.Group(); g.boat.add(g.tilt); g.tilt.add(g.model); scene.add(g.boat);
  g.rig = createSailRig(g.model); g.tilt.add(g.rig.group);
  g.float = new FloatMotion(BOAT.loa, BOAT.beam, { Th: 2.6, Tr: 1.3, Tp: 2.4, zeta: 0.55 });
  // cap de départ : le vent vrai vient de l'angle demandé (tribord > 0)
  const th = cfg.wdir * D2R, fromA = th - Math.PI / 2, twa0 = (les ? les.start.twa : 90) * D2R;
  const sp = world.kind === 'port' ? { x: 95, y: 330 } : { x: 0, y: 0 };
  g.s = createSailState(sp.x, sp.y, fromA - twa0); g.s.u = (les ? les.start.kn : 4) * KN;
  Object.assign(g.s.trim, defaultTrim(), les ? les.start.trim : { ms: 0.5, jsP: 0.5, jsS: 0.5 });
  if (!les || les.start.pilot) g.s.pilot = { mode: 'heading', target: g.s.h };
  g.s.sideM = Math.sign(twa0) || 1; g.prevSide = g.s.sideM;
  g.ctl.sel = null; graph.clear(); chaseYaw = g.s.h; viewIdx = 0; lookYaw = 0; lookPitch = 0; zoom = 1;
  R = g; setView(0); buildPiano(); refreshLessonCard(); $('flowp').classList.toggle('hidden', !cfg.flow);
  $('shud').classList.remove('hidden'); $('smenu').classList.add('hidden'); $('sresume').classList.remove('hidden'); paused = false; inMenu = false;
  say(les ? `Leçon ${les.n} : ${les.title}` : 'Navigation libre — sortez du port et réglez vos voiles', 4);
  updateHelp();
}

// ---------- caméras ----------
const VIEWS = ['Poursuite arrière', 'Poste de barre', 'Étrave (regard vers l\'arrière)', 'Haut de mât', 'Vue du dessus', 'Spectateur au vent'];
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler();
function setView(i) { viewIdx = ((i % VIEWS.length) + VIEWS.length) % VIEWS.length; lookYaw = 0; lookPitch = 0; $('viewName').textContent = `${viewIdx + 1} · ${VIEWS[viewIdx]}`; }
function cameras(dt) {
  const s = R.s, ud = R.model.userData, fov0 = 62; let fov = fov0;
  R.tilt.updateWorldMatrix(true, false);
  if (viewIdx === 1 || viewIdx === 2 || viewIdx === 3) {
    const a = viewIdx === 1 ? ud.anchors.helm : viewIdx === 2 ? ud.anchors.bow : ud.anchors.mast; camera.position.copy(a).applyMatrix4(R.tilt.matrixWorld);
    R.tilt.getWorldQuaternion(Q1); camera.quaternion.copy(Q1);
    const yaw = (viewIdx === 2 ? Math.PI : 0) - Math.PI / 2 - lookYaw, pitch = (viewIdx === 1 ? -0.1 : viewIdx === 2 ? 0.28 : -0.62) + lookPitch;
    camera.quaternion.multiply(new THREE.Quaternion().setFromEuler(E1.set(pitch, yaw, 0, 'YXZ'))); fov = (viewIdx === 3 ? 74 : 70) / zoom;
  } else {
    let eye, tgt = V2.set(s.x, 3.5, s.y);
    if (viewIdx === 0) { chaseYaw += wrap(s.h - chaseYaw) * Math.min(1, dt * 1.5); const d = 30 * zoom, ang = chaseYaw + Math.PI + 0.55 * (s.sideM || 1) + lookYaw; eye = V1.set(s.x + Math.cos(ang) * d, 10 + 6 * zoom + lookPitch * 12, s.y + Math.sin(ang) * d); tgt.set(s.x + Math.cos(s.h) * 2, 7, s.y + Math.sin(s.h) * 2); }
    else if (viewIdx === 4) { eye = V1.set(s.x, 55 * zoom + 14, s.y + 0.01); tgt.set(s.x, 0, s.y); fov = 55; }
    else { const ang = s.h + Math.PI / 2 * -(R.s.sideM || 1) + lookYaw, d = 40 * zoom; eye = V1.set(s.x + Math.cos(ang) * d, 7 + lookPitch * 12, s.y + Math.sin(ang) * d); tgt.set(s.x, 6, s.y); }
    camera.position.copy(eye); M4.lookAt(eye, tgt, new THREE.Vector3(0, 1, 0)); camera.quaternion.setFromRotationMatrix(M4);
  }
  if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const wy = waveHeight(R.ws, camera.position.x, camera.position.z, T) + 0.3; if (camera.position.y < wy) camera.position.y = wy;
}

// ---------- piano : taquets, winchs, cordages ----------
const BANKS = [['PIANO BÂBORD', ['jsP', 'jcP', 'spiUp', 'spiGuy']], ['GRAND-VOILE ET MÂT', ['ms', 'trav', 'vang', 'cunn', 'outh', 'back', 'reef']], ['PIANO TRIBORD', ['jsS', 'jcS', 'furl', 'spiSheet']]];
const winSvg = w => `<svg width="46" height="46" viewBox="0 0 46 46"><circle class="o" cx="23" cy="23" r="19" fill="#c9ced6" stroke="#6b7480" stroke-width="3"/><circle cx="23" cy="23" r="13" fill="#e8ecf1" stroke="#9aa3ad"/><circle cx="23" cy="23" r="5" fill="#6b7480"/><path d="M23 4 L23 9 M42 23 L37 23 M23 42 L23 37 M4 23 L9 23" stroke="#6b7480" stroke-width="2"/></svg>`;
function buildPiano() {
  const deck = $('deck'); [...deck.children].forEach(c => c.id !== 'ropes' && c.remove());
  for (const [title, ids] of BANKS) {
    const b = document.createElement('div'); b.className = 'bank'; b.innerHTML = `<h4>${title}</h4>`;
    for (const id of ids) { const l = LINE[id], e = document.createElement('div'); e.className = 'cl'; e.dataset.l = id; e.style.setProperty('--c', l.color); e.title = `${l.name} — ${l.what}`;
      e.innerHTML = `<i style="background:${l.color}"></i><span>${l.short}</span><div class="t"><u></u></div><div class="v"><u></u></div>`; e.onclick = () => selectLine(R.ctl.sel === id ? null : id); b.appendChild(e); }
    deck.appendChild(b);
  }
  const w = document.createElement('div'); w.className = 'wins';
  for (const x of WINCHES) { const e = document.createElement('div'); e.className = 'win'; e.dataset.w = x.id; e.title = `${x.name} (jusqu'à ${x.cap} kN)`; e.innerHTML = `${winSvg()}<small>${x.name.replace('Winch de ', '')}</small>`; e.onclick = () => clickWinch(x.id); w.appendChild(e); }
  deck.appendChild(w);
}
function selectLine(id) {
  R.ctl.sel = id; R.ctl.reefT = 0; document.querySelectorAll('.cl').forEach(e => e.classList.toggle('sel', e.dataset.l === id));
  const l = id && LINE[id]; $('psel').innerHTML = l ? `<b style="color:${l.color}">${l.name}</b> · ${l.what}${R.ctl.winch[id] ? '' : ' <i>(à la main — cliquez un winch pour l\'y passer)</i>'}` : 'Cliquez une manœuvre (taquet), puis un winch, puis ↑ pour border / ↓ pour choquer';
}
function clickWinch(wid) {
  const id = R.ctl.sel; if (!id) { say('Sélectionnez d\'abord une manœuvre (clic sur un taquet).'); return; }
  const cur = R.ctl.winch[id], w = WINCHES.find(x => x.id === wid);
  if (cur === wid) { delete R.ctl.winch[id]; say(`${LINE[id].short} : sortie du ${w.name.toLowerCase()} (retour à la main).`); }
  else { for (const k of Object.keys(R.ctl.winch)) if (R.ctl.winch[k] === wid) delete R.ctl.winch[k]; R.ctl.winch[id] = wid; say(`${LINE[id].short} passée sur le ${w.name.toLowerCase()} (3 tours) : ↑ border, ↓ choquer.`); }
  selectLine(id);
}
function drawRopes() {
  const deck = $('deck'), svg = $('ropes'), base = deck.getBoundingClientRect(); let h = '';
  for (const [id, wid] of Object.entries(R.ctl.winch)) {
    const c = deck.querySelector(`.cl[data-l="${id}"]`), w = deck.querySelector(`.win[data-w="${wid}"] svg`); if (!c || !w) continue;
    const a = c.getBoundingClientRect(), b = w.getBoundingClientRect(), x0 = a.left + a.width / 2 - base.left, y0 = a.top + a.height / 2 - base.top, x1 = b.left + 23 - base.left, y1 = b.top + 23 - base.top;
    h += `<path d="M${x0},${y0} C${x0},${(y0 + y1) / 2} ${x1},${(y0 + y1) / 2} ${x1},${y1 - 20}" fill="none" stroke="${LINE[id].color}" stroke-width="${R.ctl.sel === id ? 4 : 2.5}" stroke-linecap="round" opacity=".95"/><circle cx="${x1}" cy="${y1}" r="21" fill="none" stroke="${LINE[id].color}" stroke-width="3" stroke-dasharray="5 3"/>`;
  }
  svg.innerHTML = h; document.querySelectorAll('.win').forEach(e => e.classList.toggle('on', Object.values(R.ctl.winch).includes(e.dataset.w) && R.ctl.sel && R.ctl.winch[R.ctl.sel] === e.dataset.w));
}
function updatePiano() {
  const F = R.s.last, tr = R.s.trim, side = F ? F.side : 1;
  document.querySelectorAll('.cl').forEach(e => {
    const id = e.dataset.l, l = LINE[id], load = lineLoad(id, tr, F, side), w = R.ctl.winch[id] && WINCHES.find(x => x.id === R.ctl.winch[id]), cap = w ? w.cap : 6;
    const u = e.querySelector('.t u'), k = clamp(load / cap, 0, 1); u.style.width = (k * 100) + '%'; u.style.background = k < 0.5 ? '#35e08a' : k < 0.8 ? '#ffd166' : '#ff5d5d';
    e.querySelector('.t').title = `${load.toFixed(1)} kN`; e.querySelector('.v u').style.width = (100 * (tr[l.key] - l.lo) / (l.hi - l.lo)) + '%';
    e.classList.toggle('slack', load < 0.15);
  });
  drawRopes();
}

// ---------- tutoriel ----------
function ctxNow() {
  const s = R.s, F = s.last || { awa: 0, aws: 0, side: 1 }, wl = windAt(R.wind, s.x, s.y), wv = windVector(wl), from = Math.atan2(-wv.y, -wv.x), twa = wrap(from - s.h) / D2R;
  const kn = s.speed / KN;
  return { s, F: s.last, a: Math.abs(twa), twa, awa: F.awa, aws: F.aws, tws: wl.kn, kn, vmg: kn * Math.cos(twa * D2R), heel: Math.abs(s.phi) / D2R, side: Math.sign(twa) || 1, tr: s.trim, tacks: R.events.tacks, gybes: R.events.gybes, gybeSev: R.events.sev };
}
function refreshLessonCard() {
  const el = $('lessonCard'), les = R && R.lesson; el.classList.toggle('hidden', !les); if (!les) return;
  const sm = R.step; let h = `<h3>${les.n}. ${les.title}</h3><div class="why">${les.intro}</div>`;
  les.steps.forEach((st, i) => { h += `<div class="st ${i < sm ? 'done' : i === sm ? 'cur' : ''}"><i></i><span>${st.t}</span></div>`; });
  if (sm < les.steps.length && les.steps[sm].why) h += `<details open><summary>Pourquoi ?</summary><div class="why">${les.steps[sm].why}</div></details>`;
  if (R.done) { h += `<div class="st done"><i></i><b>Leçon réussie !</b></div>`; if (les.manoeuvre) h += `<details open><summary>Selon le type de bateau</summary><div class="why">${BOAT_TYPES[les.manoeuvre]}</div></details>`; if (cfg.lesson < LESSONS.length - 1) h += `<button id="nextL">Leçon suivante →</button>`; h += `<button id="retryL">Recommencer</button>`; }
  el.innerHTML = h; const n = $('nextL'); if (n) n.onclick = () => { cfg.lesson++; startRun(); }; const r = $('retryL'); if (r) r.onclick = () => startRun();
}
function stepLesson(dt) {
  const les = R.lesson; if (!les || R.done) return; const st = les.steps[R.step], c = ctxNow();
  if (st.check(c)) { R.hold += dt; if (R.hold >= (st.hold || 0)) { R.step++; R.hold = 0; if (R.step >= les.steps.length) { R.done = true; say('Leçon réussie !', 5); } else say('Étape validée ✓', 2); refreshLessonCard(); } } else R.hold = Math.max(0, R.hold - dt * 0.5);
}

// ---------- entrées ----------
const POSNAME = a => a < 35 ? 'zone interdite' : a < 60 ? 'près' : a < 80 ? 'bon plein' : a < 100 ? 'travers' : a < 130 ? 'largue' : a < 160 ? 'grand largue' : 'vent arrière';
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
  if (inMenu) return;
  keys.add(k);
  if (k === 'h') toggleHelp(); else if (k === 'm' || k === 'escape') openMenu();
  else if (k >= '1' && k <= '6') setView(+k - 1);
  else if (k === 'f') { cfg.flow = !cfg.flow; $('flowp').classList.toggle('hidden', !cfg.flow); }
  else if (k === 'p' && R) { R.s.pilot = R.s.pilot ? null : { mode: 'heading', target: R.s.h }; say(R.s.pilot ? 'Pilote automatique : cap tenu (barre pour reprendre la main).' : 'Pilote désactivé.'); }
  else if (k === 'c' && R) R.s.wheel = 0;
  else if (k === 'r' && R) startRun();
  else if (k === ' ' && R) paused = !paused;
  else if ((k === '[' || k === ']' || k === 'tab') && R) { const i = LINES.findIndex(l => l.id === R.ctl.sel), d = (k === '[' || (k === 'tab' && e.shiftKey)) ? -1 : 1; selectLine(LINES[(i + d + LINES.length) % LINES.length].id); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
let drag = null; $('c').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag || inMenu) return; lookYaw -= (e.clientX - drag.x) * 0.005; lookPitch = clamp(lookPitch + (e.clientY - drag.y) * 0.004, -0.8, 0.8); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('wheel', e => { if (inMenu || e.target.closest('#piano,#data,#lessonCard,#flowp')) return; zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.4, 2.5); }, { passive: true });
$('hbtn').onclick = () => toggleHelp();

// ---------- aide, menu ----------
function updateHelp() {
  $('shelp').innerHTML = `<h2 style="margin:0 0 6px">Aide — mode réglage des voiles</h2>
<h3>Commandes</h3><table><tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>barre (← pour aller à gauche) ; <kbd>C</kbd> remet la barre au centre ; <kbd>P</kbd> pilote au cap</td></tr>
<tr><td>clic sur un <b>taquet</b></td><td>sélectionne la manœuvre (le taquet coinceur est ouvert) ; <kbd>[</kbd> <kbd>]</kbd> ou <kbd>Tab</kbd> : manœuvre suivante/précédente</td></tr>
<tr><td>clic sur un <b>winch</b></td><td>passe la manœuvre sélectionnée sur le winch (3 tours) ; second clic : elle en sort</td></tr>
<tr><td><kbd>↑</kbd> / <kbd>↓</kbd></td><td><b>border</b> / <b>choquer</b> la manœuvre sélectionnée. À la main on ne borde pas au-delà de ~1,5 kN ; choquer sous charge sans winch laisse la ligne filer.</td></tr>
<tr><td><kbd>1</kbd>–<kbd>6</kbd></td><td>vues ; glisser la souris : orienter ; molette : zoom</td></tr>
<tr><td><kbd>F</kbd></td><td>écoulement du vent sur les voiles (lignes de courant, penons)</td></tr>
<tr><td><kbd>R</kbd> <kbd>Espace</kbd> <kbd>M</kbd></td><td>recommencer · pause · menu</td></tr></table>
<h3>Lire les instruments</h3>
<p>TWA/TWS : angle et force du vent <b>vrai</b>. AWA/AWS : vent <b>apparent</b> (celui que les voiles « voient »). VMG : vitesse utile vers le vent (au près) ou contre lui. Le graphique garde 20 s : les traits pointillés marquent vos réglages, pour voir leur effet sur la vitesse. Les barres vertes/jaunes/rouges des taquets sont les tensions dans les manœuvres.</p>
<h3>Vocabulaire</h3><p><b>Bordez</b> = tirer ; <b>choquez</b> = relâcher ; <b>lofer</b> = se rapprocher du vent ; <b>abattre</b> = s'en éloigner ; <b>pataras</b> : câble arrière du mât ; <b>hale-bas</b> (vang) : maintient la bôme ; <b>cunningham</b> : tend le guindant ; <b>étarque-point</b> (outhaul) : tend la bordure ; <b>chariot</b> : rail qui déplace le point de tire ; <b>vrillage</b> (twist) : le haut de la voile s'ouvre plus que le bas ; <b>creux</b> (draft) : profondeur de la voile.</p>
<h3>Hypothèses du modèle</h3><p>Croiseur de 50 pieds de 15,5 t, sans moteur ; aérodynamique par tranches avec gradient de vent, vrillage, creux et décrochage ; spinnaker symétrique avec tangon. Les chiffres sont calés pour des ordres de grandeur plausibles, pas pour reproduire un bateau précis. Détails dans JOURNAL.md.</p>`;
}
function toggleHelp() { $('helpov').classList.toggle('hidden'); paused = !$('helpov').classList.contains('hidden') ? true : false; }
$('helpov').onclick = e => { if (e.target === $('helpov')) toggleHelp(); };
function openMenu() { inMenu = true; paused = true; $('smenu').classList.remove('hidden'); $('shud').classList.add('hidden'); refreshMenu(); }
const modes = [{ v: 'tuto', t: 'Tutoriel', d: 'Neuf leçons guidées, une par famille de réglages, dans un océan sans fin avec îles et phare pour repères.' }, { v: 'free', t: 'Navigation libre', d: 'La carte du simulateur de port : sortez de la marina et réglez tout comme vous le souhaitez.' }];
function mk(parent, items, key, render) { const el = $(parent); el.innerHTML = ''; items.forEach((it, i) => { const d = document.createElement('div'); d.className = 'opt'; d.innerHTML = render(it, i); d._v = it.v ?? i; d._k = key; d.onclick = () => { cfg[key] = d._v; refreshMenu(); }; el.appendChild(d); }); }
mk('modes', modes, 'mode', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('lessons', LESSONS, 'lesson', (l, i) => `<i>LEÇON ${l.n} · ${l.fam.toUpperCase()}</i><b>${l.title}</b>`);
mk('tods', Object.entries(TOD).map(([k, t]) => ({ v: k, t: t.n })), 'tod', o => o.t);
function refreshMenu() {
  document.querySelectorAll('#smenu .opt').forEach(d => d.classList.toggle('on', cfg[d._k] === d._v));
  const tuto = cfg.mode === 'tuto'; $('lessonsWrap').classList.toggle('hidden', !tuto); document.querySelector('.sliders').classList.toggle('off', tuto);
  if (tuto) { const c = LESSONS[cfg.lesson].cond; $('sknv').textContent = c.wkn + ' nd'; $('sdirv').textContent = 'plein nord (0°)'; $('sgustv').textContent = 'faibles'; $('swavev').textContent = c.wave < 100 ? c.wave + ' cm' : (c.wave / 100) + ' m'; $('lnote').textContent = '— conditions imposées par la leçon'; }
  else { $('sdirv').textContent = cfg.wdir + '°'; $('sknv').textContent = cfg.wkn + ' nd'; $('sgustv').textContent = cfg.gust + ' %'; $('swavev').textContent = cfg.wave < 100 ? cfg.wave + ' cm' : (cfg.wave / 100).toFixed(2).replace('.', ',') + ' m'; }
}
[['sdir', 'wdir'], ['skn', 'wkn'], ['sgust', 'gust'], ['swave', 'wave']].forEach(([id, k]) => { $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
$('sgo').onclick = () => startRun(); $('sresume').onclick = () => { inMenu = false; paused = false; $('smenu').classList.add('hidden'); $('shud').classList.remove('hidden'); };
refreshMenu();

// ---------- boucle ----------
const clock = new THREE.Clock();
const LIM = { margin: 3 };
function collide(s, layout) {   // carte du port : on ne traverse ni quais, ni digue, ni rochers ; mur doux au large
  for (const o of layout.obstacles) {
    if (o.kind === 'limite') continue;
    const m = 2.2; if (s.x > o.x0 - m && s.x < o.x1 + m && s.y > o.y0 - m && s.y < o.y1 + m) {
      const dl = s.x - (o.x0 - m), dr = o.x1 + m - s.x, dt2 = s.y - (o.y0 - m), db = o.y1 + m - s.y, mn = Math.min(dl, dr, dt2, db);
      if (mn === dl) s.x = o.x0 - m; else if (mn === dr) s.x = o.x1 + m; else if (mn === dt2) s.y = o.y0 - m; else s.y = o.y1 + m;
      if (s.speed > 0.5) { say('Contact avec un obstacle !', 2.5); } s.u *= 0.3; s.v *= 0.3;
    }
  }
  const sea = layout.sea; if (sea) { if (s.x < sea.x0) { s.x = sea.x0; s.u *= 0.5; } if (s.x > sea.x1) { s.x = sea.x1; s.u *= 0.5; } if (s.y > sea.y1) { s.y = sea.y1; s.u *= 0.5; } }
}
function frame() {
  requestAnimationFrame(frame);
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1);
  if (!R || !ENV) { return; }
  const run = !paused && !inMenu; if (run) { T += dt; flowT += dt; R.t += dt; }
  const g = R, s = g.s;
  if (run) {
    const steer = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), hv = (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0);
    if (steer && s.pilot) { s.pilot = null; say('Pilote désactivé.'); }
    g.acc += dt;
    while (g.acc >= DT) {
      updateWind(g.wind, DT); const wv = windVector(windAt(g.wind, s.x, s.y));
      stepSail(s, wv, { steer, center: false }, DT);
      if (g.world.kind === 'port') { collide(s, g.world.layout); stepDyn(g.world.dyn, g.wind, DT); }
      g.acc -= DT;
    }
    if (hv && g.ctl.sel) {
      const before = s.trim[LINE[g.ctl.sel].key], r = actOnLine(g.ctl, s.trim, s.last, s.last ? s.last.side : 1, hv, dt);
      if (r && r.msg && g.msgT <= 0.2) say(r.msg, 4);
      if (!g.heldKey) { g.heldKey = true; graph.mark(g.t, (hv > 0 ? '↑ ' : '↓ ') + LINE[g.ctl.sel].short, LINE[g.ctl.sel].color); }
    } else g.heldKey = false;
    // événements : virements et empannages
    if (s.sideM !== g.prevSide) { if (s.gybe && s.gybe !== g.prevGybe) { g.events.gybes++; g.events.sev = s.gybe.sev; say(s.gybe.sev > 4 ? `Empannage violent ! (choc ${s.gybe.sev.toFixed(1)})` : `Empannage maîtrisé (choc ${s.gybe.sev.toFixed(1)})`, 4); g.prevGybe = s.gybe; } else { g.events.tacks++; say('Virement de bord !', 2.5); } g.prevSide = s.sideM; graph.mark(g.t, s.gybe && s.gybe === g.prevGybe && g.events.gybes && s.gybe.t < 1 ? 'empannage' : 'virement', '#ffffff'); }
    stepLesson(dt);
    if (g.msgT > 0) { g.msgT -= dt; if (g.msgT <= 0) $('smsg').style.opacity = 0; }
  }
  // ----- scène -----
  const f = g.float.update(dt, g.ws, T, s.x, s.y, s.h, s.phi, 0);
  g.boat.position.set(s.x, f.z, s.y); g.boat.rotation.y = -s.h; g.tilt.rotation.set(f.r, 0, f.p);
  const ctx = s.last ? ctxNow() : null;
  g.rig.update(s.trim, s.sideM || 1, s.last ? s.last.side : 1, s.last, T, run ? dt : 0);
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
  // ----- instruments (10 Hz) -----
  g.hudT -= dt; if (g.hudT <= 0 && ctx) {
    g.hudT = 0.1; if (run) graph.push(g.t, ctx.kn, Math.max(0, ctx.vmg), ctx.heel);
    $('dSog').textContent = ctx.kn.toFixed(1); $('dVmg').textContent = ctx.vmg.toFixed(1); $('dTwa').textContent = Math.abs(ctx.twa).toFixed(0) + '°'; $('dTws').textContent = ctx.tws.toFixed(0) + ' nd';
    $('dAwa').textContent = Math.abs(ctx.awa).toFixed(0) + '°'; $('dAws').textContent = (ctx.aws / KN).toFixed(0) + ' nd'; $('dHdg').textContent = String(Math.round(((s.h / D2R + 90) % 360 + 360) % 360)).padStart(3, '0') + '°';
    $('dHelm').textContent = Math.abs(s.helm).toFixed(0) + '° ' + (s.helm > 0.5 ? 'tb' : s.helm < -0.5 ? 'bb' : ''); $('dLee').textContent = Math.abs(s.leeway).toFixed(1) + '°'; $('dPos').textContent = POSNAME(ctx.a);
    $('dHeel').textContent = `gîte ${(Math.abs(s.phi) / D2R).toFixed(0)}° ${s.phi < 0 ? 'bâbord' : 'tribord'}`; updatePiano();
    drawWindRose($('cRose'), ctx.twa, ctx.awa, ctx.tws * KN, ctx.aws, 0); drawHeel($('cHeel'), s.phi / D2R); graph.draw();
  }
  if (cfg.flow && ctx && s.last) { const fn = $('flowNote'); flow.draw({ tr: s.trim, F: s.last, sgM: g.rig ? Math.sign(s.sideM) : 1, sgJ: s.last.side, aws: s.last.aws, awa: s.last.awa }, run ? dt : 0, T);
    if (!fn._t || T - fn._t > 0.4) { fn._t = T; const m = s.last.main.secs[1], j = s.last.jib && s.last.jib.secs[1]; fn.innerHTML = `Incidence GV <b>${m.alpha.toFixed(0)}°</b> ${m.luff ? '· <span style="color:#ffd166">faseye</span>' : m.att < 0.6 ? '· <span style="color:#ff5d5d">décroche</span>' : '· <span style="color:#35e08a">attachée</span>'}` + (j ? ` · génois <b>${j.alpha.toFixed(0)}°</b> ${j.luff ? '<span style="color:#ffd166">faseye</span>' : j.att < 0.6 ? '<span style="color:#ff5d5d">décroche</span>' : '<span style="color:#35e08a">attaché</span>'}` : ''); } }
  ENV.post.render(dt);
}
frame();
