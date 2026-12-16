// SVR Lazartigue (trimaran volant Ultim) — régate contre trois Ultim. Le joueur et les concurrents ont la même physique
// (src/physics/ultim.js) ; les concurrents sont menés par l'équipage automatique (ultimBot.js) et la tactique de regatta.js.
// Interface : panneau « Réglages » repris du mode voile (une ligne et une touche par réglage, ↑/↓, plage verte), jauge de vol
// (le bateau vu de l'arrière), carte de la flotte, cadrage caméra qui garde mât, coques et foil hors des panneaux.
import * as THREE from 'three';
import './ultim.css';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { waveSet, waveHeight } from '../physics/wave.js';
import { ULTIM, KN, DEG, wrap, createUltim, stepUltim, flightInfo, sailForces, JIB_NAMES } from '../physics/ultim.js';
import { createCrew, crewStep, trueWind, sailPlan, flightAdvice } from '../physics/ultimBot.js';
import { COURSES, buildCourse, createEntry, raceStep, remaining, ranking, contacts, tactic, startGrid, startPower, START_CLOCK, LINE_HALF, PASS, lineSide } from './regatta.js';
import { TOD } from '../render/sky.js';
import { setWaves } from '../render/water.js';
import { createUltimModel } from '../render/ultimModel.js';
import { buildCoast } from './env.js';
import { createStage } from './stage.js';

const $ = id => document.getElementById(id), DT = 1 / 120, P = ULTIM;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const fr = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',').replace(/^-/, '−');
const mmss = t => { const a = Math.abs(t), m = Math.floor(a / 60), s = Math.floor(a % 60); return (t < 0 ? '−' : '') + m + ':' + String(s).padStart(2, '0'); };
const NM = 1852, KMAX = P.m * 9.81 * (P.foil.y - P.foil.span / 2);   // moment de redressement maximal (tout le poids sur le foil)
const TAP_DELAY = 0.28;                                              // au-delà, une flèche maintenue fait défiler le réglage

// ---------- flotte : le joueur et trois concurrents aux noms et couleurs inventés ----------
const FLEET = [
  { n: 'SVR Lazartigue', deco: 'SVR LAZARTIGUE', hull: 0x153f8f, accent: 0x7fd3ff, stripe: 0x7fd3ff, css: '#1f4fa8', player: true },
  { n: 'Alizé', deco: 'ALIZÉ', hull: 0xc8322f, accent: 0xf4f4f0, stripe: 0xc8322f, css: '#c8322f', skill: 0.95 },
  { n: 'Noroît', deco: 'NOROÎT', hull: 0x11806f, accent: 0xf2d24b, stripe: 0x0f8f7c, css: '#11806f', skill: 0.85 },
  { n: 'Mistral', deco: 'MISTRAL', hull: 0xe8a01c, accent: 0x1d2a44, stripe: 0xe8a01c, css: '#d98d0c', skill: 0.75 },
];
const PLAYER_LANE = 1;
// du plus simple au plus dur
const CREWS = [
  { v: 'equipage', n: 'Équipage complet', d: 'L’équipage règle tout. Vous barrez, choisissez la route et décidez des manœuvres.', me: {} },
  { v: 'voiles', n: 'Les voiles à vous', d: 'Vous réglez écoutes, chariot, voile d’avant et ris. L’équipage tient le vol et manœuvre les foils.', me: { sails: 1 } },
  { v: 'vol', n: 'Le vol à vous', d: 'Vous tenez le bateau en l’air : foils, volet de dérive, élévateurs. L’équipage règle les voiles. Moment délicat : le décollage, où rake et volet baissent à mesure que la vitesse monte.', me: { flight: 1, foils: 1 } },
  { v: 'tout', n: 'Tout à la main', d: 'Vous réglez tout, comme en solitaire. Le plus réaliste, et le plus dur.', me: { flight: 1, foils: 1, sails: 1 } },
];
const cfg = { course: 'tri', crew: 'equipage', tod: 'midi', wkn: 18, gust: 15, wave: 60 };
const VIEWS = ['Poursuite', 'Poste de barre', 'Travers sous le vent', 'Vue du dessus'];

// ---------- réglages : une ligne par réglage, une touche ; ↑ pousse toujours le curseur vers la droite ----------
const ROWS = [
  { id: 'rake', k: '1', g: 'vol', n: 'Rake du foil', part: 'flight', lo: P.foil.rake[0], hi: P.foil.rake[1], tap: 0.1, rate: 1.2, ends: ['moins de portance', 'plus de portance'],
    what: 'Incidence du foil sous le vent. Plus de rake : plus de portance, le flotteur monte. Trop : le foil approche de la surface, ventile et le bateau retombe. Pas assez : le flotteur touche et freine.' },
  { id: 'posL', k: '2', g: 'vol', n: 'Foil sous le vent', part: 'foils', ends: ['descendu', 'relevé'],
    what: 'Il porte le bateau : il doit être descendu pour voler. Tant qu’il est dans l’eau, il ne descend plus au-dessus de 9 nd (sa poussée bloque le vérin).' },
  { id: 'posW', k: '3', g: 'vol', n: 'Foil au vent', part: 'foils', ends: ['descendu', 'relevé'],
    what: 'Relevé, il ne freine pas. Descendez-le avant de virer ou d’empanner : après la manœuvre, c’est lui qui portera. Hors de l’eau, il descend à toute vitesse (≈ 60 s pour toute la course).' },
  { id: 'flap', k: '4', g: 'vol', n: 'Volet de dérive', part: 'flight', lo: P.board.flap[0], hi: P.board.flap[1], tap: 0.25, rate: 2, ends: ['coque plus basse', 'coque plus haute'],
    what: 'Volet du plan porteur en T au pied de la dérive : il porte la coque centrale. Plus de volet, la coque centrale monte.' },
  { id: 'elev', k: '5', g: 'vol', n: 'Élévateurs', part: 'flight', lo: P.elev[0], hi: P.elev[1], tap: 0.1, rate: 1, inv: 1, ends: ['piquer', 'cabrer'],
    what: 'Plans porteurs des safrans : ils tiennent l’assiette. Cabrer lève l’étrave et fait porter le foil davantage ; piquer la baisse. Étrave trop basse : enfournement.' },
  { id: 'ms', k: '6', g: 'voiles', n: 'Écoute de GV', part: 'sails', lo: 0, hi: 1, tap: 0.02, rate: 0.25, inv: 1, ends: ['choquée', 'bordée'],
    what: 'Bordée, la grand-voile tire et fait gîter ; choquée, la bôme s’ouvre et le haut vrille : on perd de la puissance. Premier geste quand ça gîte trop.' },
  { id: 'trav', k: '7', g: 'voiles', n: 'Chariot de GV', part: 'sails', lo: 0, hi: 1, tap: 0.02, rate: 0.2, inv: 1, ends: ['sous le vent', 'au vent'],
    what: 'Il règle l’angle de la bôme sans changer le vrillage : au vent au près, sous le vent au reaching.' },
  { id: 'js', k: '8', g: 'voiles', n: 'Écoute de J', part: 'sails', lo: 0, hi: 1, tap: 0.02, rate: 0.25, inv: 1, ends: ['choquée', 'bordée'],
    what: 'Écoute de la voile d’avant : on choque quand le vent passe sur l’arrière, on borde au près.' },
  { id: 'jib', k: '9', g: 'voiles', n: 'Voile d’avant', part: 'sails', steps: 1, ends: ['J3', 'J0'],
    what: 'J0 : grand code zéro, du travers au portant dans le vent faible. J1 à J3 : de plus en plus petites quand le vent monte. Un changement prend ≈ 20 s : on roule l’une, on déroule l’autre.' },
  { id: 'reef', k: '0', g: 'voiles', n: 'Ris', part: 'sails', steps: 1, ends: ['3 ris', 'haut'],
    what: 'Chaque ris réduit la grand-voile (80, 63 puis 48 % de sa surface) ; ≈ 30 s par ris.' },
];
const ROW = Object.fromEntries(ROWS.map(r => [r.id, r]));

const stage = createStage($('c'), { far: 18000, fogNear: 1500, fogFar: 12000 }), { scene, camera, foam } = stage;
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
  const m = new THREE.Mesh(new THREE.RingGeometry(r - 1.5, r, 96), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.15; m.layers.set(1); return m;
}
function lineStrip(line, col) {                                        // trace discrète de la ligne sur l'eau
  const d = line.dir, pp = [-d[1], d[0]], m = new THREE.Mesh(new THREE.PlaneGeometry(2 * LINE_HALF, 1.4), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.32, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(pp[1], pp[0]); m.position.set(line.x, 0.15, line.y); m.layers.set(1); return m;
}
function committee() {                                                 // bateau comité (vedette blanche, mât à pavillons)
  const g = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 4.6), w); hull.position.y = 0.6; g.add(hull);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 3.6), w); cab.position.set(-1, 2.8, 0); g.add(cab);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xdddddd })); mast.position.set(0, 7, 0); g.add(mast);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshStandardMaterial({ color: 0xe8b21a, side: THREE.DoubleSide })); fl.position.set(1.2, 10, 0); g.add(fl);
  g.userData.buoy = true; return g;
}
function buildCourseObjects(course) {
  const grp = new THREE.Group(), place = (o, x, y) => { o.position.set(x, 0, y); grp.add(o); return o; };
  const d = course.start.dir, pp = [-d[1], d[0]];
  place(committee(), course.start.x + pp[0] * LINE_HALF, course.start.y + pp[1] * LINE_HALF).rotation.y = -Math.atan2(d[1], d[0]);
  place(buoy(0xf06a1d, 2.6, 1.0), course.start.x - pp[0] * LINE_HALF, course.start.y - pp[1] * LINE_HALF);
  grp.add(lineStrip(course.start, 0x7fe0b5));
  course.legs.forEach((l, i) => {
    if (l.kind === 'mark') { place(buoy(0xf2c418, 4.2, 1.7), l.x, l.y); const r = ring(PASS, 0xf2c418, 0.22); r.position.x = l.x; r.position.z = l.y; grp.add(r); return; }
    const f = l, fp = [-f.dir[1], f.dir[0]], same = Math.hypot(f.x - course.start.x, f.y - course.start.y) < 1;
    if (!same) { place(committee(), f.x + fp[0] * LINE_HALF, f.y + fp[1] * LINE_HALF); place(buoy(0x3b8fd9, 2.6, 1.0), f.x - fp[0] * LINE_HALF, f.y - fp[1] * LINE_HALF); }
    grp.add(lineStrip(f, 0xffffff));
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
  const course = buildCourse(cfg.course), g = { course, clock: START_CLOCK, acc: 0, hudT: 0, emitT: 0, bandT: 0, bands: {}, shadow: createCrew(1, () => 0.5), adv: {}, ctl: { sel: null }, press: null,
    helmIn: 0, pilot: null, prep: false, turnTo: null, mult: 1, startPow: null, sheetB: {}, result: null, warnT: 0, last: {}, mem: {}, stats: { vent: 0, touch: 0, tacks: 0 } };
  g.wind = createWind({ fromDeg: 0, kn: cfg.wkn, gustPct: cfg.gust, shiftDeg: 4 }); updateWind(g.wind, 0.01);
  g.ws = waveSet(0, cfg.wkn, cfg.wave); setWaves(ENV.water, g.ws);
  g.waveFn = cfg.wave > 0 ? (x, y) => waveHeight(g.ws, x, y, T) : null;
  g.world = buildCoast(scene, { zc: -6500, x0: -9000, x1: 14000 });
  g.objs = buildCourseObjects(course);
  const wv0 = windVector(windAt(g.wind, 0, 0)), grid = startGrid(course, FLEET.length, Math.atan2(-wv0.y, -wv0.x));
  const order = [PLAYER_LANE, ...[0, 1, 2, 3].filter(i => i !== PLAYER_LANE)];      // couloir du joueur, puis ceux des autres
  g.boats = FLEET.map((f, i) => {
    const gp = grid[order[i]], s = createUltim(gp.x, gp.y, gp.h, { u: 8 * KN });
    const model = createUltimModel({ hull: f.hull, accent: f.accent, stripe: f.stripe, name: f.deco }); scene.add(model);
    const e = createEntry(f.n, f.css, !!f.player);
    return { f, s, e, model, ai: !f.player, c: createCrew(f.player ? 0.92 : f.skill, Math.random), t: { bias: (i - 1.5) * 1.2, lane: gp.lane } };
  });
  g.me = g.boats[0];
  { const s = g.me.s; g.pilot = Math.round(trueWind(s, wv0).twa); }   // pilote enclenché au départ : il tient l'angle au vent initial
  R = g; T = 0; viewIdx = 0; lookYaw = lookPitch = 0; zoom = 1; chaseYaw = g.me.s.h; FR.snap = true;
  $('hud').hidden = false; $('pmenu').hidden = true; $('sresume').hidden = false; $('result').hidden = true;
  paused = false; inMenu = false; buildPanel(); updateTools(); updateHelp();
  toast('Départ dans 60 s : coupez la ligne entre le bateau comité et la bouée orange juste après le signal. Le pilote tient le cap : <kbd>←</kbd> <kbd>→</kbd> pour l’ajuster, <kbd>P</kbd> pour barrer vous-même.', '', 'start', 8);
  if (CREWS.find(c => c.v === cfg.crew).me.flight) setTimeout(() => R === g && toast('À vous de tenir le vol : <kbd>1</kbd> rake, <kbd>4</kbd> volet, <kbd>5</kbd> élévateurs, puis <kbd>↑</kbd> <kbd>↓</kbd>. Gardez chaque curseur dans le vert : c’est le réglage qu’annonce le navigant.', '', 'tip', 9), 7000);
}

// ---------- un pas de simulation (120 Hz) ----------
const meCrew = () => CREWS.find(c => c.v === cfg.crew).me;
function physStep() {
  const g = R; updateWind(g.wind, DT);
  for (const b of g.boats) {
    const s = b.s; if (s.capsized) continue;
    const wv = windVector(windAt(g.wind, s.x, s.y)); b.wv = wv;
    if (b.ai) {
      if (b.e.finish !== null) crewStep(b.c, s, wv, DT, { twa: (Math.sign(trueWind(s, wv).twa) || 1) * 100, power: 0.3 });   // arrivé : il s'éloigne au reaching, toile choquée
      else { const t = tactic(b.t, g.course, b.e, s, wv, g.clock, g.boats.filter(o => o !== b && !o.s.capsized).map(o => o.s)); crewStep(b.c, s, wv, DT, { twa: t.twa, prep: t.prep, power: t.power }); }
    } else playerStep(b, wv);
    stepUltim(s, { wv, wave: g.waveFn }, DT);
    const ev = raceStep(g.course, b.e, s, g.clock);
    if (s.capsized) b.e.capsized = true;
    if (!b.ai) { for (const x of s.events.splice(0)) playerEvent(x.k); if (ev) raceEvent(b, ev); } else s.events.length = 0;
  }
  for (const [i, j] of contacts(g.boats, g.mem, g.clock)) if (g.boats[i] === g.me || g.boats[j] === g.me) toast(`Abordage avec ${(g.boats[i] === g.me ? g.boats[j] : g.boats[i]).f.n} : les deux bateaux perdent de la vitesse.`, 'bad', 'hit', 3.5);
  g.clock += DT;
}
function playerStep(b, wv) {
  const g = R, s = b.s, me = meCrew(), tw = trueWind(s, wv);
  // Entrée : virement ou empannage. L'équipage descend d'abord le foil au vent s'il est relevé (s'il gère les foils), puis on tourne.
  if (g.turnTo !== null) {
    const winK = tw.twa >= 0 ? 'S' : 'P', ready = me.foils || s.act['pos' + winK] > 0.95 || g.turnNow;
    if (ready) { g.pilot = g.turnTo; g.turnTo = null; g.turnNow = false; g.stats.tacks++; }
  }
  if (g.prep && g.turnTo === null && g.turnSide && Math.sign(tw.twa) === g.turnSide && Math.abs(tw.twa) > 30) { g.prep = false; g.turnSide = 0; }   // manœuvre faite
  if (g.auto) { const t = tactic(b.t, g.course, b.e, s, wv, g.clock, g.boats.filter(o => o !== b).map(o => o.s)); g.pilot = t.twa; g.prep = t.prep; }   // contrôles automatiques
  const parts = { helm: g.pilot !== null, sails: !me.sails, flight: !me.flight, foils: !me.foils };
  const goal = { noBuild: true, prep: g.prep };
  if (g.pilot !== null) goal.twa = g.pilot; else goal.hdg = s.h;
  // avant le canon, le régleur tient la vitesse pour couper la ligne au signal ; si les voiles sont au joueur, la même consigne
  // décale ses plages vertes d'écoutes vers « choqué » (sinon elles demandent toute la puissance et il part toujours trop tôt)
  const pre = b.e.leg < 0 && g.clock < 0 && !b.e.ocs, pw = pre ? startPower(b.t, g.course, s, g.clock, DT) : null;
  if (parts.sails && pre) goal.power = pw;
  g.startPow = !parts.sails && pre ? pw : null;
  if (parts.helm || parts.sails || parts.flight || parts.foils) crewStep(b.c, s, wv, DT, goal, parts);
  // barre à la main : ← → la déplacent ; relâchée, elle revient d'elle-même au centre
  if (!parts.helm) {
    const l = keys.has('arrowleft'), r = keys.has('arrowright');
    if (l || r) g.helmIn = clamp(g.helmIn + ((r ? 1 : 0) - (l ? 1 : 0)) * 1.2 * DT, -1, 1); else g.helmIn -= Math.sign(g.helmIn) * Math.min(Math.abs(g.helmIn), 1.5 * DT);
    s.helmCmd = g.helmIn;
  } else if (keys.has('arrowleft') !== keys.has('arrowright') && T - (g.arrowT || 0) > TAP_DELAY) g.pilot = nudgePilot(g.pilot, (keys.has('arrowleft') ? 1 : -1) * 5 * DT);
  // maintenue, la flèche fait défiler à la vitesse du vérin ; pour les voiles, trois fois plus vite au bout de 2,5 s
  if (g.press && T - g.press.t0 > TAP_DELAY) actRow(g.ctl.sel, g.press.dir, DT * (ROW[g.ctl.sel]?.part === 'sails' ? 1 + 2 * clamp((T - g.press.t0 - 1) / 1.5, 0, 1) : 1), true);
  if (me.flight) s.cmd[s.lee > 0 ? 'rakeP' : 'rakeS'] = s.cmd[s.lee > 0 ? 'rakeS' : 'rakeP'];   // les deux rakes ensemble : le foil au vent est prêt
  // navigant en ombre : les réglages de vol qu'il viserait (même régulateur que l'équipage), lissés sur 0,4 s : plage verte
  const v = flightAdvice(g.shadow, s, flightInfo(s), DT);
  for (const k in v) g.adv[k] = g.adv[k] === undefined ? v[k] : g.adv[k] + (v[k] - g.adv[k]) * DT / 0.4;
}
// ← fait venir le cap sur bâbord : l'angle au vent réel (vent − cap) augmente, sur les deux bords. Pas de changement de bord ici.
function nudgePilot(p, d) { const n = clamp(p + d, -175, 175); return Math.sign(n) === Math.sign(p) && Math.abs(n) >= 1 ? n : p; }
function playerEvent(k) {
  if (k === 'capsize') { toast('Chavirage : le flotteur au vent est passé à la verticale.', 'bad', 'ev', 6); showResult(); }
  else if (k === 'nose') toast('Enfournement : l’étrave plonge. Cabrez (<kbd>5</kbd> puis <kbd>↑</kbd>) ou choquez.', 'bad', 'ev', 3.5);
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
function rowVal(id, src) {                                             // valeur actuelle (act) ou consigne (cmd)
  const s = R.me.s, a = src === 'cmd' ? s.cmd : s.act;
  if (id === 'rake') return a['rake' + lee()];
  if (id === 'posL') return a['pos' + lee()]; if (id === 'posW') return a['pos' + win()];
  if (id === 'jib') return a.jib; if (id === 'reef') return src === 'cmd' ? a.reef : s.act.reefA;
  return a[id];
}
function pos01(id, v) {                                                // position à l'écran (0 gauche … 1 droite)
  const r = ROW[id];
  if (id === 'posL' || id === 'posW') return 1 - v;
  if (id === 'jib' || id === 'reef') return (3 - v) / 3;
  return r.inv ? (r.hi - v) / (r.hi - r.lo) : (v - r.lo) / (r.hi - r.lo);
}
function fmtVal(id, v) {
  if (id === 'posL' || id === 'posW') return v > 0.98 ? 'descendu' : v < 0.02 ? 'relevé' : `descendu à ${Math.round(v * 100)} %`;
  if (id === 'jib') return JIB_NAMES[Math.round(v)]; if (id === 'reef') { const n = Math.round(v); return n ? `${n} ris` : 'haut'; }
  if (ROW[id].inv && ROW[id].hi === 1) return Math.round(pos01(id, v) * 100) + ' %';
  return fr(v, id === 'rake' ? 2 : 1) + '°';
}
const owned = id => !!meCrew()[ROW[id].part];
function buildPanel() {
  let h = '', grp = '';
  for (const r of ROWS) {
    if (r.g !== grp) { grp = r.g; const mine = owned(r.id); h += `<div class="grp"><span>${grp === 'vol' ? 'Vol et foils' : 'Voiles'}</span><em>${mine ? 'à vous' : 'équipage'}</em></div>`; }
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
// ↑/↓ : un appui bref donne un cran, maintenu la valeur défile
function press(dir) {
  if (!R || inMenu) return; const id = R.ctl.sel;
  if (!id) { toast('Choisissez d’abord un réglage : touches <kbd>1</kbd> à <kbd>0</kbd>, ou un clic sur sa ligne.', '', 'sel', 3); return; }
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
  if (r.steps) { if (held) return; if (id === 'jib') c.jib = clamp(c.jib - dir, 0, 3); else c.reef = clamp(c.reef - dir, 0, 3); return; }
  const amt = held ? r.rate * dt : r.tap, sg = r.inv ? -1 : 1;
  if (id === 'rake') { const v = clamp(c['rake' + lee()] + dir * amt, r.lo, r.hi); c.rakeP = c.rakeS = v; return; }
  c[id] = clamp(c[id] + sg * dir * amt, r.lo, r.hi);
}

// plages vertes : vol (réglage conseillé par le navigant en ombre, ± une marge), voiles (balayage de l'effort propulsif), foils
// et toile (consignes). settingFor (réglage d'équilibre calculé) sert aux tests et au journal.
const ADV_W = { rake: 0.25, flap: 0.6, elev: 0.3 };
function refreshBands(dt) {
  const g = R, s = g.me.s; if (!s.last || s.capsized) return;
  const env = { wv: g.me.wv || { x: 0, y: 0 }, wave: null };
  for (const id in ADV_W) if (g.adv[id] !== undefined) g.bands[id] = { lo: g.adv[id] - ADV_W[id], hi: g.adv[id] + ADV_W[id], fixed: 1 };
  g.bandT -= dt; if (g.bandT > 0) return; g.bandT = 0.25;
  g.bands.posL = { lo: 0.98, hi: 1, fixed: 1 };
  g.bands.posW = g.prep || g.turnTo !== null ? { lo: 0.98, hi: 1, fixed: 1 } : { lo: 0, hi: 0.02, fixed: 1 };
  // voiles : valeurs qui donnent ≥ 96 % de la meilleure poussée, sans dépasser 78 % du moment de redressement
  for (const k of ['ms', 'trav', 'js']) {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const v = i / 20, sa = sailForces({ ...s, act: { ...s.act, [k]: v } }, env.wv); pts.push({ v, X: sa.X, ok: Math.abs(sa.K) / KMAX <= 0.78 }); }
    // à 4 % près de la meilleure poussée, même négative (bout au vent en virement : on garde le moins mauvais réglage, comme
    // l'équipage, au lieu de tout choquer et de partir en arrière) ; aucun point sous le plafond de gîte : tout choquer
    const best = Math.max(...pts.filter(p => p.ok).map(p => p.X), -Infinity), tol = 0.04 * Math.max(Math.abs(best), 1e3);
    const good = pts.filter(p => p.ok && p.X >= best - tol);
    if (good.length) { const nb = { lo: good[0].v - 0.025, hi: good[good.length - 1].v + 0.025 }, o = g.sheetB[k]; g.sheetB[k] = o ? { lo: lerp(o.lo, nb.lo, 0.5), hi: lerp(o.hi, nb.hi, 0.5) } : nb; }
    else g.sheetB[k] = { lo: 0.97, hi: 1, flat: 1 };                   // trop de gîte partout : tout choquer (1 = choqué)
    // avant le départ : même décalage que l'équipage applique à ses écoutes
    const sb = g.sheetB[k], e = g.startPow !== null ? 1 - g.startPow : 0;
    g.bands[k] = e > 0 ? { lo: sb.lo + (1 - sb.lo) * e, hi: sb.hi + (1 - sb.hi) * e, pre: 1 } : sb;
  }
  const tw = trueWind(s, env.wv), pl = sailPlan(tw.tws, tw.twa);
  g.bands.jib = { lo: pl.jib - 0.15, hi: pl.jib + 0.15 }; g.bands.reef = { lo: pl.reef - 0.15, hi: pl.reef + 0.15 };
}
// Mesures du vol, avec leur tendance (variation lissée), pour le texte du réglage choisi
const MEAS = { rake: ['leeH', 'Flotteur', ' m', 'monte', 'descend', 0.08], flap: ['main', 'Coque centrale', ' m', 'monte', 'descend', 0.08], elev: ['pitch', 'Assiette', '°', 'se cabre', 'pique', 0.3] };
function trend(g, run) {                                               // dérivées lissées de la hauteur du flotteur, de la coque et de l'assiette
  const fi = g.fi, tr = g.trend || (g.trend = { t: T, leeH: fi.leeH, main: fi.main, pitch: fi.pitch, d: { leeH: 0, main: 0, pitch: 0 } });
  const dt = T - tr.t; if (!run || dt <= 0) return; tr.t = T;
  for (const k of ['leeH', 'main', 'pitch']) { const v = fi[k], dv = (v - tr[k]) / dt; tr.d[k] += (clamp(dv, -5, 5) - tr.d[k]) * Math.min(1, dt / 0.4); tr[k] = v; }
}
function measText(id) {
  const m = MEAS[id], fi = R.fi; if (!m || !fi) return '';
  const v = fi[m[0]], d = R.trend ? R.trend.d[m[0]] : 0;
  return `${m[1]} ${fr(v, 1)}${m[2]}${Math.abs(d) > m[5] ? ', ' + (d > 0 ? m[3] : m[4]) : ''}`;
}
function bandState(id, v) {                                            // 'ok', ou la flèche à pousser ('up' : vers la droite)
  const b = R.bands[id]; if (!b || b.lo === undefined || b.hi === undefined) return null;
  const p = pos01(id, v), p0 = Math.min(pos01(id, b.lo), pos01(id, b.hi)), p1 = Math.max(pos01(id, b.lo), pos01(id, b.hi));
  return p < p0 - 0.005 ? 'up' : p > p1 + 0.005 ? 'down' : 'ok';
}
const VERDICT = {
  rake: { ok: 'rake conseillé', up: 'plus de rake', down: 'moins de rake' },
  flap: { ok: 'volet conseillé', up: 'plus de volet', down: 'moins de volet' },
  elev: { ok: 'élévateurs conseillés', up: 'cabrez', down: 'piquez' },
  posL: { ok: 'Descendu : il porte', up: '', down: 'À descendre pour voler' },
  posW: { ok: 'Bien placé', up: 'Relevez-le : il freine', down: 'Descendez-le avant la manœuvre' },
  ms: { ok: 'Bon réglage', up: 'Bordez', down: 'Choquez' }, trav: { ok: 'Bon réglage', up: 'Montez le chariot au vent', down: 'Descendez le chariot' },
  js: { ok: 'Bon réglage', up: 'Bordez', down: 'Choquez' }, jib: { ok: 'Voile adaptée au vent', up: 'Envoyez plus grand', down: 'Passez à plus petit' },
  reef: { ok: 'Toile adaptée au vent', up: 'Larguez un ris', down: 'Prenez un ris' },
};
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
      const vb = d.querySelector('.verdict b'), w = VERDICT[id];
      let txt = state ? w[state] + (state === 'up' ? ' (↑)' : state === 'down' ? ' (↓)' : '') : '';
      if (MEAS[id]) txt = measText(id) + (txt ? ' : ' + txt : '');
      if ((id === 'posL' || id === 'posW') && R.me.s.posBlocked) txt = 'Descente bloquée : dans l’eau au-dessus de 9 nd';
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
  if (run && !g.result?.capsized) {
    T += dt * g.mult; g.acc += dt * g.mult; let n = 0;
    while (g.acc >= DT && n < 60) { physStep(); g.acc -= DT; n++; }
    if (n >= 60) g.acc = 0;
  }
  g.fi = flightInfo(g.me.s);
  trend(g, run);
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
  if (s.capsized) { b.capT = Math.min(1, (b.capT || 0) + 0.01); ud.tilt.rotation.set(Math.sign(s.ph) * lerp(32, 95, b.capT) * DEG, 0, s.th); }
  else ud.tilt.rotation.set(s.ph, 0, s.th);
  ud.update(s, T);
}
function emitFoam(dt) {
  const g = R; g.emitT -= dt; if (g.emitT > 0) return; g.emitT = 0.05;
  for (const b of g.boats) {
    const s = b.s, hy = s.last && s.last.hy; if (!hy || s.capsized) continue;
    const c = Math.cos(s.h), sn = Math.sin(s.h), kn = s.u / KN, at = (xb, yb) => [s.x + c * xb - sn * yb, s.y + sn * xb + c * yb], vx = c * s.u * 0.1, vy = sn * s.u * 0.1;
    if (kn < 3 || Math.hypot(s.x - camera.position.x, s.y - camera.position.z) > 900) continue;
    const big = Math.min(1, kn / 40);
    for (const k of ['P', 'S']) { const f = hy.foil[k]; if (f && f.li > 0.05) { const [x, y] = at(P.foil.x - 0.3, (k === 'P' ? -1 : 1) * P.foil.y); foam.emit(T, x, y, vx, vy, 0.6, 1.4, 2 + big * 3, 0.3 + 0.3 * big); } }
    { const [x, y] = at(P.board.x - 0.4, 0); if (hy.board) foam.emit(T, x, y, vx, vy, 0.6, 1.4, 2 + big * 3, 0.25 + 0.3 * big); }
    { const [x, y] = at(P.rudC.x - 0.3, 0); foam.emit(T, x, y, vx, vy, 0.6, 1.6, 2.5 + big * 3, 0.3 + 0.3 * big); }
    for (const H of P.hulls) if (hy.hulls[H.id] && hy.hulls[H.id].vol > 0.05) { const [x, y] = at(H.id === 'main' ? 14 : 11.5, H.y); foam.emit(T, x, y, vx, vy, 1.0, 1.6, 2.5, 0.45); const [x2, y2] = at(-12, H.y); foam.emit(T, x2, y2, vx, vy, 1.2, 1.8, 3, 0.4); }
  }
}

// ---------- caméras : cadrage calculé sur les points clés (repris du mode voile), entre les panneaux ----------
const FR = { d: 90, ty: 14, tx: 0, free: { xl: -0.5, xr: 0.5 }, freeT: 0, snap: true };
const TOP = 0.74, BOT = -0.36;
function keyPoints() {
  const g = R, b = g.me, ud = b.model.userData, s = b.s, pts = {}; ud.tilt.updateWorldMatrix(true, false);
  const mw = ud.tilt.matrixWorld, Pt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(mw), l = s.lee || 1;
  pts.mastHead = Pt(ud.mastX, ud.mastTop, 0);
  pts.bow = Pt(17, 0.5, 0); pts.bowP = Pt(14.5, 0.3, -10.5); pts.bowS = Pt(14.5, 0.3, 10.5);
  pts.stern = Pt(-15, 0.2, 0); pts.sternP = Pt(-12.5, 0.1, -10.5); pts.sternS = Pt(-12.5, 0.1, 10.5);
  const pos = s.act['pos' + (l > 0 ? 'S' : 'P')]; pts.foilTip = Pt(P.foil.x, P.foil.zTop - P.foil.len * pos, l * (P.foil.y - P.foil.span));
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
    FR.d = clamp(FR.d * (1 + (k - 1) * gk), 30, 260);
    FR.ty += ((y1 + y0) / 2 - (TOP + BOT) / 2) * th * FR.d * gk * 0.9;
    FR.tx += ((x1 + x0) / 2 - (xl + xr) / 2) * th * camera.aspect * FR.d * gk * 0.9;
    FR.ty = clamp(FR.ty, -10, 40); FR.tx = clamp(FR.tx, -60, 60);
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
    const eye = V1.set(s.x, 160 * zoom + 40, s.y + 0.01); camera.position.copy(eye); M4.lookAt(eye, V2.set(s.x, 0, s.y), UP); camera.quaternion.setFromRotationMatrix(M4); fov = 55;
  } else {
    if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
    chaseYaw += wrap(s.h - chaseYaw) * Math.min(1, dt * 1.2);
    const l = s.lee || 1;   // poursuite : trois-quarts arrière côté au vent (on voit le pont, la bôme et le foil sous le vent) ; travers : côté sous le vent
    const ang = viewIdx === 0 ? chaseYaw + Math.PI - 0.6 * l + lookYaw : s.h + l * Math.PI / 2 + lookYaw;
    solveFrame(ang, clamp((viewIdx === 0 ? 0.2 : 0.06) + lookPitch, -0.03, 1.2), dt);
  }
  if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const wy = (R.waveFn ? waveHeight(R.ws, camera.position.x, camera.position.z, T) : 0) + 0.6; if (camera.position.y < wy) camera.position.y = wy;
}

// ---------- interface ----------
function updateLive() {
  const g = R, s = g.me.s;
  $('helmKnob').style.left = (50 + clamp(s.helm / P.helmMax[0], -1, 1) * 46) + '%';
  $('dHdg').textContent = g.pilot !== null ? `pilote : ${fr(Math.abs(g.pilot), 0)}° du vent ${g.pilot > 0 ? 'tribord' : 'bâbord'}` : `barre ${fr(s.helm, 1)}°`;
  updatePanel();
  // alertes : gîte, ventilation, foil bloqué
  const warn = $('warn'), load = s.last ? Math.abs(s.last.sa.K) / KMAX : 0, fi = g.fi;
  let w = null;
  if (s.capsized) w = ['Chaviré', 'R pour recommencer'];
  else if (load > 0.95 && fi.leeH > 1.8) w = ['Trop de gîte : le flotteur au vent monte', 'choquez la grand-voile (6 ↓) ou larguez tout (L)'];
  else if (fi.vent && s.u > 8) w = ['Le foil ventile', 'il aspire de l’air et ne porte plus : moins de rake (1 ↓)'];
  else if (s.posBlocked) w = ['Descente du foil bloquée', 'au-dessus de 9 nd, un foil dans l’eau ne descend plus'];
  warn.hidden = !w; if (w) { warn.className = 'glass warn' + (s.capsized ? '' : ' blink'); warn.innerHTML = `${w[0]}<small>${w[1]}</small>`; }
  if (fi.vent && !g.last.vent) g.stats.vent++;
  const touch = s.u > 12 * KN && !fi.flying && g.last.flying; if (touch) g.stats.touch++;
  g.last = { vent: fi.vent, flying: fi.flying };
  $('pausePop').hidden = !(paused && $('helpov').hidden && !inMenu);
}
function updateHud() {
  const g = R, s = g.me.s, fi = g.fi, wv = g.me.wv || { x: 0, y: 0 }, tw = trueWind(s, wv), sa = s.last && s.last.sa;
  $('dSog').textContent = fr(Math.max(0, s.u / KN));
  const fl = $('dFly'); fl.textContent = s.capsized ? 'chaviré' : fi.vent ? 'ventilation' : fi.flying ? 'en vol' : fi.wet > 0.05 && s.u > 10 * KN ? 'coques touchent' : 'coques dans l’eau';
  fl.className = s.capsized || fi.vent ? 'bad' : fi.flying ? 'on' : '';
  $('dTw').textContent = `${fr(tw.tws, 0)} nd à ${fr(Math.abs(tw.twa), 0)}° ${tw.twa >= 0 ? 'tribord' : 'bâbord'}`; $('dAw').textContent = sa ? `${fr(sa.aws / KN, 0)} nd à ${fr(Math.abs(sa.awa), 0)}°` : '–';
  $('dLeeH').textContent = fr(fi.leeH, 1) + ' m'; $('dMain').textContent = fr(fi.main, 1) + ' m'; $('dHeel').textContent = fr(Math.abs(fi.heel), 0) + '°'; $('dPitch').textContent = fr(fi.pitch, 1) + '°';
  drawFly(); drawMini(); updateRace();
  $('tmul').textContent = '×' + g.mult;
}
// jauge de vol : le bateau vu de l'arrière, à l'échelle (tribord à droite), plage de hauteur du flotteur et zone de ventilation
function drawFly() {
  const cv = $('cFly'), x = cv.getContext('2d'), W = cv.width, H = cv.height, s = R.me.s, fi = R.fi;
  const sc = W / 30, wy = H * 0.58, ph = s.ph, cp = Math.cos(ph), sp = Math.sin(ph), l = s.lee || 1;
  const X = (yb, zb) => W / 2 + (yb * cp + zb * sp) * sc, Y = (yb, zb) => wy - (s.z + zb * cp - yb * sp) * sc;
  x.clearRect(0, 0, W, H);
  // plage de vol du flotteur sous le vent (0,5 à 1,5 m au-dessus de l'eau)
  const fx = X(l * P.hulls[2].y, 0);
  x.fillStyle = 'rgba(95,201,168,.28)'; x.fillRect(fx - 2.2 * sc, wy - 1.5 * sc, 4.4 * sc, 1.0 * sc);
  x.strokeStyle = 'rgba(47,143,114,.7)'; x.lineWidth = 2; x.setLineDash([5, 4]); x.strokeRect(fx - 2.2 * sc, wy - 1.5 * sc, 4.4 * sc, 1.0 * sc); x.setLineDash([]);
  // eau, zone de ventilation sous la surface
  const gr = x.createLinearGradient(0, wy, 0, H); gr.addColorStop(0, 'rgba(59,143,217,.55)'); gr.addColorStop(1, 'rgba(29,70,130,.75)');
  x.fillStyle = gr; x.fillRect(0, wy, W, H - wy);
  x.fillStyle = 'rgba(224,53,59,.22)'; x.fillRect(0, wy, W, P.vent.on * sc + 2);
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, wy); x.lineTo(W, wy); x.stroke();
  // mât, bras, coques
  x.strokeStyle = '#2a2f38'; x.lineWidth = 5; x.beginPath(); x.moveTo(X(0, 0.4), Y(0, 0.4)); x.lineTo(X(0, 14), Y(0, 14)); x.stroke();
  x.strokeStyle = '#1d2a44'; x.lineWidth = 6; x.beginPath(); x.moveTo(X(-10.5, 0.2), Y(-10.5, 0.2)); x.quadraticCurveTo(X(0, 1.6), Y(0, 1.6), X(10.5, 0.2), Y(10.5, 0.2)); x.stroke();
  const hull = (yc, w, kz, dz, col) => {
    x.fillStyle = col; x.beginPath();
    const n = 14; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n, yy = yc + Math.cos(a) * w / 2, zz = dz - (dz - kz) * Math.sin(a); i ? x.lineTo(X(yy, zz), Y(yy, zz)) : x.moveTo(X(yy, zz), Y(yy, zz)); }
    x.closePath(); x.fill();
  };
  const hc = '#' + R.me.f.hull.toString(16).padStart(6, '0');
  hull(0, 2.6, P.hulls[0].st[2].zk, 0.4, hc); hull(-10.5, 1.7, P.hulls[1].st[2].zk, 0.2, hc); hull(10.5, 1.7, P.hulls[2].st[2].zk, 0.2, hc);
  // dérive et son T, foils en L
  x.strokeStyle = '#2a2f38'; x.lineWidth = 3; x.beginPath(); const bz = P.board.zTop - P.board.len;
  x.moveTo(X(0, P.board.zTop), Y(0, P.board.zTop)); x.lineTo(X(0, bz), Y(0, bz)); x.moveTo(X(-1.2, bz), Y(-1.2, bz)); x.lineTo(X(1.2, bz), Y(1.2, bz)); x.stroke();
  for (const k of ['P', 'S']) {
    const sg = k === 'P' ? -1 : 1, pos = s.act['pos' + k]; if (pos < 0.01) continue;
    const zt = P.foil.zTop, zb = zt - P.foil.len * pos, yo = sg * P.foil.y, yi = sg * (P.foil.y - P.foil.span), isLee = sg === l;
    x.strokeStyle = isLee ? (fi.vent ? '#e0353b' : '#1d2a44') : '#8a93a6'; x.lineWidth = isLee ? 4 : 3;
    x.beginPath(); x.moveTo(X(yo, zt + 1.4), Y(yo, zt + 1.4)); x.lineTo(X(yo, zb), Y(yo, zb)); x.lineTo(X(yi, zb), Y(yi, zb)); x.stroke();
  }
  x.fillStyle = '#2f8f72'; x.font = '600 19px "Avenir Next", system-ui'; x.textAlign = l > 0 ? 'right' : 'left';
  x.fillText('plage de vol du flotteur', l > 0 ? W - 10 : 10, 24);
}
function drawMini() {
  const cv = $('cMini'), x = cv.getContext('2d'), W = cv.width, H = cv.height, g = R, c = g.course;
  const xs = [c.start.x, ...c.legs.map(l => l.x)], ys = [c.start.y, ...c.legs.map(l => l.y)];
  for (const b of g.boats) { xs.push(b.s.x); ys.push(b.s.y); }
  const x0 = Math.min(...xs) - 500, x1 = Math.max(...xs) + 500, y0 = Math.min(...ys) - 500, y1 = Math.max(...ys) + 500, sc = Math.min(W / (x1 - x0), H / (y1 - y0));
  const Px = X => W / 2 + (X - (x0 + x1) / 2) * sc, Py = Y => H / 2 + (Y - (y0 + y1) / 2) * sc;
  x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(77,155,230,.12)'; x.fillRect(0, 0, W, H);
  // parcours
  x.strokeStyle = 'rgba(29,42,68,.25)'; x.lineWidth = 2; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(Px(c.start.x), Py(c.start.y));
  for (const l of c.legs) x.lineTo(Px(l.x), Py(l.y)); x.stroke(); x.setLineDash([]);
  const line = (L, col) => { const pp = [-L.dir[1], L.dir[0]]; x.strokeStyle = col; x.lineWidth = 4; x.beginPath(); x.moveTo(Px(L.x - pp[0] * LINE_HALF), Py(L.y - pp[1] * LINE_HALF)); x.lineTo(Px(L.x + pp[0] * LINE_HALF), Py(L.y + pp[1] * LINE_HALF)); x.stroke(); };
  line(c.start, '#3fb68f');
  const me = g.me.e;
  c.legs.forEach((l, i) => {
    if (l.kind === 'line') { line(l, '#1d2a44'); return; }
    const next = me.leg === i; x.fillStyle = next ? '#f2c418' : 'rgba(242,196,24,.55)'; x.beginPath(); x.arc(Px(l.x), Py(l.y), next ? 9 : 7, 0, 7); x.fill();
    x.fillStyle = '#1d2a44'; x.font = '700 16px "Avenir Next", system-ui'; x.textAlign = 'center'; x.fillText(String(i + 1), Px(l.x), Py(l.y) - 13);
  });
  for (const b of [...g.boats].reverse()) {
    const s = b.s, me2 = b === g.me; x.save(); x.translate(Px(s.x), Py(s.y)); x.rotate(s.h);
    x.fillStyle = b.f.css; x.strokeStyle = '#fff'; x.lineWidth = me2 ? 3 : 1.5; const k = me2 ? 1.3 : 1;
    x.beginPath(); x.moveTo(13 * k, 0); x.lineTo(-8 * k, -8 * k); x.lineTo(-8 * k, 8 * k); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  // vent : flèche dans le coin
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
    const gap = b.e.finish !== null ? (i && lead.e.finish !== null ? '+' + mmss(b.e.finish - lead.e.finish) : mmss(b.e.finish)) : b.s.capsized ? 'chaviré' : i ? '+' + Math.round(remaining(c, b.e, b.s) - remaining(c, lead.e, lead.s)) + ' m' : b.e.leg < 0 ? 'au départ' : fr(remaining(c, b.e, b.s) / NM, 1) + ' mi';
    return `<li class="${b === g.me ? 'me' : ''}${b.s.capsized ? ' out' : ''}"><span class="n">${i + 1}</span><i style="background:${b.f.css}"></i><span>${b.f.n}</span><b>${gap}</b></li>`;
  }).join('') + '</ol>';
  $('race').innerHTML = h;
  if (g.result && !$('result').hidden) showResult();
}
function showResult() {
  const g = R, me = g.me, rk = ranking(g.course, g.boats), pos = rk.indexOf(me) + 1;
  g.result = g.result || { capsized: me.s.capsized };
  const title = me.s.capsized ? 'Chaviré' : `${pos}${pos === 1 ? 'er' : 'e'} sur ${rk.length}`;
  const sub = me.s.capsized ? 'Le flotteur au vent est passé à la verticale : trop de gîte sans choquer. Choquez la grand-voile dès que le flotteur au vent monte.' : `${mmss(me.e.finish)} pour ${fr(g.course.total / NM, 1)} milles, ${fr(g.course.total / NM / (me.e.finish / 3600), 1)} nd de moyenne, pointe à ${fr(me.s.maxKn, 0)} nd.`;
  $('result').innerHTML = `<h2>${title}</h2><p>${sub}</p><table>${rk.map((b, i) => `<tr class="${b === me ? 'me' : ''}"><td>${i + 1}</td><td><i style="background:${b.f.css}"></i>${b.f.n}</td><td>${b.e.finish !== null ? mmss(b.e.finish) : b.s.capsized ? 'chaviré' : 'en course'}</td></tr>`).join('')}</table><p>Ventilations : ${g.stats.vent} · retombées : ${g.stats.touch}</p><p><kbd>R</kbd> recommencer · <kbd>M</kbd> menu</p>`;
  $('result').hidden = false;
}
function updateTools() {
  document.querySelectorAll('.tbtns button').forEach(b => b.classList.toggle('on', (b.dataset.k === 'p' && R && R.pilot !== null) || (b.dataset.k === ' ' && paused) || (b.dataset.k === 't' && R && R.mult > 1)));
}

// ---------- entrées ----------
function tackOrGybe() {
  const g = R, s = g.me.s, tw = trueWind(s, g.me.wv || { x: 0, y: 0 }), me = meCrew();
  if (g.turnTo !== null) { g.turnNow = true; toast('On vire sans attendre le foil.', '', 'turn', 2.5); return; }
  const cur = g.pilot !== null ? g.pilot : Math.round(tw.twa), to = -cur, kind = Math.abs(cur) < 90 ? 'Virement' : 'Empannage';
  g.turnTo = to; g.turnSide = Math.sign(to); g.prep = true;
  const winK = tw.twa >= 0 ? 'S' : 'P', down = s.act['pos' + winK] > 0.95;
  if (me.foils && !down) toast(`${kind} : l’équipage descend d’abord le foil au vent (≈ ${Math.round((1 - s.act['pos' + winK]) * 60)} s). <kbd>Entrée</kbd> pour tourner tout de suite.`, '', 'turn', 5);
  else if (!me.foils && !down) toast(`${kind} : le foil au vent est relevé ! Après la manœuvre, plus rien ne portera. <kbd>3</kbd> puis <kbd>↓</kbd> pour le descendre.`, 'bad', 'turn', 5);
  else toast(`${kind} : pilote vers ${Math.abs(to)}° du vent, ${to > 0 ? 'tribord' : 'bâbord'} amures.`, '', 'turn', 3);
  if (!me.foils || down) { g.pilot = to; g.turnTo = null; g.stats.tacks++; }
  updateTools();
}
function command(k, shift) {
  const g = R;
  if (k === 'h') toggleHelp();
  else if (k === 'm') openMenu();
  else if (k === ' ') { paused = !paused; updateTools(); }
  else if (k === 'v') { viewIdx = (viewIdx + (shift ? VIEWS.length - 1 : 1)) % VIEWS.length; lookYaw = lookPitch = 0; FR.snap = true; toast('Vue : ' + VIEWS[viewIdx].toLowerCase(), '', 'tool', 1.4); }
  else if (k === 't' && g) { g.mult = g.mult === 1 ? 2 : g.mult === 2 ? 4 : 1; toast(`Temps ×${g.mult}`, '', 'tool', 1.2); updateTools(); }
  else if (k === 'p' && g) {
    const tw = trueWind(g.me.s, g.me.wv || { x: 0, y: 0 }); g.pilot = g.pilot === null ? Math.round(tw.twa) : null; g.turnTo = null; g.helmIn = 0;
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
  $('help').innerHTML = `<h2>SVR Lazartigue, trimaran volant Ultim</h2>
<h3>Commandes</h3>
<table>
<tr><td><kbd>1</kbd> … <kbd>0</kbd></td><td>choisir un réglage du panneau (aussi au clic, ou <kbd>Tab</kbd>), puis <kbd>↑</kbd> <kbd>↓</kbd> : un appui bref donne un cran (0,1° de rake), maintenu la valeur défile. Le curseur noir est la position réelle des vérins ; le cadre bleu, la consigne qu’ils rejoignent.</td></tr>
<tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>barre (elle revient au centre quand on lâche ; <kbd>C</kbd> la recentre). Pilote enclenché : ±1° d’angle au vent par appui.</td></tr>
<tr><td><kbd>P</kbd></td><td>pilote : il tient l’angle au vent réel du moment.</td></tr>
<tr><td><kbd>Entrée</kbd></td><td>virer ou empanner (le pilote passe à l’angle symétrique). Si l’équipage gère les foils, il descend d’abord le foil au vent ; <kbd>Entrée</kbd> une seconde fois pour tourner tout de suite.</td></tr>
<tr><td><kbd>L</kbd></td><td>largage d’urgence : grand-voile, chariot et voile d’avant choqués en grand.</td></tr>
<tr><td><kbd>V</kbd> <kbd>T</kbd> <kbd>Espace</kbd></td><td>vue suivante, temps accéléré (×2, ×4), pause</td></tr>
<tr><td><kbd>R</kbd> <kbd>H</kbd> <kbd>M</kbd> <kbd>Échap</kbd></td><td>recommencer, cette aide, menu ; Échap ferme d’abord le réglage choisi. Souris : glisser pour tourner la vue, molette pour zoomer.</td></tr>
</table>
<h3>Voler</h3>
<p>Vous êtes en mode « ${me.n} ». Sous 12 nœuds de vent, le bateau navigue sur ses coques. Au-delà, bon plein ou travers, rake fort (≈ 5°) et volet sorti jusqu’à 16 nœuds de vitesse ; vers 20–25 nœuds, les coques quittent l’eau. La plage verte de chaque réglage de vol est celle qu’annonce un navigant (une aide de jeu, comme un équipier qui lit les instruments) : il vise le flotteur sous le vent à 0,9 m (rake), la coque centrale à 1,3 m (volet), l’assiette à 0,8° (élévateurs), et réduit la portance quand la vitesse monte. Le texte du réglage choisi donne la mesure et sa tendance. La réponse est raide : un quart de degré de rake déplace le flotteur d’un demi-mètre. Sans réduire en accélérant, le bateau reste « collé » vers 30 nœuds : trop de rake, et des élévateurs qui appuient pour tenir l’assiette, freinent.</p>
<p>Trop de rake : le foil monte vers la surface, aspire de l’air (ventilation, en rouge sur la jauge) et ne porte plus ; le bateau retombe. Trop peu : le flotteur touche et freine. Trop de gîte : le flotteur au vent monte et le bateau chavire si l’on ne choque pas (<kbd>6</kbd> puis <kbd>↓</kbd>, ou <kbd>L</kbd>).</p>
<h3>Manœuvrer</h3>
<p>Le foil au vent reste relevé pour ne pas freiner. Avant un virement ou un empannage, descendez-le (≈ 60 s) : après la manœuvre, c’est lui qui portera. Un foil dans l’eau ne peut plus descendre au-dessus de 9 nœuds : s’il est resté relevé, il faudra ralentir. Au virement, le bateau perd presque toute sa vitesse avant de redécoller.</p>
<h3>Ce qui est réel, ce qui est supposé</h3>
<p>Réel : 32 × 23 m, environ 15 t, 37 m de tirant d’air, 425 m² au près et 645 m² au portant, voiles d’avant J0 à J3 (<a href="https://en.wikipedia.org/wiki/Ultim_(trimaran_sailboat_class)" target="_blank" rel="noopener">Wikipédia, classe Ultim</a> ; <a href="https://www.yachtingworld.com/extraordinary-boats/the-ultimate-foiling-machine-onboard-svr-lazartigue-135770" target="_blank" rel="noopener">Yachting World, 2021</a>). Vol sur le foil en L du flotteur sous le vent, la dérive et les safrans ; foils qui montent, descendent et changent de rake ; réglages de vol entièrement manuels, à l’hydraulique alimentée par les moulins à café, l’automatisme de vol étant interdit en Ultim (<a href="https://www.yachtingworld.com/yachts-and-gear/how-gitana-18-makes-40-knot-solo-sailing-feel-normal-164243" target="_blank" rel="noopener">Yachting World, 2026</a>). Décollage dès 12 nœuds de vent ; foils relevés dans le vent faible ; « le trimaran ne doit pas être au-dessus de 8-9 nœuds pour permettre le mouvement de descente » (<a href="https://www.bateaux.com/article/40517/visite-guidee-a-bord-de-svr-lazartigue-le-dernier-ne-des-trimaran-volants-ultim" target="_blank" rel="noopener">bateaux.com, 2022</a>). Manœuvres de quelques minutes à vingt-cinq minutes selon les bateaux (<a href="https://www.sail-world.com/news/299140/" target="_blank" rel="noopener">Sail-World</a>).</p>
<p>Lecture du jeu : la règle des 9 nœuds s’applique à un foil dans l’eau ; un foil au vent, sorti de l’eau, descend à toute vitesse. Supposé, faute de données publiées : positions et surfaces des appendices, part de portance de la partie en S du foil, inerties, traînées des coques, seuils de ventilation et de cavitation, moment de redressement, vitesses des vérins (60 s pour descendre un foil). Calage : ≈ 40 nœuds par 25 nœuds de vent à 65° du vent réel, ≈ 45 nœuds au largue par vent fort. Les concurrents (Alizé, Noroît, Mistral) sont inventés ; ils ont la même physique que vous et un équipage automatique.</p>`;
}
function toggleHelp() { const h = $('helpov'); h.hidden = !h.hidden; paused = !h.hidden; updateTools(); }
$('helpov').onclick = e => { if (e.target === $('helpov')) toggleHelp(); };
function openMenu() { inMenu = true; paused = true; $('pmenu').hidden = false; $('hud').hidden = true; refreshMenu(); }
function opts(parent, items, key, render) {
  const el = $(parent); el.innerHTML = '';
  items.forEach(it => { const d = document.createElement('button'); d.type = 'button'; d.className = 'opt'; d.innerHTML = render(it); d._v = it.v; d._k = key; d.onclick = () => { cfg[key] = it.v; refreshMenu(); }; el.appendChild(d); });
}
opts('courses', COURSES.map(c => ({ v: c.id, n: c.n, d: c.d })), 'course', o => `<b>${o.n}</b><span>${o.d}</span>`);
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
window.__ultim = () => R; window.__cam = () => camera; window.__autoplay = () => { R.auto = true; };
window.__proj = () => { if (!R) return null; const out = {}; for (const [n, p] of Object.entries(keyPoints())) { const q = p.project(camera); out[n] = { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight, z: q.z }; } return out; };
