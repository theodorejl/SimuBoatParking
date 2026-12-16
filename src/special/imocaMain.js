// IMOCA Initiatives-Cœur (monocoque à foils de 60 pieds) — régate contre trois IMOCA. Le joueur et les concurrents ont la même
// physique (src/physics/imoca.js) ; les concurrents sont menés par l'équipage automatique (imocaBot.js) et la tactique de
// regatta.js (profil IMOCA). Interface reprise de l'Ultim : panneau « Réglages » (une ligne et une touche par réglage, ↑/↓, plage
// verte d'un navigant), jauge de stabilité (le bateau vu de l'arrière : gîte, quille, foils), carte de la flotte, cadrage caméra
// qui garde mât, coque, quille et foil hors des panneaux.
import * as THREE from 'three';
import './imoca.css';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { waveSet, waveHeight } from '../physics/wave.js';
import { IMOCA, KN, DEG, wrap, createImoca, stepImoca, imocaInfo, JIB_NAMES } from '../physics/imoca.js';
import { createCrew, crewStep, trueWind, sailPlan, trimAdvice, heelCap, startSet } from '../physics/imocaBot.js';
import { sailForces } from '../physics/ultim.js';
import { COURSES, PROFILES, buildCourse, createEntry, raceStep, remaining, ranking, contacts, tactic, startGrid, startPower, START_CLOCK } from './regatta.js';
import { TOD } from '../render/sky.js';
import { setWaves } from '../render/water.js';
import { createImocaModel } from '../render/imocaModel.js';
import { buildCoast } from './env.js';
import { createStage } from './stage.js';

const $ = id => document.getElementById(id), DT = 1 / 120, P = IMOCA, PROF = PROFILES.imoca;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const fr = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',').replace(/^-/, '−');
const mmss = t => { const a = Math.abs(t), m = Math.floor(a / 60), s = Math.floor(a % 60); return (t < 0 ? '−' : '') + m + ':' + String(s).padStart(2, '0'); };
const NM = 1852, TAP_DELAY = 0.28, NJ = JIB_NAMES.length - 1;

// ---------- flotte : le joueur et trois concurrents aux noms et couleurs inventés ----------
const FLEET = [
  { n: 'Initiatives-Cœur', deco: 'INITIATIVES-CŒUR', hull: 0xf4f4f1, deck: 0xdfe3e6, accent: 0xd52b3a, css: '#d52b3a', heart: true, player: true },
  { n: 'Galerne', deco: 'GALERNE', hull: 0x1f3c88, deck: 0xd9dee6, accent: 0x8fd3ff, css: '#1f3c88', skill: 0.95 },
  { n: 'Suroît', deco: 'SUROÎT', hull: 0xf2b705, deck: 0xe8e4d8, accent: 0x20242b, css: '#d9a300', skill: 0.85 },
  { n: 'Tramontane', deco: 'TRAMONTANE', hull: 0x2a9d8f, deck: 0xdfe8e6, accent: 0xf4f4f0, css: '#2a9d8f', skill: 0.75 },
];
const PLAYER_LANE = 1;
// du plus simple au plus dur
const CREWS = [
  { v: 'equipage', n: 'Équipage complet', d: 'L’équipage règle tout. Vous barrez, choisissez la route et décidez des manœuvres.', me: {} },
  { v: 'voiles', n: 'Les voiles à vous', d: 'Vous réglez écoutes, chariot, voile d’avant et ris. L’équipage tient la quille et les foils.', me: { sails: 1 } },
  { v: 'quille', n: 'Quille et foils à vous', d: 'Vous basculez la quille au vent et réglez les foils. L’équipage règle les voiles. Moment délicat : le virement, où la quille doit passer d’un bord à l’autre.', me: { keel: 1, foils: 1 } },
  { v: 'tout', n: 'Tout à la main', d: 'Vous réglez tout, comme en solitaire. Le plus réaliste, et le plus dur.', me: { keel: 1, foils: 1, sails: 1 } },
];
const cfg = { course: 'tri', crew: 'equipage', tod: 'midi', wkn: 16, gust: 15, wave: 80 };
const VIEWS = ['Poursuite', 'Poste de barre', 'Travers sous le vent', 'Vue du dessus'];

// ---------- réglages : une ligne par réglage, une touche (1 à 9) ; ↑ pousse toujours le curseur vers la droite ----------
const ROWS = [
  { id: 'rake', k: '1', g: 'app', n: 'Rake du foil', part: 'foils', lo: P.foil.rake[0], hi: P.foil.rake[1], tap: 0.1, rate: P.rates.rake, ends: ['moins de portance', 'plus de portance'],
    what: 'Incidence du foil sous le vent (5° de réglage, la jauge l’impose). Plus de rake : le foil porte davantage, la coque se soulage et le bateau se redresse. Trop : il remonte vers la surface et ventile, ou l’arrière décolle et le bateau tape.' },
  { id: 'posL', k: '2', g: 'app', n: 'Foil sous le vent', part: 'foils', ends: ['sorti', 'rentré'],
    what: 'Sorti, il porte une partie du poids et redresse le bateau. ≈ 25 s pour le sortir, 15 s pour le rentrer.' },
  { id: 'posW', k: '3', g: 'app', n: 'Foil au vent', part: 'foils', ends: ['sorti', 'rentré'],
    what: 'Rentré, il ne freine pas et ne fait pas gîter. Sortez-le avant de virer ou d’empanner : après la manœuvre, c’est lui qui portera.' },
  { id: 'keel', k: '4', g: 'app', n: 'Quille au vent', part: 'keel', lo: 0, hi: P.keel.max, tap: 1, rate: P.rates.keel, ends: ['dans l’axe', 'basculée au vent'],
    what: 'Quille pendulaire : le bulbe de 2,6 t passe au vent (jusqu’à 38°) et redresse le bateau. Indispensable au près dans la brise. Trop basculée dans le petit temps, le bateau gîte au vent. En virement, elle doit passer de l’autre côté (≈ 15 s d’un bord à l’autre).' },
  { id: 'ms', k: '5', g: 'voiles', n: 'Écoute de GV', part: 'sails', lo: 0, hi: 1, tap: 0.02, rate: P.rates.ms, inv: 1, ends: ['choquée', 'bordée'],
    what: 'Bordée, la grand-voile tire et fait gîter ; choquée, la bôme s’ouvre et le haut vrille : on perd de la puissance. Premier geste quand ça gîte trop.' },
  { id: 'trav', k: '6', g: 'voiles', n: 'Chariot de GV', part: 'sails', lo: 0, hi: 1, tap: 0.02, rate: P.rates.trav, inv: 1, ends: ['sous le vent', 'au vent'],
    what: 'Il règle l’angle de la bôme sans changer le vrillage : au vent au près, sous le vent au reaching.' },
  { id: 'js', k: '7', g: 'voiles', n: 'Écoute de voile d’avant', part: 'sails', lo: 0, hi: 1, tap: 0.02, rate: P.rates.js, inv: 1, ends: ['choquée', 'bordée'],
    what: 'On choque quand le vent passe sur l’arrière, on borde au près.' },
  { id: 'jib', k: '8', g: 'voiles', n: 'Voile d’avant', part: 'sails', steps: 1, ends: ['J3', 'Gennaker'],
    what: 'Gennaker : grande voile de portant, sur bout-dehors. FR0 : code zéro du reaching. J2 puis J3 : voiles de près, de plus en plus petites quand le vent monte. Un changement prend ≈ 25 s : on roule l’une, on déroule l’autre.' },
  { id: 'reef', k: '9', g: 'voiles', n: 'Ris', part: 'sails', steps: 1, ends: ['3 ris', 'haut'],
    what: 'Chaque ris réduit la grand-voile (82, 66 puis 50 % de sa surface) ; ≈ 40 s par ris en solitaire.' },
];
const ROW = Object.fromEntries(ROWS.map(r => [r.id, r]));

const stage = createStage($('c'), { far: 12000, fogNear: 900, fogFar: 8000 }), { scene, camera, foam } = stage;
let ENV = null, R = null, T = 0, paused = true, inMenu = true, viewIdx = 0, lookYaw = 0, lookPitch = 0, zoom = 1, chaseYaw = 0;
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

// ---------- monde : bouées, lignes, bateau comité ----------
function buoy(col, h = 3.2, r = 1.2) {
  const b = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
  m.position.y = h / 2 - 0.4; b.add(m);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7, 6), new THREE.MeshStandardMaterial({ color: 0xf3f4f1 })); pole.position.y = h + 3; b.add(pole);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide })); fl.position.set(1.3, h + 5.6, 0); b.add(fl);
  b.userData.buoy = true; return b;
}
function ring(r, col, op) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - 1.2, r, 96), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.15; m.layers.set(1); return m;
}
function lineStrip(line, col) {
  const d = line.dir, pp = [-d[1], d[0]], m = new THREE.Mesh(new THREE.PlaneGeometry(2 * PROF.lineHalf, 1.2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.32, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(pp[1], pp[0]); m.position.set(line.x, 0.15, line.y); m.layers.set(1); return m;
}
function committee() {
  const g = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 4.6), w); hull.position.y = 0.6; g.add(hull);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 3.6), w); cab.position.set(-1, 2.8, 0); g.add(cab);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xdddddd })); mast.position.set(0, 7, 0); g.add(mast);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshStandardMaterial({ color: 0xe8b21a, side: THREE.DoubleSide })); fl.position.set(1.2, 10, 0); g.add(fl);
  g.userData.buoy = true; return g;
}
function buildCourseObjects(course) {
  const grp = new THREE.Group(), place = (o, x, y) => { o.position.set(x, 0, y); grp.add(o); return o; }, LH = PROF.lineHalf;
  const d = course.start.dir, pp = [-d[1], d[0]];
  place(committee(), course.start.x + pp[0] * LH, course.start.y + pp[1] * LH).rotation.y = -Math.atan2(d[1], d[0]);
  place(buoy(0xf06a1d, 2.6, 1.0), course.start.x - pp[0] * LH, course.start.y - pp[1] * LH);
  grp.add(lineStrip(course.start, 0x7fe0b5));
  course.legs.forEach(l => {
    if (l.kind === 'mark') { place(buoy(0xf2c418, 4.2, 1.7), l.x, l.y); const r = ring(PROF.pass, 0xf2c418, 0.22); r.position.x = l.x; r.position.z = l.y; grp.add(r); return; }
    const fp = [-l.dir[1], l.dir[0]], same = Math.hypot(l.x - course.start.x, l.y - course.start.y) < 1;
    if (!same) { place(committee(), l.x + fp[0] * LH, l.y + fp[1] * LH); place(buoy(0x3b8fd9, 2.6, 1.0), l.x - fp[0] * LH, l.y - fp[1] * LH); }
    grp.add(lineStrip(l, 0xffffff));
  });
  scene.add(grp); return grp;
}

// ---------- départ d'une régate ----------
function disposeRun() {
  if (!R) return;
  for (const b of R.boats) { scene.remove(b.model); b.model.traverse(o => { o.geometry && o.geometry.dispose(); }); }
  scene.remove(R.objs); R.objs.traverse(o => { o.geometry && o.geometry.dispose(); }); R.world.dispose();
}
function startRun() {
  disposeRun(); ENV = stage.ensureEnv(cfg.tod); stage.resize();
  const course = buildCourse(cfg.course, PROF), g = { course, clock: START_CLOCK, acc: 0, hudT: 0, emitT: 0, bandT: 0, bands: {}, shadow: createCrew(1, () => 0.5), adv: {}, ctl: { sel: null }, press: null,
    helmIn: 0, pilot: null, prep: false, mult: 1, startPow: null, sheetB: {}, result: null, last: {}, mem: {}, stats: { vent: 0, knock: 0, tacks: 0 } };
  g.wind = createWind({ fromDeg: 0, kn: cfg.wkn, gustPct: cfg.gust, shiftDeg: 4 }); updateWind(g.wind, 0.01);
  g.ws = waveSet(0, cfg.wkn, cfg.wave); setWaves(ENV.water, g.ws);
  g.waveFn = cfg.wave > 0 ? (x, y) => waveHeight(g.ws, x, y, T) : null;
  g.world = buildCoast(scene, { zc: -4200, x0: -6000, x1: 9000 });
  g.objs = buildCourseObjects(course);
  const wv0 = windVector(windAt(g.wind, 0, 0)), from = Math.atan2(-wv0.y, -wv0.x), grid = startGrid(course, FLEET.length, from);
  const order = [PLAYER_LANE, ...[0, 1, 2, 3].filter(i => i !== PLAYER_LANE)];
  g.boats = FLEET.map((f, i) => {
    const gp = grid[order[i]], s = createImoca(gp.x, gp.y, gp.h, { u: 8 * KN, set: startSet(cfg.wkn, wrap(from - gp.h) / DEG) });
    const model = createImocaModel({ hull: f.hull, deck: f.deck, accent: f.accent, css: f.css, heart: !!f.heart, name: f.deco }); scene.add(model);
    return { f, s, e: createEntry(f.n, f.css, !!f.player), model, ai: !f.player, c: createCrew(f.player ? 0.92 : f.skill, Math.random), t: { bias: (i - 1.5) * 1.2, lane: gp.lane } };
  });
  g.me = g.boats[0];
  g.pilot = Math.round(trueWind(g.me.s, wv0).twa);
  R = g; T = 0; viewIdx = 0; lookYaw = lookPitch = 0; zoom = 1; chaseYaw = g.me.s.h; FR.snap = true;
  $('hud').hidden = false; $('pmenu').hidden = true; $('sresume').hidden = false; $('result').hidden = true;
  paused = false; inMenu = false; buildPanel(); updateTools(); updateHelp();
  toast('Départ dans 60 s : coupez la ligne entre le bateau comité et la bouée orange juste après le signal. Le pilote tient le cap : <kbd>←</kbd> <kbd>→</kbd> pour l’ajuster, <kbd>P</kbd> pour barrer vous-même.', '', 'start', 8);
  const me = meCrew();
  if (me.keel) setTimeout(() => R === g && toast('À vous la quille et les foils : <kbd>4</kbd> quille, <kbd>1</kbd> rake, puis <kbd>↑</kbd> <kbd>↓</kbd>. Gardez chaque curseur dans le vert : c’est le réglage qu’annonce le navigant.', '', 'tip', 9), 7000);
  else if (me.sails) setTimeout(() => R === g && toast('À vous les voiles : <kbd>5</kbd> écoute de GV, <kbd>6</kbd> chariot, <kbd>7</kbd> écoute de voile d’avant, puis <kbd>↑</kbd> <kbd>↓</kbd>. La plage verte donne la meilleure poussée sans trop gîter.', '', 'tip', 9), 7000);
}

// ---------- un pas de simulation (120 Hz) ----------
const meCrew = () => CREWS.find(c => c.v === cfg.crew).me;
function physStep() {
  const g = R; updateWind(g.wind, DT);
  for (const b of g.boats) {
    const s = b.s, wv = windVector(windAt(g.wind, s.x, s.y)); b.wv = wv;
    if (b.ai) {
      if (b.e.finish !== null) crewStep(b.c, s, wv, DT, { twa: (Math.sign(trueWind(s, wv).twa) || 1) * 100, power: 0.3, noBuild: true });   // arrivé : il s'éloigne au reaching, toile choquée
      else { const t = tactic(b.t, g.course, b.e, s, wv, g.clock, g.boats.filter(o => o !== b).map(o => o.s)); crewStep(b.c, s, wv, DT, { twa: t.twa, prep: t.prep, power: t.power }); }
    } else playerStep(b, wv);
    stepImoca(s, { wv, wave: g.waveFn }, DT);
    const ev = raceStep(g.course, b.e, s, g.clock);
    if (!b.ai) { for (const x of s.events.splice(0)) playerEvent(x.k); if (ev) raceEvent(b, ev); } else s.events.length = 0;
  }
  for (const [i, j] of contacts(g.boats, g.mem, g.clock)) if (g.boats[i] === g.me || g.boats[j] === g.me) toast(`Abordage avec ${(g.boats[i] === g.me ? g.boats[j] : g.boats[i]).f.n} : les deux bateaux perdent de la vitesse.`, 'bad', 'hit', 3.5);
  g.clock += DT;
}
function playerStep(b, wv) {
  const g = R, s = b.s, me = meCrew(), tw = trueWind(s, wv), fi = imocaInfo(s);
  if (g.prep && g.turnSide && Math.sign(tw.twa) === g.turnSide && Math.abs(tw.twa) > 30) { g.prep = false; g.turnSide = 0; }   // manœuvre faite
  if (g.auto) { const t = tactic(b.t, g.course, b.e, s, wv, g.clock, g.boats.filter(o => o !== b).map(o => o.s)); g.pilot = t.twa; g.prep = t.prep; }
  const parts = { helm: g.pilot !== null, sails: !me.sails, foils: !me.foils, keel: !me.keel };
  const goal = { noBuild: true, prep: g.prep };
  if (g.pilot !== null) goal.twa = g.pilot; else goal.hdg = s.h;
  // avant le canon, le régleur tient la vitesse pour couper la ligne au signal ; si les voiles sont au joueur, la même consigne
  // décale ses plages vertes d'écoutes vers « choqué » (sinon elles demandent toute la puissance et il part toujours trop tôt)
  const pre = b.e.leg < 0 && g.clock < 0 && !b.e.ocs, pw = pre ? startPower(b.t, g.course, s, g.clock, DT) : null;
  if (parts.sails && pre) goal.power = pw;
  g.startPow = !parts.sails && pre ? pw : null;
  crewStep(b.c, s, wv, DT, goal, parts);
  // barre à la main : ← → la déplacent ; relâchée, elle revient d'elle-même au centre
  if (!parts.helm) {
    const l = keys.has('arrowleft'), r = keys.has('arrowright');
    if (l || r) g.helmIn = clamp(g.helmIn + ((r ? 1 : 0) - (l ? 1 : 0)) * 1.2 * DT, -1, 1); else g.helmIn -= Math.sign(g.helmIn) * Math.min(Math.abs(g.helmIn), 1.5 * DT);
    s.helmCmd = g.helmIn;
  } else if (keys.has('arrowleft') !== keys.has('arrowright') && T - (g.arrowT || 0) > TAP_DELAY) g.pilot = nudgePilot(g.pilot, (keys.has('arrowleft') ? 1 : -1) * 5 * DT);
  if (g.press && T - g.press.t0 > TAP_DELAY) actRow(g.ctl.sel, g.press.dir, DT * (ROW[g.ctl.sel]?.part === 'sails' ? 1 + 2 * clamp((T - g.press.t0 - 1) / 1.5, 0, 1) : 1), true);
  if (me.foils) s.cmd[s.lee > 0 ? 'rakeP' : 'rakeS'] = s.cmd[s.lee > 0 ? 'rakeS' : 'rakeP'];   // les deux rakes ensemble
  // navigant en ombre : quille, rake et plafond de gîte qu'il viserait (mêmes régulateurs que l'équipage, sur un équipage à part :
  // il ne touche à aucun réglage), lissés sur 0,4 s : plages vertes. Ses intégrateurs vont trois fois moins vite que ceux de
  // l'équipage : un joueur met une à deux secondes à suivre une plage ; avec la consigne rapide de l'équipage, il courait
  // après chaque vague et la gîte battait de −10 à 35° (essai hors ligne : 21 nd au lieu de 24,5 au travers dans 20 nd).
  const turning = g.pilot !== null && Math.sign(g.pilot) !== (tw.twa >= 0 ? 1 : -1);
  const v = trimAdvice(g.shadow, s, tw, fi, DT * ADV_GAIN, turning), K = heelCap(g.shadow, s, fi, DT * ADV_GAIN, 18, turning);
  const adv = { rake: v.rake, keel: v.keelRel, K };
  for (const k in adv) g.adv[k] = g.adv[k] === undefined ? adv[k] : g.adv[k] + (adv[k] - g.adv[k]) * DT / 0.4;
}
function nudgePilot(p, d) { const n = clamp(p + d, -175, 175); return Math.sign(n) === Math.sign(p) && Math.abs(n) >= 1 ? n : p; }
function playerEvent(k) {
  const g = R;
  if (k === 'knock') { g.stats.knock++; toast('Couché : le mât a frôlé l’eau. Les écoutes ont filé d’elles-mêmes, le bateau se relève sur sa quille. Choquez plus tôt, ou basculez la quille au vent (<kbd>4</kbd> ↑).', 'bad', 'ev', 6); }
  else if (k === 'nose') toast('Enfournement : l’étrave plonge dans la vague. Moins de toile, ou abattez moins vite.', 'bad', 'ev', 3.5);
}
function raceEvent(b, ev) {
  const g = R, e = b.e;
  if (ev === 'ocs') toast('Départ anticipé : vous étiez sur la ligne avant le signal. Repassez dessous, puis coupez-la.', 'bad', 'race', 6);
  else if (ev === 'ocsClear') toast('Revenu sous la ligne : vous pouvez partir.', 'good', 'race', 3);
  else if (ev === 'start') toast(`Parti, ${fr(Math.max(0, g.clock), 0)} s après le signal, à ${fr(b.s.u / KN, 0)} nd.`, 'good', 'race', 4);
  else if (ev === 'mark') { const n = g.course.legs[e.leg]; toast(`Bouée passée : cap sur ${n.kind === 'mark' ? n.n.toLowerCase() : 'l’arrivée'}.`, 'good', 'race', 3.5); }
  else if (ev === 'finish') { toast('Ligne d’arrivée franchie !', 'good', 'race', 4); showResult(); }
}

// ---------- panneau « Réglages » ----------
const lee = () => (R.me.s.lee > 0 ? 'S' : 'P'), win = () => (R.me.s.lee > 0 ? 'P' : 'S');
function rowVal(id, src) {
  const s = R.me.s, a = src === 'cmd' ? s.cmd : s.act;
  if (id === 'rake') return a['rake' + lee()];
  if (id === 'posL') return a['pos' + lee()]; if (id === 'posW') return a['pos' + win()];
  if (id === 'keel') return -s.lee * a.keel;                            // bascule vers le vent (°)
  if (id === 'jib') return a.jib; if (id === 'reef') return src === 'cmd' ? a.reef : s.act.reefA;
  return a[id];
}
function pos01(id, v) {
  const r = ROW[id];
  if (id === 'posL' || id === 'posW') return 1 - v;
  if (id === 'jib') return (NJ - v) / NJ; if (id === 'reef') return (3 - v) / 3;
  return r.inv ? (r.hi - v) / (r.hi - r.lo) : (v - r.lo) / (r.hi - r.lo);
}
function fmtVal(id, v) {
  if (id === 'posL' || id === 'posW') return v > 0.98 ? 'sorti' : v < 0.02 ? 'rentré' : `sorti à ${Math.round(v * 100)} %`;
  if (id === 'jib') return JIB_NAMES[Math.round(v)]; if (id === 'reef') { const n = Math.round(v); return n ? `${n} ris` : 'haut'; }
  if (id === 'keel') return v < -0.5 ? `${fr(-v, 0)}° sous le vent` : `${fr(v, 0)}°`;
  if (ROW[id].inv && ROW[id].hi === 1) return Math.round(pos01(id, v) * 100) + ' %';
  return fr(v, 2) + '°';
}
const owned = id => !!meCrew()[ROW[id].part];
function buildPanel() {
  let h = '', grp = '';
  for (const r of ROWS) {
    if (r.g !== grp) { grp = r.g; const mine = owned(r.id); h += `<div class="grp"><span>${grp === 'app' ? 'Foils et quille' : 'Voiles'}</span><em>${mine ? 'à vous' : 'équipage'}</em></div>`; }
    h += `<button class="tr${owned(r.id) ? '' : ' crew'}" data-id="${r.id}" title="${r.n}"><kbd>${r.k}</kbd><span class="nm">${r.n}</span><span class="tk"><i class="bd"></i><i class="tg"></i><i class="cu"></i></span><span class="st"></span></button><div class="det" data-for="${r.id}" hidden></div>`;
  }
  $('rows').innerHTML = h;
  $('rows').querySelectorAll('.tr').forEach(e => { e.onclick = () => { selectRow(R.ctl.sel === e.dataset.id ? null : e.dataset.id); e.blur(); }; });
  R.bands = {}; selectRow(null);
}
function selectRow(id) {
  R.ctl.sel = id; R.press = null;
  $('rows').querySelectorAll('.tr').forEach(e => e.classList.toggle('sel', e.dataset.id === id));
  $('rows').querySelectorAll('.det').forEach(e => { const on = e.dataset.for === id; e.hidden = !on; if (!on) e.innerHTML = ''; });
  if (!id) return; const r = ROW[id], d = $('rows').querySelector(`.det[data-for="${id}"]`);
  d.innerHTML = `<div class="ends"><span>← ${r.ends[0]}</span><span class="pc"></span><span>${r.ends[1]} →</span></div><div class="verdict"><b></b></div><p>${r.what}</p>${owned(id) ? '<div class="hb"><button data-d="-1">↓</button><button data-d="1">↑</button></div>' : '<p><b>Réglé par l’équipage</b> (menu : « Qui règle quoi »).</p>'}`;
  d.querySelectorAll('.hb button').forEach(b => { b.onpointerdown = e => { e.preventDefault(); press(+b.dataset.d); }; b.onpointerup = b.onpointerleave = () => release(); });
}
function press(dir) {
  if (!R || inMenu) return; const id = R.ctl.sel;
  if (!id) { toast('Choisissez d’abord un réglage : touches <kbd>1</kbd> à <kbd>9</kbd>, ou un clic sur sa ligne.', '', 'sel', 3); return; }
  if (!owned(id)) { toast('Ce réglage est tenu par l’équipage (menu : « Qui règle quoi »).', '', 'sel', 3); return; }
  if (R.press && R.press.dir === dir) return;
  R.press = { dir, t0: T }; actRow(id, dir, 0, false);
}
function release() { if (R) R.press = null; }
function actRow(id, dir, dt, held) {
  if (!id || !owned(id)) return; const r = ROW[id], s = R.me.s, c = s.cmd;
  if (id === 'posL' || id === 'posW') {
    if (held) return; const k = 'pos' + (id === 'posL' ? lee() : win()), want = dir > 0 ? 0 : 1;
    c[k] = Math.abs(c[k] - want) < 1e-6 && Math.abs(s.act[k] - want) > 0.01 ? s.act[k] : want;   // second appui dans le même sens : on arrête
    return;
  }
  if (r.steps) { if (held) return; if (id === 'jib') c.jib = clamp(c.jib - dir, 0, NJ); else c.reef = clamp(c.reef - dir, 0, 3); return; }
  const amt = held ? r.rate * dt : r.tap, sg = r.inv ? -1 : 1;
  if (id === 'rake') { const v = clamp(c['rake' + lee()] + dir * amt, r.lo, r.hi); c.rakeP = c.rakeS = v; return; }
  if (id === 'keel') { const rel = clamp(-s.lee * c.keel + dir * amt, -P.keel.max, P.keel.max); c.keel = -s.lee * rel; return; }
  c[id] = clamp(c[id] + sg * dir * amt, r.lo, r.hi);
}

// Plages vertes. Quille et rake : réglage visé par le navigant en ombre, ± une marge. Écoutes et chariot : balayage de chaque
// réglage, les deux autres là où ils sont, pour la plus forte poussée sous le plafond de gîte du navigant (≥ 96 % du meilleur).
// Foils, toile : consignes de l'équipage.
const ADV_W = { rake: 0.3, keel: 3 }, ADV_GAIN = 1 / 3;
function refreshBands(dt) {
  const g = R, s = g.me.s; if (!s.last) return;
  const wv = g.me.wv || { x: 0, y: 0 };
  if (g.adv.rake !== undefined) g.bands.rake = { lo: g.adv.rake - ADV_W.rake, hi: g.adv.rake + ADV_W.rake };
  if (g.adv.keel !== undefined) g.bands.keel = { lo: g.adv.keel - ADV_W.keel, hi: g.adv.keel + ADV_W.keel };
  g.bandT -= dt; if (g.bandT > 0) return; g.bandT = 0.25;
  const tw = trueWind(s, wv), light = Math.abs(tw.twa) < 55 && tw.tws < 9;
  g.bands.posL = light ? { lo: 0.45, hi: 0.55 } : { lo: 0.98, hi: 1 };
  g.bands.posW = g.prep ? { lo: 0.98, hi: 1 } : { lo: 0, hi: 0.02 };
  const Kmax = g.adv.K || 150e3; let Kfree = 0;
  for (const k of ['ms', 'trav', 'js']) {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const v = i / 20, sa = sailForces({ ...s, act: { ...s.act, [k]: v } }, wv); pts.push({ v, X: sa.X, sc: sa.X - 0.5 * Math.max(0, Math.abs(sa.K) - Kmax) }); if (sa.X > 0 && Math.abs(sa.K) > Kfree) Kfree = Math.abs(sa.K); }
    // plage : à 4 % près du meilleur score, même négatif (bout au vent en virement : on garde le moins mauvais réglage, comme
    // l'équipage, au lieu de tout choquer et de partir en arrière ; trop de gîte partout : le meilleur est déjà choqué)
    const best = pts.reduce((p, q) => (q.sc > p.sc ? q : p)), tol = 0.04 * Math.max(Math.abs(best.sc), 1e3), good = pts.filter(p => p.sc >= best.sc - tol);
    if (good.length) { const nb = { lo: good[0].v - 0.025, hi: good[good.length - 1].v + 0.025 }, o = g.sheetB[k]; g.sheetB[k] = o ? { lo: lerp(o.lo, nb.lo, 0.5), hi: lerp(o.hi, nb.hi, 0.5) } : nb; }
    // avant le départ : même décalage que l'équipage applique à ses écoutes (1 = choqué)
    const b = g.sheetB[k], e = g.startPow !== null ? 1 - g.startPow : 0;
    g.bands[k] = e > 0 ? { lo: b.lo + (1 - b.lo) * e, hi: b.hi + (1 - b.hi) * e, pre: 1 } : b;
  }
  g.shadow.Kfree = Kfree;
  const pl = sailPlan(g.wind.cfg.kn, g.pilot !== null ? g.pilot : tw.twa);   // toile du vent moyen (pas de chaque risée)
  g.bands.jib = { lo: pl.jib - 0.15, hi: pl.jib + 0.15 }; g.bands.reef = { lo: pl.reef - 0.15, hi: pl.reef + 0.15 };
}
function bandState(id, v) {
  const b = R.bands[id]; if (!b || b.lo === undefined || b.hi === undefined) return null;
  const p = pos01(id, v), p0 = Math.min(pos01(id, b.lo), pos01(id, b.hi)), p1 = Math.max(pos01(id, b.lo), pos01(id, b.hi));
  return p < p0 - 0.005 ? 'up' : p > p1 + 0.005 ? 'down' : 'ok';
}
const VERDICT = {
  rake: { ok: 'rake conseillé', up: 'plus de rake', down: 'moins de rake' },
  keel: { ok: 'quille bien placée', up: 'basculez davantage au vent', down: 'ramenez vers l’axe' },
  posL: { ok: 'Sorti : il porte', up: 'À rentrer à moitié', down: 'À sortir' },
  posW: { ok: 'Bien placé', up: 'Rentrez-le : il freine', down: 'Sortez-le avant la manœuvre' },
  ms: { ok: 'Bon réglage', up: 'Bordez', down: 'Choquez' }, trav: { ok: 'Bon réglage', up: 'Montez le chariot au vent', down: 'Descendez le chariot' },
  js: { ok: 'Bon réglage', up: 'Bordez', down: 'Choquez' }, jib: { ok: 'Voile adaptée au vent', up: 'Envoyez plus grand', down: 'Passez à plus petit' },
  reef: { ok: 'Toile adaptée au vent', up: 'Larguez un ris', down: 'Prenez un ris' },
};
// mesure liée au réglage choisi, pour le texte
function measText(id) {
  const fi = R.fi; if (!fi) return '';
  if (id === 'rake' || id === 'posL') return `Foil : ${Math.round(Math.max(0, fi.foilShare) * 100)} % du poids${fi.vent ? ', ventile' : ''}`;
  if (id === 'keel' || id === 'ms' || id === 'trav') return `Gîte ${fr(fi.heelLee, 0)}°${fi.heelLee < -1 ? ' au vent' : ''}`;
  return '';
}
function updatePanel() {
  for (const e of $('rows').querySelectorAll('.tr')) {
    const id = e.dataset.id, v = rowVal(id, 'act'), cv = rowVal(id, 'cmd'), b = R.bands[id];
    e.querySelector('.cu').style.left = (100 * clamp(pos01(id, v), 0, 1)) + '%';
    const tg = e.querySelector('.tg'), far = Math.abs(pos01(id, cv) - pos01(id, v)) > 0.01; tg.style.display = far ? '' : 'none'; if (far) tg.style.left = (100 * clamp(pos01(id, cv), 0, 1)) + '%';
    const bd = e.querySelector('.bd');
    if (b && b.lo !== undefined && b.hi !== undefined) { const p0 = clamp(pos01(id, b.lo), 0, 1), p1 = clamp(pos01(id, b.hi), 0, 1); bd.style.left = (100 * Math.min(p0, p1)) + '%'; bd.style.width = Math.max(3, 100 * Math.abs(p1 - p0)) + '%'; bd.style.display = ''; }
    else bd.style.display = 'none';
    const st = e.querySelector('.st'), state = bandState(id, v);
    if (!owned(id)) { st.className = 'st'; st.textContent = 'éq.'; }
    else { st.className = 'st ' + (state === 'ok' ? 'ok' : state ? 'out' : ''); st.textContent = state === 'ok' ? '✓' : state === 'up' ? '↑' : state === 'down' ? '↓' : ''; }
    if (id === R.ctl.sel) {
      const d = $('rows').querySelector(`.det[data-for="${id}"]`); if (!d || !d.firstChild) continue;
      d.querySelector('.pc').textContent = fmtVal(id, v) + (far ? ` → ${fmtVal(id, cv)}` : '');
      const vb = d.querySelector('.verdict b'), w = VERDICT[id], m = measText(id);
      let txt = state ? w[state] + (state === 'up' ? ' (↑)' : state === 'down' ? ' (↓)' : '') : '';
      if (m) txt = m + (txt ? ' : ' + txt : '');
      if (b && b.pre) txt = `Avant le départ : vitesse réglée pour couper la ligne au signal${state && state !== 'ok' ? ' : ' + w[state].toLowerCase() + (state === 'up' ? ' (↑)' : ' (↓)') : ''}`;
      vb.textContent = txt; vb.className = state || '';
    }
  }
}

// ---------- boucle ----------
const clock3 = new THREE.Clock(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock3.getDelta(), 0.1); if (!R || !ENV) return;
  const run = !paused && !inMenu, g = R;
  if (run && !g.result) {
    T += dt * g.mult; g.acc += dt * g.mult; let n = 0;
    while (g.acc >= DT && n < 60) { physStep(); g.acc -= DT; n++; }
    if (n >= 60) g.acc = 0;
  }
  g.fi = imocaInfo(g.me.s);
  for (const b of g.boats) placeBoat(b);
  if (run) emitFoam(dt);
  foam.update(T, ENV.light); cameras(dt);
  const U = ENV.water.material.uniforms, w = g.wind, th = w.cfg.fromDeg * DEG, s = g.me.s;
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100; U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = 1;
  U.uBoat.value.set(s.x, s.y, Math.cos(s.h), Math.sin(s.h)); U.uBoatDim.value.set(0.01, 0.01, 0); U.uTwin.value = 0;
  ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  ENV.sky.update(camera.position, V2.set(s.x, 0, s.y), U.uWindT.value, w.kn * KN, T);
  for (const o of g.objs.children) if (o.userData.buoy) o.position.y = (g.waveFn ? waveHeight(g.ws, o.position.x, o.position.z, T) : 0) * 0.7;
  if (!inMenu) {
    if (run) refreshBands(dt);
    updateLive(); g.hudT -= dt; if (g.hudT <= 0) { g.hudT = 0.1; updateHud(); }
  }
  ENV.post.render(dt);
}
frame();
function placeBoat(b) {
  const s = b.s, m = b.model, ud = m.userData;
  m.position.set(s.x, s.z, s.y); m.rotation.y = -s.h;
  ud.tilt.rotation.set(s.ph, 0, s.th);
  ud.update(s, T);
}
function emitFoam(dt) {
  const g = R; g.emitT -= dt; if (g.emitT > 0) return; g.emitT = 0.05;
  for (const b of g.boats) {
    const s = b.s, hy = s.last && s.last.hy; if (!hy) continue;
    const c = Math.cos(s.h), sn = Math.sin(s.h), kn = s.u / KN, at = (xb, yb) => [s.x + c * xb - sn * yb, s.y + sn * xb + c * yb], vx = c * s.u * 0.1, vy = sn * s.u * 0.1;
    if (kn < 3 || Math.hypot(s.x - camera.position.x, s.y - camera.position.z) > 700) continue;
    const big = Math.min(1, kn / 30), l = s.lee || 1;
    for (const k of ['P', 'S']) { const f = hy.foil[k]; if (f && f.li > 0.3) { const sg = k === 'P' ? -1 : 1, [x, y] = at(P.foil.x - 0.2, sg * (P.foil.y + f.li * 0.6)); foam.emit(T, x, y, vx, vy, 0.5, 1.2, 1.5 + big * 2.5, 0.25 + 0.3 * big); } }
    if (hy.wet > 0.05) {
      const [x, y] = at(7.5 - Math.max(0, 9 - hy.wetLen) * 0.4, l * 1.6); foam.emit(T, x, y, vx, vy, 0.9, 1.4, 2 + big * 2, 0.45);
      const [x2, y2] = at(-9, 0); foam.emit(T, x2, y2, vx, vy, 1.2, 1.8, 2.5 + big * 3, 0.45);
    }
    for (const sg of [-1, 1]) if ((sg > 0 ? hy.rud.S : hy.rud.P) > 0.2) { const [x, y] = at(P.rud.x - 0.2, sg * P.rud.y); foam.emit(T, x, y, vx, vy, 0.5, 1.3, 1.5 + big * 2, 0.3); }
  }
}

// ---------- caméras : cadrage calculé sur les points clés, entre les panneaux ----------
const FR = { d: 60, ty: 9, tx: 0, free: { xl: -0.5, xr: 0.5 }, freeT: 0, snap: true };
const TOP = 0.74, BOT = -0.36;
function keyPoints() {
  const g = R, b = g.me, ud = b.model.userData, s = b.s, pts = {}; ud.tilt.updateWorldMatrix(true, false);
  const mw = ud.tilt.matrixWorld, Pt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(mw), l = s.lee || 1;
  pts.mastHead = Pt(ud.mastX, ud.mastTop, 0);
  pts.bow = Pt(10.5, P.deck, 0); pts.stern = Pt(-9.2, P.deck, 0); pts.sideP = Pt(0, P.deck, -2.8); pts.sideS = Pt(0, P.deck, 2.8);
  const ka = s.act.keel * DEG; pts.bulb = Pt(P.keel.x, P.keel.zRoot - P.keel.len * Math.cos(ka), P.keel.len * Math.sin(ka));
  const pos = s.act['pos' + (l > 0 ? 'S' : 'P')], fl = P.foil.len * pos, gm = P.foil.gam * DEG;
  pts.foilTip = Pt(P.foil.x, P.foil.zRoot - fl * Math.sin(gm), l * (P.foil.y + fl * Math.cos(gm)));
  if (ud.sailPts.boomEnd) { pts.boomEnd = ud.sailPts.boomEnd.clone().applyMatrix4(mw); pts.clew = ud.sailPts.clew.clone().applyMatrix4(mw); }
  return pts;
}
function freeBand() {
  let xl = -0.96, xr = 0.96; const H = innerHeight, y0 = H * (1 - TOP) / 2, y1 = H * (1 - BOT) / 2;
  for (const e of document.querySelectorAll('#hud > .glass')) {
    if (e.hidden || !e.offsetWidth || e.id === 'helm' || e.id === 'result' || e.id === 'pausePop') continue; const r = e.getBoundingClientRect();
    if (r.bottom < y0 || r.top > y1) continue;
    if (r.left + r.width / 2 < innerWidth / 2) xl = Math.max(xl, (r.right + 12) / innerWidth * 2 - 1); else xr = Math.min(xr, (r.left - 12) / innerWidth * 2 - 1);
  }
  FR.free = { xl, xr };
}
function solveFrame(ang, el, dt) {
  const s = R.me.s, pts = Object.values(keyPoints()), th = Math.tan(camera.fov * DEG / 2);
  for (let it = 0; it < (FR.snap ? 30 : 1); it++) {
    const ch = Math.cos(el), dir = V3.set(Math.cos(ang) * ch, Math.sin(el), Math.sin(ang) * ch), right = V2.set(Math.sin(ang), 0, -Math.cos(ang));
    const tgt = V1.set(s.x, FR.ty, s.y).addScaledVector(right, FR.tx);
    camera.position.copy(tgt).addScaledVector(dir, FR.d); camera.lookAt(tgt); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of pts) { const q = V2.copy(p).project(camera); if (q.z > 1) continue; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const { xl, xr } = FR.free, k = Math.max((y1 - y0) / (TOP - BOT), (x1 - x0) / Math.max(0.3, xr - xl)), gk = FR.snap ? 1 : Math.min(1, dt * 3);
    FR.d = clamp(FR.d * (1 + (k - 1) * gk), 20, 180);
    FR.ty += ((y1 + y0) / 2 - (TOP + BOT) / 2) * th * FR.d * gk * 0.9;
    FR.tx += ((x1 + x0) / 2 - (xl + xr) / 2) * th * camera.aspect * FR.d * gk * 0.9;
    FR.ty = clamp(FR.ty, -8, 30); FR.tx = clamp(FR.tx, -40, 40);
  }
  FR.snap = false;
  const ch = Math.cos(el), dir = V3.set(Math.cos(ang) * ch, Math.sin(el), Math.sin(ang) * ch), right = V2.set(Math.sin(ang), 0, -Math.cos(ang));
  const tgt = V1.set(s.x, FR.ty, s.y).addScaledVector(right, FR.tx);
  camera.position.copy(tgt).addScaledVector(dir, FR.d * zoom); camera.lookAt(tgt);
}
function cameras(dt) {
  const s = R.me.s, ud = R.me.model.userData; let fov = 50;
  FR.freeT -= dt; if (FR.freeT <= 0) { FR.freeT = 0.5; freeBand(); }
  if (viewIdx === 1) {
    ud.tilt.updateWorldMatrix(true, false); camera.position.copy(ud.anchors.helm).applyMatrix4(ud.tilt.matrixWorld);
    ud.tilt.getWorldQuaternion(Q1); camera.quaternion.copy(Q1).multiply(new THREE.Quaternion().setFromEuler(E1.set(-0.04 + lookPitch, -Math.PI / 2 - lookYaw, 0, 'YXZ'))); fov = 74 / zoom;
  } else if (viewIdx === 3) {
    const eye = V1.set(s.x, 110 * zoom + 25, s.y + 0.01); camera.position.copy(eye); M4.lookAt(eye, V2.set(s.x, 0, s.y), UP); camera.quaternion.setFromRotationMatrix(M4); fov = 55;
  } else {
    if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
    chaseYaw += wrap(s.h - chaseYaw) * Math.min(1, dt * 1.2);
    const l = s.lee || 1;   // poursuite : trois-quarts arrière côté au vent (pont, bôme, foil sous le vent) ; travers : côté sous le vent
    const ang = viewIdx === 0 ? chaseYaw + Math.PI - 0.6 * l + lookYaw : s.h + l * Math.PI / 2 + lookYaw;
    solveFrame(ang, clamp((viewIdx === 0 ? 0.2 : 0.06) + lookPitch, -0.03, 1.2), dt);
  }
  if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const wy = (R.waveFn ? waveHeight(R.ws, camera.position.x, camera.position.z, T) : 0) + 0.6; if (camera.position.y < wy) camera.position.y = wy;
}

// ---------- interface ----------
function updateLive() {
  const g = R, s = g.me.s, fi = g.fi;
  $('helmKnob').style.left = (50 + clamp(s.helm / P.helmMax[0], -1, 1) * 46) + '%';
  $('dHdg').textContent = g.pilot !== null ? `pilote : ${fr(Math.abs(g.pilot), 0)}° du vent ${g.pilot > 0 ? 'tribord' : 'bâbord'}` : `barre ${fr(s.helm, 1)}°`;
  updatePanel();
  const warn = $('warn'); let w = null;
  if (fi.heelLee > 32) w = ['Trop de gîte', 'choquez la grand-voile (5 ↓), basculez la quille au vent (4 ↑) ou larguez tout (L)'];
  else if (fi.heelLee < -12) w = ['Le bateau gîte au vent', 'ramenez la quille vers l’axe (4 ↓) ou moins de rake (1 ↓)'];
  else if (fi.vent && s.u > 8) w = ['Le foil ventile', 'il aspire de l’air et ne porte plus : moins de rake (1 ↓)'];
  warn.hidden = !w; if (w) { warn.className = 'glass warn blink'; warn.innerHTML = `${w[0]}<small>${w[1]}</small>`; }
  if (fi.vent && !g.last.vent) g.stats.vent++;
  g.last = { vent: fi.vent };
  $('pausePop').hidden = !(paused && $('helpov').hidden && !inMenu);
}
function updateHud() {
  const g = R, s = g.me.s, fi = g.fi, wv = g.me.wv || { x: 0, y: 0 }, tw = trueWind(s, wv), sa = s.last && s.last.sa;
  $('dSog').textContent = fr(Math.max(0, s.u / KN));
  const fl = $('dFly'), share = Math.max(0, fi.foilShare);
  const knocked = s.t - s.knockT < 4;
  fl.textContent = knocked ? 'couché' : fi.vent ? 'ventilation' : share > 0.35 ? 'sur le foil' : share > 0.12 ? 'foil porteur' : 'coque dans l’eau';
  fl.className = knocked || fi.vent ? 'bad' : share > 0.35 ? 'on' : '';
  $('dTw').textContent = `${fr(tw.tws, 0)} nd à ${fr(Math.abs(tw.twa), 0)}° ${tw.twa >= 0 ? 'tribord' : 'bâbord'}`; $('dAw').textContent = sa ? `${fr(sa.aws / KN, 0)} nd à ${fr(Math.abs(sa.awa), 0)}°` : '–';
  $('dHeel').textContent = `${fr(Math.abs(fi.heel), 0)}°${fi.heelLee < -1 ? ' au vent' : ''}`; $('dKeel').textContent = fi.keelRel < -0.5 ? `${fr(-fi.keelRel, 0)}° s/vent` : `${fr(fi.keelRel, 0)}° au vent`;
  $('dFoil').textContent = Math.round(share * 100) + ' %'; $('dWet').textContent = fr(fi.wetLen, 1) + ' m';
  drawStab(); drawMini(); updateRace();
  $('tmul').textContent = '×' + g.mult;
}
// jauge de stabilité : le bateau vu de l'arrière, à l'échelle (tribord à droite) : gîte, quille et bulbe, foils, gîte visée
function drawStab() {
  const cv = $('cFly'), x = cv.getContext('2d'), W = cv.width, H = cv.height, s = R.me.s, fi = R.fi, l = s.lee || 1;
  const sc = W / 22, wy = H * 0.6, ph = s.ph, cp = Math.cos(ph), sp = Math.sin(ph);
  const X = (yb, zb) => W / 2 + (yb * cp + zb * sp) * sc, Y = (yb, zb) => wy - (s.z + zb * cp - yb * sp) * sc;
  x.clearRect(0, 0, W, H);
  const cx = X(0, P.deck), cy = Y(0, P.deck), rr = Math.max(24, Math.min(H * 0.36, cy - 10));
  // eau
  const gr = x.createLinearGradient(0, wy, 0, H); gr.addColorStop(0, 'rgba(59,143,217,.5)'); gr.addColorStop(1, 'rgba(29,70,130,.75)');
  x.fillStyle = gr; x.fillRect(0, wy, W, H - wy);
  x.fillStyle = 'rgba(224,53,59,.2)'; x.fillRect(0, wy, W, P.vent.on * sc + 2);
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, wy); x.lineTo(W, wy); x.stroke();
  // mât (bas)

  // quille et bulbe
  const ka = s.act.keel * DEG, kl = P.keel, ky = kl.len * Math.sin(ka), kz = kl.zRoot - kl.len * Math.cos(ka);
  x.strokeStyle = '#2a2f38'; x.lineWidth = 4; x.beginPath(); x.moveTo(X(0, kl.zRoot), Y(0, kl.zRoot)); x.lineTo(X(ky, kz), Y(ky, kz)); x.stroke();
  x.fillStyle = '#3a3f47'; x.beginPath(); x.ellipse(X(ky, kz), Y(ky, kz), 0.34 * sc, 0.26 * sc, 0, 0, 7); x.fill();
  // foils
  const gm = P.foil.gam * DEG;
  for (const k of ['P', 'S']) {
    const sg = k === 'P' ? -1 : 1, pos = s.act['pos' + k]; if (pos < 0.02) continue;
    const y0 = sg * P.foil.y, z0 = P.foil.zRoot, len = P.foil.len * pos, y1 = y0 + sg * len * Math.cos(gm), z1 = z0 - len * Math.sin(gm), isLee = sg === l;
    x.strokeStyle = isLee ? (fi.vent ? '#e0353b' : '#1d2a44') : '#8a93a6'; x.lineWidth = isLee ? 4 : 3;
    x.beginPath(); x.moveTo(X(y0, z0), Y(y0, z0)); x.lineTo(X(y1, z1), Y(y1, z1)); x.lineTo(X(y1 + sg * 0.3, z1 - 0.5), Y(y1 + sg * 0.3, z1 - 0.5)); x.stroke();
  }
  // coque (section scow : fond plat, bouchains ronds, pont bombé)
  const hc = '#' + R.me.f.hull.toString(16).padStart(6, '0'), kb = 0.14, B2 = 2.65, D = P.deck;
  x.fillStyle = hc; x.strokeStyle = 'rgba(29,42,68,.55)'; x.lineWidth = 1.5; x.beginPath();
  const sec = [[-B2, D - 0.1], [-B2 * 0.985, kb + 0.6], [-B2 * 0.9, kb + 0.36], [-B2 * 0.6, kb + 0.12], [0, kb], [B2 * 0.6, kb + 0.12], [B2 * 0.9, kb + 0.36], [B2 * 0.985, kb + 0.6], [B2, D - 0.1], [0, D + 0.12]];
  sec.forEach(([yy, zz], i) => (i ? x.lineTo(X(yy, zz), Y(yy, zz)) : x.moveTo(X(yy, zz), Y(yy, zz)))); x.closePath(); x.fill(); x.stroke();
  // inclinomètre au-dessus du pont : graduations tous les 10°, plage verte de 12 à 22° sous le vent ; le mât sert d'aiguille
  const up = -Math.PI / 2, arc = (a, b) => { x.beginPath(); x.arc(cx, cy, rr, up + Math.min(a, b) * DEG, up + Math.max(a, b) * DEG); x.stroke(); };
  x.lineCap = 'butt'; x.strokeStyle = 'rgba(29,42,68,.22)'; x.lineWidth = 7; arc(-40, 40);
  x.strokeStyle = '#2f9e7d'; x.lineWidth = 9; arc(l * 12, l * 22);
  x.strokeStyle = 'rgba(29,42,68,.55)'; x.lineWidth = 1.5;
  for (let d = -40; d <= 40; d += 10) { const a = up + d * DEG, r0 = rr + (d ? 5 : 8); x.beginPath(); x.moveTo(cx + (rr - 5) * Math.cos(a), cy + (rr - 5) * Math.sin(a)); x.lineTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)); x.stroke(); }
  const hl = l * ph / DEG, inBand = hl >= 12 && hl <= 22, ma = up + ph;
  x.strokeStyle = '#2a2f38'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + (rr + 9) * Math.cos(ma), cy + (rr + 9) * Math.sin(ma)); x.stroke();
  x.fillStyle = inBand ? '#2f9e7d' : '#e0353b'; x.beginPath(); x.arc(cx + rr * Math.cos(ma), cy + rr * Math.sin(ma), 6, 0, 7); x.fill();
  x.fillStyle = '#1d2a44'; x.font = '600 19px "Avenir Next", system-ui'; x.textAlign = l > 0 ? 'right' : 'left';
  x.fillText('gîte visée', l > 0 ? W - 10 : 10, 24);
}
function drawMini() {
  const cv = $('cMini'), x = cv.getContext('2d'), W = cv.width, H = cv.height, g = R, c = g.course, LH = PROF.lineHalf;
  const xs = [c.start.x, ...c.legs.map(l => l.x)], ys = [c.start.y, ...c.legs.map(l => l.y)];
  for (const b of g.boats) { xs.push(b.s.x); ys.push(b.s.y); }
  const x0 = Math.min(...xs) - 300, x1 = Math.max(...xs) + 300, y0 = Math.min(...ys) - 300, y1 = Math.max(...ys) + 300, sc = Math.min(W / (x1 - x0), H / (y1 - y0));
  const Px = X => W / 2 + (X - (x0 + x1) / 2) * sc, Py = Y => H / 2 + (Y - (y0 + y1) / 2) * sc;
  x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(77,155,230,.12)'; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(29,42,68,.25)'; x.lineWidth = 2; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(Px(c.start.x), Py(c.start.y));
  for (const l of c.legs) x.lineTo(Px(l.x), Py(l.y)); x.stroke(); x.setLineDash([]);
  const line = (L, col) => { const pp = [-L.dir[1], L.dir[0]]; x.strokeStyle = col; x.lineWidth = 4; x.beginPath(); x.moveTo(Px(L.x - pp[0] * LH), Py(L.y - pp[1] * LH)); x.lineTo(Px(L.x + pp[0] * LH), Py(L.y + pp[1] * LH)); x.stroke(); };
  line(c.start, '#3fb68f');
  const me = g.me.e;
  c.legs.forEach((l, i) => {
    if (l.kind === 'line') { line(l, '#1d2a44'); return; }
    const next = me.leg === i; x.fillStyle = next ? '#f2c418' : 'rgba(242,196,24,.55)'; x.beginPath(); x.arc(Px(l.x), Py(l.y), next ? 9 : 7, 0, 7); x.fill();
    x.fillStyle = '#1d2a44'; x.font = '700 16px "Avenir Next", system-ui'; x.textAlign = 'center'; x.fillText(String(i + 1), Px(l.x), Py(l.y) - 13);
  });
  for (const b of [...g.boats].reverse()) {
    const s = b.s, me2 = b === g.me; x.save(); x.translate(Px(s.x), Py(s.y)); x.rotate(s.h);
    x.fillStyle = b.f.css; x.strokeStyle = me2 ? '#1d2a44' : '#fff'; x.lineWidth = me2 ? 3 : 1.5; const k = me2 ? 1.3 : 1;
    x.beginPath(); x.moveTo(13 * k, 0); x.lineTo(-8 * k, -8 * k); x.lineTo(-8 * k, 8 * k); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  const th = g.wind.cfg.fromDeg * DEG, vx = -Math.sin(th), vy = Math.cos(th);
  x.save(); x.translate(26, 30); x.rotate(Math.atan2(vy, vx)); x.strokeStyle = '#4d9be6'; x.lineWidth = 4; x.lineCap = 'round';
  x.beginPath(); x.moveTo(-15, 0); x.lineTo(15, 0); x.moveTo(15, 0); x.lineTo(6, -8); x.moveTo(15, 0); x.lineTo(6, 8); x.stroke(); x.restore();
}
function updateRace() {
  const g = R, e = g.me.e, s = g.me.s, c = g.course; let h = '';
  if (e.finish !== null) h = `<h3>Arrivé <em>${c.n}</em></h3><div class="clock go">${mmss(e.finish)}</div>`;
  else if (e.leg < 0) {
    const pre = g.clock < 0;
    h = `<h3>${pre ? 'Départ' : 'Ligne de départ'} <em>${c.n}</em></h3><div class="clock ${e.ocs ? 'ocs' : pre ? '' : 'go'}">${pre ? mmss(g.clock) : '+' + mmss(g.clock)}</div>`;
    h += `<div class="hint">${e.ocs ? 'Départ anticipé : repassez sous la ligne.' : pre ? 'Coupez la ligne juste après le signal, entre le bateau comité et la bouée orange.' : 'Coupez la ligne de départ !'}</div>`;
  } else {
    const l = c.legs[e.leg], d = Math.hypot(l.x - s.x, l.y - s.y), brg = Math.round(((Math.atan2(l.y - s.y, l.x - s.x) / DEG + 90) % 360 + 360) % 360);
    h = `<h3>${l.kind === 'mark' ? l.n : 'Arrivée'} <em>${fr(d / NM, 2)} mille au ${String(brg).padStart(3, '0')}°</em></h3><div class="clock">${mmss(g.clock)}</div><div class="hint">Reste ${fr(remaining(c, e, s) / NM, 1)} milles</div>`;
  }
  const rk = ranking(c, g.boats), lead = rk[0];
  h += '<ol>' + rk.map((b, i) => {
    const gap = b.e.finish !== null ? (i && lead.e.finish !== null ? '+' + mmss(b.e.finish - lead.e.finish) : mmss(b.e.finish)) : i ? '+' + Math.round(remaining(c, b.e, b.s) - remaining(c, lead.e, lead.s)) + ' m' : b.e.leg < 0 ? 'au départ' : fr(remaining(c, b.e, b.s) / NM, 1) + ' mi';
    return `<li class="${b === g.me ? 'me' : ''}"><span class="n">${i + 1}</span><i style="background:${b.f.css}"></i><span>${b.f.n}</span><b>${gap}</b></li>`;
  }).join('') + '</ol>';
  $('race').innerHTML = h;
}
function showResult() {
  const g = R, me = g.me, rk = ranking(g.course, g.boats), pos = rk.indexOf(me) + 1;
  g.result = g.result || {};
  $('result').innerHTML = `<h2>${pos}${pos === 1 ? 'er' : 'e'} sur ${rk.length}</h2><p>${mmss(me.e.finish)} pour ${fr(g.course.total / NM, 1)} milles, ${fr(g.course.total / NM / (me.e.finish / 3600), 1)} nd de moyenne, pointe à ${fr(me.s.maxKn, 0)} nd.</p><table>${rk.map((b, i) => `<tr class="${b === me ? 'me' : ''}"><td>${i + 1}</td><td><i style="background:${b.f.css}"></i>${b.f.n}</td><td>${b.e.finish !== null ? mmss(b.e.finish) : 'en course'}</td></tr>`).join('')}</table><p>Couchés : ${g.stats.knock} · ventilations : ${g.stats.vent} · virements et empannages : ${g.stats.tacks}</p><p><kbd>R</kbd> recommencer · <kbd>M</kbd> menu · <kbd>Espace</kbd> regarder la fin</p>`;
  $('result').hidden = false;
}
function updateTools() {
  document.querySelectorAll('.tbtns button').forEach(b => b.classList.toggle('on', (b.dataset.k === 'p' && R && R.pilot !== null) || (b.dataset.k === ' ' && paused) || (b.dataset.k === 't' && R && R.mult > 1)));
}

// ---------- entrées ----------
function tackOrGybe() {
  const g = R, s = g.me.s, tw = trueWind(s, g.me.wv || { x: 0, y: 0 }), me = meCrew();
  const cur = g.pilot !== null ? g.pilot : Math.round(tw.twa), to = -cur, kind = Math.abs(cur) < 90 ? 'Virement' : 'Empannage';
  g.pilot = to; g.turnSide = Math.sign(to); g.prep = true; g.stats.tacks++;
  const winK = tw.twa >= 0 ? 'S' : 'P', out = s.act['pos' + winK] > 0.95;
  let msg = `${kind} : pilote vers ${Math.abs(to)}° du vent, ${to > 0 ? 'tribord' : 'bâbord'} amures.`;
  if (me.keel) msg += ' Passez la quille de l’autre bord (<kbd>4</kbd> ↑ une fois le vent passé).';
  if (me.foils && !out) msg += ' Sortez le foil qui sera sous le vent (<kbd>3</kbd> ↓ avant, ou <kbd>2</kbd> ↓ après).';
  toast(msg, '', 'turn', 5); updateTools();
}
function command(k, shift) {
  const g = R;
  if (k === 'h') toggleHelp();
  else if (k === 'm') openMenu();
  else if (k === ' ') { if (g && g.result && !$('result').hidden) { $('result').hidden = true; g.result = null; paused = false; } else paused = !paused; updateTools(); }
  else if (k === 'v') { viewIdx = (viewIdx + (shift ? VIEWS.length - 1 : 1)) % VIEWS.length; lookYaw = lookPitch = 0; FR.snap = true; toast('Vue : ' + VIEWS[viewIdx].toLowerCase(), '', 'tool', 1.4); }
  else if (k === 't' && g) { g.mult = g.mult === 1 ? 2 : g.mult === 2 ? 4 : 1; toast(`Temps ×${g.mult}`, '', 'tool', 1.2); updateTools(); }
  else if (k === 'p' && g) {
    const tw = trueWind(g.me.s, g.me.wv || { x: 0, y: 0 }); g.pilot = g.pilot === null ? Math.round(tw.twa) : null; g.helmIn = 0;
    toast(g.pilot !== null ? `Pilote : il tient ${Math.abs(g.pilot)}° du vent. <kbd>←</kbd> <kbd>→</kbd> pour l’ajuster, <kbd>Entrée</kbd> pour virer ou empanner.` : 'Barre à la main.', '', 'tool', 3); updateTools();
  }
  else if (k === 'r') startRun();
}
const DIGIT = c => { const m = /^(?:Digit|Numpad)([0-9])$/.exec(c); return m ? m[1] : null; };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab', 'enter'].includes(k)) e.preventDefault();
  if (inMenu) { if (k === 'enter') startRun(); return; }
  if (!R) return;
  const dg = DIGIT(e.code);
  if (dg !== null && !e.repeat) { const r = ROWS.find(x => x.k === dg); if (r) selectRow(R.ctl.sel === r.id ? null : r.id); return; }
  keys.add(k);
  if ((k === 'arrowup' || k === 'arrowdown') && !e.repeat) { press(k === 'arrowup' ? 1 : -1); return; }
  if ((k === 'arrowleft' || k === 'arrowright') && !e.repeat) { R.arrowT = T; if (R.pilot !== null) R.pilot = nudgePilot(R.pilot, k === 'arrowleft' ? 1 : -1); return; }
  if (e.repeat) return;
  if (k === 'escape') { if (R.ctl.sel) selectRow(null); else openMenu(); }
  else if (k === 'tab') { const i = ROWS.findIndex(r => r.id === R.ctl.sel), d = e.shiftKey ? -1 : 1; selectRow(ROWS[(i + d + ROWS.length) % ROWS.length].id); }
  else if (k === 'enter') tackOrGybe();
  else if (k === 'c') { R.helmIn = 0; R.me.s.helmCmd = 0; }
  else if (k === 'l') { const c = R.me.s.cmd; c.ms = 1; c.js = 1; c.trav = 1; R.me.s.dump = 2; toast('Largage : écoutes choquées en grand.', 'bad', 'dump', 2.5); }
  else command(k, e.shiftKey);
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys.delete(k); if (k === 'arrowup' || k === 'arrowdown') release(); });
addEventListener('blur', () => { keys.clear(); release(); });
document.querySelectorAll('.tbtns button').forEach(b => { b.onclick = () => { command(b.dataset.k, false); b.blur(); }; });
let drag = null; $('c').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; }); addEventListener('pointerup', () => { drag = null; release(); });
addEventListener('pointermove', e => { if (!drag || inMenu) return; lookYaw -= (e.clientX - drag.x) * 0.005; lookPitch = clamp(lookPitch + (e.clientY - drag.y) * 0.004, -0.8, 0.8); drag = { x: e.clientX, y: e.clientY }; });
$('c').addEventListener('dblclick', () => { lookYaw = lookPitch = 0; zoom = 1; });
addEventListener('wheel', e => { if (inMenu || e.target !== $('c')) return; zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.4, 2.5); }, { passive: true });

// ---------- aide, menu ----------
function updateHelp() {
  const me = CREWS.find(c => c.v === cfg.crew);
  $('help').innerHTML = `<h2>Initiatives-Cœur, IMOCA à foils</h2>
<h3>Commandes</h3>
<table>
<tr><td><kbd>1</kbd> … <kbd>9</kbd></td><td>choisir un réglage du panneau (aussi au clic, ou <kbd>Tab</kbd>), puis <kbd>↑</kbd> <kbd>↓</kbd> : un appui bref donne un cran, maintenu la valeur défile. Le curseur noir est la position réelle des vérins et des winchs ; le cadre bleu, la consigne qu’ils rejoignent.</td></tr>
<tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>barre (elle revient au centre quand on lâche ; <kbd>C</kbd> la recentre). Pilote enclenché : ±1° d’angle au vent par appui.</td></tr>
<tr><td><kbd>P</kbd></td><td>pilote : il tient l’angle au vent réel du moment.</td></tr>
<tr><td><kbd>Entrée</kbd></td><td>virer ou empanner (le pilote passe à l’angle symétrique).</td></tr>
<tr><td><kbd>L</kbd></td><td>largage d’urgence : grand-voile, chariot et voile d’avant choqués en grand.</td></tr>
<tr><td><kbd>V</kbd> <kbd>T</kbd> <kbd>Espace</kbd></td><td>vue suivante, temps accéléré (×2, ×4), pause</td></tr>
<tr><td><kbd>R</kbd> <kbd>H</kbd> <kbd>M</kbd> <kbd>Échap</kbd></td><td>recommencer, cette aide, menu ; Échap ferme d’abord le réglage choisi. Souris : glisser pour tourner la vue, molette pour zoomer.</td></tr>
</table>
<h3>Faire marcher un IMOCA</h3>
<p>Vous êtes en mode « ${me.n} ». La jauge montre le bateau vu de l’arrière : gîte, quille, foils. Au près dans la brise, basculez la quille au vent (jusqu’à 38°) : le bulbe redresse le bateau, on peut border plus. Le foil sous le vent porte une part du poids (jusqu’à ≈ 55 %) et redresse lui aussi ; au reaching rapide, il soulève tant le bord sous le vent que la quille revient vers l’axe. Sans élévateur sur les safrans (la jauge les interdit), l’IMOCA ne vole pas : l’arrière reste dans l’eau. La plage verte de chaque réglage est celle qu’annonce un navigant (une aide de jeu, comme un équipier qui lit les instruments) : quille pour ≈ 12° de gîte, voiles pour la plus forte poussée vers 18° de gîte, foil pour ≈ 55 % du poids.</p>
<p>Trop de gîte : au-delà de 50°, le bateau se couche, les écoutes filent et il se relève sur sa quille, mais on perd beaucoup. Choquez avant (<kbd>5</kbd> puis <kbd>↓</kbd>, ou <kbd>L</kbd>). Au portant, entre 10 et 14 nœuds de vitesse, la vague du bateau freine : lofer un peu pour passer cette bosse, puis abattre, est souvent plus rapide.</p>
<h3>Manœuvrer</h3>
<p>Au virement, la quille repasse de l’autre bord (≈ 15 s d’un bord à l’autre) : choquez tant qu’elle n’y est pas. Le foil qui sera sous le vent doit être sorti (≈ 25 s) : faites-le avant, ou juste après.</p>
<h3>Ce qui est réel, ce qui est supposé</h3>
<p>Réel : 18,28 × 5,3 m (14 m foils sortis), mât de 28 m, quille de 4,5 m, plan Sam Manuard construit en 2022 chez Black Pepper, vitesse de pointe de 38 nœuds (<a href="https://www.initiatives-coeur.fr/le-bateau" target="_blank" rel="noopener">initiatives-coeur.fr</a> ; <a href="https://www.imoca.org/en/boats/initiatives-c-ur-4" target="_blank" rel="noopener">imoca.org</a>). Règles de la classe : quille pendulaire basculant jusqu’à 38°, rake des foils réglable sur 5°, safrans sans plan porteur (<a href="https://en.wikipedia.org/wiki/IMOCA_60" target="_blank" rel="noopener">Wikipédia, IMOCA 60</a>). Ordres de grandeur des voiles IMOCA (FR0 ≈ 150 m², grand gennaker près de 300 m², J2 un peu plus de 100 m²) : <a href="https://www.vendeeglobe.org/en/article/what-sails-are-board-imoca-vendee-globe" target="_blank" rel="noopener">vendeeglobe.org</a> et <a href="https://figaronautisme.meteoconsult.fr/actus-nautisme-courses/vendee-globe/2024-11-26/73311-comprendre-les-voiles-a-bord-des-imoca-du-vendee-globe" target="_blank" rel="noopener">Figaro Nautisme</a> ; ce ne sont pas les chiffres de ce bateau.</p>
<p>Supposé, faute de données publiées : masse (8 t), forme de la coque, géométrie des foils et de la quille, masse du bulbe (2,6 t), inerties, surfaces exactes des voiles (≈ 450 m² au portant ici, quand d’autres IMOCA annoncent jusqu’à 600 m²), coefficients de traînée, vitesses des vérins et des winchs. Calage : ≈ 38 nœuds de pointe par 30 nœuds de vent, ≈ 41 par 40. La décoration est générique (un cœur) ; les concurrents (Galerne, Suroît, Tramontane) sont inventés, avec la même physique que vous et un équipage automatique.</p>`;
}
function toggleHelp() { const h = $('helpov'); h.hidden = !h.hidden; paused = !h.hidden; updateTools(); }
$('helpov').onclick = e => { if (e.target === $('helpov')) toggleHelp(); };
function openMenu() { inMenu = true; paused = true; $('pmenu').hidden = false; $('hud').hidden = true; refreshMenu(); }
function opts(parent, items, key, render) {
  const el = $(parent); el.innerHTML = '';
  items.forEach(it => { const d = document.createElement('button'); d.type = 'button'; d.className = 'opt'; d.innerHTML = render(it); d._v = it.v; d._k = key; d.onclick = () => { cfg[key] = it.v; refreshMenu(); }; el.appendChild(d); });
}
// parcours : à l'échelle IMOCA (moitié de ceux des Ultim), distance recalculée
opts('courses', COURSES.map(c => ({ v: c.id, n: c.n, d: `${c.d.split(':')[0]} : ${fr(buildCourse(c.id, PROF).total / NM, 1)} milles` })), 'course', o => `<b>${o.n}</b><span>${o.d}</span>`);
opts('crews', CREWS, 'crew', o => `<b>${o.n}</b><span>${o.d}</span>`);
opts('tods', ['matin', 'midi', 'soir'].map(k => ({ v: k, t: TOD[k].n })), 'tod', o => `<b>${o.t}</b>`);
function refreshMenu() {
  document.querySelectorAll('#pmenu .opt').forEach(d => d.classList.toggle('on', cfg[d._k] === d._v));
  $('sknv').textContent = cfg.wkn + ' nd'; $('sgustv').textContent = cfg.gust + ' %'; $('swavev').textContent = cfg.wave + ' cm';
}
[['skn', 'wkn'], ['sgust', 'gust'], ['swave', 'wave']].forEach(([id, k]) => { $(id).value = cfg[k]; $(id).oninput = e => { cfg[k] = +e.target.value; refreshMenu(); }; });
$('sgo').onclick = () => startRun();
$('sresume').onclick = () => { inMenu = false; paused = false; $('pmenu').hidden = true; $('hud').hidden = false; updateTools(); };
refreshMenu();
startRun(); openMenu(); $('sresume').hidden = true;

// accroches de test (contrôles sans tête) : état, caméra, points clés du bateau à l'écran
window.__imoca = () => R; window.__cam = () => camera; window.__autoplay = () => { R.auto = true; };
window.__proj = () => { if (!R) return null; const out = {}; for (const [n, p] of Object.entries(keyPoints())) { const q = p.project(camera); out[n] = { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight, z: q.z }; } return out; };
