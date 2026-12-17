// Vagues réglables de 0 à 2 m : hauteur, longueur d'onde, résistance ajoutée, tape d'étrave, effet sur la vitesse.
import { waveSet, waveHeight, shelterAt } from '../src/physics/wave.js';
import { FloatMotion } from '../src/render/float.js';
import { createSlam, stepSlam, waveDragFx } from '../src/physics/seaway.js';
import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const range = ws => { let lo = 1e9, hi = -1e9; for (let t = 0; t < 120; t += 0.37) for (let x = 0; x < 300; x += 3.1) { const h = waveHeight(ws, x, x * 0.3, t); lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo; };

const w0 = waveSet(200, 12, 0), w20 = waveSet(200, 12, 20), w100 = waveSet(200, 12, 100), w200 = waveSet(200, 12, 200);
ok('0 cm : mer plate', range(w0) < 1e-9);
ok('H réglé = 2 × somme des amplitudes', [w20, w100, w200].every((w, i) => Math.abs(w.reduce((a, b) => a + b.amp, 0) * 2 - [0.2, 1, 2][i]) < 1e-9));
const r = [range(w20), range(w100), range(w200)];
ok(`creux-à-crête croissant et ≤ H : ${r.map(x => x.toFixed(2)).join(' / ')} m`, r[0] < r[1] && r[1] < r[2] && r[2] <= 2.0001 && r[2] > 1.0);
ok('longueurs d\'onde allongées avec la hauteur (cambrure réaliste)', 2 * Math.PI / w200[0].k > 2.5 * 2 * Math.PI / w20[0].k && 2 * Math.PI / w200[0].k < 60);
const steep = w => Math.max(...w.map(x => x.amp * x.k));   // pente maximale d'un train (rad)
ok(`pente d'un train ≤ 0,12 à 2 m (${steep(w200).toFixed(3)})`, steep(w200) < 0.12);
ok('sans hauteur donnée : l\'ancien clapot (≈ 20 cm à 12 nd)', Math.abs(waveSet(200, 12).H - 0.2) < 0.05);

// abri du port : 2 m au large, ≤ 0,4 m derrière la digue, rampe continue
const wsh = waveSet(200, 12, 200); wsh.shelter = { y0: 150, y1: 240, k: 0.18 };
const amp = (ws, y0) => { let m = 0; for (let t = 0; t < 120; t += 0.37) for (let x = -50; x < 300; x += 3.1) m = Math.max(m, Math.abs(waveHeight(ws, x, y0, t))); return m; };
ok(`2 m : creux-crête max dans le port ${(2 * amp(wsh, 60)).toFixed(2)} m (≤ 0,45), au large ${(2 * amp(wsh, 400)).toFixed(2)} m`, 2 * amp(wsh, 60) <= 0.45 && 2 * amp(wsh, 400) > 1.5);
ok('abri : continu à la sortie du port', [150, 195, 240].every((y, i, a) => i === 0 || shelterAt(wsh, y) > shelterAt(wsh, a[i - 1])) && Math.abs(shelterAt(wsh, 100) - 0.18) < 1e-9 && shelterAt(wsh, 300) === 1);

// résistance ajoutée : de face > de travers > de l'arrière ; croît avec la hauteur ; nulle à l'arrêt
const p = makeParams(BOATS.find(b => b.id === 'd41'), {});
const sea = H => ({ H, dir: 0 });   // houle qui va vers l'est
const F = (h, u, H) => waveDragFx(sea(H), { h, u }, p);
ok('de face : frein', F(Math.PI, 3, 1) < -50, F(Math.PI, 3, 1).toFixed(0) + ' N');
ok('de l\'arrière : aucun frein', F(0, 3, 1) === 0);
ok('plus forte avec la hauteur (∝ H²)', Math.abs(F(Math.PI, 3, 2) / F(Math.PI, 3, 1) - 4) < 0.01);
ok('nulle à l\'arrêt', F(Math.PI, 0, 1) === 0);
ok('0 cm : aucune résistance', F(Math.PI, 3, 0) === 0);

// tape d'étrave
function slams(H, kn, L = 12.4, B = 4, opt = {}, rib = false) {
  const ws = waveSet(0, 12, H), fm = new FloatMotion(L, B, opt), sl = createSlam(), s = { x: 0, y: 0, h: -Math.PI / 2, u: kn * KN, v: 0 }; let n = 0, mx = 0;
  for (let t = 0, dt = 1 / 60; t < 120; t += dt) { s.y -= s.u * dt; fm.update(dt, ws, t, s.x, s.y, s.h); const e = stepSlam(sl, fm, ws, t, s, L, dt, rib); if (e) { n++; mx = Math.max(mx, e.k); } }
  return { n, mx };
}
const rib = { Th: 1.4, Tr: 2.2, Tp: 1.6, zeta: 0.3 };
ok('mer plate : aucune tape', slams(0, 30).n === 0 && slams(0, 30, 10, 3.4, rib, true).n === 0);
ok('clapot de 20 cm : voilier ne tape pas', slams(20, 8).n === 0);
ok('à l\'arrêt : aucune tape', slams(200, 0).n === 0);
const a = slams(100, 8), b = slams(200, 8), c = slams(100, 15);
ok(`voilier : plus de vagues → plus de tapes (${a.n} → ${b.n})`, a.n > 0 && b.n >= a.n && b.mx >= a.mx);
ok(`voilier : plus vite → plus de tapes (${a.n} → ${c.n})`, c.n > a.n);
const rr = slams(100, 30, 10, 3.4, rib, true);
ok(`semi-rigide à 30 nd, 1 m : tapes fortes (${rr.n}, max ${rr.mx.toFixed(2)})`, rr.n > 30 && rr.mx > 0.6);

// effet sur la vitesse (voilier, même manette, 90 s)
function vFinal(H, h) {
  const bp = makeParams(BOATS.find(b => b.id === 'd41'), {}), s = createState(bp, 0, 0, h); s.lever = 0.5; s.sea = H > 0 ? { H, dir: 0 } : null;
  for (let t = 0; t < 90; t += 1 / 120) stepSim(s, bp, { thr: t < 3 ? 1 : 0 }, { x: 0, y: 0 }, [], 1 / 120, null);
  return s.u / KN;
}
const vc = vFinal(0, Math.PI), vh = vFinal(2, Math.PI), vf = vFinal(2, 0), vf0 = vFinal(0, 0);
ok(`voilier de face dans 2 m : plus lent qu'en mer plate (${vh.toFixed(2)} < ${vc.toFixed(2)} nd)`, vh < vc - 0.15);
ok(`voilier houle dans le dos : vitesse inchangée (${vf.toFixed(2)} = ${vf0.toFixed(2)} nd)`, Math.abs(vf - vf0) < 0.01);
// réglage amplitude + période (mode manœuvre)
const AP = (ampM, periodS) => waveSet(200, 12, undefined, { ampM, periodS });
const lam = w => 2 * Math.PI / w[0].k;
for (const T of [1, 8, 60]) ok(`période ${T} s : λ = gT²/2π et ω = 2π/T`, Math.abs(lam(AP(0.05, T)) / (9.81 * T * T / (2 * Math.PI)) - 1) < 1e-9 && Math.abs(AP(0.05, T)[0].w - 2 * Math.PI / T) < 1e-9);
ok('amplitude 3 m, 12 s : creux de 6 m, non limité', Math.abs(AP(3, 12).H - 6) < 1e-9 && !AP(3, 12).limited);
ok('amplitude 20 m, 15 s : autorisée', Math.abs(AP(20, 15).H - 40) < 1e-9 && !AP(20, 15).limited);
ok('amplitude 20 m, 2 s : limitée au déferlement (H = λ/7)', AP(20, 2).limited && Math.abs(AP(20, 2).H - lam(AP(20, 2)) / 7) < 1e-9);
ok('amplitude 0 : mer plate', range(AP(0, 5)) < 1e-9);
const dragL = l => waveDragFx({ H: 10, dir: 0, lam: l }, { h: Math.PI, u: 3 }, p);
ok('clapot court : résistance inchangée', dragL(11) === F(Math.PI, 3, 10));
ok('longue houle : le bateau la suit, résistance bien plus faible', dragL(350) < 0 && dragL(350) > F(Math.PI, 3, 10) / 20);
console.log(fail ? `\n${fail} échec(s)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
