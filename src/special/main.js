// Mode « bateaux spéciaux » — étape 1 : catamaran solaire. Parcours de six bouées, énergie solaire + batterie, nuages noirs.
import * as THREE from 'three';
import './special.css';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { waveSet, waveHeight } from '../physics/wave.js';
import { SOLAR_BOAT as P, createSolarState, stepSolar, wrap, KN, resistance } from '../physics/solar.js';
import { createSky, TOD } from '../render/sky.js';
import { createWater, setWaves } from '../render/water.js';
import { createPost } from '../render/post.js';
import { FloatMotion } from '../render/float.js';
import { createFoam } from '../render/effects.js';
import { createSolarCatModel } from '../render/solarCat.js';
import { buildOcean, PERIOD } from './env.js';
import { createClouds } from './clouds.js';

const $ = id => document.getElementById(id), D2R = Math.PI / 180, DT = 1 / 120, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const cfg = { boat: 'solar', course: 0, tod: 'midi', clouds: 1, wkn: 8, wave: 20, soc: 6, wdir: 200, q: 'haut' };
const COURSES = [{ n: 'Boucle courte', Rc: 600, d: 'environ 2 milles, 25 à 40 minutes en éco' }, { n: 'Grand tour', Rc: 1200, d: 'environ 4 milles : la batterie ne suffit pas à tout faire à fond' }];
const TODS = ['matin', 'midi', 'soir'], CLOUDS = [{ n: 'Aucun nuage', d: 'ciel dégagé' }, { n: 'Nuages rares', d: '' }, { n: 'Ciel chargé', d: 'cumulus noirs fréquents' }];

// ---------- rendu ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 7000); scene.add(camera); camera.layers.enable(1);
const foam = createFoam(scene); foam.mesh.layers.set(1);
const dummyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dummyTex.needsUpdate = true;
let ENV = null, R = null, T = 0, paused = true, inMenu = true, viewIdx = 0, lookYaw = 0, lookPitch = 0, zoom = 1, chaseYaw = 0, warpI = 0;
const WARPS = [1, 2, 4, 8], keys = new Set(), graphData = [];
window.__special = () => R; window.__r = renderer;

function ensureEnv() {
  if (ENV && ENV.tod === cfg.tod) return;
  if (ENV) { ENV.sky.dispose(); scene.remove(ENV.water); ENV.water.dispose(); ENV.post.dispose(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
  const sky = createSky(renderer, scene, cfg.tod, cfg.q), t = sky.t; renderer.toneMappingExposure = t.expo;
  const water = createWater(cfg.q, renderer.getDrawingBufferSize(new THREE.Vector2())); water.renderOrder = 20; scene.add(water);
  const U = water.material.uniforms;
  U.uSunDir.value.copy(sky.dir); U.uSunCol.value.set(t.sun).multiplyScalar(t.sunI * 0.4); U.uFogCol.value.set(t.hor); U.uFogNear.value = 500; U.uFogFar.value = 4500;
  U.uDeep.value.set(t.deep); U.uShallow.value.set(t.shal); U.uShore.value = dummyTex; U.uShoreRect.value.set(1e7, 1e7, 1, 1);
  const post = createPost(renderer, scene, camera, cfg.q); post.setSize(innerWidth, innerHeight);
  scene.fog.near = 500; scene.fog.far = 4500;
  ENV = { tod: cfg.tod, sky, water, post, light: 0.55 + 0.15 * t.sunI };
}
function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (!ENV) return; ENV.post.setSize(innerWidth, innerHeight); const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); ENV.water.getRenderTarget().setSize(Math.round(sz.x * ENV.water.userData.scale), Math.round(sz.y * ENV.water.userData.scale)); }
addEventListener('resize', resize);

// ---------- parcours ----------
function buildCourse(Rc) {
  const pts = []; for (let k = 1; k <= 6; k++) { const th = k * Math.PI / 3; pts.push({ x: Rc * Math.sin(th), y: Rc - Rc * Math.cos(th) }); }
  const grp = new THREE.Group(), meshes = [];
  pts.forEach((p, i) => {
    const b = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 2.4, 12), new THREE.MeshStandardMaterial({ color: i === 5 ? 0x222222 : 0xd9442b, roughness: 0.5 })); body.position.y = 0.9; b.add(body);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.6, 12), new THREE.MeshStandardMaterial({ color: 0xf2f2ee })); top.position.y = 3.4; b.add(top);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd166 })); ball.position.y = 5; b.add(ball);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 160, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 80; b.add(beam);
    b.position.set(p.x, 0, p.y); grp.add(b); meshes.push({ b, body, beam, ball });
  });
  scene.add(grp);
  let L = Math.hypot(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return { pts, grp, meshes, dist: L, next: 0, R: 30 };
}
function paintCourse(c) {
  c.meshes.forEach((m, i) => { const done = i < c.next, cur = i === c.next; m.beam.visible = cur; m.ball.visible = !done; m.body.material.color.setHex(done ? 0x35c27a : i === 5 ? 0x222222 : 0xd9442b); });
}

// ---------- partie ----------
function say(t, dur = 3.5) { const m = $('smsg'); m.textContent = t; m.style.opacity = 1; if (R) R.msgT = dur; }
function disposeRun() {
  if (!R) return; scene.remove(R.boat); R.model.traverse(o => { o.geometry && o.geometry.dispose(); });
  R.world.dispose(); R.clouds.dispose(); scene.remove(R.course.grp); R.course.grp.traverse(o => { o.geometry && o.geometry.dispose(); });
}
function startRun() {
  disposeRun(); ensureEnv(); resize();
  const world = buildOcean(scene), C = COURSES[cfg.course], course = buildCourse(C.Rc);
  const g = { world, course, acc: 0, emitT: 0, msgT: 0, hudT: 0, t: 0, done: false, tipT: 0, best: 0, underT: 0, shadeT: 0, warnedCloud: false };
  g.wind = createWind({ fromDeg: cfg.wdir, kn: cfg.wkn, gustPct: 20, shiftDeg: 6 }); updateWind(g.wind, 0.01);
  g.ws = waveSet(cfg.wdir, cfg.wkn, cfg.wave); setWaves(ENV.water, g.ws);
  g.model = createSolarCatModel(); g.boat = new THREE.Group(); g.tilt = g.model.userData.tilt; g.boat.add(g.model); scene.add(g.boat);
  g.float = new FloatMotion(P.L, P.B, { Th: 1.7, Tr: 1.9, Tp: 1.8, zeta: 0.5 });
  const h0 = Math.atan2(course.pts[0].y, course.pts[0].x);
  g.s = createSolarState(0, 0, h0, cfg.soc);
  const tod = TOD[cfg.tod];
  g.clouds = createClouds(scene, { density: cfg.clouds, windFromRad: cfg.wdir * D2R, windMs: cfg.wkn * KN, sunDir: ENV.sky.dir, elevDeg: tod.elev, seed: 7 + cfg.course });
  if (cfg.clouds > 0) { g.clouds.spawn(0, 0, true, 650); g.clouds.spawn(300, 300, false, 900); }
  g.elev = tod.elev; g.warn = null; g.shadowK = 1;
  R = g; graphData.length = 0; paintCourse(course); chaseYaw = h0; viewIdx = 0; lookYaw = lookPitch = 0; zoom = 1; T = 0; warpI = 0; $('warp').textContent = 1;
  $('hud').classList.remove('hidden'); $('pmenu').classList.add('hidden'); $('sresume').classList.remove('hidden'); $('result').classList.add('hidden'); paused = false; inMenu = false;
  $('thr').value = 0; $('tipbox').classList.remove('hidden'); setView(0); updateHelp();
  say('Cap sur la bouée en faisceau jaune. Gaz : ↑/↓, foils : F. Visez la sobriété !', 5);
}

// ---------- caméras ----------
const VIEWS = ['Poursuite arrière', 'Poste de barre', 'Étrave', 'Vue du dessus'];
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler();
function setView(i) { viewIdx = ((i % VIEWS.length) + VIEWS.length) % VIEWS.length; lookYaw = lookPitch = 0; $('viewName').textContent = `${viewIdx + 1} · ${VIEWS[viewIdx]}`; }
function cameras(dt) {
  const s = R.s; let fov = 62; R.tilt.updateWorldMatrix(true, false);
  if (viewIdx === 1 || viewIdx === 2) {
    const a = viewIdx === 1 ? R.model.userData.anchors.helm : R.model.userData.anchors.bow; camera.position.copy(a).applyMatrix4(R.tilt.matrixWorld);
    R.tilt.getWorldQuaternion(Q1); camera.quaternion.copy(Q1);
    camera.quaternion.multiply(new THREE.Quaternion().setFromEuler(E1.set(-0.04 + lookPitch, -Math.PI / 2 - lookYaw, 0, 'YXZ'))); fov = 72 / zoom;
  } else {
    let eye; const tgt = V2.set(s.x, 1.6, s.y);
    if (viewIdx === 0) { chaseYaw += wrap(s.h - chaseYaw) * Math.min(1, dt * 2); const d = 17 * zoom, ang = chaseYaw + Math.PI + 0.35 + lookYaw; eye = V1.set(s.x + Math.cos(ang) * d, 5 + 3 * zoom + lookPitch * 8, s.y + Math.sin(ang) * d); }
    else { eye = V1.set(s.x, 60 * zoom + 12, s.y + 0.01); tgt.set(s.x, 0, s.y); fov = 55; }
    camera.position.copy(eye); M4.lookAt(eye, tgt, new THREE.Vector3(0, 1, 0)); camera.quaternion.setFromRotationMatrix(M4);
  }
  if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const wy = waveHeight(R.ws, camera.position.x, camera.position.z, T) + 0.3; if (camera.position.y < wy) camera.position.y = wy;
}

// ---------- conseils pédagogiques ----------
function tip(g) {
  const s = g.s, kn = s.u / KN, Rr = s.R || resistance(s.u, s.fd), sunny = g.shadowK > 0.8;
  if (s.limp === 2) return `<b>Batterie quasi vide.</b> Il ne reste que le solaire pour avancer (${s.pSolar.toFixed(1)} kW moins ${P.hotel} kW pour le bord). Cherchez le soleil, évitez les ombres de nuage.`;
  if (s.limp === 1) return `<b>Batterie sous 10 %.</b> Le BMS bride les moteurs à 6 kW pour protéger les cellules : plus de déjaugeage possible.`;
  if (g.shadowK < 0.5) return `<b>Sous un nuage noir</b> : les panneaux ne donnent plus que ${(g.shadowK * 100).toFixed(0)} % (lumière diffuse). Ralentissez pour limiter la décharge ou sortez de l'ombre par le côté (ombre dessinée sur l'eau).`;
  if (s.fd > 0.5 && kn < 7) return `<b>Foils sortis à basse vitesse</b> : ils ne portent presque rien (${(Rr.phi * 100).toFixed(0)} % du poids) et ajoutent de la traînée de mât. Rentrez-les (F) sous ≈ 10 nd.`;
  if (kn > 7 && kn < 13 && s.fd < 0.5) return `<b>Bosse de résistance</b> (nombre de Froude ≈ 0,6) : la coque creuse sa propre vague, la traînée est maximale. Pour la franchir : gaz, ou sortez les foils (F) qui la soulageront.`;
  if (Rr.phi > 0.25) return `<b>Déjaugeage</b> : les foils portent ${(Rr.phi * 100).toFixed(0)} % du poids, les coques sortent de l'eau, la traînée de vague et de frottement chute. Mais à ${kn.toFixed(0)} nd, ${s.pElec.toFixed(0)} kW : la batterie se vide en ${(s.soc / Math.max(0.1, s.pBatt) * 60).toFixed(0)} min.`;
  if (kn > 3.5 && kn < 6.5) return `<b>Zone éco.</b> À ${kn.toFixed(1)} nd les moteurs prennent ${s.pElec.toFixed(1)} kW pour ${s.pSolar.toFixed(1)} kW de solaire : on est presque autonome. La consommation d'une coque croît à peu près comme la vitesse au cube.`;
  if (kn < 1.5) return `Au point mort, les panneaux rechargent la batterie : <b>${s.pSolar.toFixed(1)} kW</b> de production contre ${P.hotel} kW de bord${sunny ? '' : ' (ombre !)'}.`;
  return `Chaque nœud de plus coûte de plus en plus : comparez la puissance moteur (kW) à la production solaire dans le bloc Énergie.`;
}

// ---------- boucle ----------
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1);
  if (!R || !ENV) return;
  const run = !paused && !inMenu && !R.done, g = R, s = g.s, warp = WARPS[warpI];
  if (run) {
    T += dt; g.t += dt * warp;
    const steer = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), dThr = ((keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0)) * 0.35;
    const wdt = dt * warp; g.acc += wdt;
    while (g.acc >= DT) {
      updateWind(g.wind, DT); const wl = windAt(g.wind, s.x, s.y), wv = windVector(wl);
      g.clouds.update(DT, s.x, s.y); g.shadowK = g.clouds.shadowK(s.x, s.y);
      stepSolar(s, { elev: g.elev, cloudK: g.shadowK, wind: wv }, { steer, dThr, foil: g.foilOn ? 1 : 0, thrSet: g.thrSet }, DT); g.thrSet = null;
      g.acc -= DT;
      const c = g.course, p = c.pts[c.next]; if (p && Math.hypot(s.x - p.x, s.y - p.y) < c.R) { c.next++; paintCourse(c); if (c.next >= c.pts.length) finish(); else say(`Bouée ${c.next}/${c.pts.length} validée ✓`, 2.5); }
      if (g.done) break;
    }
    if (dThr) $('thr').value = Math.round(s.thrCmd * 100);
    if (g.msgT > 0) { g.msgT -= dt; if (g.msgT <= 0) $('smsg').style.opacity = 0; }
  }
  // ----- scène -----
  const f = g.float.update(dt, g.ws, T, s.x, s.y, s.h, s.rollExt, 0);
  const hump = 0.05 * Math.max(0, Math.min(1, (s.u / KN - 3) / 2)) * (1 - Math.max(0, Math.min(1, (s.u / KN - 8) / 5)));
  g.boat.position.set(s.x, f.z + s.phi * 0.42, s.y); g.boat.rotation.y = -s.h;
  g.tilt.rotation.set(f.r + s.r * s.u * 0.012, 0, f.p + hump + clamp(s.ax * 0.025, -0.05, 0.06));
  g.model.userData.animate(s.fd, s.phi, s.thr, dt * (run ? 1 : 0));
  for (const m of g.world.marks) { const dx = ((m.x - s.x) % PERIOD + PERIOD * 1.5) % PERIOD - PERIOD / 2, dy = ((m.y - s.y) % PERIOD + PERIOD * 1.5) % PERIOD - PERIOD / 2; m.m.position.set(s.x + dx, -2, s.y + dy); }
  g.world.mtn.position.set(s.x, 0, s.y);
  g.course.meshes.forEach(m => { m.b.position.y = waveHeight(g.ws, m.b.position.x, m.b.position.z, T) * 0.6; m.beam.material.opacity = 0.16 + 0.08 * Math.sin(T * 3); });
  // écume : étrave de chaque coque, sillage ; quand les coques sont sorties de l'eau il ne reste que celui des foils
  g.emitT -= dt; if (run && g.emitT <= 0 && s.speed > 0.4) {
    g.emitT = 0.05; const c = Math.cos(s.h), sn = Math.sin(s.h), se = Math.min(s.speed, 10), wet = 1 - s.phi * 0.85, zc = P.B / 2 - 0.4;
    for (const sg of [-1, 1]) { const bx = s.x + c * P.L * 0.4 - sn * sg * zc, by = s.y + sn * P.L * 0.4 + c * sg * zc;
      foam.emit(T, bx, by, -sn * sg * se * 0.25, c * sg * se * 0.25, 0.6 + se * 0.15, 1.2, 2.2 + se * 0.5, Math.min(0.5, se * 0.1) * wet);
      foam.emit(T, s.x - c * P.L * 0.45 - sn * sg * zc, s.y - sn * P.L * 0.45 + c * sg * zc, c * s.u * 0.1, sn * s.u * 0.1, 1.0, 1.6, 4 + se * 0.4, 0.3 * (0.4 + wet)); }
  }
  foam.update(T, ENV.light);
  cameras(dt);
  const U = ENV.water.material.uniforms, w = g.wind, th = w.cfg.fromDeg * D2R;
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100; U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = 1;
  U.uBoat.value.set(s.x, s.y, Math.cos(s.h), Math.sin(s.h)); U.uBoatDim.value.set(0.01, 0.01, 0); U.uTwin.value = 0;
  ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  ENV.sky.update(camera.position, V2.set(s.x, 0, s.y), U.uWindT.value, w.kn * KN, T);
  g.hudT -= dt; if (g.hudT <= 0) { g.hudT = 0.1; updateHud(run); }
  ENV.post.render(dt);
}
frame();

// ---------- instruments ----------
const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function updateHud(run) {
  const g = R, s = g.s, kn = s.u / KN, c = g.course, nm = s.dist / 1852, netWh = s.E.batt * 1000;
  const whnm = kn > 1 ? (s.pElec + P.hotel) * 1000 / kn : null, auto = s.pBatt > 0.05 ? s.soc / s.pBatt : Infinity;
  $('dSog').textContent = Math.abs(kn).toFixed(1).replace(/^-/, ''); $('dHdg').textContent = String(Math.round(((s.h / D2R + 90) % 360 + 360) % 360)).padStart(3, '0') + '°'; $('dRud').textContent = (s.rud / D2R).toFixed(0) + '°';
  $('thrV').textContent = Math.round(s.thr * 100) + ' %';
  const pct = s.soc / P.battery * 100; $('batFill').style.width = pct + '%'; $('batFill').style.background = pct < 10 ? '#ff5d5d' : pct < 25 ? '#ffd166' : 'linear-gradient(90deg,#35e08a,#9be564)';
  $('batKwh').textContent = s.soc.toFixed(1); $('batPct').textContent = `/ ${P.battery} kWh · ${pct.toFixed(0)} %`;
  $('fSol').textContent = s.pSolar.toFixed(2); $('fMot').textContent = s.pElec.toFixed(1); $('fHot').textContent = P.hotel.toFixed(2); $('fNet').textContent = (-s.pBatt >= 0 ? '+' : '−') + Math.abs(s.pBatt).toFixed(1);
  $('dWhnm').textContent = whnm ? Math.round(whnm) + ' Wh/nm' : '—'; $('dAuto').textContent = isFinite(auto) ? (auto * 60 < 90 ? Math.round(auto * 60) + ' min' : auto.toFixed(1) + ' h') : '∞ (charge)';
  $('dRange').textContent = isFinite(auto) ? (auto * kn).toFixed(1) + ' nm' : '∞';
  $('dCloud').textContent = (g.shadowK < 0.9 ? '☁ ' : '☀ ') + Math.round(g.shadowK * 100) + ' %';
  $('dThrust').textContent = Math.round(s.thrust) + ' N'; $('dRes').textContent = s.R ? Math.round(s.R.total) + ' N' : '0'; $('dFn').textContent = (s.R ? s.R.Fn : 0).toFixed(2);
  $('dFoil').textContent = s.fd < 0.05 ? 'rentrés' : (s.R ? (s.R.phi * 100).toFixed(0) + ' % portance' : '…');
  const fb = $('foilBtn'); fb.textContent = g.foilOn ? (s.R && s.R.phi > 0.3 ? 'FOILS : déjaugé' : 'Foils sortis') : 'Foils rentrés (F)'; fb.classList.toggle('on', !!g.foilOn); fb.classList.toggle('fly', !!(s.R && s.R.phi > 0.3));
  // mission
  const nx = c.pts[c.next], dN = nx ? Math.hypot(nx.x - s.x, nx.y - s.y) : 0, D = c.dist / (5 * KN), dl = D;
  const scoreNow = score(g);
  $('mission').innerHTML = `<h3>☀ ${COURSES[cfg.course].n}</h3><div class="kv"><span>Bouée suivante</span><b>${Math.min(c.next + 1, 6)} / 6 · ${Math.round(dN)} m</b></div>
    <div class="bar"><u style="width:${100 * c.next / 6}%"></u></div>
    <div class="kv"><span>Temps</span><b>${fmtT(g.t)} <small style="color:#9db0c3">/ objectif ${fmtT(dl)}</small></b></div>
    <div class="kv"><span>Distance parcourue</span><b>${nm.toFixed(2)} nm</b></div>
    <div class="kv"><span>Énergie nette tirée</span><b>${netWh.toFixed(0)} Wh ${nm > 0.05 ? `· ${(netWh / nm).toFixed(0)} Wh/nm` : ''}</b></div>
    <div class="kv"><span>Solaire récolté</span><b>${(s.E.solar * 1000).toFixed(0)} Wh</b></div>
    <div class="kv"><span>Score provisoire</span><b style="color:#ffd166">${scoreNow.total.toFixed(0)} / 1000</b></div>`;
  $('tipbox').innerHTML = tip(g);
  // alerte nuage
  const na = g.clouds.nearestAhead(s.x, s.y, s.h), W = $('warn');
  if (na && g.shadowK > 0.8 && na.d < 700) { W.textContent = `☁ Nuage noir à ${Math.round(na.d)} m devant : production divisée par 7`; W.classList.remove('hidden'); } else W.classList.add('hidden');
  if (run) { graphData.push({ t: g.t, mot: s.pElec, sol: s.pSolar, soc: pct }); if (graphData.length > 1200) graphData.shift(); }
  drawGraph(); drawMini();
}
function drawGraph() {
  const cv = $('cGraph'), x = cv.getContext('2d'), W = cv.width, H = cv.height; x.clearRect(0, 0, W, H); if (graphData.length < 2) return;
  const t1 = graphData[graphData.length - 1].t, t0 = t1 - 120, pts = graphData.filter(p => p.t >= t0);
  const mx = Math.max(2, ...pts.map(p => p.mot)) * 1.1, top = 70, sx = t => (t - t0) / 120 * W;
  x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, 0, W, top); x.fillRect(0, top + 8, W, H - top - 8);
  x.font = '10px system-ui'; x.fillStyle = '#9db0c3'; x.fillText(mx.toFixed(0) + ' kW', 4, 11); x.fillText('0', 4, top - 3); x.fillText('batterie 0–100 %', 4, H - 3); x.fillText('−2 min', 4, top + 20 - 12 + 12); x.fillText('maintenant', W - 54, top + 20);
  const line = (key, col, fill, h0, hh, max) => { x.beginPath(); pts.forEach((p, i) => { const X = sx(p.t), Y = h0 + hh - hh * clamp(p[key] / max, 0, 1); i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.strokeStyle = col; x.lineWidth = 2; x.stroke(); if (fill) { x.lineTo(sx(pts[pts.length - 1].t), h0 + hh); x.lineTo(sx(pts[0].t), h0 + hh); x.closePath(); x.fillStyle = fill; x.fill(); } };
  line('sol', '#ffd166', 'rgba(255,209,102,.25)', 0, top, mx); line('mot', '#ff8a5c', null, 0, top, mx); line('soc', '#5ee3d0', 'rgba(94,227,208,.15)', top + 8, H - top - 8, 100);
}
function drawMini() {
  const cv = $('cMini'), x = cv.getContext('2d'), W = cv.width, g = R, s = g.s, k = W / 2200, cx = W / 2, cy = W / 2;
  const P2 = (X, Y) => [cx + (X - s.x) * k, cy + (Y - s.y) * k]; x.clearRect(0, 0, W, W);
  x.fillStyle = 'rgba(20,70,100,.85)'; x.fillRect(0, 0, W, W); x.strokeStyle = 'rgba(255,255,255,.12)'; for (const r of [500, 1000]) { x.beginPath(); x.arc(cx, cy, r * k, 0, 7); x.stroke(); }
  for (const c of g.clouds.list) { const o = g.clouds.shadowCenter(c), [X, Y] = P2(o.x, o.y); x.fillStyle = c.dark ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.2)'; x.beginPath(); x.arc(X, Y, c.r * k, 0, 7); x.fill(); const [cx2, cy2] = P2(c.x, c.y); x.strokeStyle = c.dark ? '#c6ccd6' : '#e8edf3'; x.setLineDash([3, 3]); x.beginPath(); x.arc(cx2, cy2, c.r * k, 0, 7); x.stroke(); x.setLineDash([]); }
  const c = g.course; x.strokeStyle = 'rgba(255,209,102,.5)'; x.beginPath(); x.moveTo(...P2(0, 0)); c.pts.forEach(p => x.lineTo(...P2(p.x, p.y))); x.stroke();
  c.pts.forEach((p, i) => { const [X, Y] = P2(p.x, p.y); x.fillStyle = i < c.next ? '#35c27a' : i === c.next ? '#ffd166' : '#d9442b'; x.beginPath(); x.arc(X, Y, i === c.next ? 5 : 3.5, 0, 7); x.fill(); });
  x.save(); x.translate(cx, cy); x.rotate(s.h); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(9, 0); x.lineTo(-6, -5); x.lineTo(-6, 5); x.closePath(); x.fill(); x.restore();
  const th = cfg.wdir * D2R; x.save(); x.translate(W - 24, 24); x.rotate(Math.atan2(Math.cos(th), -Math.sin(th))); x.strokeStyle = '#9fe8ff'; x.lineWidth = 2; x.beginPath(); x.moveTo(-10, 0); x.lineTo(10, 0); x.lineTo(5, -4); x.moveTo(10, 0); x.lineTo(5, 4); x.stroke(); x.restore();
  x.fillStyle = '#cfe3ef'; x.font = '10px system-ui'; x.fillText('ombres des nuages (pointillé : nuage)', 4, W - 4);
}

// ---------- score ----------
function score(g) {
  const s = g.s, nm = Math.max(0.05, s.dist / 1852), whnm = s.E.batt * 1000 / nm, D = g.course.dist / (5 * KN);
  const e = 600 * clamp((600 - whnm) / 600, 0, 1), tm = 400 * clamp((D - g.t) / (0.7 * D), 0, 1);
  return { whnm, e, tm, total: g.course.next >= 6 ? (g.t > 2 * D ? (e + tm) / 2 : e + tm) : (e + tm) * (g.course.next / 6) };
}
function finish() {
  const g = R; g.done = true; const sc = score(g), s = g.s, stars = sc.total >= 850 ? 3 : sc.total >= 650 ? 2 : sc.total >= 400 ? 1 : 0;
  $('result').querySelector('.card').innerHTML = `<h2>Parcours terminé</h2><div class="big">${sc.total.toFixed(0)} <small style="font-size:18px">/ 1000</small></div><div style="font-size:26px;letter-spacing:6px">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
  <table><tr><td>Temps</td><td>${fmtT(g.t)} (objectif ${fmtT(g.course.dist / (5 * KN))})</td></tr><tr><td>Distance</td><td>${(s.dist / 1852).toFixed(2)} nm</td></tr>
  <tr><td>Consommation moteurs</td><td>${(s.E.prop * 1000).toFixed(0)} Wh</td></tr><tr><td>Solaire récolté</td><td>${(s.E.solar * 1000).toFixed(0)} Wh</td></tr><tr><td>Bord (frigo, instruments)</td><td>${(s.E.hotel * 1000).toFixed(0)} Wh</td></tr>
  <tr><td>Énergie nette tirée de la batterie</td><td>${(s.E.batt * 1000).toFixed(0)} Wh (${sc.whnm.toFixed(0)} Wh/nm)</td></tr><tr><td>Batterie restante</td><td>${s.soc.toFixed(1)} kWh</td></tr></table>
  <p class="mini">Score = 600 pts d'énergie (600 Wh/nm ou plus : 0 ; production ≥ consommation : 600) + 400 pts de temps (en deçà de l'objectif calé sur 5 nd). Plus de deux fois l'objectif : score divisé par 2.</p>
  <button class="go" id="again">Rejouer</button><button class="go sec" id="tomenu">Menu</button>`;
  $('result').classList.remove('hidden'); $('again').onclick = () => startRun(); $('tomenu').onclick = () => { $('result').classList.add('hidden'); openMenu(); };
}

// ---------- entrées, menu, aide ----------
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type === 'range' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.target.blur();
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (inMenu) return; keys.add(k);
  if (k === 'h') toggleHelp(); else if (k === 'm' || k === 'escape') openMenu();
  else if (k >= '1' && k <= '4') setView(+k - 1);
  else if (k === 'f' && R) toggleFoil();
  else if (k === 'x' && R) { R.thrSet = 0; $('thr').value = 0; }
  else if (k === 't') { warpI = (warpI + 1) % WARPS.length; $('warp').textContent = WARPS[warpI]; }
  else if (k === 'r' && R) startRun();
  else if (k === ' ' && R) paused = !paused;
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
function toggleFoil() { R.foilOn = !R.foilOn; say(R.foilOn ? 'Foils en cours de sortie (≈ 4 s).' : 'Foils en cours de rentrée.', 2); }
$('foilBtn').onclick = () => R && toggleFoil();
$('thr').oninput = e => { if (R) R.thrSet = +e.target.value / 100; };
let drag = null; $('c').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag || inMenu) return; lookYaw -= (e.clientX - drag.x) * 0.005; lookPitch = clamp(lookPitch + (e.clientY - drag.y) * 0.004, -0.8, 0.8); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('wheel', e => { if (inMenu || e.target.closest('#energy,#mission,#speedo')) return; zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.4, 2.5); }, { passive: true });

function updateHelp() {
  $('help').innerHTML = `<h2 style="margin:0 0 6px">Aide — catamaran solaire</h2>
<h3>Commandes</h3><table><tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>gaz (de −25 % en marche arrière à 100 %). <kbd>X</kbd> : gaz à zéro. Le curseur « gaz » fonctionne aussi à la souris.</td></tr>
<tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>barre. Les deux moteurs-pods s'orientent ; à basse vitesse la barre agit surtout par la poussée.</td></tr>
<tr><td><kbd>F</kbd></td><td>sortir / rentrer les foils (≈ 4 s). Ils déjaugent le bateau au-dessus de ≈ 10 nd.</td></tr>
<tr><td><kbd>1</kbd>–<kbd>4</kbd> · <kbd>T</kbd></td><td>vues · accélérer le temps ×1/2/4/8 (utile en mode éco, où un tour dure 20 min)</td></tr><tr><td><kbd>R</kbd> <kbd>Espace</kbd> <kbd>M</kbd></td><td>recommencer · pause · menu</td></tr></table>
<h3>But du jeu</h3><p>Contourner les six bouées (la jaune est la suivante) en tirant le moins d'énergie nette de la batterie. Les panneaux produisent au mieux 1,1 kW (1,6 kWp) : à ≈ 4–5 nd les moteurs consomment à peu près autant, on avance « gratuitement ». Les <b>nuages noirs</b> divisent la production par 7 : leur <b>ombre</b> (décalée à l'opposé du soleil) est dessinée sur l'eau et sur la mini-carte. Batterie sous 10 % : moteurs bridés à 6 kW ; vide : il ne reste que le solaire.</p>
<h3>Hypothèses et sources</h3><p>Base : <a href="https://seazen.fr/fr/constructeur-bateau-solaire/" style="color:#5ee3d0">SeaZen SRE23</a> (7,5 × 2,5 m, 1,8 t, 1,6 kWp, batterie 5–23 kWh, moteur 3–20 kW, 2–12 nd). Le site ne donne ni surface de panneaux, ni autonomie, ni foils : les <b>foils, les 2 × 20 kW et les 20 nœuds sont une extrapolation du jeu</b>, masse portée à 2,0 t. Résistance = frottement ITTC-57 + vague par nombre de Froude (coefficients calés, pas mesurés) ; foils : portance ∝ vitesse², finesse 16. Soleil : 1000·sin(h)^1,15 W/m² panneau à plat × rendement 0,82 ; nuage noir : 14 % (lumière diffuse, ordre de grandeur). Bord : 0,28 kW.</p>`;
}
function toggleHelp() { $('helpov').classList.toggle('hidden'); paused = !$('helpov').classList.contains('hidden'); }
$('helpov').onclick = e => { if (e.target === $('helpov')) toggleHelp(); };
function openMenu() { inMenu = true; paused = true; $('pmenu').classList.remove('hidden'); $('hud').classList.add('hidden'); refreshMenu(); }
function mk(parent, items, key, render) { const el = $(parent); el.innerHTML = ''; items.forEach((it, i) => { const d = document.createElement('div'); d.className = 'opt' + (it.off ? ' off' : ''); d.innerHTML = render(it, i); d._v = it.v ?? i; d._k = key; if (it.href) d.onclick = () => { location.href = it.href; }; else if (!it.off) d.onclick = () => { cfg[key] = d._v; refreshMenu(); }; el.appendChild(d); }); }
mk('boats', [{ v: 'solar', t: 'Catamaran solaire', d: '7,5 m · 1,6 kWp · batterie 23 kWh · foils, 20 nd' }, { href: 'kiteboat.html', t: 'Kiteboat SP80 →', d: 'Trimaran à kite qui planche, sans foil · pilotage du kite façon Aether Swiss Kite · couloir de 500 m' }, { off: 1, t: 'Trimaran volant SVR Lazartigue', d: 'Bientôt' }, { off: 1, t: 'IMOCA Initiatives-Cœur', d: 'Bientôt' }], 'boat', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('courses', COURSES, 'course', o => `<b>${o.n}</b><span>${o.d}</span>`);
mk('tods', TODS.map(k => ({ v: k, t: TOD[k].n })), 'tod', o => `<b>${o.t}</b>`);
mk('cloudsOpt', CLOUDS, 'clouds', o => `<b>${o.n}</b><span>${o.d}</span>`);
function refreshMenu() {
  document.querySelectorAll('#pmenu .opt').forEach(d => d.classList.toggle('on', d._k && cfg[d._k] === d._v));
  $('sknv').textContent = cfg.wkn + ' nd'; $('swavev').textContent = cfg.wave + ' cm'; $('ssocv').textContent = cfg.soc.toFixed(1) + ' kWh (' + Math.round(cfg.soc / P.battery * 100) + ' %)'; $('sdirv').textContent = cfg.wdir + '°';
}
[['skn', 'wkn'], ['swave', 'wave'], ['ssoc', 'soc'], ['sdir', 'wdir']].forEach(([id, k]) => { $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
$('sgo').onclick = () => startRun(); $('sresume').onclick = () => { inMenu = false; paused = false; $('pmenu').classList.add('hidden'); $('hud').classList.remove('hidden'); };
refreshMenu();
