// Propulseur d'étrave (tous les bateaux), manette (+30 %), pare-battages.
import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim, LEVER_RATE, FENDER, HELM_K, HELM_SENS } from '../src/physics/sim.js';
import { evenLayout, presetLayout, fenderBodies, FENDER_COUNT, F_MIN, F_MAX } from '../src/render/fenders.js';
const dt = 1 / 120, calm = { x: 0, y: 0 }, deg = r => r * 180 / Math.PI;
let fail = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const run = (boat, secs, setup, inp = () => ({}), obs = []) => { const p = makeParams(boat, {}), s = createState(p, 0, 0, 0); setup && setup(s); for (let t = 0; t < secs; t += dt) stepSim(s, p, inp(t, s), calm, obs, dt); return s; };

ok('manette × 2', Math.abs(LEVER_RATE - 1.04) < 1e-9, LEVER_RATE + ' /s (0,52 avant, 0,4 à l\'origine)');
// barre : réactivité +50 % (roue 1,5 fois plus rapide) puis sensibilité × 3,6 (1,8 puis × 2 : safran par degré de roue).
// Référence d'origine sur le Dufour 41 après 1 s de roue à tribord : roue 76°, safran 8,1°.
// Après 0,4 s de roue, le safran valait 6,56° avec la sensibilité 1,8 : il doit maintenant valoir le double.
{ const h = run(BOATS[2], 1.0, null, () => ({ steer: 1 }));
  const h4 = run(BOATS[2], 0.4, null, () => ({ steer: 1 }));   // avant la butée de roue (atteinte vers 0,8 s)
  ok('barre : réactivité +50 %', HELM_K === 1.5 && Math.abs(h4.wheel / 22.9 - 1.5) < 0.03, 'roue ' + h4.wheel.toFixed(1) + '° après 0,4 s (22,9° à l\'origine)');
  ok('barre : sensibilité × 2', HELM_SENS === 3.6 && Math.abs(h4.rudder * 57.3 / (2 * 6.558) - 1) < 0.03, 'safran ' + (h4.rudder * 57.3).toFixed(2) + '° après 0,4 s (6,56° avant)');
  ok('barre : butée de roue ±' + (330 / HELM_SENS).toFixed(0) + '° atteinte en 1 s', Math.abs(h.wheel - 330 / HELM_SENS) < 1e-6 && Math.abs(h.rudder * 57.3 - 35) < 1.5, 'roue ' + h.wheel.toFixed(0) + '°, safran ' + (h.rudder * 57.3).toFixed(1) + '°');
  const p = makeParams(BOATS[2], {}), sl = createState(p, 0, 0, 0); sl.wheel = 999; stepSim(sl, p, {}, calm, [], dt);
  ok('barre : safran plafonné à sa butée', Math.abs(sl.rudder * 57.3) <= p.rudderMax + 1e-6, 'butée ' + p.rudderMax + '°'); }
{ const m = run(BOATS[2], 0.5, s => { s.lever = 0; }, () => ({ thr: 1 })); ok('manette : course mesurée en 0,5 s', Math.abs(m.lever - 0.52) < 0.01, 'levier ' + m.lever.toFixed(3) + ' après 0,5 s'); }
for (const b of BOATS.filter(b => b.btKgf > 0)) {   // catamarans : pas de propulseur (tests/cat.test.mjs)
  const l = run(b, 10, null, () => ({ bow: -1 })), r = run(b, 10, null, () => ({ bow: 1 })), z = run(b, 10, null, () => ({}));
  ok('propulseur ← ' + b.name, deg(l.h) < -8, 'cap ' + deg(l.h).toFixed(1) + '° en 10 s');
  ok('propulseur → ' + b.name, deg(r.h) > 8 && Math.abs(deg(z.h)) < 0.01, 'cap ' + deg(r.h).toFixed(1) + '° (sans commande ' + deg(z.h).toFixed(3) + '°)');
}
{ const b = BOATS[2], p = makeParams(b, {});
  const f0 = run(b, 1, null, () => ({ bow: 1 })).btF, f5 = run(b, 1, s => { s.u = 5 * KN; }, (t, s) => { s.u = 5 * KN; return { bow: 1 }; }).btF;
  ok('propulseur inefficace à 5 nd', Math.abs(f5) < 0.25 * Math.abs(f0), (f5 / f0 * 100).toFixed(0) + ' % de la poussée à l\'arrêt');
  const h = run(b, 170, null, () => ({ bow: 1 })); ok('coupure thermique', h.btCut, 'après 170 s en continu');
}
// pare-battages : accostage latéral à 0,5 m/s contre un ponton, puis plaqué 20 s par 20 nd de vent de travers
{ const b = BOATS[2], pont = [{ x0: -10, x1: 10, y0: 3, y1: 5, kind: 'ponton' }];   // ponton sur tribord (y > 0)
  const go = fenders => { const p = makeParams(b, {}), s = createState(p, 0, 3 - b.beam / 2 - 0.4, 0); s.v = 0.5;
    if (fenders) s.fenders = fenders;
    let gap = 9, held = 9; const wind = { x: 0, y: 20 * KN };
    for (let t = 0; t < 20; t += dt) { stepSim(s, p, {}, t < 3 ? calm : wind, pont, dt);
      const c = Math.cos(s.h), sn = Math.sin(s.h);
      for (const q of p.circles) { const g = 3 - (s.y + q.x * sn + q.y * c + q.r); gap = Math.min(gap, g); if (t > 15) held = Math.min(held, g); } }
    return { hits: s.hits, gap, held }; };
  const four = [-0.3, -0.1, 0.1, 0.3].map(f => ({ side: 1, x: f * b.loa }));
  const a = go(four), n = go(null), w = go([-0.3, 0.3].map(f => ({ side: -1, x: f * b.loa })));
  ok('pare-battages : pas de choc compté', a.hits === 0, 'chocs ' + a.hits + ' (sans : ' + n.hits + ')');
  ok('sans pare-battages : choc compté', n.hits >= 1, 'chocs ' + n.hits);
  ok('pare-battages : coque jamais au contact', a.gap > 0, 'écart mini ' + (a.gap * 100).toFixed(1) + ' cm');
  ok('pare-battages : plaqué par 20 nd, coque écartée', a.held > 0.08, 'écart ' + (a.held * 100).toFixed(0) + ' cm (épaisseur ' + FENDER * 100 + ' cm)');
  ok('sans pare-battages : coque au contact', n.gap < 0.01, 'écart mini ' + (n.gap * 100).toFixed(0) + ' cm');
  ok('pare-battages du mauvais bord : choc', w.hits >= 1, 'chocs ' + w.hits); }
// configuration des 8 pare-battages (panneau F)
{ const e = evenLayout(), L = 12.4;
  const sides = [-1, 1].map(sd => e.filter(f => f.side === sd).map(f => f.f).sort((a, b) => a - b));
  const gaps = sides[0].slice(1).map((f, i) => f - sides[0][i]);
  ok('8 pare-battages par bateau', FENDER_COUNT === 8 && e.length === 8, e.length + ' positions');
  ok('activation : 4 de chaque bord, répartis', sides[0].length === 4 && sides[1].length === 4 && Math.max(...gaps) - Math.min(...gaps) < 1e-9 && sides[0].join() === sides[1].join(), 'écart ' + (gaps[0] * L).toFixed(2) + ' m');
  ok('rentrés : aucun contact de pare-battage', fenderBodies({ out: false, slots: e }, L).length === 0, '');
  const p8 = presetLayout(1); ok('préréglage 8 tribord', p8.length === 8 && p8.every(f => f.side === 1 && f.f >= F_MIN && f.f <= F_MAX), '');
  const one = e.map((f, i) => ({ ...f, on: i !== 2 })); ok('un pare-battage rentré individuellement', fenderBodies({ out: true, slots: one }, L).length === 7, ''); }
process.exit(fail ? 1 : 0);
