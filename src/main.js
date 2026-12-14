import * as THREE from 'three';
import { BOATS, makeParams, KN } from './physics/boats.js';
import { createState, stepSim } from './physics/sim.js';
import { createWind, updateWind, windAt, windVector } from './physics/wind.js';
import { waveSet, waveHeight } from './physics/wave.js';
import { createDyn, stepDyn } from './physics/dynamics.js';
import { buildLayout, parkingStatus, wrapPi } from './world/layout.js';
import { buildWorld } from './world/scene.js';
import { createSky, TOD } from './render/sky.js';
import { createWater, setWaves, bakeShore } from './render/water.js';
import { FloatMotion } from './render/float.js';
import { createFoam, createSplash } from './render/effects.js';
import { createPost } from './render/post.js';
import { createBoatModel } from './render/boatModel.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id);
const cfg = { boat: 2, prop: 'fixed', rud: 1, wdir: 200, wkn: 12, gust: 35, shift: 10, ex: 'B', tod: 'soir', q: 'haut' };

// ---------- rendu ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
window.__r = renderer; window.__G = () => G; renderer.info.autoReset = false;   // compteurs cumulés sur toutes les passes d'une image
const scene = new THREE.Scene(); window.__s = scene;
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 6000); scene.add(camera);
camera.layers.enable(1);   // calque 1 = objets visibles mais absents des reflets de l'eau (nuages, écume, lignes de vent, étiquettes)
const foam = createFoam(scene), splash = createSplash(scene); foam.mesh.layers.set(1); splash.pts.layers.set(1);
let ENV = null;   // ciel + eau + post-traitement (dépendent de l'heure et de la qualité)
window.__pr = null; const PR = { max: 1, min: 1, cur: 1, acc: 0, n: 0, wait: 3 }; window.__pr = PR;   // résolution adaptative : baisse si l'image ralentit
function adaptRes(rawDt) {
  if (PR.wait > 0) { PR.wait -= rawDt; return; }
  PR.acc += rawDt; PR.n++;
  if (PR.acc < 2) return;
  const fps = PR.n / PR.acc; PR.acc = 0; PR.n = 0;
  if (fps < 45 && PR.cur > PR.min + 1e-3) { PR.cur = Math.max(PR.min, PR.cur - 0.25); renderer.setPixelRatio(PR.cur); resize(); PR.wait = 1.5; }
}

function ensureEnv() {
  if (ENV && ENV.tod === cfg.tod && ENV.q === cfg.q) return false;
  if (ENV) { ENV.sky.dispose(); scene.remove(ENV.water); ENV.water.dispose(); ENV.post.dispose(); }
  PR.max = Math.min(devicePixelRatio, cfg.q === 'eco' ? 1 : 1.5); PR.min = cfg.q === 'eco' ? 0.75 : 1; PR.cur = PR.max; PR.acc = 0; PR.n = 0; PR.wait = 3;
  renderer.setPixelRatio(PR.cur); renderer.setSize(innerWidth, innerHeight);
  const sky = createSky(renderer, scene, cfg.tod, cfg.q), t = sky.t;
  renderer.toneMappingExposure = t.expo;
  const water = createWater(cfg.q, renderer.getDrawingBufferSize(new THREE.Vector2())); scene.add(water);
  const U = water.material.uniforms;
  U.uSunDir.value.copy(sky.dir); U.uSunCol.value.set(t.sun).multiplyScalar(t.sunI * 0.4); U.uFogCol.value.set(t.hor); U.uFogNear.value = 220; U.uFogFar.value = 1700;
  U.uDeep.value.set(t.deep); U.uShallow.value.set(t.shal);
  const post = createPost(renderer, scene, camera, cfg.q); post.setSize(innerWidth, innerHeight);
  ENV = { tod: cfg.tod, q: cfg.q, sky, water, post, light: 0.55 + 0.15 * t.sunI };
  return true;
}
function resize() {
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (!ENV) return;
  ENV.post.setSize(innerWidth, innerHeight);
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2()), k = ENV.water.userData.scale;
  ENV.water.getRenderTarget().setSize(Math.round(sz.x * k), Math.round(sz.y * k));
}
addEventListener('resize', resize);

// ---------- menu ----------
const mk = (parent, items, key, render) => { const el = $(parent); el.innerHTML = ''; items.forEach((it, i) => { const d = document.createElement('div'); d.className = 'opt'; d.innerHTML = render(it, i); d.onclick = () => { cfg[key] = it.v !== undefined ? it.v : i; refreshMenu(); }; d._v = it.v !== undefined ? it.v : i; d._key = key; el.appendChild(d); }); };
function refreshMenu() { document.querySelectorAll('.opt').forEach(d => d.classList.toggle('on', cfg[d._key] === d._v)); $('wdirv').textContent = cfg.wdir + '° ' + ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(cfg.wdir / 45) % 8]; $('wknv').textContent = cfg.wkn + ' nd'; $('wgustv').textContent = cfg.gust + ' %'; $('wshiftv').textContent = '± ' + cfg.shift + '°'; }
mk('boats', BOATS, 'boat', b => `<b>${b.name}</b><span>${b.ft} ft · ${b.loa} m<br>largeur ${b.beam} m · ${b.disp} kg<br>moteur ~${b.hp} ch</span>`);
mk('prop', [{ v: 'fixed', t: 'Fixe', d: 'Pleine efficacité en marche arrière, effet d\'hélice marqué.' }, { v: 'folding', t: 'Repliable', d: 'Marche arrière plus faible ; les pales mettent un instant à s\'ouvrir.' }], 'prop', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('rud', [{ v: 1, t: '1 safran', d: 'Dans le flux de l\'hélice : un coup de gaz fait tourner l\'arrière à l\'arrêt.' }, { v: 2, t: '2 safrans', d: 'De part et d\'autre de l\'hélice : pas de flux, peu d\'effet sans vitesse.' }], 'rud', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('ex', [{ v: 'A', t: 'Allée A — large', d: 'Allée ≈ 2 longueurs de bateau, places avec 1,4 m de jeu total. Pour débuter.' }, { v: 'B', t: 'Allée B — moyenne', d: 'Allée ≈ 1,5 longueur, places avec 1,0 m de jeu.' }, { v: 'C', t: 'Allée C — étroite', d: 'Allée ≈ 1,25 longueur, places avec 0,7 m de jeu. Pour experts.' }, { v: 'Q', t: 'Ponton visiteur', d: 'Accostage le long du ponton, sans place.' }], 'ex', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('tod', Object.entries(TOD).map(([k, t]) => ({ v: k, t: t.n, d: { matin: 'Lumière rasante et fraîche.', midi: 'Soleil haut, ombres courtes.', soir: 'Lumière dorée, ombres longues.', coucher: 'Ciel orangé, lampadaires allumés.' }[k] })), 'tod', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('q', [{ v: 'haut', t: 'Haute', d: 'Reflets nets, halo lumineux, 70 000 brins d\'herbe.' }, { v: 'eco', t: 'Économie', d: 'Pour un ordinateur moins puissant.' }], 'q', o => `<b>${o.t}</b><span>${o.d}</span>`);
[['wdir', 'wdir'], ['wkn_i', 'wkn'], ['wgust', 'gust'], ['wshift', 'shift']].forEach(([id, k]) => { $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
refreshMenu();
$('help').innerHTML = `<b>Commandes</b><br><kbd>Q</kbd>/<kbd>D</kbd> roue bâbord / tribord (reste en place) · <kbd>C</kbd> recentrer<br><kbd>↑</kbd>/<kbd>↓</kbd> manette · <kbd>Espace</kbd> point mort<br><kbd>1</kbd>–<kbd>9</kbd> vues · <kbd>V</kbd> vue suivante · souris : regarder · molette : zoom<br><br><b>Conseils</b><br>• En marche arrière, l'hélice pousse l'arrière vers bâbord (effet de pas).<br>• 1 safran : un coup de gaz bref, barre à fond, fait pivoter à l'arrêt.<br>• Regardez les risées (zones plus sombres) arriver sur l'eau : la rafale suit.`;

// ---------- état de jeu ----------
let G = null, paused = true, viewIdx = 8, lookYaw = 0, lookPitch = 0, zoom = 1, topNorth = true, lookBack = false, showHelp = false, msgT = 0, T = 0;
const keys = new Set();
const sound = new Sound();
const VIEWS = [
  { id: 'helm', n: 'Poste de barre', a: 'helm', pitch: -0.06 }, { id: 'sternS', n: 'Arrière tribord (assis)', a: 'sternS', pitch: -0.04 },
  { id: 'sternP', n: 'Arrière bâbord (assis)', a: 'sternP', pitch: -0.04 }, { id: 'bow', n: 'Étrave', a: 'bow', pitch: -0.12 },
  { id: 'mast', n: 'Haut de mât', a: 'mast', pitch: -0.5 }, { id: 'chase', n: 'Poursuite' }, { id: 'top', n: 'Vue du dessus' }, { id: 'dock', n: 'Spectateur ponton' },
  { id: 'iso', n: 'Maquette 3/4' },
];

function say(t, ok) { const m = $('msg'); m.textContent = t; m.style.opacity = 1; m.style.borderColor = ok ? '#35e08a' : 'rgba(255,255,255,.14)'; msgT = ok ? 99999 : 3; }

function pickTarget(g, ex) {
  if (ex === 'Q') return { ...g.layout.quayTarget, alongside: true };
  const free = g.layout.berths.filter(b => b.fairway === ex && b.free);
  const fit = free.filter(b => b.clear >= g.p.boat.beam + 0.5);
  const pool = fit.length ? fit : free;
  return pool[Math.floor(Math.random() * pool.length)] || g.layout.berths.find(b => b.fairway === ex);
}

function disposeGame(g) {
  g.world.dispose(); scene.remove(g.boat);
  if (g.shore) g.shore.tex.dispose();
}

// Construit tout le monde : marina, bateaux amarrés, bateau du joueur. preview = décor derrière le menu.
function newGame(preview = false) {
  ensureEnv();
  if (G) disposeGame(G);
  const boat = BOATS[cfg.boat], p = makeParams(boat, { prop: cfg.prop, rudders: cfg.rud });
  const layout = buildLayout(1 + Math.floor(Math.random() * 1e6) % 50, boat);
  const g = { p, layout, preview, acc: 0, parkT: 0, parked: false, smooth: { roll: 0 }, emitT: 0, shake: 0, prevU: 0, accel: 0 };
  g.target = pickTarget(g, cfg.ex);
  g.ws = waveSet(cfg.wdir, cfg.wkn); setWaves(ENV.water, g.ws);
  g.shore = bakeShore(layout); const U = ENV.water.material.uniforms; U.uShore.value = g.shore.tex; U.uShoreRect.value.copy(g.shore.rect);
  g.world = buildWorld(scene, layout, { tod: ENV.sky.t, sunDir: ENV.sky.dir, quality: cfg.q, target: g.target });
  g.boat = new THREE.Group(); g.tilt = new THREE.Group(); g.boat.add(g.tilt); scene.add(g.boat);
  g.model = createBoatModel(boat, { hull: 0xf8f8f4, accent: 0xe8573a, dynamic: true, twin: cfg.rud === 2 || boat.loa >= 12, fenders: true }); g.tilt.add(g.model);
  G = g; resetRun(); PR.wait = 2; PR.acc = 0; PR.n = 0;   // l'image de construction est longue : ne pas la compter
  if (!preview) {
    $('tgtName').textContent = cfg.ex === 'Q' ? 'Exercice' : 'Place cible';
    if (cfg.ex !== 'Q') say(`Place ${g.target.label} : ${(g.target.clear - boat.beam).toFixed(1)} m de jeu au total · allée ${g.layout.fairways.find(f => f.id === cfg.ex).fw.toFixed(0)} m`);
  }
}
// Remet le bateau au départ (même place, même port) ; voisins et bouées reprennent leur position.
function resetRun() {
  const g = G, boat = g.p.boat;
  g.wind = createWind({ fromDeg: cfg.wdir, kn: cfg.wkn, gustPct: cfg.gust, shiftDeg: cfg.shift }); updateWind(g.wind, 0.01);
  g.dyn = createDyn(g.layout);
  const sp = cfg.ex === 'Q' ? { x: 78, y: 122, h: Math.PI } : g.layout.spawn(cfg.ex);
  g.s = createState(g.p, sp.x, sp.y, sp.h); g.s.lever = 0;
  g.float = new FloatMotion(boat.loa, boat.beam, { Th: 2.0 + 0.03 * boat.loa, Tr: 2.8 + 0.08 * boat.loa });
  g.moorFloats = g.dyn.boats.map(b => new FloatMotion(b.boat.loa, b.boat.beam, { Th: 2.0 + 0.03 * b.boat.loa, Tr: 2.8 + 0.08 * b.boat.loa + Math.random() * 0.3 }));
  g.parkT = 0; g.parked = false; g.shake = 0; g.st = null;
  isoF.set(g.s.x, 0, g.s.y); chaseYaw = g.s.h;
  setView(viewIdx, true); updateTargetHUD();
}

// ---------- caméras ----------
const camT = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60 };     // pose visée
const trans = { k: 1, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60 }; // transition douce entre vues
const isoF = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q1 = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
let chaseYaw = 0;
function setView(i, instant) {
  viewIdx = ((i % VIEWS.length) + VIEWS.length) % VIEWS.length; const v = VIEWS[viewIdx];
  lookYaw = 0; lookPitch = v.pitch || 0; zoom = 1;
  trans.k = instant ? 1 : 0; trans.pos.copy(camera.position); trans.quat.copy(camera.quaternion); trans.fov = camera.fov;
  $('viewName').textContent = `${viewIdx + 1} · ${v.n}`;
}
function lookFrom(eye, target, up = UP) { camT.pos.copy(eye); M.lookAt(eye, target, up); camT.quat.setFromRotationMatrix(M); }

function cameras(dt) {
  const v = VIEWS[viewIdx], s = G.s, p = G.p;
  if (G.preview) { // orbite lente au-dessus de la marina pendant le menu
    const c = V2.set(G.layout.world.x1 / 2, 0, 85), a = T * 0.025 + 0.4, d = 150;
    lookFrom(V1.set(c.x + Math.sin(a) * d * 0.8, 48, c.z + Math.cos(a) * d), c); camT.fov = 40;
  } else if (v.a) {
    G.tilt.updateWorldMatrix(true, false);
    camT.pos.copy(G.model.userData.anchors[v.a]).applyMatrix4(G.tilt.matrixWorld);
    G.tilt.getWorldQuaternion(camT.quat);
    camT.quat.multiply(Q1.setFromEuler(E.set(lookPitch, -Math.PI / 2 - lookYaw - (lookBack ? Math.PI : 0), 0, 'YXZ')));
    camT.fov = 72 / Math.max(0.6, zoom * 0.9 + 0.1);
  } else if (v.id === 'chase') {
    chaseYaw += wrapPi(s.h - chaseYaw) * Math.min(1, dt * 2);
    const d = (p.L * 1.15 + 6) * zoom, ang = chaseYaw + Math.PI + lookYaw, hgt = (3.5 + d * 0.28) * (1 + Math.max(0, lookPitch) * 1.5);
    lookFrom(V1.set(s.x + Math.cos(ang) * d, hgt, s.y + Math.sin(ang) * d), V2.set(s.x, 1.5, s.y)); camT.fov = 60;
  } else if (v.id === 'top') {
    const hh = 55 * zoom + 8;
    lookFrom(V1.set(s.x, hh, s.y + 0.001), V2.set(s.x, 0, s.y), topNorth ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(Math.cos(s.h), 0, Math.sin(s.h))); camT.fov = 50;
  } else if (v.id === 'dock') {
    const t = G.target; let px, pz;
    if (t.alongside) { px = t.x - 6; pz = 138.8; } else { px = t.tipX - t.dir * 3.5; pz = t.yc + (t.clear / 2 + 0.3); }
    lookFrom(V1.set(px, 2.0, pz), V2.set(s.x, 1, s.y)); camT.fov = THREE.MathUtils.clamp(60 / zoom, 15, 90);
  } else { // vue « maquette » 3/4 : angle fixe sur le monde, téléobjectif, suivi amorti avec anticipation
    const vx = s.u * Math.cos(s.h) - s.v * Math.sin(s.h), vy = s.u * Math.sin(s.h) + s.v * Math.cos(s.h);
    isoF.lerp(V2.set(s.x + vx * 1.5, 0.8, s.y + vy * 1.5), 1 - Math.exp(-dt * 2.5));
    const az = 0.45 + lookYaw, el = THREE.MathUtils.clamp(0.6 - lookPitch * 0.6, 0.12, 1.45), d = (p.L * 2.4 + 18) * zoom;
    lookFrom(V1.set(isoF.x + Math.sin(az) * Math.cos(el) * d, isoF.y + Math.sin(el) * d, isoF.z + Math.cos(az) * Math.cos(el) * d), isoF); camT.fov = 30;
  }
  // transition + secousse
  trans.k = Math.min(1, trans.k + dt / 0.7); const e = trans.k < 1 ? trans.k * trans.k * (3 - 2 * trans.k) : 1;
  camera.position.lerpVectors(trans.pos, camT.pos, e); camera.quaternion.slerpQuaternions(trans.quat, camT.quat, e);
  const fov = trans.fov + (camT.fov - trans.fov) * e; if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (G.shake > 0.002) { const k = G.shake * (v.a ? 0.06 : 0.25); camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; camera.position.z += (Math.random() - 0.5) * k; }
  G.shake *= Math.exp(-dt * 6);
}

// ---------- entrées ----------
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', ' ', 'tab'].includes(k)) e.preventDefault();
  if (e.repeat) { keys.add(k); return; }
  keys.add(k);
  if (k === 'escape') { toggleMenu(); return; }
  if (paused || !G || G.preview) return;
  const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (dg) setView(+dg[1] - 1);
  else if (k === 'v') setView(viewIdx + 1);
  else if (k === 't') topNorth = !topNorth;
  else if (k === 'r') { resetRun(); say('Nouvelle tentative — même place'); }
  else if (k === 'n' && cfg.ex !== 'Q') { G.target = pickTarget(G, cfg.ex); G.world.setTarget(G.target); updateTargetHUD(); G.parked = false; $('msg').style.opacity = 0; }
  else if (k === 'm') sound.toggle();
  else if (k === 'h') { showHelp = !showHelp; $('help').classList.toggle('hidden', !showHelp); }
  else if (k === 'b') lookBack = !lookBack;
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
let drag = false;
$('c').addEventListener('pointerdown', e => { drag = true; $('c').setPointerCapture(e.pointerId); });
addEventListener('pointerup', () => drag = false);
addEventListener('pointermove', e => { if (!drag || paused) return; lookYaw -= e.movementX * 0.005; lookPitch = Math.max(-1.2, Math.min(1.2, lookPitch - e.movementY * 0.005)); });
addEventListener('wheel', e => { zoom = Math.max(0.3, Math.min(4, zoom * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: true });
function toggleMenu() {
  if (!G || G.preview) return;
  paused = !paused; $('menu').classList.toggle('hidden', !paused); $('hud').classList.toggle('hidden', paused); $('resume').classList.toggle('hidden', !G);
  if (paused) sound.suspend(); else sound.resume();
}
$('start').onclick = () => { sound.init(); newGame(); paused = false; $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); $('resume').classList.remove('hidden'); sound.resume(); };
$('resume').onclick = () => { if (!G || G.preview) return; paused = false; $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); sound.resume(); };

// ---------- HUD ----------
const COMP = a => ((a % 360) + 360) % 360;
function updateTargetHUD() {
  if (!G || G.preview) return;
  const st = parkingStatus(G.s, G.p, G.target);
  $('tgtLabel').textContent = G.target.label || G.target.id;
  if (!st) return;
  $('tgtInfo').innerHTML = `distance ${st.dist.toFixed(0)} m · écart d'axe ${st.angDeg.toFixed(0)}°` + (st.lat !== undefined ? `<br>décalage latéral ${Math.abs(st.lat) < 10 ? (st.lat * 100).toFixed(0) + ' cm' : Math.abs(st.lat).toFixed(0) + ' m'}` : `<br>écart au ponton ${(st.off * 100).toFixed(0)} cm`) + (G.s.hits ? `<br>chocs : ${G.s.hits}` : '');
  G.st = st;
}
function hud(wl) {
  const s = G.s;
  const vx = s.u * Math.cos(s.h) - s.v * Math.sin(s.h), vy = s.u * Math.sin(s.h) + s.v * Math.cos(s.h);
  const sog = Math.hypot(vx, vy) / KN, hc = COMP(Math.atan2(Math.cos(s.h), -Math.sin(s.h)) * 180 / Math.PI);
  $('spd').textContent = (s.u < -0.02 ? '-' : '') + sog.toFixed(1); $('hdg').textContent = String(Math.round(hc)).padStart(3, '0');
  $('rot').textContent = `giration ${(s.r * 57.3).toFixed(1)}°/s`; $('drift').textContent = `dérive ${(s.v / KN).toFixed(1)} nd`;
  $('wkn').textContent = wl.kn.toFixed(0); $('wsub').textContent = `vent vrai ${String(Math.round(COMP(wl.fromDeg))).padStart(3, '0')}°`;
  const wv = windVector(wl), c = Math.cos(s.h), sn = Math.sin(s.h);
  const rx = wv.x * c + wv.y * sn - s.u, ry = -wv.x * sn + wv.y * c - s.v;
  const appKn = Math.hypot(rx, ry) / KN, appAng = Math.atan2(-ry, -rx) * 180 / Math.PI;
  $('wapps').textContent = `app. ${appKn.toFixed(0)} nd · ${Math.round(appAng)}°`;
  $('gust').textContent = wl.gust > 0.45 ? `▲ rafale` : wl.lull > 0.45 ? `▼ molle` : '';
  $('gust').style.color = wl.gust > 0.45 ? '#ffd166' : '#9fd3ff';
  $('wrose').setAttribute('transform', `rotate(${COMP(wl.fromDeg - hc)})`); $('wapp').setAttribute('transform', `rotate(${appAng})`);
  $('wheel').setAttribute('transform', `rotate(${s.wheel})`); $('wdeg').textContent = Math.round(s.wheel) + '°'; $('rdeg').textContent = (s.rudder * 57.3).toFixed(0) + '°';
  $('lever').querySelector('i').style.top = (41 - s.lever * 41) + 'px';
  $('gear').textContent = s.shiftT > 0 ? '…' : s.gear > 0 ? 'AV' : s.gear < 0 ? 'AR' : 'N';
  $('rpm').textContent = Math.round(800 + 2200 * s.n * (s.gear ? 1 : 0.35)) + ' tr/min'; $('thr').textContent = s.gear && Math.abs(s.T) > 1 ? 'poussée ' + (Math.abs(s.T) / 1000).toFixed(1) + ' kN' : '';
}

// ---------- boucle ----------
const clock = new THREE.Clock(); const DT = 1 / 120;
function frame() {
  requestAnimationFrame(frame);
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1); T += dt;
  if (!document.hidden) adaptRes(Math.min(raw, 0.5));
  const g = G;
  const run = !paused && !g.preview;
  if (run || g.preview) {
    const inp = run ? { steer: (keys.has('d') ? 1 : 0) - (keys.has('q') ? 1 : 0), thr: (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0), center: keys.has('c'), neutral: keys.has(' ') } : null;
    g.acc += dt;
    while (g.acc >= DT) {
      updateWind(g.wind, DT);
      if (run) stepSim(g.s, g.p, inp, windVector(windAt(g.wind, g.s.x, g.s.y)), g.layout.obstacles, DT, g.dyn);
      stepDyn(g.dyn, g.wind, DT);
      g.acc -= DT;
    }
  }
  if (run) {
    for (const ev of g.s.events.splice(0)) impact(ev);
    const st = g.st, sp = Math.hypot(g.s.u, g.s.v);
    if (st && st.inside && sp < 0.15 && Math.abs(g.s.r) < 0.02) g.parkT += dt; else g.parkT = 0;
    if (g.parkT > 2.5 && !g.parked) { g.parked = true; const lat = st.lat !== undefined ? `décalage ${(Math.abs(st.lat) * 100).toFixed(0)} cm` : `à ${(Math.abs(st.off) * 100).toFixed(0)} cm du ponton`; say(`⚓ Bien amarré ! ${lat}, angle ${st.angDeg.toFixed(0)}°, ${g.s.hits} choc(s). [R] recommencer · [N] autre place`, true); }
    if (msgT < 90000) { msgT -= dt; if (msgT < 0) $('msg').style.opacity = 0; }
    updateTargetHUD(); hud(windAt(g.wind, g.s.x, g.s.y));
    sound.update(g.s, g.wind, dt);
  }
  syncScene(dt, run);
  renderer.info.reset(); ENV.post.render(dt);
}

function impact(ev) {
  const g = G, s = g.s, v = ev.speed;
  sound.thud(ev.kind === 'bateau' ? v * 0.6 : v); if (v > 0.25) sound.splash(v);
  if (v > 0.2) say(v > 1 ? '💥 Choc violent !' : v > 0.5 ? 'Choc ' + (v / KN).toFixed(1) + ' nd' : ev.kind === 'bateau' ? 'Contact sur les défenses' : 'Contact léger');
  splash.burst(T, ev.x, 0.15, ev.y, Math.round(6 + 40 * Math.min(1, v)), 0.6 + 1.6 * v);
  foam.emit(T, ev.x, ev.y, 0, 0, 0.8, 2.5, 3, Math.min(0.8, 0.3 + v));
  const c = Math.cos(s.h), sn = Math.sin(s.h), dx = ev.x - s.x, dy = ev.y - s.y, lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
  g.float.kick(-Math.sign(ly) * v * 0.06, -Math.sign(lx) * v * 0.03, v * 0.05);
  g.shake = Math.min(1.5, g.shake + v);
}

function syncScene(dt, run) {
  const g = G, s = g.s, p = g.p, w = g.wind, L = p.L, B = p.boat.beam;
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  // flottaison du joueur : clapot + gîte au vent / en giration + cabrage à l'accélération
  g.accel += ((s.u - g.prevU) / Math.max(dt, 1e-3) - g.accel) * Math.min(1, dt * 4); g.prevU = s.u;
  const heel = THREE.MathUtils.clamp(s.windFy / (p.m * 9.81 * 0.55) - 0.55 * s.u * s.r / 9.81, -0.3, 0.3);
  const pitchExt = THREE.MathUtils.clamp(g.accel * 0.015, -0.035, 0.035) + 0.003 * s.u;
  const f = g.float.update(dt, g.ws, T, s.x, s.y, s.h, heel, pitchExt);
  g.boat.position.set(s.x, f.z, s.y); g.boat.rotation.y = -s.h; g.tilt.rotation.set(f.r, 0, f.p);
  for (const wh of g.model.userData.wheels) wh.rotation.x = s.wheel * Math.PI / 180;
  if (g.model.userData.lever) g.model.userData.lever.rotation.z = -s.lever * 0.9;
  // bateaux amarrés
  g.dyn.boats.forEach((b, i) => g.moorFloats[i].update(dt, g.ws, T, b.x, b.y, b.h, THREE.MathUtils.clamp((b.windFy || 0) / (b.p.m * 9.81 * 0.55), -0.25, 0.25), 0));
  // eau
  const U = ENV.water.material.uniforms, th = w.cfg.fromDeg * Math.PI / 180, sp = Math.hypot(s.u, s.v);
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100;
  U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = 1;
  U.uBoat.value.set(s.x, s.y, c, sn); U.uBoatDim.value.set(L / 2, B / 2, sp);
  // écume : vague d'étrave, sillage, remous de l'hélice (vers l'avant en marche arrière)
  g.emitT -= dt;
  if (run && g.emitT <= 0) {
    g.emitT = 0.045;
    const vx = s.u * c - s.v * sn, vy = s.u * sn + s.v * c;
    if (sp > 0.25) {
      const a = Math.min(0.55, sp * 0.22);
      for (const sg of [-1, 1]) { const bx = s.x + c * L * 0.42 - sn * sg * B * 0.18, by = s.y + sn * L * 0.42 + c * sg * B * 0.18;
        foam.emit(T, bx, by, -sn * sg * sp * 0.35 + vx * 0.2, c * sg * sp * 0.35 + vy * 0.2, 0.5 + sp * 0.25, 2.2, 3.5 + sp, a); }
      foam.emit(T, s.x - c * L * 0.5 + (Math.random() - 0.5) * B * 0.4, s.y - sn * L * 0.5 + (Math.random() - 0.5) * B * 0.4, vx * 0.15, vy * 0.15, 0.8, 2.6, 6, a * 0.7);
    }
    if (Math.abs(s.T) > 250) {
      const k = Math.min(1, Math.abs(s.T) / (p.T0 || 4000)), dir = s.T > 0 ? -1 : 1, px = s.x - c * L * 0.33, py = s.y - sn * L * 0.33;
      foam.emit(T, px + (Math.random() - 0.5) * 0.5, py + (Math.random() - 0.5) * 0.5, c * dir * (1 + 3 * k), sn * dir * (1 + 3 * k), 0.4 + 0.3 * k, 3, 2.2, 0.25 + 0.4 * k);
    }
  }
  foam.update(T, ENV.light); splash.update(T, innerHeight * renderer.getPixelRatio() * 0.9, ENV.light);
  // décor : vent local, amarres, bouées
  const focus = V2.set(s.x, 0, s.y);
  g.world.update({ t: T, wind: w, dyn: g.dyn, moorFloats: g.moorFloats, buoyBob: (x, y) => waveHeight(g.ws, x, y, T), focus, light: ENV.light, cam: camera.position });
  cameras(dt);
  const fc = g.preview ? new THREE.Vector3(g.layout.world.x1 / 2, 0, 85) : VIEWS[viewIdx].id === 'iso' ? isoF : focus;
  ENV.sky.update(camera.position, fc, U.uWindT.value, w.kn * KN, T);
}

newGame(true);
frame();
