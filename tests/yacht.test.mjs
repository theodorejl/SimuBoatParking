// Yacht de 30 m : vitesse, ralentis, deux moteurs, propulseur hydraulique, place au ponton visiteur, marina inchangée.
import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim, setLevers } from '../src/physics/sim.js';
import { buildLayout, parkingStatus } from '../src/world/layout.js';
const dt = 1 / 120, calm = { x: 0, y: 0 }, deg = r => r * 180 / Math.PI;
let fail = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const y = BOATS.find(b => b.id === 'y30'), p = makeParams(y, {});
const run = (secs, setup, inp = () => ({})) => { const s = createState(p, 0, 0, 0); setup && setup(s); for (let t = 0; t < secs; t += dt) stepSim(s, p, inp(t, s), calm, [], dt); return s; };

ok('dimensions d\'un 30 m réel', y.loa === 30 && y.beam === 7 && y.disp === 105000 && y.hp === 1920 && y.btKgf === 310, `${y.loa} × ${y.beam} m, ${y.disp / 1000} t, 2 × ${y.hp} ch, propulseur ${y.btKgf} kgf`);
{ let t20 = 0; const s = run(150, s => setLevers(s, 1), (t, s) => { if (!t20 && s.u > 20 * KN) t20 = t; return {}; });
  ok('plein gaz : 29 nd (± 1)', Math.abs(s.u / KN - 29) < 1, (s.u / KN).toFixed(1) + ' nd');
  ok('passe la bosse : 0 → 20 nd en moins de 30 s', t20 > 0 && t20 < 30, t20.toFixed(1) + ' s'); }
// la poussée dépasse la résistance à toute vitesse sous 29 nd (sinon le yacht resterait coincé derrière la bosse)
{ let worst = Infinity, at = 0; for (let u = 0.2; u < 29 * KN * 0.97; u += 0.1) { const T = 2 * p.T0 * (1 - u / p.vpitch), R = p.resist(u) + 0.5 * 1.225 * 0.8 * p.Afront * u * u; if (T - R < worst) { worst = T - R; at = u; } }
  ok('poussée > résistance jusqu\'à 29 nd', worst > 0, 'marge mini ' + (worst / 1000).toFixed(1) + ' kN à ' + (at / KN).toFixed(1) + ' nd'); }
{ const a = run(120, s => setLevers(s, 0.06)), b = run(120, s => { s.eng[1].lever = 0.06; });
  ok('ralenti embrayé, 2 moteurs : 5–8 nd', a.u / KN > 5 && a.u / KN < 8, (a.u / KN).toFixed(2) + ' nd');
  ok('ralenti sur un moteur : plus lent, et le yacht tourne', b.u < a.u && deg(b.h) < -10, (b.u / KN).toFixed(2) + ' nd, cap ' + deg(b.h).toFixed(0) + '°'); }
{ const s = run(30, s => { s.eng[0].lever = 0.3; s.eng[1].lever = -0.4; });
  ok('pivot : bâbord avant, tribord arrière -> étrave vers tribord', deg(s.h) > 20, 'cap ' + deg(s.h).toFixed(0) + '° en 30 s, dérive ' + Math.hypot(s.x, s.y).toFixed(1) + ' m'); }
{ const l = run(20, null, () => ({ bow: -1 })), r = run(20, null, () => ({ bow: 1 })), h = run(400, null, () => ({ bow: 1 }));
  ok('propulseur W / X', deg(l.h) < -5 && deg(r.h) > 5, deg(l.h).toFixed(1) + '° / ' + deg(r.h).toFixed(1) + '° en 20 s');
  ok('propulseur hydraulique : pas de coupure thermique', !h.btCut, '400 s en continu'); }
// port : marina dimensionnée sur un 50 pieds, place de 34 m le long du ponton visiteur (14–64 m)
{ const L = buildLayout(5, y), L50 = buildLayout(5, BOATS.find(b => b.id === 'c50')), t = L.quayTarget;
  ok('marina dimensionnée sur un 50 pieds', JSON.stringify(L.fairways.map(f => f.fw)) === JSON.stringify(L50.fairways.map(f => f.fw)), L.fairways.map(f => f.fw.toFixed(1)).join(' / ') + ' m');
  ok('place au ponton visiteur assez longue', t.x - y.loa / 2 - t.dxMax >= L.visitor.x0 - 3 && t.x + y.loa / 2 + t.dxMax <= L.visitor.x1 + 3, 'x ' + (t.x - y.loa / 2) + '–' + (t.x + y.loa / 2) + ' m (± ' + t.dxMax + '), ponton ' + L.visitor.x0 + '–' + L.visitor.x1);
  const s = createState(p, t.x, L.visitor.y0 - y.beam / 2 - 0.3, 0), st0 = parkingStatus(s, p, t);
  for (let k = 0; k < 600; k++) stepSim(s, p, {}, calm, L.obstacles, dt);
  const st = parkingStatus(s, p, t);
  ok('amarré le long du ponton visiteur, sans contact', st0.inside && st.inside && s.hits === 0, `écart ${(st.off * 100).toFixed(0)} cm, angle ${st.angDeg.toFixed(1)}°`);
  const far = createState(p, t.x + 15, L.visitor.y0 - y.beam / 2 - 0.3, 0);
  ok('trop décalé sur le ponton : pas amarré', !parkingStatus(far, p, t).inside, '15 m'); }
process.exit(fail ? 1 : 0);
