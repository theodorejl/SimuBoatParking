// Mode « bateaux spéciaux » — étape 2 : kiteboat SP80. Couloir de mesure de 500 m, fenêtre de vol, pilotage du kite (5-Code).
import * as THREE from 'three';
import './special.css';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { waveSet, waveHeight } from '../physics/wave.js';
import { SP80, createKiteboat, stepKiteboat, wrap, KN } from '../physics/kiteboat.js';
import { windFactor, DEG } from '../physics/kite.js';
import { TOD } from '../render/sky.js';
import { setWaves } from '../render/water.js';
import { FloatMotion } from '../render/float.js';
import { createSP80Model, createKiteMesh, createWindowMesh } from '../render/sp80.js';
import { buildOcean, PERIOD } from './env.js';
import { createStage } from './stage.js';

const $ = id => document.getElementById(id), DT = 1 / 120, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const cfg = { pilot: 'auto', area: 25, tod: 'midi', wkn: 26, twa: 125, wave: 10, gust: 20 };
const GATE = { len: 500, half: 130 }, REF = { sp80_500: 48.6, sp80_peak: 58.26, record: 65.45 };
const PILOTS = [{ v: 'auto', n: 'Automatique', d: 'Le kite cherche seul la meilleure position de la fenêtre. Vous barrez et réglez la puissance.' }, { v: 'manual', n: 'Manuel (expert)', d: '← → pilotent le kite (lignes arrière), ↑ choque et ↓ borde (lignes avant).' }];
const stage = createStage($('c')), { renderer, scene, camera, foam } = stage;
let ENV = null, R = null, T = 0, paused = true, inMenu = true, viewIdx = 0, lookYaw = 0, lookPitch = 0, zoom = 1, chaseYaw = 0, showWin = true;
const keys = new Set(); window.__kite = () => R;

function say(t, dur = 3.5) { const m = $('smsg'); m.textContent = t; m.style.opacity = 1; if (R) R.msgT = dur; }
function disposeRun() { if (!R) return; scene.remove(R.boat, R.gates, R.kiteMesh); R.world.dispose(); [R.boat, R.gates, R.kiteMesh].forEach(o => o.traverse(x => { x.geometry && x.geometry.dispose(); })); }
function buildGates() {
  const g = new THREE.Group(), mk = (x, y, col) => { const b = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 3, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })); m.position.y = 1; b.add(m);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 14, 6), new THREE.MeshBasicMaterial({ color: col })); pole.position.y = 8; b.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); fl.position.set(2, 13, 0); b.add(fl); b.position.set(x, 0, y); g.add(b); };
  for (const sg of [-1, 1]) { mk(0, sg * GATE.half, 0x35e08a); mk(GATE.len, sg * GATE.half, 0xe8573a); }
  // ligne de mesure au sol : fil de bouées de flotteurs tous les 25 m le long des deux lignes
  for (const x of [0, GATE.len]) for (let y = -GATE.half; y <= GATE.half; y += 26) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: x ? 0xe8573a : 0x35e08a })); b.position.set(x, 0.3, y); g.add(b); }
  scene.add(g); return g;
}
function startRun() {
  disposeRun(); ENV = stage.ensureEnv(cfg.tod); stage.resize();
  const world = buildOcean(scene), g = { world, acc: 0, msgT: 0, hudT: 0, t: 0, emitT: 0, run: null, runs: [], best: 0, bestPeak: 0, last: null, side: 0, prevX: -350 };
  // cap est ; le vent vrai vient de « twa » degrés par rapport à cette route, côté tribord
  const th = (180 + (cfg.twa - 90)) * DEG, from = th / DEG;
  g.wind = createWind({ fromDeg: from, kn: cfg.wkn, gustPct: cfg.gust, shiftDeg: 3 }); updateWind(g.wind, 0.01); cfg.wdir = from;
  g.ws = waveSet(from, cfg.wkn, cfg.wave); setWaves(ENV.water, g.ws);
  g.model = createSP80Model(SP80.anchorH); g.boat = new THREE.Group(); g.boat.add(g.model); g.tilt = g.model.userData.tilt; scene.add(g.boat);
  g.s = createKiteboat(-350, 0, 0, cfg.area, 60); g.s.pilot = cfg.pilot; g.kiteMesh = createKiteMesh(cfg.area); scene.add(g.kiteMesh);
  g.win = createWindowMesh(60); g.win.visible = showWin; g.boat.add(g.win); g.win.position.copy(g.model.userData.anchor);
  g.float = new FloatMotion(SP80.L, SP80.B, { Th: 1.4, Tr: 1.6, Tp: 1.5, zeta: 0.6 }); g.gates = buildGates();
  R = g; T = 0; setView(0); chaseYaw = 0; lookYaw = lookPitch = 0; zoom = 1;
  $('hud').classList.remove('hidden'); $('pmenu').classList.add('hidden'); $('sresume').classList.remove('hidden'); $('result').classList.add('hidden'); $('tipbox').classList.remove('hidden'); paused = false; inMenu = false;
  updateHelp(); say('Traversez la ligne verte puis la rouge, 500 m plus loin : le chrono part à la première. K : pilote auto / manuel.', 6);
}

const VIEWS = ['Poursuite arrière', 'Poste de pilotage', 'Étrave', 'Vue du dessus'];
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler();
function setView(i) { viewIdx = ((i % VIEWS.length) + VIEWS.length) % VIEWS.length; lookYaw = lookPitch = 0; $('viewName').textContent = `${viewIdx + 1} · ${VIEWS[viewIdx]}`; }
function cameras(dt) {
  const s = R.s; let fov = 62; R.tilt.updateWorldMatrix(true, false);
  if (viewIdx === 1 || viewIdx === 2) {
    const a = viewIdx === 1 ? R.model.userData.anchors.helm : R.model.userData.anchors.bow; camera.position.copy(a).applyMatrix4(R.tilt.matrixWorld); R.tilt.getWorldQuaternion(Q1); camera.quaternion.copy(Q1);
    camera.quaternion.multiply(new THREE.Quaternion().setFromEuler(E1.set(0.12 + lookPitch, -Math.PI / 2 - lookYaw, 0, 'YXZ'))); fov = 75 / zoom;
  } else {
    let eye; const tgt = V2.set(s.x, 4, s.y);
    if (viewIdx === 0) { chaseYaw += wrap(s.h - chaseYaw) * Math.min(1, dt * 2); const d = 36 * zoom, ang = chaseYaw + Math.PI + 0.5 + lookYaw; eye = V1.set(s.x + Math.cos(ang) * d, 9 + 5 * zoom + lookPitch * 10, s.y + Math.sin(ang) * d); const kw = R.kiteW; tgt.set(s.x + (kw.x - s.x) * 0.28 + Math.cos(s.h) * 5, 5 + kw.y * 0.25, s.y + (kw.z - s.y) * 0.28 + Math.sin(s.h) * 5); }
    else { eye = V1.set(s.x, 120 * zoom + 20, s.y + 0.01); tgt.set(s.x, 0, s.y); fov = 55; }
    camera.position.copy(eye); M4.lookAt(eye, tgt, new THREE.Vector3(0, 1, 0)); camera.quaternion.setFromRotationMatrix(M4);
  }
  if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const wy = waveHeight(R.ws, camera.position.x, camera.position.z, T) + 0.3; if (camera.position.y < wy) camera.position.y = wy;
}

// ---------- mesure : couloir de 500 m, entrée par une ligne, sortie par l'autre ----------
function gates(g, px) {
  const s = g.s, within = Math.abs(s.y) <= GATE.half;
  for (const gx of [0, GATE.len]) {
    if ((px - gx) * (s.x - gx) >= 0) continue;                       // pas de franchissement de cette ligne
    const dir = Math.sign(s.x - px), entering = (gx === 0 && dir > 0) || (gx === GATE.len && dir < 0);
    if (g.run && gx !== g.run.from && dir === g.run.dir) {            // ligne d'arrivée
      const t = g.t - g.run.t0, avg = GATE.len / t / KN;
      if (within && !g.run.invalid) { g.last = { avg, t, peak: g.run.peak }; g.runs.push(g.last); g.best = Math.max(g.best, avg); showRun(g.last); }
      else say('Mesure annulée : vous avez quitté le couloir.', 3);
      g.run = null;
    } else if (entering) {
      if (within) { g.run = { t0: g.t, from: gx, dir, peak: 0, invalid: false }; say('Chrono lancé !', 1.5); } else { g.run = null; say('Ligne manquée : passez entre les bouées.', 2.5); }
    } else g.run = null;                                              // sortie par l'arrière : on abandonne
  }
  if (g.run) { g.run.peak = Math.max(g.run.peak, s.speed / KN); if (!within) g.run.invalid = true; }
}
function showRun(r) {
  const vs = r.avg >= REF.sp80_500 ? 'au niveau du SP80 (2025)' : `à ${(REF.sp80_500 - r.avg).toFixed(1)} nd du SP80`;
  say(`500 m en ${r.t.toFixed(1)} s : ${r.avg.toFixed(1)} nd de moyenne (${vs}).`, 6);
}

// ---------- boucle ----------
const clock = new THREE.Clock(), tmpV = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1); if (!R || !ENV) return;
  const run = !paused && !inMenu, g = R, s = g.s, k = s.kite;
  if (run) {
    T += dt; g.t += dt; g.acc += dt;
    const left = keys.has('arrowleft'), right = keys.has('arrowright'), up = keys.has('arrowup'), dn = keys.has('arrowdown');
    const rud = ((keys.has('d') ? 1 : 0) - (keys.has('q') || keys.has('a') ? 1 : 0)) + (s.pilot === 'auto' ? (right ? 1 : 0) - (left ? 1 : 0) : 0);
    const steer = s.pilot === 'manual' ? (right ? 1 : 0) - (left ? 1 : 0) : 0, trimDir = (dn ? 1 : 0) - (up ? 1 : 0);
    while (g.acc >= DT) {
      updateWind(g.wind, DT); const px = s.x;
      stepKiteboat(s, windVector(windAt(g.wind, s.x, s.y)), { rud: clamp(rud, -1, 1), steer, trimDir: s.pilot === 'manual' ? trimDir : 0 }, DT);
      if (s.pilot === 'auto' && trimDir) k.trim = clamp(k.trim + trimDir * 0.7 * DT, 0, 1);
      gates(g, px); g.acc -= DT;
      for (const e of s.events) say(e === 'line_break' ? 'Surtension ! Les lignes cèdent : le kite retombe (4 s).' : 'Le kite est à l\'eau : relance en cours.', 3);
    }
    if (g.msgT > 0) { g.msgT -= dt; if (g.msgT <= 0) $('smsg').style.opacity = 0; }
  }
  const f = g.float.update(dt, g.ws, T, s.x, s.y, s.h, 0, 0), lift = g.s.R ? g.s.R.lift : 0;
  g.boat.position.set(s.x, f.z * (1 - 0.7 * lift) + lift * 0.6, s.y); g.boat.rotation.y = -s.h; g.tilt.rotation.set(f.r * (1 - 0.8 * lift), 0, f.p * (1 - 0.7 * lift) + 0.03 * lift);
  g.model.userData.rud.rotation.y = -s.rud * 0.8;
  const down = k.azRel - k.az, T01 = clamp(k.T / k.tmax, 0, 1);
  g.kiteMesh.visible = k.state !== 'crashed' || k.el > 2; g.kiteMesh.position.set(0, 0, 0);
  g.kiteMesh.position.copy(g.boat.position); g.kiteMesh.rotation.y = -s.h; g.kiteW = g.kiteMesh.userData.update(k, g.model.userData.anchor, down, T01).clone().applyAxisAngle(V2.set(0, 1, 0), -s.h).add(g.boat.position);
  g.win.rotation.y = -down * DEG; g.win.visible = showWin;
  for (const m of g.world.marks) { const dx = ((m.x - s.x) % PERIOD + PERIOD * 1.5) % PERIOD - PERIOD / 2, dy = ((m.y - s.y) % PERIOD + PERIOD * 1.5) % PERIOD - PERIOD / 2; m.m.position.set(s.x + dx, -2, s.y + dy); }
  g.world.mtn.position.set(s.x, 0, s.y);
  g.gates.children.forEach(o => { o.position.y = o.geometry && o.geometry.type === 'SphereGeometry' ? 0.3 + waveHeight(g.ws, o.position.x, o.position.z, T) * 0.6 : o.position.y; });
  g.emitT -= dt; if (run && g.emitT <= 0 && s.speed > 1) { g.emitT = 0.04; const c = Math.cos(s.h), sn = Math.sin(s.h), se = Math.min(s.speed, 30), wet = 1 - lift * 0.9;
    for (const sg of [-1, 1]) foam.emit(T, s.x - c * 0.2 - sn * sg * 3.6, s.y - sn * 0.2 + c * sg * 3.6, c * s.u * 0.12, sn * s.u * 0.12, 0.8, 1.0, 3 + se * 0.25, Math.min(0.55, 0.15 + se * 0.02) * (0.4 + 0.6 * lift));
    foam.emit(T, s.x - c * 4, s.y - sn * 4, c * s.u * 0.1, sn * s.u * 0.1, 1.0, 1.5, 5 + se * 0.3, 0.3 * (0.3 + wet)); }
  foam.update(T, ENV.light); cameras(dt);
  const U = ENV.water.material.uniforms, w = g.wind, th = w.cfg.fromDeg * DEG;
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100; U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = 1;
  U.uBoat.value.set(s.x, s.y, Math.cos(s.h), Math.sin(s.h)); U.uBoatDim.value.set(0.01, 0.01, 0); U.uTwin.value = 0;
  ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  ENV.sky.update(camera.position, V2.set(s.x, 0, s.y), U.uWindT.value, w.kn * KN, T);
  g.hudT -= dt; if (g.hudT <= 0) { g.hudT = 0.1; updateHud(); }
  ENV.post.render(dt);
}
frame();

// ---------- instruments ----------
function tip(g) {
  const s = g.s, k = s.kite, kn = s.u / KN;
  if (k.state === 'crashed') return `<b>Kite à terre.</b> Il se relance tout seul en quelques secondes. Ne dépassez pas la limite de tension (${k.tmax.toFixed(0)} kN, ≈ 1,15 kN par m² de kite) : au-delà d'une seconde les lignes cèdent.`;
  if (k.T > k.tmax * 0.9) return `<b>Tension critique !</b> ${k.T.toFixed(0)} kN sur ${k.tmax.toFixed(0)} kN. Choquez (↑) ou emmenez le kite vers le bord ou le zénith de la fenêtre, où la puissance tombe.`;
  if (k.el < 10) return `<b>Kite trop bas</b> : il risque de toucher l'eau. Remontez-le (la direction du kite se pilote avec ← →).`;
  if (kn < 8) return `Au départ le vent apparent est faible et vient de côté : le kite tire surtout <b>latéralement</b>. Laissez-le monter vers le centre de la fenêtre pour décoller (≈ 12 nd), puis allez au bord.`;
  if (s.R && s.R.lift > 0.6 && kn > 30) return `<b>Vol sur foil à ${kn.toFixed(0)} nd</b> : la coque est sortie de l'eau, la résistance est surtout celle du foil (${(s.R.foil / 1000).toFixed(1)} kN, +${((s.R.vent - 1) * 100).toFixed(0)} % de ventilation). Plus on va vite, plus le vent apparent se rapproche de l'axe : le kite doit rester vers le bord de la fenêtre pour tirer vers l'avant.`;
  return `La puissance du kite vaut <b>cos(élévation) × cos(azimut)</b> : maximale au centre de la fenêtre (rose), nulle au zénith et aux bords. Mais au centre il tire sous le vent ; pour avancer vite il faut le bord, d'où le jeu de balance entre force et direction.`;
}
function updateHud() {
  const g = R, s = g.s, k = s.kite, kn = s.u / KN;
  $('dSog').textContent = Math.abs(kn).toFixed(1); $('dMax').textContent = (s.maxU / KN).toFixed(1); $('dHdg').textContent = String(Math.round(((s.h / DEG + 90) % 360 + 360) % 360)).padStart(3, '0') + '°';
  $('dPilot').textContent = s.pilot === 'auto' ? 'Kite : automatique' : 'Kite : manuel';
  $('kT').textContent = k.T.toFixed(1); $('kTm').textContent = k.tmax.toFixed(0); $('kTrim').textContent = Math.round(k.trim * 100); $('kFwd').textContent = k.fwd.toFixed(1);
  const tf = $('tensFill'); tf.style.width = Math.min(100, 100 * k.T / k.tmax) + '%';
  $('dAws').textContent = (s.Wa / KN).toFixed(0) + ' nd'; $('dAwa').textContent = Math.abs(s.awaDeg).toFixed(0) + '°'; $('dTws').textContent = (s.tws / KN).toFixed(0) + ' nd'; $('dRes').textContent = s.R ? (s.R.total / 1000).toFixed(1) + ' kN' : '0';
  const run = g.run, r = g.last;
  $('mission').innerHTML = `<h3>🪁 Couloir de 500 m</h3><div class="kv"><span>Chrono</span><b>${run ? (g.t - run.t0).toFixed(1) + ' s' : '—'}</b></div><div class="kv"><span>Vitesse moyenne en cours</span><b>${run ? (Math.abs(s.x - run.from) / Math.max(0.1, g.t - run.t0) / KN).toFixed(1) + ' nd' : '—'}</b></div>
    <div class="kv"><span>Dernier passage</span><b>${r ? r.avg.toFixed(1) + ' nd · ' + r.t.toFixed(1) + ' s' : '—'}</b></div><div class="kv"><span>Meilleur passage</span><b style="color:#ffd166">${g.best ? g.best.toFixed(1) + ' nd' : '—'}</b></div>
    <div class="bar"><u style="width:${Math.min(100, 100 * g.best / REF.record)}%"></u></div>
    <div class="kv"><span>SP80 (500 m, 2025)</span><b>${REF.sp80_500} nd</b></div><div class="kv"><span>SP80 pointe 2025</span><b>${REF.sp80_peak} nd</b></div><div class="kv"><span>Record à battre</span><b>${REF.record} nd</b></div>`;
  $('tipbox').innerHTML = tip(g); drawWin(); drawMini();
}
function drawWin() {
  const cv = $('cWin'), x = cv.getContext('2d'), W = cv.width, H = cv.height, s = R.s, k = s.kite, X = az => W / 2 + az / 90 * (W / 2 - 14), Y = el => H - 14 - el / 90 * (H - 24);
  x.clearRect(0, 0, W, H);
  for (let az = -90; az < 90; az += 6) for (let el = 0; el < 90; el += 6) { const wf = windFactor(el + 3, az + 3), t = wf; x.fillStyle = `rgba(${Math.round(60 + 190 * t)},${Math.round(210 - 120 * t)},${Math.round(160 - 60 * t)},.55)`; x.fillRect(X(az), Y(el + 6), X(az + 6) - X(az) + 0.5, Y(el) - Y(el + 6) + 0.5); }
  x.strokeStyle = 'rgba(255,255,255,.5)'; x.setLineDash([4, 4]); x.strokeRect(X(-88), Y(88), X(88) - X(-88), Y(0) - Y(88)); x.setLineDash([]);
  x.font = '600 9.5px system-ui'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('puissance', X(0), Y(24)); x.fillText('bord', X(-76), Y(46)); x.fillText('bord', X(76), Y(46)); x.fillText('zénith', X(0), Y(84)); x.fillText('eau', X(0), H - 3);
  x.beginPath(); k.trail.forEach(([a, e], i) => { i ? x.lineTo(X(a), Y(e)) : x.moveTo(X(a), Y(e)); }); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1.5; x.stroke();
  if (s.target && s.pilot === 'auto') { x.strokeStyle = '#ffd166'; x.beginPath(); x.arc(X(s.target.az), Y(s.target.el), 7, 0, 7); x.stroke(); }
  const tc = k.T / k.tmax; x.fillStyle = tc > 0.9 ? '#ff5d5d' : tc > 0.6 ? '#ffd166' : '#fff'; x.beginPath(); x.arc(X(k.az), Y(k.el), 6, 0, 7); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 1; x.stroke();
  x.fillStyle = '#cfe3ef'; x.textAlign = 'left'; x.fillText('← bâbord (sous le vent) · tribord →', 4, 11);
}
function drawMini() {
  const cv = $('cMini'), x = cv.getContext('2d'), W = cv.width, s = R.s, k = 0.12, P2 = (X, Y) => [W / 2 + (X - s.x) * k, W / 2 + (Y - s.y) * k]; x.clearRect(0, 0, W, W);
  x.fillStyle = 'rgba(20,70,100,.85)'; x.fillRect(0, 0, W, W);
  x.strokeStyle = '#35e08a'; x.beginPath(); x.moveTo(...P2(0, -GATE.half)); x.lineTo(...P2(0, GATE.half)); x.stroke(); x.strokeStyle = '#e8573a'; x.beginPath(); x.moveTo(...P2(GATE.len, -GATE.half)); x.lineTo(...P2(GATE.len, GATE.half)); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.25)'; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(...P2(0, 0)); x.lineTo(...P2(GATE.len, 0)); x.stroke(); x.setLineDash([]);
  x.save(); x.translate(W / 2, W / 2); x.rotate(s.h); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(9, 0); x.lineTo(-6, -4); x.lineTo(-6, 4); x.closePath(); x.fill(); x.restore();
  const th = R.wind.cfg.fromDeg * DEG; x.save(); x.translate(W - 24, 24); x.rotate(Math.atan2(Math.cos(th), -Math.sin(th))); x.strokeStyle = '#9fe8ff'; x.lineWidth = 2; x.beginPath(); x.moveTo(-10, 0); x.lineTo(10, 0); x.lineTo(5, -4); x.moveTo(10, 0); x.lineTo(5, 4); x.stroke(); x.restore();
  x.fillStyle = '#cfe3ef'; x.font = '10px system-ui'; x.fillText('couloir de mesure 500 m', 4, W - 4);
}

// ---------- entrées, menu, aide ----------
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (inMenu) return; keys.add(k);
  if (k === 'h') toggleHelp(); else if (k === 'm' || k === 'escape') openMenu();
  else if (k >= '1' && k <= '4') setView(+k - 1);
  else if (k === 'w') { showWin = !showWin; say(showWin ? 'Fenêtre de vol affichée.' : 'Fenêtre de vol masquée.', 1.5); }
  else if (k === 'k' && R) { R.s.pilot = R.s.pilot === 'auto' ? 'manual' : 'auto'; say(R.s.pilot === 'auto' ? 'Kite en pilotage automatique.' : 'Kite en pilotage manuel : ← → dirigent le kite, ↑ choque, ↓ borde.', 4); }
  else if (k === 'r' && R) startRun(); else if (k === ' ' && R) paused = !paused;
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
let drag = null; $('c').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag || inMenu) return; lookYaw -= (e.clientX - drag.x) * 0.005; lookPitch = clamp(lookPitch + (e.clientY - drag.y) * 0.004, -0.8, 0.8); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('wheel', e => { if (inMenu || e.target.closest('#energy,#mission,#speedo')) return; zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.4, 2.5); }, { passive: true });
function updateHelp() {
  $('help').innerHTML = `<h2 style="margin:0 0 6px">Aide — kiteboat SP80</h2>
<h3>Commandes</h3><table><tr><td><kbd>Q</kbd> <kbd>D</kbd></td><td>barre (gouvernail du foil). Elle devient très peu efficace à haute vitesse : anticipez.</td></tr>
<tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>mode manuel : dirige le kite dans la fenêtre (lignes arrière). Mode auto : barre.</td></tr>
<tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>choquer / border (lignes avant) : règle la puissance de 0 à 100 %.</td></tr>
<tr><td><kbd>K</kbd> · <kbd>W</kbd></td><td>pilote automatique ↔ manuel · afficher la fenêtre de vol en 3D</td></tr>
<tr><td><kbd>1</kbd>–<kbd>4</kbd> <kbd>R</kbd> <kbd>Espace</kbd> <kbd>M</kbd></td><td>vues · recommencer · pause · menu</td></tr></table>
<h3>But</h3><p>Entrez dans le couloir par la ligne verte (ou la rouge) et sortez par l'autre, 500 m plus loin, entre les bouées : le chrono donne la vitesse moyenne. Pour revenir, virez et recommencez dans l'autre sens.</p>
<h3>Hypothèses et sources</h3><p>Kite : modèle de fenêtre de vol repris du projet <b>5-Code</b> de l'utilisateur (puissance ∝ cos(élévation)·cos(azimut), finesse effective 4,2, tension limite ≈ 1,15 kN/m²). Bateau : <a href="https://www.persicomarine.com/sp80.html" style="color:#5ee3d0">Persico Marine</a> (kite de 20 à 50 m², foil relié au bras du kite), <a href="https://www.yacht.de/en/regatta/races/speed-project-sp-80-achieving-the-speed-record-with-a-trimaran-and-kite/" style="color:#5ee3d0">yacht.de</a> (58,26 nd en pointe, 48,6 nd sur 500 m en 2025). <b>Masse 1,2 t, résistance de coque et de foil, ventilation : hypothèses du jeu</b>, calées pour retrouver ≈ 46 nd avec 25 m² par 28 nd de vent. Les sources donnent deux tailles différentes (7 × 6 m ou 10,5 × 7,5 m) : 10,5 × 7,5 m retenu. La vitesse angulaire du kite est volontairement compressée (héritage 5-Code).</p>`;
}
function toggleHelp() { $('helpov').classList.toggle('hidden'); paused = !$('helpov').classList.contains('hidden'); }
$('helpov').onclick = e => { if (e.target === $('helpov')) toggleHelp(); };
function openMenu() { inMenu = true; paused = true; $('pmenu').classList.remove('hidden'); $('hud').classList.add('hidden'); refreshMenu(); }
function mk(parent, items, key, render) { const el = $(parent); el.innerHTML = ''; items.forEach((it, i) => { const d = document.createElement('div'); d.className = 'opt'; d.innerHTML = render(it, i); d._v = it.v ?? i; d._k = key; d.onclick = () => { cfg[key] = d._v; refreshMenu(); }; el.appendChild(d); }); }
mk('pilots', PILOTS, 'pilot', o => `<b>${o.n}</b><span>${o.d}</span>`);
mk('areas', [20, 25, 40, 50].map(a => ({ v: a, t: a + ' m²', d: a === 25 ? 'référence des essais' : a < 25 ? 'plus vif' : 'plus puissant, tension plus dure' })), 'area', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('tods', ['matin', 'midi', 'soir'].map(k => ({ v: k, t: TOD[k].n })), 'tod', o => `<b>${o.t}</b>`);
function refreshMenu() {
  document.querySelectorAll('#pmenu .opt').forEach(d => d.classList.toggle('on', cfg[d._k] === d._v));
  $('sknv').textContent = cfg.wkn + ' nd'; $('stwav').textContent = cfg.twa + '°'; $('swavev').textContent = cfg.wave + ' cm'; $('sgustv').textContent = cfg.gust + ' %';
}
[['skn', 'wkn'], ['stwa', 'twa'], ['swave', 'wave'], ['sgust', 'gust']].forEach(([id, k]) => { $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
$('sgo').onclick = () => startRun(); $('sresume').onclick = () => { inMenu = false; paused = false; $('pmenu').classList.add('hidden'); $('hud').classList.remove('hidden'); };
refreshMenu();
