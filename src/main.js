import * as THREE from 'three';
import { BOATS, CATS, makeParams, KN, isRib, isCat, isYacht, catGeom } from './physics/boats.js';
import { createState, stepSim, LIM_DECEL } from './physics/sim.js';
import { createWind, updateWind, windAt, windVector } from './physics/wind.js';
import { waveSet, waveHeight, shelterAt } from './physics/wave.js';
import { createSlam, stepSlam } from './physics/seaway.js';
import { createDyn, stepDyn } from './physics/dynamics.js';
import { buildLayout, parkingStatus, berthGap, wrapPi } from './world/layout.js';
import { buildBay, BAY_PORTS } from './world/bay.js';
import { buildWorld } from './world/scene.js';
import { createSky, TOD } from './render/sky.js';
import { createWater, setWaves, bakeShore } from './render/water.js';
import { FloatMotion } from './render/float.js';
import { createFoam, createSplash } from './render/effects.js';
import { createPost } from './render/post.js';
import { createBoatModel } from './render/boatModel.js';
import { createRibModel } from './render/ribModel.js';
import { createCatModel } from './render/catModel.js';
import { createYachtModel } from './render/yachtModel.js';
import { createFenders, evenLayout, presetLayout, fenderBodies, F_MIN, F_MAX } from './render/fenders.js';
import { Sound } from './audio.js';
import { createMob, stepMob, mobBearing, MOB } from './physics/mob.js';
import { boatKind, helpHtml, menuHint } from './help.js';
import { createThumbs } from './render/thumbs.js';
import { placeMarker, fmtDist } from './marker.js';
import { cleatsOf, createMooring, attach, detach, setTension, secure, stepMooring, tensionPct, judge, LINES } from './physics/mooring.js';
import { depthAt as depthAtX, createAnchor, stepAnchor, localWind, createFleet, stepFleet, chainProfile, fairleadH } from './physics/anchor.js';
import { TRAFFIC_MODES, reserveBerths, createTraffic, stepTraffic } from './physics/traffic.js';
import { lessonScenario } from './academy/lessons.js';
import { initAcademy } from './academy/ui.js';
import { demoChoice, createDemo, demoInput } from './academy/demo.js';
// réglages du pilote de démonstration, un fichier par exercice (src/academy/tuned/<id>.json)
const TUNED = Object.fromEntries(Object.entries(import.meta.glob('./academy/tuned/*.json', { eager: true })).map(([k, v]) => [k.split('/').pop().replace('.json', ''), v.default || v]));

const $ = id => document.getElementById(id);
const cfg = { boat: 2, prop: 'fixed', rud: 1, wdir: 200, wkn: 12, amp: 0.1, per: 2.7, gust: 35, shift: 10, ex: 'B', port: 'beaulieu', moor: 1, traffic: 'none', tod: 'soir', q: 'haut' };

// ---------- rendu ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
window.__r = renderer; window.__cam = () => camera; window.__G = () => G; window.__scr = (x, y, z) => { camera.updateMatrixWorld(); return scr(new THREE.Vector3(x, y, z)); }; renderer.info.autoReset = false;   // compteurs cumulés sur toutes les passes d'une image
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
  const water = createWater(cfg.q, renderer.getDrawingBufferSize(new THREE.Vector2())); water.renderOrder = 20; scene.add(water);   // dessinée après les masques d'eau des coques
  const U = water.material.uniforms;
  U.uSunDir.value.copy(sky.dir); U.uSunCol.value.set(t.sun).multiplyScalar(t.sunI * 0.4); U.uFogCol.value.set(t.hor); U.uFogNear.value = 220; U.uFogFar.value = 1700;
  U.uDeep.value.set(t.deep); U.uShallow.value.set(t.shal);
  const post = createPost(renderer, scene, camera, cfg.q); post.setSize(innerWidth, innerHeight);
  if (t.night) { post.grade.uniforms.uWarm.value.set(0.93, 0.98, 1.07); post.grade.uniforms.uSat.value = 1.0; post.bloom.strength = 0.55; post.bloom.threshold = 1.0; }
  ENV = { tod: cfg.tod, q: cfg.q, sky, water, post, night: !!t.night, light: t.night ? 0.3 : 0.55 + 0.15 * t.sunI };
  return true;
}
function resize() {
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (!ENV) return;
  ENV.post.setSize(innerWidth, innerHeight);
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2()), k = ENV.water.userData.scale;
  ENV.water.getRenderTarget().setSize(Math.round(sz.x * k), Math.round(sz.y * k));
}
addEventListener('resize', () => { resize(); layoutHud(); });
// bandeau central : centré, sauf si l'écran est trop étroit -> glissé à gauche du panneau de commandes
function layoutHud() {
  const bot = $('bot'), ctl = $('ctl'); if ($('hud').classList.contains('hidden')) return;
  const bw = bot.offsetWidth, cw = ctl.offsetWidth, c = Math.max(14 + bw / 2, Math.min(innerWidth / 2, innerWidth - 14 - cw - 14 - bw / 2));
  bot.style.left = c + 'px';
}

// ---------- menu ----------
function wavesLabel() {
  const f = v => String(Math.round(v * 10) / 10).replace('.', ','), ws = waveSet(0, 0, undefined, { ampM: cfg.amp, periodS: cfg.per });
  $('wampv').textContent = `${f(cfg.amp)} m (creux ${f(2 * cfg.amp)} m)`; $('wperv').textContent = f(cfg.per) + ' s';
  $('wlim').hidden = !ws.limited;
  if (ws.limited) $('wlim').textContent = `À ${f(cfg.per)} s, la vague déferlerait : amplitude limitée à ${ws.H / 2 < 1 ? String(Math.round(ws.H * 50) / 100).replace('.', ',') : f(ws.H / 2)} m. Allongez la période pour des vagues plus hautes.`;
}
const mk = (parent, items, key, render) => { const el = $(parent); el.innerHTML = ''; items.forEach((it, i) => { const d = document.createElement('div'); d.className = 'opt'; d.innerHTML = render(it, i); d.onclick = () => { cfg[key] = it.v !== undefined ? it.v : i; if (key === 'ex' && cfg.ex === 'K') { cfg.wdir = 90; cfg.wkn = Math.max(cfg.wkn, 12); $('wdir').value = cfg.wdir; $('wkn_i').value = cfg.wkn; } refreshMenu(); }; d._v = it.v !== undefined ? it.v : i; d._key = key; el.appendChild(d); }); };
function refreshMenu() {
  const rib = isRib(BOATS[cfg.boat]), cat = isCat(BOATS[cfg.boat]), yac = isYacht(BOATS[cfg.boat]);
  if (cfg.port === 'stjean' && cfg.ex === 'D') cfg.ex = 'C';   // Saint-Jean n'a pas d'allée en L
  if (yac && 'ABC'.includes(cfg.ex)) cfg.ex = 'Q';   // le yacht n'entre pas dans les places : accostage au ponton visiteur
  document.querySelectorAll('.opt').forEach(d => { d.classList.toggle('on', cfg[d._key] === d._v); d.classList.toggle('dis', ((rib || yac) && (d._key === 'prop' || d._key === 'rud')) || (cat && d._key === 'rud') || (yac && d._key === 'ex' && 'ABC'.includes(d._v)) || (cfg.port === 'stjean' && d._key === 'ex' && d._v === 'D')); });
  $('ribnote').textContent = rib ? '— sans objet : le semi-rigide gouverne en orientant son hors-bord' : yac ? '— sans objet : hélices d\'arbre à pas fixe' : cat ? '— des deux moteurs' : '';
  $('exnote').textContent = yac ? '— le yacht ne tient pas dans les places : ponton visiteur ou homme à la mer' : '';
  $('menuhint').innerHTML = menuHint(yac ? 'yacht' : cat ? 'cat' : rib ? 'rib' : 'mono');
  $('rudnote').textContent = cat ? '— sans objet : un safran par coque, derrière son hélice' : yac ? '— sans objet : un safran derrière chaque hélice' : ''; $('wdirv').textContent = cfg.wdir + '° ' + ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(cfg.wdir / 45) % 8]; $('wknv').textContent = cfg.wkn + ' nd'; wavesLabel(); $('wgustv').textContent = cfg.gust + ' %'; $('wshiftv').textContent = '± ' + cfg.shift + '°'; }
mk('boats', BOATS.filter(b => !isCat(b) && !isYacht(b)).map(b => ({ ...b, v: BOATS.indexOf(b) })), 'boat', b => `<i class="th" data-b="${b.v}"></i><b>${b.name}</b><span>${isRib(b) ? `${b.loa} m · flotteurs<br>largeur ${b.beam} m · ${b.disp} kg<br>hors-bord ${b.hp} ch` : `${b.ft} ft · ${b.loa} m<br>largeur ${b.beam} m · ${b.disp} kg<br>moteur ~${b.hp} ch`}</span>`);
mk('yachts', BOATS.filter(isYacht).map(b => ({ ...b, v: BOATS.indexOf(b) })), 'boat', b => `<i class="th" data-b="${b.v}"></i><b>${b.name}</b><span>${b.loa} m · ${b.disp / 1000} t<br>largeur ${b.beam} m · ${b.vmaxKn} nd<br>2 × ${b.hp} ch · propulseur ${b.btKgf} kgf</span>`);
mk('cats', CATS.map(b => ({ ...b, v: BOATS.indexOf(b) })), 'boat', b => `<i class="th" data-b="${b.v}"></i><b>${b.name}</b><span>${b.ft} ft · ${b.loa} m<br>largeur ${b.beam} m · ${b.disp} kg<br>2 moteurs ~${b.hp} ch</span>`);
mk('prop', [{ v: 'fixed', t: 'Fixe', d: 'Pleine efficacité en marche arrière, effet d\'hélice marqué.' }, { v: 'folding', t: 'Repliable', d: 'Marche arrière plus faible ; les pales mettent un instant à s\'ouvrir.' }], 'prop', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('rud', [{ v: 1, t: '1 safran', d: 'Dans le flux de l\'hélice : un coup de gaz fait tourner l\'arrière à l\'arrêt.' }, { v: 2, t: '2 safrans', d: 'De part et d\'autre de l\'hélice : pas de flux, peu d\'effet sans vitesse.' }], 'rud', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('portrow', [{ v: 'beaulieu', t: BAY_PORTS.beaulieu.name, d: BAY_PORTS.beaulieu.desc }, { v: 'stjean', t: BAY_PORTS.stjean.name, d: BAY_PORTS.stjean.desc }, { v: 'generic', t: 'Marina générique', d: 'L\'ancienne carte : une seule marina, sans la baie.' }], 'port', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('ex', [{ v: 'A', t: 'Allée A — large', d: 'Allée ≈ 2 longueurs de bateau, places avec 1,4 m de jeu total. Pour débuter.' }, { v: 'B', t: 'Allée B — moyenne', d: 'Allée ≈ 1,5 longueur, places avec 1,0 m de jeu.' }, { v: 'C', t: 'Allée C — étroite', d: 'Allée ≈ 1,25 longueur, places avec 0,7 m de jeu. Pour experts.' }, { v: 'D', t: 'Allée D — en L', d: 'Couloir d\'entrée, puis un coude à 90° vers l\'est : places de chaque côté du bras, perpendiculaires aux autres. Pour experts.' }, { v: 'Q', t: 'Ponton visiteur', d: 'Accostage le long du ponton, sans place.' }, { v: 'K', t: 'Mouillage', d: 'Mouillez l\'ancre près de la falaise, parmi une dizaine de bateaux. Réglez la longueur de chaîne (O / L) et vérifiez que l\'ancre croche. Vent d\'est conseillé : la falaise y crée un rotor.' }, { v: 'M', t: 'Homme à la mer', d: 'Au large, devant le port : accélérez, un équipier tombe à l\'eau. Revenez le récupérer le long du bord, moteur au point mort.' }], 'ex', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('moorrow', [{ v: 0, t: 'Sans amarres', d: 'Réussi dès que le bateau est bien placé.' }, { v: 1, t: 'Avec amarres', d: 'À moins de 5 m de la place, frappez les 4 aussières sur les taquets, puis réglez-les.' }], 'moor', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('traffic', Object.entries(TRAFFIC_MODES).map(([k, t]) => ({ v: k, t: t.n, d: t.d })), 'traffic', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('tod', Object.entries(TOD).map(([k, t]) => ({ v: k, t: t.n, d: { matin: 'Lumière rasante et fraîche.', midi: 'Soleil haut, ombres courtes.', soir: 'Lumière dorée, ombres longues.', coucher: 'Ciel orangé, lampadaires allumés.', nuit: 'Clair de lune, feux de navigation, phares à éclats, projecteur de pont.' }[k] })), 'tod', o => `<b>${o.t}</b><span>${o.d}</span>`);
mk('q', [{ v: 'haut', t: 'Haute', d: 'Reflets nets, halo lumineux, 70 000 brins d\'herbe.' }, { v: 'eco', t: 'Économie', d: 'Pour un ordinateur moins puissant.' }], 'q', o => `<b>${o.t}</b><span>${o.d}</span>`);
$('wamp').oninput = e => { cfg.amp = Math.round(200 * (e.target.value / 100) ** 2.5) / 10; refreshMenu(); };
$('wper').oninput = e => { const t = 60 ** (e.target.value / 100); cfg.per = t < 10 ? Math.round(t * 10) / 10 : Math.round(t); refreshMenu(); };
[['wdir', 'wdir'], ['wkn_i', 'wkn'], ['wgust', 'gust'], ['wshift', 'shift']].forEach(([id, k]) => { $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
refreshMenu();

// ---------- état de jeu ----------
const FCFG = {};   // pare-battages par bateau : { out, slots[8] } — gardés d'un essai à l'autre
let blinkT = 0, G = null, paused = true, viewIdx = 8, lookYaw = 0, lookPitch = 0, zoom = 1, topNorth = true, lookBack = false, showHelp = false, msgT = 0, T = 0;
const keys = new Set();
const sound = new Sound(); window.__snd = sound;
const VIEWS = [
  { id: 'helm', n: 'Poste de barre', a: 'helm', pitch: -0.06 }, { id: 'sternS', n: 'Arrière tribord (assis)', a: 'sternS', pitch: -0.04 },
  { id: 'sternP', n: 'Arrière bâbord (assis)', a: 'sternP', pitch: -0.04 }, { id: 'bow', n: 'Étrave', a: 'bow', pitch: -0.12 },
  { id: 'mast', n: 'Haut de mât', a: 'mast', pitch: -0.5 }, { id: 'chase', n: 'Poursuite' }, { id: 'top', n: 'Vue du dessus' }, { id: 'dock', n: 'Spectateur ponton' },
  { id: 'iso', n: 'Maquette 3/4' },
];

// bouton d'aide : clignote en jaune pendant 5 s (temps de jeu) au début de chaque partie
function startBlink() { blinkT = 5; $('hbtn').classList.add('blink'); }
function stopBlink() { blinkT = 0; $('hbtn').classList.remove('blink'); }
// aide (H) : règles de l'exercice + toutes les touches du bateau ; la partie est en pause tant qu'elle est ouverte
function setHelp(on) {
  if (on && (paused || !G || G.preview)) return;
  if (on === showHelp) return;
  showHelp = on; $('helpov').classList.toggle('hidden', !on);
  if (on) { $('help').innerHTML = helpHtml(boatKind(G), G.ex); showFenders(false); stopBlink(); sound.suspend(); } else sound.resume();
}
$('hbtn').onmousedown = e => e.preventDefault();
$('hbtn').onclick = e => { e.currentTarget.blur(); setHelp(!showHelp); };
$('helpov').onclick = e => { if (e.target === $('helpov')) setHelp(false); };

function say(t, ok, dur = ok ? 99999 : 3) { const m = $('msg'); m.textContent = t; m.style.opacity = 1; m.style.borderColor = ok ? '#35e08a' : 'rgba(255,255,255,.14)'; msgT = dur; }

function pickTarget(g, ex) {
  if (ex === 'M' || ex === 'K') return null;   // homme à la mer : pas de place
  if (ex === 'Q') return { ...g.layout.quayTarget, alongside: true };
  const free = g.layout.berths.filter(b => b.fairway === ex && b.free && !b.reserved);
  const fit = free.filter(b => b.clear >= g.p.boat.beam + 0.5);
  const pool = fit.length ? fit : free;
  return pool[Math.floor(Math.random() * pool.length)] || g.layout.berths.find(b => b.fairway === ex);
}

function disposeGame(g) {
  g.world.dispose(); scene.remove(g.boat, g.mobMesh); g.fenders.dispose(); g.mobMesh.userData.tag.material.map.dispose();
  if (g.shore) g.shore.tex.dispose();
  trafficClear(g); moorReset(g);
}

// Construit tout le monde : marina, bateaux amarrés, bateau du joueur. preview = décor derrière le menu.
function newGame(preview = false) {
  ensureEnv();
  if (G) disposeGame(G);
  const boat = BOATS[cfg.boat], p = makeParams(boat, { prop: cfg.prop, rudders: cfg.rud });
  const scen = cfg.lesson && !preview ? lessonScenario(cfg.lesson) : null;   // académie : marina, place et départ fixés par l'exercice
  const lseed = 1 + Math.floor(Math.random() * 1e6) % 50, layout = scen ? scen.layout : cfg.port === 'generic' ? buildLayout(lseed, boat) : buildBay(lseed, boat, cfg.port);
  const g = { p, layout, preview, scen, lesson: scen ? cfg.lesson : null, noBow: !!(scen && cfg.noBow), demoWanted: scen ? cfg.demoChoice : null, ex: cfg.ex, acc: 0, parkT: 0, parked: false, smooth: { roll: 0 }, emitT: 0, shake: 0, prevU: 0, accel: 0 };
  g.target = scen ? scen.berth : pickTarget(g, cfg.ex);
  if (!preview && !scen) reserveBerths(layout, cfg.traffic, g.target);   // places réservées au trafic : jamais proposées au joueur
  g.ws = waveSet(cfg.wdir, cfg.wkn, undefined, { ampM: cfg.amp, periodS: cfg.per }); g.ws.shelter = { y0: 150, y1: 240, k: 0.18 }; setWaves(ENV.water, g.ws); g.slam = createSlam();
  g.shore = bakeShore(layout); const U = ENV.water.material.uniforms; U.uShore.value = g.shore.tex; U.uShoreRect.value.copy(g.shore.rect);
  g.world = buildWorld(scene, layout, { tod: ENV.sky.t, sunDir: ENV.sky.dir, quality: cfg.q, target: g.target });
  g.boat = new THREE.Group(); g.tilt = new THREE.Group(); g.boat.add(g.tilt); scene.add(g.boat);
  g.rib = isRib(boat); g.cat = isCat(boat); g.yacht = isYacht(boat); g.twin = !!p.twin; g.cg = g.cat ? catGeom(boat) : null;
  g.model = g.yacht ? createYachtModel(boat, { dynamic: true }) : g.rib ? createRibModel(boat, { dynamic: true }) : g.cat ? createCatModel(boat, { hull: 0xf8f8f4, accent: 0xe8573a, dynamic: true }) : createBoatModel(boat, { hull: 0xf8f8f4, accent: 0xe8573a, dynamic: true, twin: cfg.rud === 2 || boat.loa >= 12 });
  g.tilt.add(g.model);
  g.mobMesh = makePerson(); scene.add(g.mobMesh);
  if (ENV.night) {   // projecteur de pont : éclaire l'eau et les pontons devant l'étrave (sans ombre portée)
    // posé devant l'étrave (rien du bateau dans le cône : pas d'éblouissement sur l'étai ou le balcon)
    const sp = new THREE.SpotLight(0xfff1dc, 450, 90, 0.4, 0.6, 1.4), Lh = boat.loa / 2, y = (g.model.userData.fb || 1) + 0.5;
    sp.position.set(Lh + 0.5, y, 0); sp.target.position.set(Lh + 24, -1, 0); g.tilt.add(sp, sp.target); g.spot = sp;
  }
  g.fenders = createFenders(g.model, boat.loa); g.fc = FCFG[boat.id] ||= { out: false, slots: evenLayout() };
  // HUD et aide selon le type : catamaran = deux manettes, pas de propulseur
  $('ctl').classList.toggle('tw', g.twin); $('lever2').classList.toggle('hidden', !g.twin); $('btcol').classList.toggle('hidden', g.cat || g.noBow);
  $('levlab').innerHTML = g.twin ? 'bâbord A Q · tribord E D' : 'manette ↑ ↓'; $('btlab').textContent = g.yacht ? 'propulseur W X' : 'propulseur Q D';
  G = g; buildFenderPanel(); resetRun(); PR.wait = 2; PR.acc = 0; PR.n = 0;   // l'image de construction est longue : ne pas la compter
  if (!preview) {
    $('tgtName').textContent = cfg.ex === 'Q' || cfg.ex === 'M' || cfg.ex === 'K' ? 'Exercice' : 'Place cible';
    if (cfg.ex !== 'Q' && cfg.ex !== 'M' && cfg.ex !== 'K') say(`Place ${g.target.label} : ${(g.target.clear - boat.beam).toFixed(1)} m de jeu au total · allée ${g.layout.fairways.find(f => f.id === cfg.ex).fw.toFixed(0)} m`);
  }
}
// Remet le bateau au départ (même place, même port) ; voisins et bouées reprennent leur position.
function resetRun() {
  const g = G, boat = g.p.boat;
  g.wind = createWind({ fromDeg: cfg.wdir, kn: cfg.wkn, gustPct: cfg.gust, shiftDeg: cfg.shift }); updateWind(g.wind, 0.01);
  g.dyn = createDyn(g.layout);
  // homme à la mer : au large, devant l'entrée du port, étrave vers le large (sud), entre le port et l'îlot
  const sp = g.scen ? g.scen.spawn : cfg.ex === 'Q' ? (g.layout.qSpawn || { x: 78, y: 122, h: Math.PI }) : cfg.ex === 'K' ? g.layout.anchorage.spawn : cfg.ex === 'M' ? { x: (g.layout.gap[0] + g.layout.gap[1]) / 2, y: 260, h: Math.PI / 2 } : g.layout.spawn(cfg.ex);
  g.s = createState(g.p, sp.x, sp.y, sp.h); g.s.lever = 0;
  trafficClear(g); g.traffic = createTraffic(g.layout, g.preview || cfg.ex === 'K' ? 'none' : cfg.traffic, { seed: 1 + Math.floor(Math.random() * 1e6), player: playerOf(g) }); g.dyn.traffic = g.traffic.boats;
  g.mob = cfg.ex === 'M' ? createMob() : null; g.mobLast = '';
  $('anc').classList.toggle('hidden', cfg.ex !== 'K');
  g.anc = null; g.fleet = null; g.s.ext = null; g.s.exts = null; moorReset(g);
  if (cfg.ex === 'K') {   // mouillage : chaîne, bateaux au mouillage, vent déformé par la falaise
    g.anc = { a: createAnchor(), hold: 0, ok: false, done: false, msg: '' };
    g.fleet = createFleet(g.layout.anchorage, 1 + Math.floor(Math.random() * 1e6)); g.dyn.traffic = g.fleet.boats; stepFleet(g.fleet, g.layout.anchorage, (x, y) => windAt(g.wind, x, y), 0, 1e-3);
    for (const b of g.fleet.boats) { b.hCur = null; } for (let i = 0; i < 400; i++) stepFleet(g.fleet, g.layout.anchorage, (x, y) => windAt(g.wind, x, y), i * 0.1, 0.1);   // les bateaux sont déjà orientés au départ
    if (!g.preview) say('Mouillage : approchez-vous de la falaise, filez la chaîne (O) et laissez le bateau reculer jusqu\'à ce que l\'ancre croche.', false, 8);
  }
  if (g.mob && !g.preview) say('Homme à la mer : accélérez cap au large (↑) et attendez — un équipier va tomber à l\'eau.', false, 99999);
  applyFenders();
  // semi-rigide : léger et large -> mouvements plus vifs
  g.float = new FloatMotion(boat.loa, boat.beam, g.yacht ? { Th: 3.0, Tr: 5.5, Tp: 3.6, zeta: 0.35 } : g.rib ? { Th: 1.4, Tr: 2.2, Tp: 1.6, zeta: 0.3 } : g.cat ? { Th: 1.8 + 0.03 * boat.loa, Tr: 2.0, Tp: 2.0 + 0.03 * boat.loa, zeta: 0.3 } : { Th: 2.0 + 0.03 * boat.loa, Tr: 2.8 + 0.08 * boat.loa });   // catamaran : roulis court et faible
  g.moorFloats = g.dyn.boats.map(b => new FloatMotion(b.boat.loa, b.boat.beam, { Th: 2.0 + 0.03 * b.boat.loa, Tr: 2.8 + 0.08 * b.boat.loa + Math.random() * 0.3 }));
  g.parkT = 0; g.parked = false; g.shake = 0; g.st = null; g.lessonEnd = false;
  g.demo = g.demoWanted ? createDemo(g.lesson, g, g.demoWanted) : null;   // académie : le pilote reprend la manœuvre au début
  isoF.set(g.s.x, 0, g.s.y); chaseYaw = g.s.h;
  setView(viewIdx, true); updateTargetHUD();
}

// ---------- mouillage ----------
const windFor = (g, x, y) => { const a = windAt(g.wind, x, y); return g.anc ? localWind(g.layout.anchorage, a, x, y) : a; };
const ancBtn = { pay: false, haul: false };
const ancCtl = () => (keys.has('o') || ancBtn.pay ? 1 : 0) - (keys.has('l') || ancBtn.haul ? 1 : 0);
const depthHere = () => depthAtX(G.layout.anchorage, G.s.x);
function ancJudge(g, dt) {
  const A = g.anc.a, an = g.layout.anchorage, s = g.s, sog = Math.hypot(s.u, s.v) / KN;
  let near = 1e9; for (const b of g.fleet.boats) near = Math.min(near, Math.hypot(b.x - s.x, b.y - s.y) - (b.L + g.p.L) / 2);
  g.anc.near = near;
  const good = A.down && A.set && !A.dragging && A.scope >= 3 && sog < 0.5 && near > 4;
  g.anc.hold = good ? g.anc.hold + dt : Math.max(0, g.anc.hold - dt * 2);
  if (!g.anc.done && g.anc.hold >= 20) { g.anc.done = true; if (g.lesson) lessonDone({ hits: g.s.hits, ang: 0, kind: 'other' }); say(`✅ Bien mouillé : ancre crochée, portée ${A.scope.toFixed(1)}:1 · [R] recommencer`, true); }
  if (A.dragging && !g.anc.warned) { g.anc.warned = true; say('⚠ L\'ancre chasse ! Filez plus de chaîne (portée 5:1 ou plus).', false, 4); } else if (!A.dragging) g.anc.warned = false;
}
function ancMsg(g) {
  const A = g.anc.a;
  if (A.len <= 0) return 'Ancre au davier. Filez la chaîne : O.';
  if (!A.down) return `L'ancre descend (${A.depth.toFixed(1)} m de fond + ${fairleadH(g.p.boat.loa).toFixed(1)} m d'écubier).`;
  if (A.dragging) return '⚠ L\'ancre chasse : filez de la chaîne.';
  if (g.anc.done) return '✅ Bien mouillé.';
  const r = [];
  r.push(A.lb > 0.5 ? `${A.lb.toFixed(0)} m de chaîne posés au fond` : 'chaîne décollée du fond (ancre mal tirée)');
  r.push(A.set ? 'ancre crochée' : 'ancre pas encore crochée : laissez le bateau reculer');
  r.push(A.scope < 3 ? 'portée trop courte (visez 4 à 5:1)' : A.scope < 4 ? 'portée correcte par vent faible' : 'portée sûre');
  if (g.anc.near < 25) r.push(`bateau voisin à ${Math.max(0, g.anc.near).toFixed(0)} m`);
  if (g.anc.hold > 0) r.push(`tenue ${g.anc.hold.toFixed(0)}/20 s`);
  return r.join(' · ');
}
function drawAnchor(g) {
  const cv = $('acv'), c = cv.getContext('2d'), W = cv.width, Hh = cv.height, A = g.anc.a, L = g.p.boat.loa, hb = fairleadH(L);
  const depth = A.depth || 8, X = A.down ? Math.max(A.X, 1) : 12, Hc = depth + hb, xr = Math.max(50, X + L + 10), sx = (W - 30) / xr, top = 30, bot = Hh - 22, sz = (bot - top) / (depth + hb + 3);
  const wy = top + (hb + 2) * sz * 0.0 + 3 * sz * 0.6, by = wy + depth * sz, X0 = 18;
  const g1 = c.createLinearGradient(0, 0, 0, wy); g1.addColorStop(0, '#6fa8d6'); g1.addColorStop(1, '#a9d2ec'); c.fillStyle = g1; c.fillRect(0, 0, W, wy);
  const g2 = c.createLinearGradient(0, wy, 0, by); g2.addColorStop(0, '#2c7fa6'); g2.addColorStop(1, '#0f4260'); c.fillStyle = g2; c.fillRect(0, wy, W, by - wy);
  c.fillStyle = '#c8b27c'; c.fillRect(0, by, W, Hh - by); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, by, W, 3);
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, wy); for (let x = 0; x <= W; x += 8) c.lineTo(x, wy + Math.sin(x * 0.05 + g.wind.t * 2) * 1.5); c.stroke();
  // bateau (étrave vers l'ancre, à gauche)
  const bowX = X0 + X * sx, hl = L * sx; c.fillStyle = '#f4f2ea'; c.strokeStyle = '#233'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(bowX, wy - hb * sz * 0.9); c.lineTo(bowX + hl * 0.08, wy + 4 * sz * 0.12 + 5); c.lineTo(bowX + hl * 0.92, wy + 5); c.lineTo(bowX + hl, wy - hb * sz * 0.7); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#35465a'; c.fillRect(bowX + hl * 0.35, wy - hb * sz * 1.9, hl * 0.28, hb * sz * 1.0);
  // chaîne
  if (A.len > 0) {
    const fy = wy - hb * sz * 0.8;
    if (!A.down) { c.strokeStyle = '#d9dee6'; c.lineWidth = 3; c.beginPath(); c.moveTo(bowX, fy); c.lineTo(bowX, Math.min(by, fy + A.len * sz)); c.stroke(); }
    else {
      const pr = chainProfile(A.len, A.X, A.H, 36), pt = q => [X0 + q.d * sx, by - q.z * sz];
      c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 1; i < pr.pts.length; i++) { const a = pr.pts[i - 1], b = pr.pts[i], onB = a.z < 0.08 && b.z < 0.08; c.strokeStyle = onB ? '#7dffb1' : '#e6ebf2'; c.beginPath(); c.moveTo(...pt(a)); c.lineTo(...pt(b)); c.stroke(); }
      const [ax, ay] = pt({ d: 0, z: 0 }); c.strokeStyle = '#ffd166'; c.fillStyle = '#ffd166'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(ax, ay - 10); c.lineTo(ax, ay); c.moveTo(ax - 9, ay - 3); c.quadraticCurveTo(ax, ay + 7, ax + 9, ay - 3); c.moveTo(ax - 4, ay - 8); c.lineTo(ax + 4, ay - 8); c.stroke();
    }
  }
  // cotes
  c.fillStyle = '#fff'; c.font = '600 19px system-ui'; c.textAlign = 'right'; c.fillText(depth.toFixed(1) + ' m', W - 8, (wy + by) / 2 + 6); c.textAlign = 'left';
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.setLineDash([4, 4]); c.lineWidth = 1; c.beginPath(); c.moveTo(W - 10, wy); c.lineTo(W - 10, by); c.stroke(); c.setLineDash([]);
}
function ancHUD(g) {
  const A = g.anc.a, T = A.down ? A.Th : 0, ratio = A.down && A.hold ? Math.min(1, T / A.hold) : 0;
  $('alen').textContent = A.len.toFixed(1) + ' m'; $('adep').textContent = (A.depth || 0).toFixed(1) + ' m'; $('asc').textContent = A.len > 0 ? (A.scope || 0).toFixed(1) + ':1' : '—';
  $('aten').textContent = A.down ? (T / 1000).toFixed(1) + ' kN' : '—';
  const tg = $('atg'); tg.style.width = (ratio * 100).toFixed(0) + '%'; tg.style.background = ratio > 0.9 ? '#ff6a5a' : ratio > 0.65 ? '#ffd166' : '#35e08a';
  $('aphase').textContent = !A.len ? 'ancre au davier' : !A.down ? 'ancre en descente' : A.dragging ? 'ancre qui chasse' : A.set ? 'ancre crochée' : 'ancre au fond';
  $('apay').classList.toggle('on', ancCtl() > 0); $('ahaul').classList.toggle('on', ancCtl() < 0);
  $('ast').textContent = ancMsg(g); drawAnchor(g);
}
['apay', 'ahaul'].forEach(id => { const k = id === 'apay' ? 'pay' : 'haul', b = $(id);
  b.onpointerdown = e => { ancBtn[k] = true; b.setPointerCapture(e.pointerId); e.preventDefault(); }; b.onpointerup = b.onpointercancel = () => { ancBtn[k] = false; }; b.onmousedown = e => e.preventDefault(); });

// ---------- amarres du joueur (souris) ----------
const MO = { rope: null, cl: null, bm: [], drag0: null };
function moorReset(g) {
  if (MO.rope) { scene.remove(MO.rope, MO.cl); MO.rope.geometry.dispose(); MO.cl.geometry.dispose(); MO.rope = MO.cl = null; }
  for (const o of MO.bm) o.parent && o.parent.remove(o); MO.bm = [];
  $('moor').classList.add('hidden'); $('lgauge').classList.add('hidden'); g.mo = null;
  if (!cfg.moor || g.preview || !g.target) return;
  g.mo = { m: createMooring(), cleats: cleatsOf(g.target), phase: 'wait', sel: null, gauge: null, done: false, hold: 0 };
  const SEG = 8, cyl = new THREE.CylinderGeometry(0.035, 0.035, 1, 5); cyl.translate(0, 0.5, 0);
  MO.rope = new THREE.InstancedMesh(cyl, new THREE.MeshStandardMaterial({ color: 0xe9e2c8, roughness: 0.8 }), 4 * SEG); MO.rope.frustumCulled = false; MO.rope.count = 0; scene.add(MO.rope);
  const cg = new THREE.CylinderGeometry(0.09, 0.11, 0.1, 10); cg.translate(0, 0.05, 0);
  MO.cl = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x806010, roughness: 0.4 }), 24); MO.cl.frustumCulled = false; MO.cl.count = 0; scene.add(MO.cl);
  const fb = g.model.userData.fb || 0.6;
  LINES.forEach(l => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.position.set(l.lx * g.p.boat.loa, fb + 0.28, l.ly * g.p.boat.beam); m.userData.id = l.id; m.visible = false; g.tilt.add(m); MO.bm.push(m); });
  $('mlines').innerHTML = LINES.map(l => `<div class="ml" data-id="${l.id}"><i></i><b>${l.n}</b><span></span></div>`).join('');
  $('mlines').querySelectorAll('.ml').forEach(el => { el.onclick = () => { if (g.mo.phase === 'lines') moorSelect(el.dataset.id); }; });
}
const P3 = new THREE.Vector3();
function scr(v) { const q = v.clone().applyMatrix4(camera.matrixWorldInverse), n = v.clone().project(camera); return { x: (n.x + 1) / 2 * innerWidth, y: (1 - n.y) / 2 * innerHeight, front: q.z < 0 }; }
function lineEnds(g, ln) { const a = new THREE.Vector3(ln.lx * g.p.boat.loa, (g.model.userData.fb || 0.6) + 0.28, ln.ly * g.p.boat.beam); g.tilt.localToWorld(a); return a; }
function moorSelect(id) { const mo = G.mo; mo.sel = mo.sel === id ? null : id; mo.gauge = null; $('lgauge').classList.add('hidden'); }
function ropePts(g, ln) {
  const a = lineEnds(g, ln), b = new THREE.Vector3(ln.cleat.x, 0.5, ln.cleat.y), d = a.distanceTo(b), slack = Math.max(0, ln.len - d), sag = Math.sqrt(0.375 * d * slack) + 0.02 * d, pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); }
  return pts;
}
function moorClick(x, y) {
  const g = G; if (!g || !g.mo || g.mo.phase !== 'lines' || paused || showHelp) return; const mo = g.mo;
  camera.updateMatrixWorld();
  if (mo.sel) {   // un taquet pour l'amarre choisie
    let best = null, bd = 34; for (const c of mo.cleats) { const p = scr(P3.set(c.x, 0.5, c.y)); if (!p.front) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = c; } }
    if (best) { const ln = attach(mo.m, mo.sel, best, g.s, g.p, !mo.inside); if (!ln.free && ln.d0 > 1.2 * g.p.boat.loa) say('Taquet un peu loin : choisissez-en un plus proche de l\'amarre.', false, 3); mo.sel = null; mo.gauge = ln.id; openGauge(ln, x, y); return; }
    mo.sel = null; return;
  }
  let hit = null, hd = 14; for (const ln of mo.m.lines) { if (!ln.cleat) continue; for (const q of ropePts(g, ln)) { const p = scr(q); if (p.front && Math.hypot(p.x - x, p.y - y) < hd) { hd = Math.hypot(p.x - x, p.y - y); hit = ln; } } }
  if (hit) { mo.gauge = hit.id; openGauge(hit, x, y); return; }
  let bl = null, bdd = 26; for (const l of mo.m.lines) { const p = scr(lineEnds(g, l)); const d = Math.hypot(p.x - x, p.y - y); if (p.front && d < bdd) { bdd = d; bl = l; } }
  if (bl) { moorSelect(bl.id); return; }
  mo.gauge = null; $('lgauge').classList.add('hidden');
}
function openGauge(ln, x, y) {
  const el = $('lgauge'); el.classList.remove('hidden'); $('lgname').textContent = ln.n; $('lgr').value = Math.round(ln.g * 100);
  el.style.left = Math.max(8, Math.min(innerWidth - 214, x - 100)) + 'px'; el.style.top = Math.max(70, Math.min(innerHeight - 190, y + 16)) + 'px';
}
$('lgr').oninput = e => { const g = G; if (!g || !g.mo || !g.mo.gauge) return; setTension(g.mo.m.lines.find(l => l.id === g.mo.gauge), +e.target.value / 100, g.s, g.p); };
$('lgdet').onclick = () => { const g = G; if (!g || !g.mo || !g.mo.gauge) return; detach(g.mo.m, g.mo.gauge); g.mo.gauge = null; $('lgauge').classList.add('hidden'); };
$('lgauge').addEventListener('pointerdown', e => e.stopPropagation());
$('c').addEventListener('pointerdown', e => { MO.drag0 = [e.clientX, e.clientY]; });
$('c').addEventListener('pointerup', e => { if (MO.drag0 && Math.hypot(e.clientX - MO.drag0[0], e.clientY - MO.drag0[1]) < 5) moorClick(e.clientX, e.clientY); MO.drag0 = null; });
function moorUI(dt) {
  const g = G, mo = g.mo, m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), vs = new THREE.Vector3(), vm = new THREE.Vector3();
  const active = mo.phase === 'lines';
  MO.bm.forEach(b => { const ln = mo.m.lines.find(l => l.id === b.userData.id); b.visible = active; b.material.color.set(mo.sel === ln.id ? 0xffd166 : ln.cleat ? 0x35e08a : 0xffffff); b.scale.setScalar(mo.sel === ln.id ? 1.4 + 0.2 * Math.sin(T * 8) : 1); });
  let n = 0;
  if (active) for (const ln of mo.m.lines) { if (!ln.cleat) continue; const pts = ropePts(g, ln);
    for (let i = 0; i < 8; i++) { const a = pts[i], b = pts[i + 1], d = vm.subVectors(b, a), len = d.length(); q4.setFromUnitVectors(up, d.normalize()); m4.compose(a, q4, vs.set(1, len, 1)); MO.rope.setMatrixAt(n++, m4); } }
  MO.rope.count = n; MO.rope.instanceMatrix.needsUpdate = true;
  let k = 0; if (active && mo.sel) for (const c of mo.cleats) { m4.compose(vm.set(c.x, 0.44, c.y), q4.identity(), vs.setScalar(1 + 0.18 * Math.sin(T * 6))); MO.cl.setMatrixAt(k++, m4); }
  MO.cl.count = k; MO.cl.instanceMatrix.needsUpdate = true;
  if (!active) return;
  const jd = judge(mo.m, g.p); let hint = '';
  $('mlines').querySelectorAll('.ml').forEach(el => { const ln = mo.m.lines.find(l => l.id === el.dataset.id); el.classList.toggle('att', !!ln.cleat); el.classList.toggle('sel', mo.sel === ln.id); el.querySelector('span').textContent = ln.cleat ? `${tensionPct(ln, g.p).toFixed(0)} %` : '—'; });
  if (mo.sel) hint = 'Cliquez le taquet (point jaune) où frapper cette amarre.'; else if (jd.attached < 4) hint = 'Cliquez un point blanc sur le bateau (ou une ligne du panneau), puis un taquet du ponton.'; else hint = jd.ok ? '' : jd.hints[0] + ' — cliquez l\'amarre pour régler sa tension.';
  $('mtext').textContent = mo.done ? '✅ Amarré dans les règles de l\'art.' : hint; $('mstat').textContent = mo.done ? 'terminé' : `${jd.attached}/4 frappées`;
  mo.hold = jd.ok && g.st && g.st.inside && Math.hypot(g.s.u, g.s.v) < 0.2 ? mo.hold + dt : 0;
  if (!mo.done && mo.hold > 3) { mo.done = true; say('⚓ Amarré dans les règles de l\'art : 4 amarres frappées et réglées. [R] recommencer · [N] autre place', true); }
  if (mo.gauge) { const ln = mo.m.lines.find(l => l.id === mo.gauge), tp = tensionPct(ln, g.p); $('lgbar').style.width = Math.min(100, tp) + '%'; $('lgbar').style.background = tp > 90 ? '#ff6a5a' : tp > 60 ? '#ffd166' : '#35e08a'; $('lgval').textContent = ln.g < 0.5 ? 'lâche' : ln.g > 0.96 ? 'trop tendue' : `tension ${tp.toFixed(0)} %`; }
}

// ---------- trafic : un modèle par bateau du trafic, recyclé quand le bateau disparaît ----------
function playerOf(g) { const s = g.s, c = Math.cos(s.h), n = Math.sin(s.h); return { x: s.x, y: s.y, h: s.h, L: g.p.L, B: g.p.boat.beam, vx: s.u * c - s.v * n, vy: s.u * n + s.v * c }; }
const trPool = new Map();   // id de modèle -> entrées libres
function trModel(bt) {
  return isYacht(bt) ? createYachtModel(bt, { dynamic: true }) : isRib(bt) ? createRibModel(bt, { dynamic: true }) : isCat(bt) ? createCatModel(bt, { hull: 0xf8f8f4, accent: 0x1d3557, dynamic: true }) : createBoatModel(bt, { hull: 0xf6f5f0, accent: [0x1d3557, 0x8a1c2b, 0x1f5c45, 0x2b2b2b][bt.id % 4], dynamic: true, twin: bt.loa >= 13.5 });
}
function trafficClear(g) {
  if (!g.trView) return;
  for (const e of g.trView.values()) { scene.remove(e.outer); (trPool.get(e.bt.id) || trPool.set(e.bt.id, []).get(e.bt.id)).push(e); }
  g.trView.clear();
}
function syncTraffic(dt) {
  const g = G; const list = [...(g.traffic ? g.traffic.boats : []), ...(g.fleet ? g.fleet.boats : [])]; if (!list.length && !(g.trView && g.trView.size)) return;
  g.trView ||= new Map();
  const live = new Set(list.map(b => b.id));
  for (const [id, e] of g.trView) if (!live.has(id)) { scene.remove(e.outer); (trPool.get(e.bt.id) || trPool.set(e.bt.id, []).get(e.bt.id)).push(e); g.trView.delete(id); }
  for (const b of list) {
    let e = g.trView.get(b.id);
    if (!e) {
      const pooled = (trPool.get(b.boat.id) || []).pop();
      if (pooled) e = pooled; else { const outer = new THREE.Group(), tilt = new THREE.Group(); outer.add(tilt); tilt.add(trModel(b.boat)); e = { outer, tilt, bt: b.boat }; }
      e.float = new FloatMotion(b.boat.loa, b.boat.beam, isYacht(b.boat) ? { Th: 3.0, Tr: 5.5, Tp: 3.6, zeta: 0.35 } : isRib(b.boat) ? { Th: 1.4, Tr: 2.2, Tp: 1.6, zeta: 0.3 } : { Th: 2.0 + 0.03 * b.boat.loa, Tr: 2.8 + 0.08 * b.boat.loa });
      scene.add(e.outer); g.trView.set(b.id, e);
    }
    const sp = Math.hypot(b.vx, b.vy), f = e.float.update(dt, g.ws, T, b.x, b.y, b.h, 0, THREE.MathUtils.clamp(sp * 0.004, 0, 0.03));
    e.outer.position.set(b.x, f.z, b.y); e.outer.rotation.y = -b.h; e.tilt.rotation.set(f.r, 0, f.p);
  }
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
  $('viewName').textContent = `${viewIdx + 1} · ${v.id === 'mast' && G && G.rib ? 'Haut du T-top' : v.id === 'mast' && G && G.yacht ? 'Mât radar' : v.id === 'helm' && G && G.yacht ? 'Timonerie' : v.id === 'dock' && G && G.mob ? 'Vue de la personne à l\'eau' : v.n}`;
}
function lookFrom(eye, target, up = UP) { camT.pos.copy(eye); M.lookAt(eye, target, up); camT.quat.setFromRotationMatrix(M); }

// élargissement du champ (degrés) : saturant avec la vitesse, plus la poussée d'accélération ; plus fort sur le semi-rigide
function speedFov(u, acc, rib) {
  const k = rib ? 1 : 0.45, v = Math.abs(u) / KN;   // nœuds
  return k * (22 * (1 - Math.exp(-v / (rib ? 22 : 12))) + THREE.MathUtils.clamp(acc, 0, 6) * 1.2);
}
function cameras(dt) {
  const v = VIEWS[viewIdx], s = G.s, p = G.p;
  if (G.preview) { // orbite lente au-dessus de la marina pendant le menu
    const c = V2.set(((G.layout.world.x0 || 0) + G.layout.world.x1) / 2, 0, 85), a = T * 0.025 + 0.4, d = 150;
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
    const bz = G.boat.position.y;   // les vues extérieures suivent le bateau dans la houle
    lookFrom(V1.set(s.x + Math.cos(ang) * d, hgt + bz, s.y + Math.sin(ang) * d), V2.set(s.x, 1.5 + bz, s.y)); camT.fov = 60;
  } else if (v.id === 'top') {
    const hh = 55 * zoom + 8;
    lookFrom(V1.set(s.x, hh + G.boat.position.y, s.y + 0.001), V2.set(s.x, G.boat.position.y, s.y), topNorth ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(Math.cos(s.h), 0, Math.sin(s.h))); camT.fov = 50;
  } else if (v.id === 'dock') {
    const t = G.target; let px, pz;
    if (!t) {   // homme à la mer : vue de la personne dans l'eau (ou du musoir avant la chute)
      const m = G.mob, inW = m && m.phase !== 'wait';
      lookFrom(inW ? V1.set(m.x, waveHeight(G.ws, m.x, m.y, T) + 0.38, m.y) : V1.set(G.layout.gap[0] - 2, 9, 170), V2.set(s.x, 1, s.y));   // yeux à 40 cm de l'eau, au rythme du clapot
    } else {
      if (t.alongside) { px = t.x - 6; pz = 138.8; } else { px = t.cam.x; pz = t.cam.z; }
      lookFrom(V1.set(px, 2.0, pz), V2.set(s.x, 1, s.y));
    } camT.fov = THREE.MathUtils.clamp(60 / zoom, 15, 90);
  } else { // vue « maquette » 3/4 : angle fixe sur le monde, téléobjectif, suivi amorti avec anticipation
    const vx = s.u * Math.cos(s.h) - s.v * Math.sin(s.h), vy = s.u * Math.sin(s.h) + s.v * Math.cos(s.h);
    isoF.lerp(V2.set(s.x + vx * 1.5, 0.8, s.y + vy * 1.5), 1 - Math.exp(-dt * 2.5)); isoF.y = 0.8 + G.boat.position.y;
    const az = 0.45 + lookYaw, el = THREE.MathUtils.clamp(0.6 - lookPitch * 0.6, 0.12, 1.45), d = (p.L * 2.4 + 18) * zoom;
    lookFrom(V1.set(isoF.x + Math.sin(az) * Math.cos(el) * d, isoF.y + Math.sin(el) * d, isoF.z + Math.cos(az) * Math.cos(el) * d), isoF); camT.fov = 30;
  }
  // sensation de vitesse : le champ s'élargit avec la vitesse et l'accélération (vues embarquées et poursuite seulement)
  if (!G.preview && (v.a || v.id === 'chase')) { const sp = Math.hypot(s.u, s.v), gain = speedFov(sp, G.accel, G.rib);
    G.fovK = (G.fovK || 0) + (gain - (G.fovK || 0)) * Math.min(1, dt * 2.2); camT.fov += G.fovK; } else G.fovK = 0;
  // transition + secousse
  trans.k = Math.min(1, trans.k + dt / 0.7); const e = trans.k < 1 ? trans.k * trans.k * (3 - 2 * trans.k) : 1;
  camera.position.lerpVectors(trans.pos, camT.pos, e); camera.quaternion.slerpQuaternions(trans.quat, camT.quat, e);
  const fov = trans.fov + (camT.fov - trans.fov) * e; if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (G.shake > 0.002) { const k = G.shake * (v.a ? 0.06 : 0.25); camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; camera.position.z += (Math.random() - 0.5) * k; }
  G.shake *= Math.exp(-dt * 6);
  { const wy = waveHeight(G.ws, camera.position.x, camera.position.z, T) + 0.3; if (camera.position.y < wy) camera.position.y = wy; }   // jamais sous une crête
}

// ---------- entrées ----------
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
  if (e.repeat) { keys.add(k); return; }
  keys.add(k);
  if (k === 'escape') { if (showHelp) setHelp(false); else toggleMenu(); return; }
  if (paused || !G || G.preview) return;
  if (showHelp) { if (k === 'h') setHelp(false); return; }   // aide ouverte : seule H (ou Échap) la ferme
  if (k === ' ') G.neutralReq = true;   // un appui très bref (entre deux images) compte quand même
  const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (dg) setView(+dg[1] - 1);
  else if (k === 'v') setView(viewIdx + 1);
  else if (k === 't') topNorth = !topNorth;
  else if (k === 'r') { resetRun(); startBlink(); if (!G.mob) say('Nouvelle tentative — même place'); }
  else if (k === 'n' && !G.lesson && cfg.ex !== 'Q' && cfg.ex !== 'M' && cfg.ex !== 'K') { G.target = pickTarget(G, cfg.ex); G.world.setTarget(G.target); updateTargetHUD(); G.parked = false; moorReset(G); $('msg').style.opacity = 0; }
  else if (k === 'm') sound.toggle();
  else if (k === 'h') setHelp(true);
  else if (k === 'f') showFenders($('fpanel').classList.contains('hidden'));
  else if (k === 'b') lookBack = !lookBack;
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
let drag = false;
$('c').addEventListener('pointerdown', e => { drag = true; $('c').setPointerCapture(e.pointerId); });
addEventListener('pointerup', () => drag = false);
addEventListener('pointermove', e => { if (!drag || paused) return; lookYaw -= e.movementX * 0.005; lookPitch = Math.max(-1.2, Math.min(1.2, lookPitch - e.movementY * 0.005)); });
addEventListener('wheel', e => { zoom = Math.max(0.3, Math.min(4, zoom * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: true });
// ---------- pare-battages : panneau de placement (F), utilisable à tout moment ----------
const SVGNS = 'http://www.w3.org/2000/svg';
let fdrag = null;
function showFenders(on) {
  $('fpanel').classList.toggle('hidden', !on);
  if (on && showHelp) setHelp(false);
}
function applyFenders() {
  const g = G, fc = g.fc, L = g.p.L;
  if (g.s) g.s.fenders = fenderBodies(fc, L);
  g.fenders.set(fc);
  const on = fc.slots.filter(f => f.on), nb = on.filter(f => f.side < 0).length, nt = on.length - nb;
  $('fst').textContent = fc.out && on.length ? `pare-battages : ${nb} bâbord · ${nt} tribord` : 'pare-battages rentrés';
  $('fout').textContent = fc.out ? 'Rentrer les pare-battages' : 'Sortir les pare-battages'; $('fout').classList.toggle('in', fc.out);
  const svg = $('fsvg');
  svg.querySelectorAll('.fd').forEach(el => {
    const sl = fc.slots[+el.dataset.i], hw = el._hw(sl.f * L);
    el.setAttribute('transform', `translate(${(sl.side * (hw + 0.24)).toFixed(3)} ${(-sl.f * L).toFixed(3)})`);
    el.querySelector('rect').setAttribute('fill', fc.out && sl.on ? '#e8573a' : 'none');
    el.style.opacity = fc.out ? 1 : 0.35;
  });
}
function buildFenderPanel() {
  const g = G, L = g.p.L, B = g.p.boat.beam, ol = g.model.userData.outline, svg = $('fsvg');
  const hw = x => { if (x <= ol[0][0]) return ol[0][1]; for (let i = 1; i < ol.length; i++) if (x <= ol[i][0]) { const a = ol[i - 1], b = ol[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 0; };
  const W = B + 2.4, y0 = -L / 2 - 0.7, H = L + 1.7;
  svg.setAttribute('viewBox', `${-W / 2} ${y0} ${W} ${H}`); svg.innerHTML = '';
  const el = (tag, at, parent = svg) => { const e = document.createElementNS(SVGNS, tag); for (const k in at) e.setAttribute(k, at[k]); parent.appendChild(e); return e; };
  const pts = ol.map(([x, w]) => `${w.toFixed(3)},${(-x).toFixed(3)}`), back = ol.slice().reverse().map(([x, w]) => `${(-w).toFixed(3)},${(-x).toFixed(3)}`);
  const plan = g.model.userData.plan;
  if (plan) plan.forEach(q => el('polygon', { points: q.pts.map(([z, x]) => `${z.toFixed(3)},${(-x).toFixed(3)}`).join(' '), fill: q.fill, stroke: 'rgba(255,255,255,.7)', 'stroke-width': 0.05, ...(q.dash ? { 'stroke-dasharray': '0.15 0.12', stroke: 'rgba(255,255,255,.4)' } : {}) }));
  else el('polygon', { points: [...pts, ...back].join(' '), fill: 'rgba(255,255,255,.16)', stroke: 'rgba(255,255,255,.7)', 'stroke-width': 0.05 });
  if (!plan) el('line', { x1: 0, y1: -L / 2 + 0.3, x2: 0, y2: L / 2 - 0.3, stroke: 'rgba(255,255,255,.18)', 'stroke-width': 0.03, 'stroke-dasharray': '0.2 0.2' });
  // zone accrochable
  for (const sg of [-1, 1]) el('line', { x1: sg * (B / 2 + 0.24), y1: -F_MAX * L, x2: sg * (B / 2 + 0.24), y2: -F_MIN * L, stroke: 'rgba(255,255,255,.12)', 'stroke-width': 0.42, 'stroke-linecap': 'round' });
  const t = (x, y, txt, anchor = 'middle') => { const e = el('text', { x, y, 'font-size': L * 0.045, fill: 'rgba(255,255,255,.65)', 'text-anchor': anchor, 'font-family': 'inherit' }); e.textContent = txt; };
  t(0, -L / 2 - 0.15, 'étrave'); t(-W / 2 + 0.05, L / 2 + 0.85, 'bâbord', 'start'); t(W / 2 - 0.05, L / 2 + 0.85, 'tribord', 'end');
  const fh = Math.max(0.55, L * 0.05);
  g.fc.slots.forEach((sl, i) => {
    const gr = el('g', { class: 'fd', 'data-i': i }); gr._hw = hw;
    el('circle', { r: Math.max(0.55, L * 0.045), fill: 'transparent' }, gr);
    el('rect', { x: -0.17, y: -fh / 2, width: 0.34, height: fh, rx: 0.17, stroke: '#fff', 'stroke-width': 0.06 }, gr);
    gr.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); gr.setPointerCapture(e.pointerId); gr.classList.add('drag'); fdrag = { i, gr, x0: e.clientX, y0: e.clientY, moved: false }; });
    gr.addEventListener('pointermove', e => {
      if (!fdrag || fdrag.i !== i) return;
      if (!fdrag.moved && Math.hypot(e.clientX - fdrag.x0, e.clientY - fdrag.y0) < 4) return;
      fdrag.moved = true;
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse());
      const sl = G.fc.slots[i]; sl.side = q.x < 0 ? -1 : 1; sl.f = Math.min(F_MAX, Math.max(F_MIN, -q.y / L)); sl.on = true;
      if (!G.fc.out) G.fc.out = true;
      $('finfo').textContent = `${sl.side < 0 ? 'bâbord' : 'tribord'} · ${(L / 2 - sl.f * L).toFixed(1)} m de l'étrave`;
      applyFenders();
    });
    const end = () => {
      if (!fdrag || fdrag.i !== i) return;
      if (!fdrag.moved) { const sl = G.fc.slots[i]; if (!G.fc.out) { G.fc.out = true; sl.on = true; } else sl.on = !sl.on; applyFenders(); }
      gr.classList.remove('drag'); fdrag = null;
    };
    gr.addEventListener('pointerup', end); gr.addEventListener('pointercancel', end);
  });
  applyFenders();
}
$('fout').onclick = e => {
  e.currentTarget.blur(); if (!G || G.preview) return;
  const fc = G.fc; fc.out = !fc.out;
  if (fc.out && !fc.slots.some(f => f.on)) fc.slots = evenLayout();   // aucun de sorti : 4 de chaque bord, répartis
  applyFenders(); say(fc.out ? 'Pare-battages sortis' : 'Pare-battages rentrés');
};
document.querySelectorAll('#fpanel .frow button').forEach(b => b.onclick = e => {
  e.currentTarget.blur(); if (!G || G.preview) return;
  G.fc.slots = b.dataset.p === 'even' ? evenLayout() : presetLayout(+b.dataset.p); G.fc.out = true; applyFenders();
});

// ferme l'aide sans toucher au son (nouvelle partie)
function setHelpClosed() { showHelp = false; $('helpov').classList.add('hidden'); }
function toggleMenu() {
  if (!G || G.preview) return;
  if (G.lesson) { if (!paused) { paused = true; sound.suspend(); ACAD.show(); } return; }   // exercice de l'académie : la liste d'exercices tient lieu de menu
  paused = !paused; $('menu').classList.toggle('hidden', !paused); $('hud').classList.toggle('hidden', paused); $('resume').classList.toggle('hidden', !G);
  if (paused) sound.suspend(); else { sound.resume(); layoutHud(); }
}
$('start').onclick = () => { cfg.lesson = null; cfg.noBow = false; cfg.demoChoice = null; sound.init(); newGame(); paused = false; setHelpClosed(); $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); $('resume').classList.remove('hidden'); sound.resume(); layoutHud(); startBlink(); };
$('resume').onclick = () => { if (!G || G.preview) return; paused = false; $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); sound.resume(); layoutHud(); };

// ---------- HUD ----------
const COMP = a => ((a % 360) + 360) % 360;
const fmtT = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function mobHUD() {
  const m = G.mob; $('tgtLabel').textContent = 'Homme à la mer'; G.st = null;
  if (m.phase === 'wait') { $('tgtInfo').innerHTML = 'accélérez cap au large<br>et attendez la chute…'; return; }
  const b = mobBearing(m, G.s), a = Math.abs(b.rel), side = b.rel > 0 ? 'tribord' : 'bâbord';
  const rel = a < 8 ? 'droit devant' : a > 172 ? 'droit derrière' : `${a.toFixed(0)}° ${side}` + (a > 100 ? ' (sur l\'arrière)' : '');
  const res = m.result === 'saved' ? '<br><b style="color:#35e08a">récupéré</b> · [R] recommencer' : m.result ? '<br><b style="color:#ff8a7a">échec</b> · [R] recommencer' : '';
  $('tgtInfo').innerHTML = `chrono <b>${fmtT(m.t)}</b> · distance ${b.dist < 10 ? b.dist.toFixed(1) : b.dist.toFixed(0)} m<br>relèvement ${rel}${res}`;
}
function updateTargetHUD() {
  if (!G || G.preview) return;
  if (G.mob) { mobHUD(); return; }
  if (G.anc) { $('tgtLabel').textContent = 'Mouillage'; const A = G.anc.a; $('tgtInfo').innerHTML = `vent ${windFor(G, G.s.x, G.s.y).kn.toFixed(0)} nd local · fond ${A.depth ? A.depth.toFixed(1) : depthHere().toFixed(1)} m<br>${G.anc.done ? '<b style="color:#35e08a">mouillé</b>' : 'chaîne ' + A.len.toFixed(0) + ' m'}`; G.st = null; return; }
  const st = parkingStatus(G.s, G.p, G.target);
  $('tgtLabel').textContent = G.target.label || G.target.id;
  if (!st) return;
  $('tgtInfo').innerHTML = `distance ${st.dist.toFixed(0)} m · écart d'axe ${st.angDeg.toFixed(0)}°` + (st.lat !== undefined ? `<br>décalage latéral ${Math.abs(st.lat) < 10 ? (st.lat * 100).toFixed(0) + ' cm' : Math.abs(st.lat).toFixed(0) + ' m'}` : `<br>écart au ponton ${(st.off * 100).toFixed(0)} cm`) + (G.s.hits ? `<br>chocs : ${G.s.hits}` : '');
  G.st = st;
}
let hudLayT = 0;
function hud(wl) {
  const s = G.s;
  if ((hudLayT -= 1) <= 0) { hudLayT = 30; layoutHud(); }   // les largeurs varient avec le contenu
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
  $('rlab').textContent = G.rib ? 'moteur' : G.twin ? 'safrans' : 'safran';
  const gl = e => e.shiftT > 0 ? '…' : e.gear > 0 ? 'AV' : e.gear < 0 ? 'AR' : 'N', rpm = e => Math.round(G.p.rpmMax * e.n / 10) * 10;
  if (G.twin) {   // deux manettes : bâbord (rouge) | tribord (vert)
    const [a, b] = s.eng;
    $('lever').querySelector('i').style.top = (32 - a.lever * 32) + 'px'; $('lever2').querySelector('i').style.top = (32 - b.lever * 32) + 'px';
    const up = keys.has('arrowup') || keys.has('arrowdown');
    $('lever').classList.toggle('act', up || keys.has('a') || keys.has('q')); $('lever2').classList.toggle('act', up || keys.has('e') || keys.has('d'));
    $('gear').textContent = gl(a) + ' · ' + gl(b); $('rpm').textContent = rpm(a) + ' · ' + rpm(b) + ' tr/min';
    $('thr').textContent = (a.gear || b.gear) ? (a.T / 1000).toFixed(1) + ' · ' + (b.T / 1000).toFixed(1) + ' kN' : '';
  } else {
    $('lever').querySelector('i').style.top = (32 - s.lever * 32) + 'px';
    $('gear').textContent = gl(s); $('rpm').textContent = rpm(s) + ' tr/min'; $('thr').textContent = s.gear && Math.abs(s.T) > 1 ? 'poussée ' + (Math.abs(s.T) / 1000).toFixed(1) + ' kN' : '';
  }
  // propulseur d'étrave : flèche allumée = côté vers lequel l'étrave est poussée ; jauge = échauffement
  $('btl').classList.toggle('on', s.bt < -0.05); $('btr').classList.toggle('on', s.bt > 0.05);
  $('btheat').firstChild.style.width = Math.min(100, s.btHeat / G.p.btHeatMax * 100) + '%';
  $('btmsg').textContent = s.btCut ? 'surchauffe : coupé' : Math.abs(s.bt) > 0.05 && Math.abs(s.u) > 1.5 ? 'peu efficace en route' : '';
}

// ---------- boucle ----------
const clock = new THREE.Clock(); const DT = 1 / 120;
function frame() {
  requestAnimationFrame(frame);
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1); T += dt;
  if (!document.hidden) adaptRes(Math.min(raw, 0.5));
  const g = G;
  const run = !paused && !g.preview && !showHelp;
  if (blinkT > 0 && !paused && !g.preview) { blinkT -= dt; if (blinkT <= 0) stopBlink(); }
  if (run || g.preview) {
    const inp = run ? { steer: (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), thr: (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0), center: keys.has('c'), neutral: keys.has(' ') || !!g.neutralReq,
      ...(g.twin ? { bow: g.cat || g.noBow ? 0 : (keys.has('x') ? 1 : 0) - (keys.has('w') ? 1 : 0), thrP: (keys.has('a') ? 1 : 0) - (keys.has('q') ? 1 : 0), thrS: (keys.has('e') ? 1 : 0) - (keys.has('d') ? 1 : 0) }   // catamaran : A/Q bâbord, E/D tribord
        : { bow: g.noBow ? 0 : (keys.has('d') ? 1 : 0) - (keys.has('q') ? 1 : 0) }) } : null;
    g.acc += dt; g.neutralReq = false;
    while (g.acc >= DT) {
      updateWind(g.wind, DT);
      if (run) stepSim(g.s, g.p, g.demo ? demoInput(g.demo, g.s, DT) : inp, windVector(windFor(g, g.s.x, g.s.y)), g.layout.obstacles, DT, g.dyn);
      if (run && g.mob) { const m = g.mob, e = stepMob(m, g.s, g.p, windVector(windAt(g.wind, m.phase === 'wait' ? g.s.x : m.x, m.phase === 'wait' ? g.s.y : m.y)), DT); if (e && e !== g.mobLast) mobEvent(e); g.mobLast = e; }
      stepDyn(g.dyn, g.wind, DT);
      if (run && g.mo) g.s.exts = stepMooring(g.mo.m, g.s, g.p);
      if (run && g.anc) {
        const A = g.anc.a, an = g.layout.anchorage; stepAnchor(A, g.s, g.p, an, DT, ancCtl());
        g.s.ext = A.down ? { fx: A.fx, fy: A.fy, lx: g.p.L * 0.48 } : null;
        stepFleet(g.fleet, an, (x, y) => windAt(g.wind, x, y), g.wind.t, DT); ancJudge(g, DT);
      }
      if (run && g.traffic) stepTraffic(g.traffic, DT, playerOf(g));
      g.acc -= DT;
    }
  }
  if (run) {
    for (const ev of g.s.events.splice(0)) impact(ev);
    // bord de la zone de navigation (mur doux au large) : prévenir avant d'y être
    const sea = g.layout.sea; g.limT = Math.max(0, (g.limT || 0) - dt);
    if (sea && g.limT === 0 && g.s.y > 150 && Math.min(g.s.x - sea.x0, sea.x1 - g.s.x, sea.y1 - g.s.y) < 60 + (g.s.u * g.s.u + g.s.v * g.s.v) / (2 * LIM_DECEL)) { say('Limite de la zone de navigation — faites demi-tour'); g.limT = 8; }
    const st = g.st, sp = Math.hypot(g.s.u, g.s.v);
    if (st && st.inside && sp < 0.15 && Math.abs(g.s.r) < 0.02) g.parkT += dt; else g.parkT = 0;
    if (g.mo) {   // amarres disponibles dès 5 m de la place ; panneau refermé si on repart sans rien avoir frappé
      const mo = g.mo, gap = berthGap(g.s, g.p, g.target), none = !mo.m.lines.some(l => l.cleat);
      if (mo.phase === 'wait' && gap < 5) { mo.phase = 'lines'; $('moor').classList.remove('hidden'); say('Amarres disponibles : cliquez un point blanc sur le bateau, puis un taquet.', false, 5); }
      else if (mo.phase === 'lines' && gap > 6 && none && !mo.done) { mo.phase = 'wait'; mo.sel = mo.gauge = null; $('moor').classList.add('hidden'); $('lgauge').classList.add('hidden'); }
      if (st) { if (st.inside && !mo.inside) secure(mo.m); mo.inside = st.inside; }
    }
    if (g.parkT > 2.5 && !g.parked && g.mo) { g.parked = true; if (!g.mo.done) say('Bien placé ! Frappez et réglez les 4 amarres.', false, 6); }
    else if (g.parkT > 2.5 && !g.parked) { g.parked = true; if (g.lesson) lessonDone({ hits: g.s.hits, lat: st.lat, off: st.off, ang: st.angDeg, kind: g.lesson.kind === 'quay' ? 'quay' : 'berth' }); const lat = st.lat !== undefined ? `décalage ${(Math.abs(st.lat) * 100).toFixed(0)} cm` : `à ${(Math.abs(st.off) * 100).toFixed(0)} cm du ponton`; say(`⚓ Bien amarré ! ${lat}, angle ${st.angDeg.toFixed(0)}°, ${g.s.hits} choc(s). [R] recommencer · [N] autre place`, true); }
    if (msgT < 90000) { msgT -= dt; if (msgT < 0) $('msg').style.opacity = 0; }
    updateTargetHUD(); hud(windFor(g, g.s.x, g.s.y)); if (g.anc) ancHUD(g);
    sound.update(g.s, g.wind, dt, g.p, g.sea);
  }
  if (g.demo && run) ACAD.update(g.demo);
  if (g.mo && run) moorUI(dt);
  syncScene(dt, run);
  updateMarker();
  renderer.info.reset(); ENV.post.render(dt);
}

// pastille de la cible (place, ponton ou personne à l'eau) : nom et distance, collée au bord avec une flèche si hors champ
const MK = new THREE.Vector3();
function updateMarker() {
  const el = $('tmark'); let P = null, name = '', col = '#5ff0a8';
  if (G && !G.preview && !paused) {
    if (G.mob) { const m = G.mob; if (m.phase === 'water') { P = MK.set(m.x, 1.2, m.y); name = 'MOB'; col = '#ff8a3d'; } }
    else if (G.target && !G.parked) { const tp = G.world.targetPoint(); if (tp) { P = MK.copy(tp); name = G.target.alongside ? 'Ponton' : G.target.label; } }
  }
  if (!P) { el.classList.add('hidden'); return; }
  camera.updateMatrixWorld(); const d = camera.position.distanceTo(P), q = P.clone().applyMatrix4(camera.matrixWorldInverse), front = q.z < 0;
  const n = P.clone().project(camera), W = innerWidth, H = innerHeight, r = placeMarker((n.x + 1) / 2 * W, (1 - n.y) / 2 * H, front, W, H);
  el.classList.remove('hidden'); el.classList.toggle('on', r.on); el.style.setProperty('--tm', col);
  el.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px)`;
  el.style.opacity = r.on ? Math.min(1, Math.max(0, (d - 15) / 15)) : 1;   // de près, le contour au sol suffit
  $('tmname').textContent = name; $('tmdist').textContent = fmtDist(d); $('tmark').querySelector('.tm-ar').style.transform = `rotate(${r.ang.toFixed(0)}deg)`;
}

// ---------- homme à la mer ----------
function mobEvent(e) {
  const m = G.mob;
  if (e === 'fall') {
    splash.burst(T, m.x, 0.2, m.y, 46, 2.2); foam.emit(T, m.x, m.y, 0, 0, 1.2, 3, 4, 0.8); sound.splash(1.6);
    say('🆘 Un homme à la mer ! Chrono lancé : revenez le récupérer.', false, 6);
  } else if (e === 'warn') say('Hélice embrayée près de la personne — point mort !', false, 3);
  else if (e === 'hold') say('Bateau arrêté le long de la personne… on la hisse à bord', false, MOB.holdS + 0.5);
  else if (e === 'saved') { if (G.lesson) lessonDone({ hits: G.s.hits, ang: 0, kind: 'other' }); say(`✅ Équipier récupéré en ${fmtT(m.t)} · [R] recommencer`, true); }
  else if (e === 'fail-prop') say('❌ Échec : hélice embrayée à moins de 3 m de la personne · [R] recommencer', false, 99999);
  else if (e === 'fail-hit') say('❌ Échec : la coque a percuté la personne · [R] recommencer', false, 99999);
}
// la personne à l'eau : gilet orange gonflé, tête, un bras qui fait signe ; feu à éclats du gilet la nuit ; étiquette lisible de loin
function makePerson() {
  const g = new THREE.Group(), std = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: c, emissiveIntensity: e });
  const vest = std(0xff6a13, 0.15), skin = std(0xd9a47c), sleeve = std(0x23395b);
  const add = (geo, mat, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.2, 0.25, 0.4, 14), vest, 0, -0.05, 0);
  const collar = add(new THREE.TorusGeometry(0.15, 0.075, 8, 18), vest, 0, 0.17, 0); collar.rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.105, 14, 10), skin, 0, 0.32, 0);
  const arm = new THREE.Group(); arm.position.set(0, 0.16, 0.2); g.add(arm);
  const up = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.55, 8), sleeve); up.position.y = 0.27; arm.add(up);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), skin); hand.position.y = 0.56; arm.add(hand);
  const strobe = add(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.12, 0.24, -0.1);
  const c = document.createElement('canvas'); c.width = 160; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#ff6a13'; x.beginPath(); x.roundRect(4, 6, 152, 52, 26); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 30px "Avenir Next", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MOB', 80, 33);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthWrite: false, depthTest: false, sizeAttenuation: false, transparent: true }));
  tag.scale.set(0.075, 0.03, 1); tag.position.y = 2.2; tag.layers.set(1); tag.renderOrder = 10; g.add(tag);
  g.userData = { arm, strobe, tag }; g.visible = false; return g;
}

function impact(ev) {
  const g = G, s = g.s; let v = ev.speed;
  const soft = ev.prot === 'pare-battage' ? 0.35 : ev.prot === 'flotteur' ? 0.6 : 1;
  sound.thud((ev.kind === 'bateau' ? v * 0.6 : v) * soft); if (v > 0.25 && soft === 1) sound.splash(v);
  if (v > 0.2) say(ev.prot === 'pare-battage' ? (v > 0.9 ? 'Pare-battage écrasé — trop vite !' : 'Contact sur pare-battage') :
    (ev.kind === 'côte' || ev.kind === 'roche') && !ev.prot ? (v > 0.5 ? '💥 Sur les rochers ! ' + (v / KN).toFixed(1) + ' nd' : 'Touché les rochers') :
    v > 1 ? '💥 Choc violent !' : ev.prot === 'flotteur' ? (v > 0.5 ? 'Choc sur le flotteur ' + (v / KN).toFixed(1) + ' nd' : 'Contact sur le flotteur') :
    v > 0.5 ? 'Choc coque ' + (v / KN).toFixed(1) + ' nd' : ev.kind === 'bateau' ? 'Contact sur les défenses du voisin' : 'Contact coque léger');
  v *= soft;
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
  let heel, pitchExt;
  if (g.rib) { // carène planante : s'incline vers l'intérieur du virage, se cabre au déjaugeage puis s'aplatit
    heel = THREE.MathUtils.clamp(s.windFy / (p.m * 9.81 * 1.2) + 0.9 * s.u * s.r / 9.81, -0.3, 0.3);
    pitchExt = THREE.MathUtils.clamp(g.accel * 0.006, -0.03, 0.03) + 0.075 * Math.exp(-(((s.u - 5.5) / 2.6) ** 2)) + 0.03 * THREE.MathUtils.clamp(s.u / 12, 0, 1);
  } else if (g.yacht) { // yacht planant : s'incline un peu vers l'intérieur du virage, se cabre légèrement au passage de la bosse
    heel = THREE.MathUtils.clamp(s.windFy / (p.m * 9.81 * 3) + 0.3 * s.u * s.r / 9.81, -0.08, 0.08);
    pitchExt = THREE.MathUtils.clamp(g.accel * 0.004, -0.015, 0.015) + 0.035 * Math.exp(-(((s.u - 5) / 2.5) ** 2)) + 0.012 * THREE.MathUtils.clamp(s.u / 12, 0, 1);
  } else if (g.cat) { // catamaran : très raide à la gîte
    heel = THREE.MathUtils.clamp(s.windFy / (p.m * 9.81 * 4) - 0.12 * s.u * s.r / 9.81, -0.04, 0.04);
    pitchExt = THREE.MathUtils.clamp(g.accel * 0.01, -0.02, 0.02) + 0.002 * s.u;
  } else {
    heel = THREE.MathUtils.clamp(s.windFy / (p.m * 9.81 * 0.55) - 0.55 * s.u * s.r / 9.81, -0.3, 0.3);
    pitchExt = THREE.MathUtils.clamp(g.accel * 0.015, -0.035, 0.035) + 0.003 * s.u;
  }
  const f = g.float.update(dt, g.ws, T, s.x, s.y, s.h, heel, pitchExt);
  // tape de l'étrave dans la vague : bruit sourd, gerbe, secousse, cabrage inverse et petite perte de vitesse
  g.sea = { H: g.ws.H * shelterAt(g.ws, s.y), lam: 2 * Math.PI / g.ws[0].k, dir: g.ws.dir, vp: f.vp, slam: 0 }; s.sea = g.sea.H > 0.01 ? g.sea : null;
  if (run && g.ws.H > 0.05) {
    const e = stepSlam(g.slam, f, g.ws, T, s, L, dt, g.rib);
    if (e) {
      const k = e.k * Math.min(1, 0.4 + 0.6 * g.ws.H / 1.0); g.sea.slam = k;
      f.kick(0, 0.25 * k * (g.rib ? 1.2 : 0.7), 0.5 * k); s.u *= 1 - 0.04 * k * (g.rib ? 1.5 : 1);
      g.shake = Math.min(1.5, g.shake + 0.5 * k); g.slamN = (g.slamN || 0) + 1;
      splash.burst(T, e.x, 0.25, e.y, Math.round(10 + 50 * k), 0.8 + 2.2 * k); foam.emit(T, e.x, e.y, 0, 0, 0.9, 2.5, 3, Math.min(0.8, 0.3 + k));
      sound.slam(k, g.rib ? 1 : g.yacht ? 1.4 : 0.8);
    }
  }
  g.boat.position.set(s.x, f.z, s.y); g.boat.rotation.y = -s.h; g.tilt.rotation.set(f.r, 0, f.p);
  for (const wh of g.model.userData.wheels) wh.rotation.x = s.wheel * Math.PI / 180;
  if (g.model.userData.lever) g.model.userData.lever.rotation.z = -s.lever * 0.9;
  if (s.eng && g.model.userData.levers) g.model.userData.levers.forEach((lv, i) => { lv.rotation.z = -s.eng[i].lever * 0.9; });
  const ud = g.model.userData;
  if (ud.outboard) { ud.outboard.rotation.y = s.rudder; ud.prop.rotation.x += (s.gear && s.shiftT <= 0 ? s.gear : 0) * s.n * dt * 60; }
  g.fenders.update(T, f.r);
  // homme à la mer : flotte sur le clapot, fait signe ; étiquette « MOB » qui s'efface de près
  { const m = g.mob, P = g.mobMesh, on = !!m && (m.phase === 'water' || (m.phase === 'done' && m.result !== 'saved'));
    P.visible = on && !(VIEWS[viewIdx].id === 'dock' && m.phase !== 'wait');   // pas de corps devant la caméra quand on voit par ses yeux
    if (on) { const z = waveHeight(g.ws, m.x, m.y, T); P.position.set(m.x, z - 0.04 + 0.03 * Math.sin(T * 1.9), m.y); P.rotation.y = Math.atan2(s.x - m.x, s.y - m.y);
      P.userData.arm.rotation.x = -0.35 + 0.45 * Math.sin(T * 4.5); P.userData.strobe.visible = ENV.night && T % 1 < 0.12;
      P.userData.tag.material.opacity = THREE.MathUtils.clamp((camera.position.distanceTo(P.position) - 10) / 15, 0, 1); } }
  // bateaux amarrés
  g.dyn.boats.forEach((b, i) => g.moorFloats[i].update(dt, g.ws, T, b.x, b.y, b.h, THREE.MathUtils.clamp((b.windFy || 0) / (b.p.m * 9.81 * 0.55), -0.25, 0.25), 0));
  syncTraffic(dt);
  // eau
  const U = ENV.water.material.uniforms, th = w.cfg.fromDeg * Math.PI / 180, sp = Math.hypot(s.u, s.v);
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100;
  U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = ENV.night ? 0.55 : 1;   // écume moins blanche sous la lune
  U.uBoat.value.set(s.x, s.y, c, sn); U.uBoatDim.value.set(L / 2, g.cat ? g.cg.rh : B / 2, sp); U.uTwin.value = g.cat ? g.cg.d : 0;
  // écume : vague d'étrave, sillage, remous de l'hélice (vers l'avant en marche arrière)
  g.emitT -= dt;
  if (run && g.emitT <= 0) {
    g.emitT = 0.045;
    const vx = s.u * c - s.v * sn, vy = s.u * sn + s.v * c;
    if (sp > 0.25) {
      const se = Math.min(sp, 7), a = Math.min(0.55, se * 0.22), bowX = (g.rib && sp > 4) || (g.yacht && sp > 8) ? 0.15 : 0.42;   // en planant, la gerbe part du milieu de la coque
      const hz = g.cat ? [-g.cg.d, g.cg.d] : [0], hw = g.cat ? g.cg.rh * 0.6 : B * 0.18, ws = g.cat ? g.cg.rh * 1.2 : B * 0.4;   // catamaran : vague d'étrave et sillage par coque
      for (const zc of hz) {
        for (const sg of [-1, 1]) { const o = zc + sg * hw, bx = s.x + c * L * bowX - sn * o, by = s.y + sn * L * bowX + c * o;
          foam.emit(T, bx, by, -sn * sg * se * 0.35 + vx * 0.2, c * sg * se * 0.35 + vy * 0.2, 0.5 + se * 0.25, 2.2, 3.5 + se, a); }
        for (let k = 0; k < (sp > 7 ? 3 : 1); k++) { const o = zc + (Math.random() - 0.5) * ws;
          foam.emit(T, s.x - c * L * 0.5 - vx * 0.045 * k - sn * o, s.y - sn * L * 0.5 - vy * 0.045 * k + c * o, vx * 0.15, vy * 0.15, 0.8, 2.6, 6 + se * 0.5, a * 0.7); }
      }
    }
    // remous de l'hélice / du hors-bord (orienté avec le moteur) ; catamaran : un par moteur
    for (const [Tq, yo] of s.eng ? s.eng.map((e, i) => [e.T, p.engines[i].y]) : [[s.T, 0]]) if (Math.abs(Tq) > 250) {
      const k = Math.min(1, Math.abs(Tq) / (p.T0 || 4000)), dir = Tq > 0 ? -1 : 1, xp = p.xProp, d = g.rib ? s.rudder : 0;
      const jx = Math.cos(s.h - d), jy = Math.sin(s.h - d), px = s.x + c * xp - sn * yo, py = s.y + sn * xp + c * yo;
      foam.emit(T, px + (Math.random() - 0.5) * 0.5, py + (Math.random() - 0.5) * 0.5, jx * dir * (1 + 3 * k), jy * dir * (1 + 3 * k), 0.4 + 0.3 * k, 3, 2.2, 0.25 + 0.4 * k);
    }
    if (Math.abs(s.bt) > 0.2) {   // propulseur d'étrave : jet d'eau sortant du bord opposé à la poussée
      const e = Math.min(1, Math.abs(s.btF) / p.btT), j = -Math.sign(s.bt), ox = s.x + c * p.btX, oy = s.y + sn * p.btX;
      foam.emit(T, ox - sn * j * B * 0.42, oy + c * j * B * 0.42, -sn * j * (1.5 + 2 * e), c * j * (1.5 + 2 * e), 0.35, 1.6, 2.2, 0.2 + 0.4 * e);
    }
  }
  foam.update(T, ENV.light); splash.update(T, innerHeight * renderer.getPixelRatio() * 0.9, ENV.light);
  // décor : vent local, amarres, bouées
  const focus = V2.set(s.x, 0, s.y);
  g.world.update({ t: T, wind: w, dyn: g.dyn, moorFloats: g.moorFloats, buoyBob: (x, y) => waveHeight(g.ws, x, y, T), focus, light: ENV.light, cam: camera.position });
  cameras(dt);
  // le maillage d'eau (rayon 1,5 km, fin près de la caméra) suit la caméra par pas de 1 m : vagues et écume sont calculées en coordonnées monde
  ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  const fc = g.preview ? new THREE.Vector3(((g.layout.world.x0 || 0) + g.layout.world.x1) / 2, 0, 85) : VIEWS[viewIdx].id === 'iso' ? isoF : focus;
  ENV.sky.update(camera.position, fc, U.uWindT.value, w.kn * KN, T);
}

// vignettes du menu : un bateau par tranche de temps, après la première image, pour ne pas bloquer le démarrage
function fillThumbs() {
  const slots = [...document.querySelectorAll('.th[data-b]')]; if (!slots.length) return;
  let T3 = null, i = 0;
  const step = () => {
    if (i >= slots.length) { T3 && T3.dispose(); return; }
    const el = slots[i++], b = BOATS[+el.dataset.b];
    try {
      T3 ||= createThumbs(renderer);
      const m = isYacht(b) ? createYachtModel(b, { dynamic: false }) : isRib(b) ? createRibModel(b, { dynamic: false }) : isCat(b) ? createCatModel(b, { hull: 0xf8f8f4, accent: 0xe8573a, dynamic: false })
        : createBoatModel(b, { hull: 0xf8f8f4, accent: 0xe8573a, dynamic: false, twin: b.loa >= 12 });
      el.replaceChildren(T3.render(m)); el.dataset.ready = '1';
    } catch (err) { console.error('vignette', b.name, err); }
    setTimeout(step, 30);
  };
  setTimeout(step, 400);
}
cfg.boat = Math.max(0, BOATS.findIndex(b => b.id === 'c50'));   // décor de l'accueil : le croiseur 50
newGame(true);
// ---------- académie de manœuvres ----------
const hasBowThruster = les => { const b = BOATS.find(x => x.id === les.boat); return !!b && b.btKgf > 0 && !isCat(b); };
const ACAD = initAcademy({
  hasThruster: hasBowThruster,
  demoFor: (les, th) => demoChoice(TUNED[les.id], th, hasBowThruster(les)),
  demoState: () => G && G.demo,
  start: startLesson, stop: stopLesson, goHome: leaveAcademy, restart: () => { if (G && G.lesson) { resetRun(); startBlink(); } },
  takeOver: () => { if (!G) return; G.demo = null; G.demoWanted = null; ACAD.takeOver(); say('À vous : mêmes commandes, le bateau est où le pilote l’a laissé.', false, 5); },
  live: () => !!(G && G.lesson),
  resume: () => { if (G && G.lesson) { paused = false; sound.resume(); } },
});
function startLesson(les, { thruster, demo }) {
  ACAD.closeResult();
  const bt = hasBowThruster(les), choice = demo ? demoChoice(TUNED[les.id], thruster, bt) : null;
  Object.assign(cfg, { boat: BOATS.findIndex(b => b.id === les.boat), prop: les.prop || 'fixed', rud: 1, wdir: les.wdir || 0, wkn: les.wkn || 0, gust: les.gust || 0, shift: les.shift || 0,
    amp: les.amp || 0, per: les.per || 3, ex: les.fairway, moor: 0, traffic: 'none', tod: 'midi', lesson: les, noBow: bt && !thruster, demoChoice: choice });
  $('landing').classList.add('hidden'); document.body.classList.add('onland');
  sound.init(); newGame(); paused = false; setHelpClosed(); $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); $('resume').classList.add('hidden'); sound.resume(); layoutHud();
  setView(5, true); if (!choice) startBlink();
  ACAD.begin(les, { thruster: bt && thruster, demo: !!choice });
  $('msg').style.opacity = 0;
}
// un exercice est réussi (ou la démonstration est finie)
function lessonDone(r) {
  const g = G; if (!g || !g.lesson || g.lessonEnd) return; g.lessonEnd = true; g.demo = null; g.demoWanted = null;
  ACAD.finish(r);
}
function stopLesson() { cfg.lesson = null; cfg.noBow = false; cfg.demoChoice = null; ACAD.hideHud(); paused = true; $('hud').classList.add('hidden'); newGame(true); }
function leaveAcademy() {
  stopLesson(); location.href = 'sbs.html';   // retour à l'accueil SBS
}
{ const L = $('landing'), dflt = 2;
  $('lgAcad').onclick = () => { L.classList.add('hidden'); document.body.classList.add('onland'); ACAD.show(); };
  $('lgPort').onclick = () => { cfg.lesson = null; cfg.noBow = false; cfg.demoChoice = null; cfg.boat = dflt; L.classList.add('hidden'); document.body.classList.remove('onland'); newGame(true); refreshMenu(); };
  $('lgSail').onclick = () => { location.href = 'voile.html'; };
  $('lgSea').onclick = () => { location.href = 'seazen.html'; };
  $('lgSpec').onclick = () => { location.href = 'speciaux.html'; };
  if (location.hash === "#acad") { L.classList.add("hidden"); document.body.classList.add("onland"); ACAD.show(); }
  if (location.hash === "#port") { cfg.boat = dflt; L.classList.add("hidden"); document.body.classList.remove("onland"); newGame(true); refreshMenu(); } }
frame();
fillThumbs();
