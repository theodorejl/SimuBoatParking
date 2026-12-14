// Semi-rigide 10 m, hors-bord 1500 ch : direction par orientation de la poussée, carène planante, dérive au vent.
import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
import { buildLayout } from '../src/world/layout.js';
import { createDyn, stepDyn } from '../src/physics/dynamics.js';
import { createWind } from '../src/physics/wind.js';
const dt = 1 / 120, calm = { x: 0, y: 0 }, deg = r => r * 180 / Math.PI;
const rib = BOATS.find(b => b.id === 'rib10'), d41 = BOATS.find(b => b.id === 'd41');
let fail = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const run = (boat, secs, setup, inp = () => ({}), wv = calm, obs = []) => { const p = makeParams(boat, {}), s = createState(p, 0, 0, 0); setup && setup(s); for (let t = 0; t < secs; t += dt) stepSim(s, p, inp(t, s), wv, obs, dt); return s; };

{ const s = run(rib, 90, s => { s.lever = 1; }); ok('vmax semi-rigide', Math.abs(s.u / KN - rib.vmaxKn) < 1.5, (s.u / KN).toFixed(1) + ' nd (cible ' + rib.vmaxKn + ')'); }
// puissance et vitesse max doublées : 750 ch -> 1500 ch, 59,8 nd -> ~120 nd (carène recalée pour cette vitesse)
ok('1500 ch : vitesse max 115–125 nd', rib.hp === 1500 && rib.vmaxKn > 115 && rib.vmaxKn < 125, rib.vmaxKn + ' nd (59,8 nd avec 750 ch, 40 nd avec la référence 250 ch)');
{ const p = makeParams(rib, {}); ok('poussée ∝ P^(2/3) depuis la référence 250 ch', Math.abs(p.T0 / (70 * 250 * Math.pow(6, 2 / 3)) - 1) < 1e-9, (p.T0 / 1000).toFixed(1) + ' kN'); }
{ let t = 0; const p = makeParams(rib, {}), s = createState(p, 0, 0, 0); s.lever = 1; while (s.u < 100 * KN && t < 60) { stepSim(s, p, {}, calm, [], dt); t += dt; }
  ok('0 → 100 nd en moins de 15 s', t < 15, t.toFixed(1) + ' s'); }
{ const s = run(rib, 60, s => { s.lever = 0.06; }); ok('ralenti embrayé 3,5–6 nd (grosse hélice)', s.u / KN > 3.5 && s.u / KN < 6, (s.u / KN).toFixed(2) + ' nd'); }
// à l'arrêt, roue en butée + coup de gaz : avant -> pivote vers tribord ; arrière -> l'arrière part sur tribord (étrave à bâbord)
const pivot = lev => run(rib, 2.5, s => { s.lever = lev; s.wheel = 600; s.rudder = 32 * Math.PI / 180; });
{ const a = pivot(0.5), b = pivot(-0.5);
  ok('pivot coup de gaz AV (roue à tribord)', deg(a.h) > 8, 'cap ' + deg(a.h).toFixed(1) + '°');
  ok('pivot coup de gaz AR (roue à tribord)', deg(b.h) < -5, 'cap ' + deg(b.h).toFixed(1) + '°'); }
// sans poussée, le moteur orienté ne fait (presque) rien à l'arrêt
{ const s = run(rib, 3, s => { s.wheel = 600; s.rudder = 32 * Math.PI / 180; }); ok('roue seule au point mort : rien', Math.abs(deg(s.h)) < 1, 'cap ' + deg(s.h).toFixed(2) + '°'); }
// vent de travers 20 nd pendant 20 s : le semi-rigide dérive plus qu'un Dufour 41
{ const wv = { x: 0, y: 20 * KN }, a = run(rib, 20, s => { s.h = 0; }, () => ({}), wv), b = run(d41, 20, s => { s.h = 0; }, () => ({}), wv);
  ok('dérive au vent > Dufour 41', Math.hypot(a.x, a.y) > 1.3 * Math.hypot(b.x, b.y), Math.hypot(a.x, a.y).toFixed(1) + ' m vs ' + Math.hypot(b.x, b.y).toFixed(1) + ' m'); }
// erre depuis 4 nd au point mort : le semi-rigide s'arrête plus vite qu'un Dufour 41
{ const a = run(rib, 15, s => { s.u = 4 * KN; }), b = run(d41, 15, s => { s.u = 4 * KN; });
  ok('erre 15 s depuis 4 nd < Dufour 41', a.x < b.x && a.u < b.u, a.x.toFixed(1) + ' m (' + (a.u / KN).toFixed(2) + ' nd) vs ' + b.x.toFixed(1) + ' m (' + (b.u / KN).toFixed(2) + ' nd)'); }
// pas de traversée d'un catway fin (0,5 m), de travers, jusqu'à la vitesse max
for (const kn of [30, 55, 120]) { const L = buildLayout(3, rib), fg = L.fingers.find(f => f.side === 'W' && f.y0 > 40), x = (fg.x0 + fg.x1) / 2, yc = (fg.y0 + fg.y1) / 2;
  const p = makeParams(rib, {}), s = createState(p, x, yc - 8, Math.PI / 2); s.u = kn * KN; s.lever = 1; let maxY = -1e9;
  for (let t = 0; t < 4; t += dt) { stepSim(s, p, {}, calm, L.obstacles, dt); maxY = Math.max(maxY, s.y); }
  ok('pas de traversée de catway à ' + kn + ' nd', maxY < yc, 'centre max ' + (maxY - yc).toFixed(2) + ' m du catway, chocs ' + s.hits); }
// pas de traversée d'un voisin amarré
for (const kn of [25, 55, 120]) { const L = buildLayout(5, rib), dyn = createDyn(L), w = createWind({ kn: 0, gustPct: 0 }), nb = dyn.boats.find(b => b.y > 40), p = makeParams(rib, {});
  const s = createState(p, nb.x, nb.y + 15, -Math.PI / 2); s.u = kn * KN; s.lever = 1; let minY = 1e9;
  for (let t = 0; t < 3; t += dt) { stepSim(s, p, {}, calm, L.obstacles, dt, dyn); stepDyn(dyn, w, dt); minY = Math.min(minY, s.y - nb.y); }
  ok('pas de traversée d\'un voisin à ' + kn + ' nd', minY > 0, 'centre à ' + minY.toFixed(2) + ' m du voisin'); }
process.exit(fail ? 1 : 0);
