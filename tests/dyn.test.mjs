import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
import { createWind, updateWind, windAt, windVector } from '../src/physics/wind.js';
import { createDyn, stepDyn } from '../src/physics/dynamics.js';
import { buildLayout } from '../src/world/layout.js';
const dt = 1 / 120; let bad = 0;
const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) bad++; };
const drift = b => Math.hypot(b.x - b.x0, b.y - b.y0);
// 1. au repos sans vent : les voisins ne bougent pas
{ const L = buildLayout(5, BOATS[2]), dyn = createDyn(L), w = createWind({ kn: 0, gustPct: 0, shiftDeg: 0 }, () => 0.5);
  for (let t = 0; t < 30; t += dt) { updateWind(w, dt); stepDyn(dyn, w, dt); }
  const m = Math.max(...dyn.boats.map(drift)); ok('voisins immobiles sans vent', m < 0.15, 'dérive max ' + m.toFixed(3) + ' m'); }
// 2. 25 nd avec rafales : tenus par leurs amarres
// rafales tirées d'un générateur à graine fixe : le résultat ne varie plus d'un lancement à l'autre (0,66 à 0,78 m au hasard)
const seeded = (a = 12345) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
{ const L = buildLayout(5, BOATS[2]), dyn = createDyn(L), w = createWind({ fromDeg: 90, kn: 25, gustPct: 60, shiftDeg: 15 }, seeded());
  let m = 0; for (let t = 0; t < 40; t += dt) { updateWind(w, dt); stepDyn(dyn, w, dt); m = Math.max(m, ...dyn.boats.map(drift)); }
  ok('voisins tenus par 25 nd (ceux de l\'allée en L reçoivent le vent par le travers)', m < 1.0 && isFinite(m), 'dérive max ' + m.toFixed(2) + ' m'); }
// 3. on percute un voisin à ~1 nd : il bouge puis revient
{ const b = BOATS[2], L = buildLayout(5, b), dyn = createDyn(L), w = createWind({ kn: 0, gustPct: 0, shiftDeg: 0 }, () => 0.5), p = makeParams(b, {});
  const tgt = dyn.boats.find(q => L.berths.find(x => x.id === L.moored[q.i].berth && x.fairway === 'B'));
  const berth = L.berths.find(x => x.id === L.moored[tgt.i].berth);
  // le joueur arrive dans l'axe de la place, depuis l'allée, vers l'extrémité du voisin côté allée
  const endX = tgt.x - berth.dir * (b.loa / 2);
  const tipSide = berth.tipX + berth.dir * 0; const outward = berth.dir;   // l'allée est du côté +dir
  const s = createState(p, berth.tipX + outward * (p.L / 2 + 2.5), tgt.y, outward > 0 ? Math.PI : 0); s.u = 1 * KN;
  let maxD = 0;
  for (let t = 0; t < 45; t += dt) { updateWind(w, dt); stepSim(s, p, {}, { x: 0, y: 0 }, L.obstacles, dt, dyn); stepDyn(dyn, w, dt); maxD = Math.max(maxD, drift(tgt)); if (t > 6 && t < 6 + dt) { s.u = 0; s.v = 0; s.x += outward * 6; } }
  ok('voisin poussé puis revenu', maxD > 0.08 && drift(tgt) < 0.2, 'déplacement max ' + maxD.toFixed(2) + ' m, final ' + drift(tgt).toFixed(2) + ' m, choc ' + s.maxImpact.toFixed(2) + ' m/s'); void endX; void tipSide; }
// 4. bouée poussée puis rappelée par sa chaîne
{ const L = buildLayout(5, BOATS[2]), dyn = createDyn(L), q = dyn.buoys[0], p = makeParams(BOATS[2], {});
  const s = createState(p, q.x, q.y + 12, -Math.PI / 2); s.u = 1.5 * KN; let maxD = 0;
  for (let t = 0; t < 30; t += dt) { stepSim(s, p, {}, { x: 0, y: 0 }, L.obstacles, dt, dyn); stepDyn(dyn, createWind({ kn: 0 }), dt); maxD = Math.max(maxD, Math.hypot(q.x - q.ax, q.y - q.ay)); }
  ok('bouée poussée', maxD > 0.3 && isFinite(q.x), 'max ' + maxD.toFixed(2) + ' m'); }
process.exit(bad ? 1 : 0);
