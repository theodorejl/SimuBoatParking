// Catamarans : deux moteurs indépendants (manettes bâbord / tribord), un safran derrière chaque hélice, pas de propulseur.
import { BOATS, CATS, makeParams, KN, catGeom } from '../src/physics/boats.js';
import { createState, stepSim, setLevers, hullHalfBeam } from '../src/physics/sim.js';
const dt = 1 / 120, calm = { x: 0, y: 0 }, deg = r => r * 180 / Math.PI, d41 = BOATS[2];
let fail = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const run = (b, secs, setup, inp = () => ({}), wv = calm, obs = []) => { const p = makeParams(b, {}), s = createState(p, 0, 0, 0); setup && setup(s, p); for (let t = 0; t < secs; t += dt) stepSim(s, p, inp(t, s), wv, obs, dt); return s; };

ok('5 catamarans aux longueurs des monocoques', CATS.length === 5 && CATS.every((c, i) => c.loa === BOATS[i].loa), CATS.map(c => c.loa).join(' / ') + ' m');
for (const b of CATS) {
  // pivot sur place : bâbord en avant, tribord en arrière, barre à tribord
  const pv = run(b, 15, s => { s.eng[0].lever = 0.5; s.eng[1].lever = -0.5; s.wheel = 999; s.rudder = 35 / 57.3; });
  ok('pivot sur place ' + b.name, deg(pv.h) > 90 && Math.hypot(pv.x, pv.y) < 3, 'cap ' + deg(pv.h).toFixed(0) + '° en 15 s, déplacement ' + Math.hypot(pv.x, pv.y).toFixed(1) + ' m');
}
{ const b = CATS[2];
  const P = run(b, 10, s => { s.eng[0].lever = 0.4; }), S = run(b, 10, s => { s.eng[1].lever = 0.4; });
  ok('moteur bâbord seul en avant : étrave vers tribord', deg(P.h) > 5, 'cap ' + deg(P.h).toFixed(1) + '°');
  ok('moteur tribord seul en avant : étrave vers bâbord', deg(S.h) < -5, 'cap ' + deg(S.h).toFixed(1) + '°');
  const Pr = run(b, 10, s => { s.eng[0].lever = -0.4; });
  ok('moteur bâbord seul en arrière : étrave vers bâbord', deg(Pr.h) < -3, 'cap ' + deg(Pr.h).toFixed(1) + '°');
  // manettes indépendantes : thrP ne bouge que la bâbord ; thr bouge les deux ; point mort pour les deux
  const p = makeParams(b, {}), s = createState(p, 0, 0, 0);
  for (let i = 0; i < 60; i++) stepSim(s, p, { thrP: 1 }, calm, [], dt);   // 1,04 /s : 0,5 s = 0,52
  const a1 = s.eng.map(e => e.lever.toFixed(2)).join('/');
  for (let i = 0; i < 60; i++) stepSim(s, p, { thrS: -1 }, calm, [], dt);
  const a2 = s.eng.map(e => e.lever.toFixed(2)).join('/');
  for (let i = 0; i < 30; i++) stepSim(s, p, { thr: 1 }, calm, [], dt);
  const a3 = s.eng.map(e => e.lever.toFixed(2)).join('/');
  stepSim(s, p, { neutral: true }, calm, [], dt);
  ok('manettes indépendantes A/Q (bâbord), E/D (tribord), ↑↓ les deux', a1 === '0.52/0.00' && a2 === '0.52/-0.52' && a3 === '0.78/-0.26' && s.eng.every(e => e.lever === 0), a1 + ' → ' + a2 + ' → ' + a3 + ' → point mort');
  // pas de cran au point mort : la manette passe de l'avant à l'arrière sans s'arrêter
  const q = createState(p, 0, 0, 0); q.eng[1].lever = 0.1; for (let t = 0; t < 1; t += dt) stepSim(q, p, { thrS: -1 }, calm, [], dt);
  ok('pas de cran au point mort : la manette passe en arrière', q.eng[1].lever < -0.3, 'manette tribord ' + q.eng[1].lever.toFixed(2));
  // pas de propulseur d'étrave
  const bt = run(b, 10, null, () => ({ bow: 1 }));
  ok('pas de propulseur d\'étrave', bt.btF === 0 && Math.abs(deg(bt.h)) < 0.01, 'cap ' + deg(bt.h).toFixed(3) + '°');
  // fardage : dérive plus qu'un monocoque de même longueur
  const wv = { x: 0, y: 20 * KN }, a = run(b, 20, null, () => ({}), wv), m = run(d41, 20, null, () => ({}), wv);
  ok('dérive au vent > Dufour 41', Math.hypot(a.x, a.y) > 1.2 * Math.hypot(m.x, m.y), Math.hypot(a.x, a.y).toFixed(1) + ' m vs ' + Math.hypot(m.x, m.y).toFixed(1) + ' m');
  // pare-battages contre le bord extérieur des coques
  const pc = makeParams(b, {}); ok('bord extérieur = demi-largeur', Math.abs(hullHalfBeam(pc, 0) - b.beam / 2) < 0.05, hullHalfBeam(pc, 0).toFixed(2) + ' m (largeur ' + b.beam + ' m)');
}
// emprise : un catway de 0,5 m ne traverse ni une coque (coin d'étrave) ni la nacelle ; entre les étraves (sous le trampoline),
// il peut entrer jusqu'à la poutre avant. Mesure : enfoncement maximal du catway dans un cercle de contact.
for (const [what, yc] of [['étrave tribord', catGeom(CATS[2]).d], ['entre les coques', 0]]) {
  const b = CATS[2], L = b.loa, o = { x0: L / 2 + 2, x1: L / 2 + 8, y0: yc - 0.25, y1: yc + 0.25, kind: 'catway' };
  const p = makeParams(b, {}), s = createState(p, 0, 0, 0); s.u = 1.5; setLevers(s, 0.6); let pen = 0;
  for (let t = 0; t < 8; t += dt) {
    stepSim(s, p, {}, calm, [o], dt);
    const c = Math.cos(s.h), sn = Math.sin(s.h);
    for (const q of p.circles) { const px = s.x + q.x * c - q.y * sn, py = s.y + q.x * sn + q.y * c, dx = Math.max(o.x0 - px, 0, px - o.x1), dy = Math.max(o.y0 - py, 0, py - o.y1); pen = Math.max(pen, q.r - Math.hypot(dx, dy)); }
  }
  ok('catway ' + what + ' : ne traverse pas', pen < 0.35 && s.hits >= 1,   // contact souple : ~20 cm d'écrasement à 3 nd, comme un monocoque
     'enfoncement max ' + (pen * 100).toFixed(0) + ' cm, chocs ' + s.hits);
}
process.exit(fail ? 1 : 0);
