import { BOATS, SAILBOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
const dt = 1 / 120, calm = { x: 0, y: 0 };
const deg = r => r * 180 / Math.PI;
function run(boat, opts, secs, inpFn, wv = calm, setup) {
  const p = makeParams(boat, opts), s = createState(p, 0, 0, 0);
  if (setup) setup(s);
  for (let t = 0; t < secs; t += dt) stepSim(s, p, inpFn(t, s), wv, [], dt);
  return { s, p };
}
let fail = 0;
const ok = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FAIL ') + name + ' ' + info); if (!cond) fail++; };
const d41 = BOATS[2];
// 1. vitesse max
for (const b of BOATS) {
  const { s } = run(b, {}, 90, t => ({ thr: t < 3 ? 1 : 0 , steer: 0, neutral: false }), calm, s => { s.lever = 1; });
  ok('vmax ' + b.name, Math.abs(s.u / KN - b.vmaxKn) < 0.8, (s.u / KN).toFixed(2) + ' kn (cible ' + b.vmaxKn + ')');
}
// 1b. vitesse au ralenti
{ const { s } = run(d41, {}, 60, () => ({}), calm, s => { s.lever = 0.1; }); ok('ralenti avant', s.u / KN > 2 && s.u / KN < 4, (s.u / KN).toFixed(2) + ' kn'); }
// 2. marche arrière depuis l'arrêt : l'étrave part à tribord (poupe à bâbord), hélice à droite
for (const prop of ['fixed', 'folding']) {
  const { s } = run(d41, { prop }, 8, () => ({}), calm, s => { s.lever = -0.5; });
  ok('prop walk AR ' + prop, s.h > 0.05 && s.u < 0, 'cap ' + deg(s.h).toFixed(1) + '° u=' + (s.u / KN).toFixed(2) + ' kn');
}
// 3. un coup de gaz arrêté, barre à fond : 1 safran vs 2 safrans
const burst = (rud) => run(d41, { rudders: rud }, 0.9, t => ({}), calm, s => { s.lever = 0.8; s.wheel = 330; s.rudder = 35 * Math.PI / 180; }).s;
const a = burst(1), b = burst(2);
ok('1 safran : giration au coup de gaz', a.h > 0.008, 'cap ' + deg(a.h).toFixed(1) + '° (r=' + deg(a.r).toFixed(1) + '°/s)');
ok('2 safrans : peu de giration à 0 nd', Math.abs(b.h) < a.h * 0.33, 'cap ' + deg(b.h).toFixed(1) + '° vs ' + deg(a.h).toFixed(1));
// 4. cercle d'évolution à plein régime, barre à fond (voiliers ; semi-rigide : tests/rib.test.mjs)
for (const b of SAILBOATS) {
  const p = makeParams(b, {}), s = createState(p, 0, 0, 0); s.lever = 1; s.u = b.vmaxKn * KN; s.wheel = 330; s.rudder = 35 * Math.PI / 180;
  let minx = 0, maxx = 0, miny = 0, maxy = 0;
  for (let t = 0; t < 40; t += dt) { stepSim(s, p, { }, calm, [], dt); if (t > 12) { minx = Math.min(minx, s.x); maxx = Math.max(maxx, s.x); miny = Math.min(miny, s.y); maxy = Math.max(maxy, s.y); } }
  const diam = Math.max(maxx - minx, maxy - miny);
  ok('cercle ' + b.name, diam / b.loa > 1.3 && diam / b.loa < 3.6, 'diamètre ' + diam.toFixed(1) + ' m = ' + (diam / b.loa).toFixed(2) + ' L, r=' + deg(s.r).toFixed(1) + '°/s');
}
// 5. vent de travers 20 nd à l'arrêt : dérive + abattée
{ const wv = { x: -Math.sin(Math.PI / 2) * 20 * KN, y: 0 }; // vent d'est, bateau cap est(0) -> vent de face; tourne le bateau cap sud
  const { s } = run(d41, {}, 20, () => ({}), wv, s => { s.h = Math.PI / 2 * 0 + Math.PI / 2; });
  console.log('     vent 20 nd/travers 20 s : dérive', Math.hypot(s.x, s.y).toFixed(1), 'm, cap', deg(s.h).toFixed(0)); }
// 6. arrêt d'urgence depuis vitesse de croisière
{ const p = makeParams(d41, {}), s = createState(p, 0, 0, 0); s.u = 6 * KN; s.lever = -1; s.gear = 1; let x0 = 0, t;
  for (t = 0; t < 40 && s.u > 0.1; t += dt) stepSim(s, p, {}, calm, [], dt);
  ok('arrêt AR toute depuis 6 nd (1,2–3,5 L)', s.x > 1.2 * d41.loa && s.x < 3.5 * d41.loa, 'distance ' + s.x.toFixed(1) + ' m en ' + t.toFixed(1) + ' s'); }
// 7. stabilité numérique : pas de NaN
{ const { s } = run(d41, {}, 60, t => ({ steer: Math.sin(t) > 0 ? 1 : -1, thr: 0 }), { x: -8, y: 3 }, s => { s.lever = 0.6; }); ok('pas de NaN', isFinite(s.x + s.h + s.u), ''); }
process.exit(fail ? 1 : 0);
