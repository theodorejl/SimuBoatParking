// Kiteboat SP80 — page de jeu. Commandes et interface reprises du mode EXPERT d'Aether Swiss Kite (dépôt 5-Code de
// l'utilisateur) : Espace sort ou rentre le kite, ← → le dirigent, ↓ borde et ↑ choque, Q / D (A / D) tiennent la barre,
// F fenêtre de vol, V vue, T trace, P pause ; gréement (surface, lignes) verrouillé kite sorti ; cadrage caméra « bateau dans
// le bas de l'écran, aile en haut ». Couloir de mesure de 500 m.
import * as THREE from 'three';
import './kite.css';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { waveSet, waveHeight } from '../physics/wave.js';
import { SP80, createKiteboat, stepKiteboat, wrap, KN } from '../physics/kiteboat.js';
import { toggleDeploy, setRig, norm180, windFactor, DEG } from '../physics/kite.js';
import { TOD } from '../render/sky.js';
import { setWaves } from '../render/water.js';
import { FloatMotion } from '../render/float.js';
import { createSP80Model, anchorLocal, createKite, createWindow, lineVis, tensionColor } from '../render/sp80.js';
import { buildCoast } from './env.js';
import { createStage } from './stage.js';

const $ = id => document.getElementById(id), DT = 1 / 120;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, damp = (k, dt) => 1 - Math.exp(-k * dt);
const fr = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',');
const AREAS = [20, 35, 50], LINES = [25, 100, 200];
const GATE = { len: 500, half: 130 }, REF = { sp80: 48.6, peak: 58.2, record: 65.45 }, START_X = -450;
const cfg = { pilot: 'manual', tod: 'midi', wkn: 28, twa: 120, wave: 25, gust: 15 };
const RIG = (() => { try { const r = JSON.parse(localStorage.getItem('sp80.rig') || '{}'); return { area: AREAS.includes(r.area) ? r.area : 35, line: LINES.includes(r.line) ? r.line : 100 }; } catch { return { area: 35, line: 100 }; } })();
const PILOTS = [
  { v: 'manual', n: 'Manuel', d: 'Mode expert d’Aether Swiss Kite : ← → dirigent l’aile, ↓ borde, ↑ choque. Vous barrez avec Q et D.' },
  { v: 'assist', n: 'Kite assisté', d: 'L’aile vole et se règle seule (un pilote automatique envoie les mêmes commandes que vous). Vous barrez.' },
];
const VIEWS = ['Poursuite', 'Poste de pilotage', 'Vue du dessus'];
const CAM_D = 20, CAM_H = 6;

const stage = createStage($('c'), { far: 16000, fogNear: 900, fogFar: 9000 }), { scene, camera, foam } = stage;
let ENV = null, R = null, T = 0, paused = true, inMenu = true, viewIdx = 0, lookYaw = 0, lookPitch = 0, zoom = 1, showWin = true, showTrail = true;
const keys = new Set();

// ---------- messages ----------
const TOASTS = new Map();
function toast(text, kind = '', key = null, dur = 3) {
  const box = $('toasts'); let el = key && TOASTS.get(key);
  if (!el) { el = document.createElement('div'); box.appendChild(el); if (key) TOASTS.set(key, el); }
  el.className = 'toast ' + kind; el.innerHTML = text; el.style.opacity = 1; clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = 0; setTimeout(() => { el.remove(); if (key && TOASTS.get(key) === el) TOASTS.delete(key); }, 400); }, dur * 1000);
  while (box.children.length > 2) { const f = box.firstChild; for (const [kk, v] of TOASTS) if (v === f) TOASTS.delete(kk); f.remove(); }
}

// ---------- monde ----------
function buildGates() {
  const g = new THREE.Group();
  const mk = (x, y, col) => {
    const b = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 3.2, 14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })); m.position.y = 1.1; b.add(m);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 12, 6), new THREE.MeshStandardMaterial({ color: 0xf3f4f1 })); pole.position.y = 7; b.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide })); fl.position.set(2, 11.5, 0); b.add(fl);
    b.position.set(x, 0, y); b.userData.buoy = true; g.add(b);
  };
  for (const sg of [-1, 1]) { mk(0, sg * GATE.half, 0x3fb68f); mk(GATE.len, sg * GATE.half, 0xe0353b); }
  for (const x of [0, GATE.len]) for (let y = -GATE.half + 26; y < GATE.half; y += 26) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshStandardMaterial({ color: x ? 0xe0353b : 0x3fb68f, roughness: 0.4 }));
    b.position.set(x, 0.3, y); b.userData.ball = true; g.add(b);
  }
  scene.add(g); return g;
}
function disposeRun() {
  if (!R) return;
  scene.remove(R.boat, R.gates, R.kite3d.grp, R.win3d.grp); R.kite3d.dispose(); R.win3d.dispose(); R.world.dispose();
  [R.boat, R.gates].forEach(o => o.traverse(x => { x.geometry && x.geometry.dispose(); }));
}
function startRun() {
  disposeRun(); ENV = stage.ensureEnv(cfg.tod); stage.resize();
  const fromDeg = 90 + cfg.twa;                                        // couloir vers l'est ; le vent vient de « twa » degrés, côté tribord
  const g = { world: buildCoast(scene), acc: 0, hudT: 0, t: 0, emitT: 0, trailT: 0, run: null, runs: [], best: 0, last: null, rudder: 0, mouseHelm: false,
    armYaw: 0, popT: 0, kiteW: new THREE.Vector3(), anchorW: new THREE.Vector3(), resultT: 0 };
  g.wind = createWind({ fromDeg, kn: cfg.wkn, gustPct: cfg.gust, shiftDeg: 3 }); updateWind(g.wind, 0.01);
  g.ws = waveSet(fromDeg, cfg.wkn, cfg.wave); setWaves(ENV.water, g.ws);
  g.model = createSP80Model(); g.boat = new THREE.Group(); g.boat.add(g.model); g.tilt = g.model.userData.tilt; scene.add(g.boat);
  g.s = createKiteboat(START_X, 0, 0, RIG.area, RIG.line); g.s.pilot = cfg.pilot === 'assist' ? 'beginner' : 'manual';
  g.kite3d = createKite(RIG.area); scene.add(g.kite3d.grp);
  g.win3d = createWindow(SP80.win); scene.add(g.win3d.grp); g.win3d.grp.traverse(o => o.layers.set(1));   // calque 1 : vu, mais pas reflété par l'eau
  g.float = new FloatMotion(SP80.L, SP80.B, { Th: 1.3, Tr: 1.5, Tp: 1.4, zeta: 0.6 });
  g.gates = buildGates();
  R = g; T = 0; viewIdx = 0; lookYaw = lookPitch = 0; zoom = 1; Object.assign(FR, { wt: 0, off: 0, extra: 0, yaw: 0, elK: 0, init: false });
  $('hud').hidden = false; $('pmenu').hidden = true; $('sresume').hidden = false;
  paused = false; inMenu = false; buildRigUi(); updateTools(); updateHelp();
  toast(cfg.pilot === 'assist' ? 'Kite assisté : lancez-le avec Espace, puis barrez avec Q et D.' : 'Flèches pour le kite, Q et D pour la barre : faites des 8 dans la zone de puissance.', '', 'start', 6);
}

// ---------- caméra : cadrage repris de computeCamera (5-Code) ----------
const FR = { wt: 0, off: 0, extra: 0, yaw: 0, elK: 0, init: false }, CP = new THREE.Vector3(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E1 = new THREE.Euler();
const angLerp = (a, b, t) => a + wrap(b - a) * t;
// demi-champ vertical (en tangente) qui place le bateau à la fraction fB de la hauteur (depuis le haut) et l'aile à fK
function solveFrame(dEl, fB, fK) {
  const g = t => Math.atan((1 - 2 * fK) * t) + Math.atan((2 * fB - 1) * t), lo = Math.tan(22 * DEG), hi = Math.tan(45 * DEG);
  if (dEl <= g(lo)) return lo; if (dEl >= g(hi)) return hi;
  let a = lo, b = hi; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (g(m) < dEl) a = m; else b = m; } return (a + b) / 2;
}
function setFov(f) { if (Math.abs(f - camera.fov) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); } }
function cameras(dt) {
  const s = R.s, k = s.kite, Lv = lineVis(k.L);
  if (viewIdx === 1) {                                                   // poste de pilotage : regard vers l'avant, un peu vers l'aile
    R.tilt.updateWorldMatrix(true, false); camera.position.copy(R.model.userData.anchors.helm).applyMatrix4(R.tilt.matrixWorld);
    R.tilt.getWorldQuaternion(Q1); camera.quaternion.copy(Q1);
    const off = k.dep > 0.2 ? clamp(norm180(k.azRel) * 0.4, -40, 40) * DEG : 0;
    camera.quaternion.multiply(Q2.setFromEuler(E1.set(0.1 + lookPitch, -Math.PI / 2 - off - lookYaw, 0, 'YXZ')));
    setFov(76 / zoom); return;
  }
  if (viewIdx === 2) { camera.up.set(0, 1, 0); camera.position.set(s.x, 140 * zoom + 30, s.y + 0.01); camera.lookAt(s.x, 0, s.y); setFov(55); return; }
  const follow = k.dep > 0.15 && k.state !== 'crashed' ? 1 : 0;
  FR.wt = lerp(FR.wt, follow, damp(1.4, dt));
  FR.off = lerp(FR.off, follow * clamp(norm180(k.azRel) * 0.45, -38, 38), damp(1.1, dt));
  FR.extra = lerp(FR.extra, follow * Lv * 0.75, damp(1.3, dt));
  if (!FR.init) { FR.yaw = s.h; FR.init = true; }
  FR.yaw = angLerp(FR.yaw, s.h + FR.off * DEG, damp(2.2, dt));
  const yaw = FR.yaw + lookYaw, D = (CAM_D + FR.extra) * zoom, cz = (CAM_H + FR.extra * 0.22) * Math.sqrt(zoom) + lookPitch * 12;
  CP.set(s.x - Math.cos(yaw) * D, Math.max(2.5, cz), s.y - Math.sin(yaw) * D);
  if (camera.position.distanceTo(CP) > 200) camera.position.copy(CP);
  camera.position.x = lerp(camera.position.x, CP.x, damp(7, dt)); camera.position.z = lerp(camera.position.z, CP.z, damp(7, dt)); camera.position.y = lerp(camera.position.y, CP.y, damp(4, dt));
  const cam = camera.position, ahead = 14 * FR.wt, tx = s.x + Math.cos(s.h) * ahead, tz = s.y + Math.sin(s.h) * ahead, ty = 1.5;   // kite rangé : on vise le bateau lui-même
  const elB = Math.atan2(ty - cam.y, Math.hypot(tx - cam.x, tz - cam.z));
  const KW = R.kiteW, elK = Math.atan2(KW.y - cam.y, Math.hypot(KW.x - cam.x, KW.z - cam.z));
  FR.elK = lerp(FR.elK, elK, damp(elK > FR.elK ? 12 : 2, dt));        // s'ouvre vite quand l'aile monte, se referme doucement
  // en largeur : l'aile reste dans les 58 % centraux de l'image, hors des panneaux des coins, quel que soit son azimut
  const kAz = Math.abs(wrap(Math.atan2(KW.z - cam.z, KW.x - cam.x) - yaw)), tW = Math.tan(Math.min(80 * DEG, kAz + 4 * DEG)) / (0.58 * camera.aspect);
  FR.tW = lerp(FR.tW || tW, tW, damp(tW > (FR.tW || 0) ? 12 : 2, dt));
  const fB = 0.6 + 0.04 * FR.wt, tFree = Math.tan(27 * DEG), tFit = Math.min(Math.tan(45 * DEG), Math.max(solveFrame(Math.max(0, FR.elK - elB), fB, 0.12), FR.tW));
  const t = lerp(tFree, tFit, FR.wt), pitch = elB + Math.atan((2 * fB - 1) * t);
  V1.set(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)).add(cam);
  camera.up.set(0, 1, 0); camera.lookAt(V1);
  setFov(2 * Math.atan(t) / DEG);
}

// ---------- mesure : couloir de 500 m, entrée par une ligne, sortie par l'autre ----------
function gates(g, px) {
  const s = g.s, within = Math.abs(s.y) <= GATE.half;
  for (const gx of [0, GATE.len]) {
    if ((px - gx) * (s.x - gx) >= 0) continue;
    const dir = Math.sign(s.x - px), entering = (gx === 0 && dir > 0) || (gx === GATE.len && dir < 0);
    if (g.run && gx !== g.run.from && dir === g.run.dir) {
      const t = g.t - g.run.t0, avg = GATE.len / t / KN;
      if (within && !g.run.invalid) { g.last = { avg, t, peak: g.run.peak }; g.runs.push(g.last); g.best = Math.max(g.best, avg); showResult(g.last); }
      else toast('Mesure annulée : vous êtes sorti du couloir.', 'bad', 'gate', 3);
      g.run = null;
    } else if (entering) {
      if (within) { g.run = { t0: g.t, from: gx, dir, peak: 0, invalid: false }; toast('Chrono lancé', '', 'gate', 1.6); }
      else { g.run = null; toast('Ligne manquée : passez entre les bouées.', 'bad', 'gate', 2.5); }
    } else g.run = null;
  }
  if (g.run) { g.run.peak = Math.max(g.run.peak, s.speed / KN); if (!within) g.run.invalid = true; }
}
function showResult(r) {
  const vs = r.avg >= REF.record ? 'Nouveau record du monde à la voile !' : r.avg >= REF.sp80 ? 'Mieux que le SP80 en 2025 (48,6 nd).' : `À ${fr(REF.sp80 - r.avg)} nd du SP80 (48,6 nd en 2025).`;
  R.resHtml = `<div class="res"><div class="t">${fr(r.avg)} nd</div><p>500 m en ${fr(r.t)} s, pointe à ${fr(r.peak)} nd. ${vs}</p><p>Virez et repassez dans l'autre sens, ou <kbd>R</kbd> pour revenir au départ.</p></div>`;
  R.resultT = 10; toast(`500 m : ${fr(r.avg)} nd de moyenne`, 'good', 'gate', 4);
}

// ---------- boucle ----------
const clock = new THREE.Clock(), AL = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1); if (!R || !ENV) return;
  const run = !paused && !inMenu, g = R, s = g.s, k = s.kite;
  if (run) {
    T += dt; g.t += dt; g.acc += dt;
    const left = keys.has('q') || keys.has('a'), right = keys.has('d');
    while (g.acc >= DT) {
      // barre (5-Code) : elle se déplace tant qu'on appuie, et revient d'elle-même au centre quand on lâche
      if (left || right) { g.mouseHelm = false; g.rudder = clamp(g.rudder + ((right ? 1 : 0) - (left ? 1 : 0)) * 3.2 * DT, -1, 1); }
      else if (!g.mouseHelm) g.rudder -= g.rudder * damp(3.5, DT);
      const steer = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), trimDir = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
      updateWind(g.wind, DT); const px = s.x;
      stepKiteboat(s, windVector(windAt(g.wind, s.x, s.y)), { rud: g.rudder, steer, trimDir }, DT);
      gates(g, px); g.acc -= DT;
      for (const e of s.events) {
        if (e === 'line_break') toast('💥 Surcharge : la ligne a cassé', 'bad', 'ev', 3.5);
        else if (e === 'kite_water') toast('🌊 Le kite a touché l’eau', 'bad', 'ev', 3.5);
        else if (e === 'loft') toast('Le kite a soulevé le bateau : la sécurité a largué l’aile', 'bad', 'ev', 4);
      }
    }
    g.trailT -= dt;
    if (g.trailT <= 0) { g.trailT = 1 / 30; if (k.state === 'flying') { k.trail.push([k.az, k.el]); if (k.trail.length > 140) k.trail.shift(); } }
    if (g.resultT > 0) g.resultT -= dt;
  }
  // attitude : la coque posée suit la houle ; au planing elle s'en affranchit en partie et se soulève un peu
  const f = g.float.update(dt, g.ws, T, s.x, s.y, s.h, 0, 0), pl = s.plane;
  g.boat.position.set(s.x, f.z * (1 - 0.6 * pl) + s.rise, s.y); g.boat.rotation.y = -s.h;
  g.tilt.rotation.set(f.r * (1 - 0.7 * pl) + s.heel, 0, f.p * (1 - 0.6 * pl) + s.pitch);
  const u = g.model.userData;
  u.rud.rotation.y = -s.rud * 2.2;
  u.fin.rotation.x = lerp(u.fin.rotation.x, -Math.sign(k.lat || 0) * 15 * DEG * clamp(Math.abs(k.lat) / 3, 0, 1), damp(3, dt));
  // bras du module de puissance : il pivote vers l'aile ; les lignes partent de son extrémité
  const armT = k.dep > 0.05 ? clamp(norm180(k.azRel), -150, 150) * DEG : 0;
  g.armYaw = angLerp(g.armYaw, armT, damp(4, dt));
  anchorLocal(g.model, g.armYaw, AL); g.tilt.updateWorldMatrix(true, false); g.anchorW.copy(AL).applyMatrix4(g.tilt.matrixWorld);
  const bearing = s.h + k.down * DEG, Lv = lineVis(k.L);
  const P = g.kite3d.update(k, g.anchorW, bearing, Lv, showTrail);
  if (P) g.kiteW.copy(P); else g.kiteW.set(s.x + Math.cos(bearing) * 4, 12, s.y + Math.sin(bearing) * 4);
  g.win3d.update(g.anchorW, bearing, Lv); g.win3d.grp.visible = showWin && (k.deployed || k.dep > 0.05);
  // caméra dans le secteur de la fenêtre (à grande vitesse, le vent apparent passe sur l'avant et la fenêtre tourne vers l'arrière) :
  // la coque teintée se mettrait entre l'œil et le bateau, on l'efface presque
  const ca = Math.abs(norm180((Math.atan2(camera.position.z - g.anchorW.z, camera.position.x - g.anchorW.x) - bearing) / DEG));
  g.win3d.setFade(0.15 + 0.85 * clamp((ca - SP80.win + 5) / 30, 0, 1));
  for (const o of g.gates.children) {
    const h = waveHeight(g.ws, o.position.x, o.position.z, T) * 0.6;
    if (o.userData.ball) o.position.y = 0.3 + h; else if (o.userData.buoy) o.position.y = h;
  }
  // embruns : flotteurs, coque, dérive ; plus hauts et plus longs avec la vitesse
  g.emitT -= dt;
  if (run && g.emitT <= 0 && s.speed > 1) {
    g.emitT = 0.035; const c = Math.cos(s.h), sn = Math.sin(s.h), se = Math.min(s.speed, 40), wet = 1 - 0.5 * pl;
    for (const sg of [-1, 1]) foam.emit(T, s.x - c * 1.2 - sn * sg * 3.55, s.y - sn * 1.2 + c * sg * 3.55, c * s.u * 0.1, sn * s.u * 0.1, 0.7, 1.2, 2.5 + se * 0.18, Math.min(0.55, 0.12 + se * 0.015));
    foam.emit(T, s.x - c * 3.5, s.y - sn * 3.5, c * s.u * 0.1, sn * s.u * 0.1, 0.9, 1.4, 3 + se * 0.2, 0.35 * wet);
    foam.emit(T, s.x + c * 0.4, s.y + sn * 0.4, c * s.u * 0.08, sn * s.u * 0.08, 0.5, 1.6, 2 + se * 0.15, Math.min(0.5, 0.1 + se * 0.012));
  }
  foam.update(T, ENV.light); cameras(dt);
  const U = ENV.water.material.uniforms, w = g.wind, th = w.cfg.fromDeg * DEG;
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100; U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = 1;
  U.uBoat.value.set(s.x, s.y, Math.cos(s.h), Math.sin(s.h)); U.uBoatDim.value.set(0.01, 0.01, 0); U.uTwin.value = 0;
  ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  ENV.sky.update(camera.position, V2.set(s.x, 0, s.y), U.uWindT.value, w.kn * KN, T);
  if (!inMenu) { updateLive(dt); g.hudT -= dt; if (g.hudT <= 0) { g.hudT = 0.1; updateHud(); } }
  ENV.post.render(dt);
}
frame();

// ---------- interface ----------
function zoneOf(k) {
  if (k.state === 'crashed') return ['à l’eau', '#c8456a'];
  if (k.state !== 'flying') return ['–', ''];
  const W = k.win || 88;
  if (k.el > 62) return ['zénith', '#3a7fc4'];
  if (Math.abs(k.az) > W - 12) return ['bord', '#2f8f72'];
  if (windFactor(k.el, k.az) > 0.62) return ['zone de puissance', '#c8456a'];
  return ['entre le bord et la zone de puissance', '#9a6f1c'];
}
function updateLive(dt) {                                              // à chaque image : barres, alertes, invite Espace
  const g = R, s = g.s, k = s.kite, t01 = k.T / k.tmax;
  const tf = $('kTens'); tf.style.width = Math.min(100, 100 * t01) + '%'; tf.style.background = '#' + tensionColor(t01).getHexString();
  $('kTrim').style.width = (k.trim * 100) + '%';
  $('helmKnob').style.left = (50 + g.rudder * 46) + '%';
  const warn = $('kwarn');
  if (k.state === 'flying' && (k.overload > 0 || t01 > 0.97)) { warn.hidden = false; warn.className = 'glass warn blink'; warn.innerHTML = `Surcharge : ${Math.round(k.T)} kN<small>choque (↑) ou sors de la zone de puissance</small>`; }
  else if (k.state === 'flying' && s.loftRisk > 0.85) { warn.hidden = false; warn.className = 'glass warn blink'; warn.innerHTML = `Le kite soulève le bateau<small>choque (↑) ou descends l’aile vers le bord</small>`; }
  else warn.hidden = true;
  const pop = $('spacePop');
  pop.classList.toggle('side', k.deployed);
  if (!k.deployed && !paused) { pop.hidden = false; pop.innerHTML = 'Appuie sur la <kbd>barre d’espace</kbd> pour lancer le kite !'; }
  else if (k.deployed && g.popT > 0 && !paused && s.pilot !== 'beginner') {
    g.popT -= dt; pop.hidden = false;
    pop.innerHTML = '<b>Pour piloter le kite</b> : appuie longuement sur <kbd>←</kbd> ou <kbd>→</kbd>. L’aile avance toujours là où elle pointe : tourne-la vers le bas pour plonger dans la zone de puissance.<small><kbd>↓</kbd> borde (plus de puissance), <kbd>↑</kbd> choque. Fais des 8 dans la zone de puissance ; une fois lancé, garde l’aile basse près du bord.</small>';
  } else pop.hidden = true;
  $('pausePop').hidden = !(paused && $('helpov').hidden);
}
function updateHud() {
  const g = R, s = g.s, k = s.kite, kn = s.u / KN;
  $('dSog').textContent = fr(Math.abs(kn)); $('dMax').textContent = fr(s.maxU / KN, 0);
  $('dAws').textContent = fr(s.Wa / KN, 0); $('dAwa').textContent = fr(Math.abs(s.awaDeg), 0);
  const pc = $('dPlane'); pc.textContent = s.plane > 0.8 ? 'Au planing' : s.u > 3 ? 'Déjauge…' : 'Coque posée'; pc.classList.toggle('on', s.plane > 0.8);
  $('dHdg').textContent = 'cap ' + String(Math.round(((s.h / DEG + 90) % 360 + 360) % 360)).padStart(3, '0') + '°';
  $('kTensV').textContent = Math.round(k.T) + ' kN'; $('kTrimV').textContent = Math.round(k.trim * 100) + ' %';
  const [zn, zc] = zoneOf(k), ze = $('kZone'); ze.textContent = zn; ze.style.color = zc;
  $('kState').textContent = { stowed: 'rangé', launch: 'en montée', flying: s.pilot === 'beginner' ? 'en vol, assisté' : 'en vol', crashed: 'à l’eau, relance…' }[k.state] || '';
  $('kBtn').classList.toggle('out', k.deployed); $('kBtnT').textContent = k.deployed ? 'Rentrer le kite' : 'Lancer le kite';
  const locked = k.dep > 0.05; $('segArea').classList.toggle('locked', locked); $('segLine').classList.toggle('locked', locked);
  const run = g.run, last = g.last;
  const state = run ? 'chrono en cours' : s.x < 0 ? 'visez la ligne verte' : s.x > GATE.len ? 'virez et repassez' : 'hors mesure';
  $('run').innerHTML = `<h3>Couloir de 500 m <em>${state}</em></h3>${g.resultT > 0 ? g.resHtml : ''}
    <div class="chrono">${run ? fr(g.t - run.t0) + ' s' : '–'}</div>
    <div class="kv"><span>Moyenne en cours</span><b>${run ? fr(Math.abs(s.x - run.from) / Math.max(0.1, g.t - run.t0) / KN) + ' nd' : '–'}</b></div>
    <div class="kv"><span>Dernier passage</span><b>${last ? fr(last.avg) + ' nd' : '–'}</b></div>
    <div class="kv"><span>Meilleur</span><b>${g.best ? fr(g.best) + ' nd' : '–'}</b></div>
    <div class="meter" title="Meilleur passage, de 0 au record du monde (65,45 nd) ; trait rouge : SP80 en 2025"><i style="width:${Math.min(100, 100 * g.best / REF.record)}%"></i><s style="left:${100 * REF.sp80 / REF.record}%"></s></div>
    <div class="ref">SP80 en 2025 : 48,6 nd. Record du monde : 65,45 nd.</div>`;
  drawMini();
}
function drawMini() {
  const cv = $('cMini'), x = cv.getContext('2d'), W = cv.width, H = cv.height, s = R.s, sc = 0.17, cx = 250;
  const P = (X, Y) => [W / 2 + (X - cx) * sc, H / 2 + Y * sc];
  x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(77,155,230,.12)'; x.fillRect(0, 0, W, H);
  const yc = P(0, -950)[1]; if (yc > 0) { x.fillStyle = '#e8dcbc'; x.fillRect(0, 0, W, yc); }
  x.lineWidth = 3;
  x.strokeStyle = '#3fb68f'; x.beginPath(); x.moveTo(...P(0, -GATE.half)); x.lineTo(...P(0, GATE.half)); x.stroke();
  x.strokeStyle = '#e0353b'; x.beginPath(); x.moveTo(...P(GATE.len, -GATE.half)); x.lineTo(...P(GATE.len, GATE.half)); x.stroke();
  x.lineWidth = 1.5; x.strokeStyle = 'rgba(29,42,68,.3)'; x.setLineDash([4, 5]); x.beginPath();
  x.moveTo(...P(0, -GATE.half)); x.lineTo(...P(GATE.len, -GATE.half)); x.moveTo(...P(0, GATE.half)); x.lineTo(...P(GATE.len, GATE.half)); x.stroke(); x.setLineDash([]);
  let [bx, by] = P(s.x, s.y); bx = clamp(bx, 8, W - 8); by = clamp(by, 8, H - 8);
  x.save(); x.translate(bx, by); x.rotate(s.h); x.fillStyle = '#1d2a44'; x.beginPath(); x.moveTo(11, 0); x.lineTo(-7, -6); x.lineTo(-7, 6); x.closePath(); x.fill(); x.restore();
  const th = R.wind.cfg.fromDeg * DEG, vx = -Math.sin(th), vy = Math.cos(th);
  x.save(); x.translate(W - 26, H - 26); x.rotate(Math.atan2(vy, vx)); x.strokeStyle = '#4d9be6'; x.lineWidth = 3; x.lineCap = 'round';
  x.beginPath(); x.moveTo(-14, 0); x.lineTo(14, 0); x.moveTo(14, 0); x.lineTo(6, -7); x.moveTo(14, 0); x.lineTo(6, 7); x.stroke(); x.restore();
  x.fillStyle = '#1d2a44'; x.font = '600 20px "Avenir Next", system-ui'; x.textAlign = 'right'; x.fillText('vent ' + Math.round(R.wind.cfg.kn) + ' nd', W - 50, H - 19); x.textAlign = 'left';
}
function buildRigUi() {
  const mk = (id, vals, kind, unit) => {
    const el = $(id); el.innerHTML = '';
    for (const v of vals) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = v + unit; b.classList.toggle('on', RIG[kind] === v);
      b.onclick = () => {
        const k = R && R.s.kite; if (!k) return;
        if (!setRig(k, kind === 'area' ? v : undefined, kind === 'line' ? v : undefined)) { toast('Rentre le kite pour changer de surface ou de lignes', 'bad', 'rig', 2.5); return; }
        RIG[kind] = v; localStorage.setItem('sp80.rig', JSON.stringify(RIG)); if (kind === 'area') R.kite3d.setArea(v); buildRigUi(); b.blur();
      };
      el.appendChild(b);
    }
  };
  mk('segArea', AREAS, 'area', ' m²'); mk('segLine', LINES, 'line', ' m');
}
function deploy() {
  if (!R || inMenu) return; const k = R.s.kite;
  const out = toggleDeploy(k); if (out) { R.popT = 9; k.fp = null; }
  toast(out ? 'Kite sorti 🪁' : 'Kite rentré', '', 'kt', 1.8);
  if (out && R.s.pilot === 'beginner') toast('Le kite vole seul : barrez avec <kbd>Q</kbd> et <kbd>D</kbd> et visez la ligne verte.', '', 'start', 6);
}
function updateTools() {
  document.querySelectorAll('.tbtns button').forEach(b => b.classList.toggle('on', (b.dataset.k === 'f' && showWin) || (b.dataset.k === 't' && showTrail) || (b.dataset.k === 'p' && paused)));
}
function command(k) {
  if (k === 'h') toggleHelp();
  else if (k === 'm' || k === 'escape') openMenu();
  else if (k === 'p') { paused = !paused; updateTools(); }
  else if (k === 'f') { showWin = !showWin; toast(showWin ? 'Fenêtre de vol affichée' : 'Fenêtre de vol masquée', '', 'tool', 1.4); updateTools(); }
  else if (k === 't') { showTrail = !showTrail; toast(showTrail ? 'Trace du kite affichée' : 'Trace du kite masquée', '', 'tool', 1.4); updateTools(); }
  else if (k === 'v') { viewIdx = (viewIdx + 1) % VIEWS.length; lookYaw = lookPitch = 0; toast('Vue : ' + VIEWS[viewIdx].toLowerCase(), '', 'tool', 1.4); }
  else if (k === 'r') startRun();
  else if (k === ' ') deploy();
}
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (inMenu) { if (k === 'enter') startRun(); return; }
  if (!e.repeat) command(k);
  keys.add(k);
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
document.querySelectorAll('.tbtns button').forEach(b => { b.onclick = () => { command(b.dataset.k); b.blur(); }; });
$('kBtn').onclick = () => { deploy(); $('kBtn').blur(); };
// souris : glisser la barre de puissance et le curseur de barre ; glisser la vue ; molette = zoom
function dragBar(el, fn) {
  const go = e => { const r = el.getBoundingClientRect(); fn(clamp((e.clientX - r.left) / r.width, 0, 1)); };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); go(e); el.onpointermove = go; });
  el.addEventListener('pointerup', () => { el.onpointermove = null; });
}
dragBar($('kTrimBar'), v => { if (R) R.s.kite.trim = v; });
dragBar($('helmRail'), v => { if (R) { R.mouseHelm = true; R.rudder = clamp((v - 0.5) / 0.46, -1, 1); } });
$('helmRail').addEventListener('dblclick', () => { if (R) { R.rudder = 0; R.mouseHelm = false; } });
let drag = null;
$('c').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag || inMenu) return; lookYaw -= (e.clientX - drag.x) * 0.004; lookPitch = clamp(lookPitch + (e.clientY - drag.y) * 0.004, -0.6, 0.8); drag = { x: e.clientX, y: e.clientY }; });
$('c').addEventListener('dblclick', () => { lookYaw = lookPitch = 0; zoom = 1; });
addEventListener('wheel', e => { if (inMenu || e.target !== $('c')) return; zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.5, 2.2); }, { passive: true });

function updateHelp() {
  $('help').innerHTML = `<h2>Kiteboat SP80</h2>
<h3>Commandes (celles du mode expert d’Aether Swiss Kite)</h3>
<table>
<tr><td><kbd>Espace</kbd></td><td>lancer ou rentrer le kite. Il monte au zénith puis file sur le côté.</td></tr>
<tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>tourner l’aile. Elle avance toujours dans le sens où elle pointe : on la pilote comme un avion, en 8.</td></tr>
<tr><td><kbd>↓</kbd> <kbd>↑</kbd></td><td>border (plus de puissance) ou choquer. Aussi à la souris, sur la barre « Puissance ».</td></tr>
<tr><td><kbd>Q</kbd> <kbd>D</kbd> (ou <kbd>A</kbd> <kbd>D</kbd>)</td><td>barre. Elle revient au centre quand on lâche. À la souris : glisser le curseur du bas, double-clic pour recentrer.</td></tr>
<tr><td><kbd>F</kbd> <kbd>V</kbd> <kbd>T</kbd> <kbd>P</kbd></td><td>fenêtre de vol, vue suivante, trace de l’aile, pause</td></tr>
<tr><td><kbd>R</kbd> <kbd>H</kbd> <kbd>M</kbd></td><td>revenir au départ, cette aide, menu. Souris : glisser pour tourner la vue, molette pour zoomer.</td></tr>
</table>
<h3>Comment aller vite</h3>
<p>La puissance de l’aile vaut cos(élévation) × cos(azimut) : forte au centre de la fenêtre (en rose), faible au bord et au zénith. Une aile qui bouge tire bien plus qu’une aile immobile. Au départ, faites des 8 dans la zone de puissance pour déjauger.</p>
<p>Dès que le bateau accélère, le vent apparent passe sur l’avant et la fenêtre tourne avec lui : son centre tire alors vers l’arrière. Gardez l’aile basse, près du bord avant de la fenêtre, et bordez. Le vent apparent est si fort qu’elle tire même presque immobile.</p>
<p>La tension ne doit pas dépasser la limite des lignes (zone rose de la barre) plus d’une seconde, sinon une ligne casse. Une aile haute, très puissante et bordée peut aussi soulever le bateau : la sécurité la largue.</p>
<h3>Ce qui est réel, ce qui est supposé</h3>
<p>Réel : 10,50 × 7,50 m, deux pilotes, kite de 20 à 50 m², dérive superventilée reliée au bras du kite (<a href="https://www.persicomarine.com/sp80.html" target="_blank" rel="noopener">Persico Marine</a>) ; 48,6 nd sur 500 m et 58,2 nd en pointe en 2025, objectif 80 nd (<a href="https://sp80.ch/" target="_blank" rel="noopener">SP80</a>). Pas de foil : le bateau planche, et la dérive inclinée l’empêche de décoller.</p>
<p>Supposé, faute de données publiées : masse 900 kg, finesse de la coque au planing, traînée de la dérive, finesse de l’aile (fenêtre arrêtée à 80° au lieu de 88°) et la part de traction d’une aile immobile. Calage : avec le kite assisté, ≈ 44 nd de moyenne avec 35 m² par 26 nd de vent, ≈ 70 nd par 38 nd. Le modèle d’aile vient du jeu Aether Swiss Kite : vitesses de virage ralenties pour rester pilotable, lignes raccourcies à l’écran.</p>`;
}
function toggleHelp() { const h = $('helpov'); h.hidden = !h.hidden; paused = !h.hidden; updateTools(); }
$('helpov').onclick = e => { if (e.target === $('helpov')) toggleHelp(); };
function openMenu() { inMenu = true; paused = true; $('pmenu').hidden = false; $('hud').hidden = true; refreshMenu(); }
function opts(parent, items, key, render) {
  const el = $(parent); el.innerHTML = '';
  items.forEach(it => { const d = document.createElement('button'); d.type = 'button'; d.className = 'opt'; d.innerHTML = render(it); d._v = it.v; d._k = key; d.onclick = () => { cfg[key] = it.v; refreshMenu(); }; el.appendChild(d); });
}
opts('pilots', PILOTS, 'pilot', o => `<b>${o.n}</b><span>${o.d}</span>`);
opts('tods', ['matin', 'midi', 'soir'].map(k => ({ v: k, t: TOD[k].n })), 'tod', o => `<b>${o.t}</b>`);
function refreshMenu() {
  document.querySelectorAll('#pmenu .opt').forEach(d => d.classList.toggle('on', cfg[d._k] === d._v));
  $('sknv').textContent = cfg.wkn + ' nd'; $('stwav').textContent = cfg.twa + '°'; $('swavev').textContent = cfg.wave + ' cm'; $('sgustv').textContent = cfg.gust + ' %';
}
[['skn', 'wkn'], ['stwa', 'twa'], ['swave', 'wave'], ['sgust', 'gust']].forEach(([id, k]) => { $(id).value = cfg[k]; $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
$('sgo').onclick = () => startRun();
$('sresume').onclick = () => { inMenu = false; paused = false; $('pmenu').hidden = true; $('hud').hidden = false; updateTools(); };
refreshMenu();
// fond du menu : le bateau à l'arrêt devant la côte, kite rangé
startRun(); openMenu(); $('sresume').hidden = true;

// accroches de test (contrôles automatiques sans tête) : état, caméra, positions écran du bateau, du bras et de l'aile
window.__kite = () => R; window.__cam = () => camera;
window.__proj = () => {
  if (!R) return null;
  const pr = v => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, z: p.z }; };
  const s = R.s, c = Math.cos(s.h), sn = Math.sin(s.h), pts = {};
  pts.bow = pr(new THREE.Vector3(s.x + c * 5, 0.8, s.y + sn * 5)); pts.stern = pr(new THREE.Vector3(s.x - c * 5, 0.8, s.y - sn * 5));
  pts.floatP = pr(new THREE.Vector3(s.x + sn * 3.6, 0.6, s.y - c * 3.6)); pts.floatS = pr(new THREE.Vector3(s.x - sn * 3.6, 0.6, s.y + c * 3.6));
  pts.arm = pr(R.anchorW); if (R.s.kite.dep > 0.05) pts.kite = pr(R.kiteW);
  return pts;
};
