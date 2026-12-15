// Catamaran solaire : résistance, déjaugeage, vitesse max, bilan d'énergie, mode secours, giration.
import { SOLAR_BOAT as P, createSolarState, stepSolar, resistance, solarKW, irradiance, KN } from '../src/physics/solar.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const calm = { elev: 60, cloudK: 1, wind: { x: 0, y: 0 } };
function run(thr, foil, T = 150, env = calm, soc = 23, h = 0) {
  const s = createSolarState(0, 0, h, soc); s.thrCmd = thr; s.thr = thr; s.fd = foil ? 1 : 0;
  for (let t = 0; t < T; t += 1 / 120) stepSolar(s, env, { foil, steer: 0 }, 1 / 120); return s;
}
const kn = s => s.u / KN;
// vitesses
const a = run(1, 1, 200), b = run(1, 0, 200);
ok('20 nœuds atteignables avec les foils (gaz à fond)', kn(a) > 18.5 && kn(a) < 22, kn(a).toFixed(1) + ' nd');
ok('sans foils, 20 nœuds hors de portée (< 16 nd)', kn(b) < 16, kn(b).toFixed(1) + ' nd');
ok('déjaugé à haute vitesse : portance ≥ 70 % du poids', a.phi > 0.7, 'phi=' + a.phi.toFixed(2));
// bosse : on la franchit, à 9 nd la résistance est un pic
const r9 = resistance(9 * KN, 0).total, r5 = resistance(5 * KN, 0).total, r16 = resistance(16 * KN, 0).total;
ok('bosse de résistance vers 9 nd (plus forte qu\'à 5 nd)', r9 > r5 * 2.5, `${r5.toFixed(0)} → ${r9.toFixed(0)} N`);
ok('foils : à 18 nd la résistance est bien inférieure', resistance(18 * KN, 1).total < 0.75 * resistance(18 * KN, 0).total);
ok('foils sortis à basse vitesse : légère pénalité', resistance(4 * KN, 1).total > resistance(4 * KN, 0).total);
// croisière éco ≈ 5 nœuds avec ≈ 1,5 kW
const e = run(0.04, 0, 200); const p5 = e.pElec;
ok('gaz 4 % → vitesse de coque basse et puissance ≈ 1,6 kW', kn(e) > 3.5 && kn(e) < 6.5 && p5 > 1 && p5 < 2.2, `${kn(e).toFixed(1)} nd, ${p5.toFixed(2)} kW`);
// bilan d'énergie
const s = run(0.3, 0, 120); const dBatt = 23 - s.soc, bal = s.E.prop + s.E.hotel - s.E.solar;
ok('conservation : décharge batterie = moteur + bord − solaire', Math.abs(dBatt - bal) < 0.01, `${dBatt.toFixed(3)} vs ${bal.toFixed(3)} kWh`);
const full = run(0, 0, 60, calm, 22.99); ok('batterie pleine : le surplus solaire est perdu (≤ capacité)', full.soc <= 23.0001);
// solaire
ok('1,6 kWp : soleil de midi ≈ 1,0–1,3 kW', solarKW(60) > 0.95 && solarKW(60) < 1.35, solarKW(60).toFixed(2) + ' kW');
ok('gros nuage : 14 % de la production', Math.abs(solarKW(60, 0.14) / solarKW(60) - 0.14) < 1e-9);
ok('soleil bas : moins de production', solarKW(10) < solarKW(60) * 0.35 && irradiance(-3) === 0);
// mode secours
const low = run(1, 1, 60, calm, 1.0); ok('batterie < 10 % : puissance limitée (6 kW)', low.pElec <= 6.01 && low.limp >= 1, low.pElec.toFixed(1) + ' kW');
const dead = run(1, 1, 30, { ...calm, cloudK: 0.14 }, 0.0); ok('batterie vide sous un nuage : quasi à l\'arrêt', kn(dead) < 1.5 && dead.limp === 2, kn(dead).toFixed(1) + ' nd');
// giration
function turn(thr) { const s = createSolarState(0, 0, 0, 20); s.thrCmd = thr; s.thr = thr; for (let t = 0; t < 40; t += 1 / 120) stepSolar(s, calm, { steer: 1, foil: 0 }, 1 / 120); return s; }
const tr = turn(0.05), rad = tr.speed / Math.abs(tr.r);
ok('giration à ≈ 5 nd : rayon de 2 à 6 longueurs', rad > 2 * P.L && rad < 6 * P.L, `${rad.toFixed(0)} m, ${kn(tr).toFixed(1)} nd`);
ok('barre à droite : le cap augmente (virage à tribord)', tr.r > 0);
const sa = run(0, 0, 40, { elev: 60, cloudK: 1, wind: { x: 0, y: 10 * KN } }); ok('vent seul : le bateau dérive sous le vent', sa.y > 0 || sa.x !== 0, `y=${sa.y.toFixed(1)}`);
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
