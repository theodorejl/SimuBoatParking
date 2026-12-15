// Kiteboat SP80 : fenêtre de vol (port de 5-Code), tension, ruptures, adaptateur de repères, vitesse calibrée.
import { createKite, stepKite, windFactor, kitePos, RHO_AIR } from '../src/physics/kite.js';
import { createKiteboat, stepKiteboat, resistance, KN } from '../src/physics/kiteboat.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const hold = (k, az, el, Wa, steps = 5) => { Object.assign(k, { az, el, trim: 1, crashed: 0 }); for (let i = 0; i < steps; i++) stepKite(k, { Wa, down: 0 }, { steer: 0 }, 1 / 120); return k; };
ok('masse volumique de l\'air 1,225 (et non 1025)', RHO_AIR === 1.225);
const c = hold(createKite(25), 0, 25, 10), z = hold(createKite(25), 0, 86, 10), e = hold(createKite(25), 85, 25, 10);
ok('puissance maximale au centre de la fenêtre', c.T > 3 * z.T && c.T > 3 * e.T, `${c.T.toFixed(2)} vs zénith ${z.T.toFixed(2)}, bord ${e.T.toFixed(2)} kN`);
ok('facteur de puissance : 1 au centre, 0 au bord et au zénith', windFactor(0, 0) === 1 && windFactor(90, 0) < 1e-9 && windFactor(0, 90) < 1e-9);
const t1 = hold(createKite(25), 0, 25, 8).T, t2 = hold(createKite(25), 0, 25, 16).T;
ok('tension ∝ vent apparent²', Math.abs(t2 / t1 - 4) < 0.15, `×${(t2 / t1).toFixed(2)}`);
const k50 = hold(createKite(50), 0, 25, 10).T, k25 = hold(createKite(25), 0, 25, 10).T;
ok('tension ∝ surface', Math.abs(k50 / k25 - 2) < 0.1, `×${(k50 / k25).toFixed(2)}`);
const ov = createKite(25); let broke = false; for (let i = 0; i < 360 && !broke; i++) { Object.assign(ov, { az: 0, el: 20, trim: 1 }); stepKite(ov, { Wa: 40, down: 0 }, {}, 1 / 120); broke = ov.events.includes('line_break'); }
ok('surtension > 1 s : les lignes cèdent', broke && ov.crashed > 3);
const wt = createKite(25); wt.el = 1; stepKite(wt, { Wa: 5, down: 0 }, { steer: 0 }, 1 / 120); ok('kite à moins de 1,5° : à l\'eau', wt.events.includes('kite_water'));
const kp = kitePos(Object.assign(createKite(25, 60), { azRel: 90, el: 0 })); ok('repère : azRel 90° = côté tribord (y > 0)', kp[1] > 59 && Math.abs(kp[0]) < 1e-6);
// adaptateur de repères : bateau au cap est, vent du sud (souffle vers le nord, y < 0) → l'air arrive par tribord et file vers bâbord
const s0 = createKiteboat(0, 0, 0, 25); s0.pilot = 'manual'; for (let i = 0; i < 120; i++) stepKiteboat(s0, { x: 0, y: -14 }, { rud: 0 }, 1 / 120);
const down0 = s0.kite.azRel - s0.kite.az;
ok('vent de tribord : le vent apparent souffle vers bâbord (down ≈ −90°)', down0 < -80 && down0 > -100, `down=${down0.toFixed(0)}°`);
ok('…le bateau dérive vers le nord (y < 0), pas vers le sud', s0.y < 0);
// vitesses
function run(tws, twa, area, T = 90, pilot = 'auto', park) {
  const s = createKiteboat(0, 0, 0, area); s.pilot = pilot; const th = (180 + (twa - 90)) * Math.PI / 180, wv = { x: -Math.sin(th) * tws * KN, y: Math.cos(th) * tws * KN };
  if (park) Object.assign(s.kite, park);
  for (let t = 0; t < T; t += 1 / 120) { stepKiteboat(s, wv, { rud: Math.max(-1, Math.min(1, -s.h * 1.5 - s.r * 1.2)) }, 1 / 120); if (park) Object.assign(s.kite, { az: park.az, el: park.el }); } return s;
}
const a = run(28, 120, 25); ok('SP80, kite 25 m², 28 nd de vent, 120° : 40–55 nd (record réel : 48,6 nd sur 500 m)', a.u / KN > 40 && a.u / KN < 55, (a.u / KN).toFixed(1) + ' nd');
const b = run(18, 120, 25), d = run(28, 120, 50);
ok('plus de vent, plus de vitesse', a.u > b.u * 1.3, `${(b.u / KN).toFixed(0)} → ${(a.u / KN).toFixed(0)} nd`);
ok('kite plus grand : plus de vitesse', d.u > a.u, `${(d.u / KN).toFixed(0)} nd (50 m²)`);
const parked = run(28, 120, 25, 90, 'auto', { az: 0, el: 45 });
ok('bien placé dans la fenêtre : plus rapide que stationnaire au centre', a.u > parked.u * 1.3, `${(parked.u / KN).toFixed(0)} nd au centre`);
ok('résistance : bosse vers 4–5 m/s, puis foil : < 5 kN à 45 nd', resistance(4.5).total > 2 * resistance(2).total && resistance(23).total < 5000, `${resistance(4.5).total.toFixed(0)} N / ${resistance(23).total.toFixed(0)} N`);
ok('déjaugé à 20 m/s', resistance(20).lift > 0.99);
ok('tension du kite sous la limite en régime établi', a.kite.T < a.kite.tmax, `${a.kite.T.toFixed(1)}/${a.kite.tmax.toFixed(0)} kN`);
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
