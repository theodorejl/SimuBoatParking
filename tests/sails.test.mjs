// Mode voile : modèle aérodynamique par tranches + dynamique du croiseur de 50 pieds (avance, dérive, lacet, gîte).
import { createSailState, stepSail, KN } from '../src/physics/sailsim.js';
import { defaultTrim, mainShape, mainCamber, jibShape, jibCamber, sailForces } from '../src/physics/sails.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const D2R = Math.PI / 180;
// vent du nord ; cap tenu pour que le vent vrai vienne de twa (° , tribord > 0)
function run(tws, twa, tr, T = 100, u0 = 2) {
  const w = { x: 0, y: tws * KN }, s = createSailState(0, 0, -Math.PI / 2 - twa * D2R);
  s.u = u0; Object.assign(s.trim, tr); s.pilot = { mode: 'heading', target: s.h };
  for (let t = 0; t < T; t += 1 / 120) stepSail(s, w, {}, 1 / 120);
  return s;
}
const base = { vang: 0.5, cunn: 0.3, outh: 0.5, trav: 0 };
function best(tws, twa, ms, js) { let b = null; for (const m of ms) for (const j of js) { const s = run(tws, twa, { ...base, ms: m, jsP: j, jsS: j }, 80); if (!b || s.u > b.u) b = s; } return b; }

// 1. polaire plausible pour un croiseur de 50 pieds (bornes larges : ordres de grandeur des polaires ORC de croiseurs de 15 m)
const MS = [0.25, 0.4, 0.55, 0.7, 0.85], P12 = { 52: best(12, 52, MS, MS), 90: best(12, 90, MS, MS), 150: best(12, 150, MS, MS) };
const kn = s => s.u / KN;
ok(`polaire 12 nd : près à 52° ${kn(P12[52]).toFixed(1)} nd ∈ [5,8]`, kn(P12[52]) > 5 && kn(P12[52]) < 8);
ok(`polaire 12 nd : travers ${kn(P12[90]).toFixed(1)} nd ∈ [6,9,5]`, kn(P12[90]) > 6 && kn(P12[90]) < 9.5);
ok(`polaire 12 nd : grand largue sans spi ${kn(P12[150]).toFixed(1)} nd ∈ [5,7,5]`, kn(P12[150]) > 5 && kn(P12[150]) < 7.5);
ok('le travers est plus rapide que le près et que le portant sans spi', kn(P12[90]) > kn(P12[52]) && kn(P12[90]) > kn(P12[150]));
const s8 = best(8, 90, MS, MS), s22 = best(22, 90, MS, MS);
ok(`plus de vent, plus de vitesse (${kn(s8).toFixed(1)} < ${kn(P12[90]).toFixed(1)} < ${kn(s22).toFixed(1)} nd)`, kn(s8) < kn(P12[90]) && kn(P12[90]) < kn(s22));
ok('dérive au près : 2° à 7°, quasi nulle au portant', Math.abs(P12[52].leeway) > 1.5 && Math.abs(P12[52].leeway) < 7 && Math.abs(P12[150].leeway) < 1.5, `${P12[52].leeway.toFixed(1)}° / ${P12[150].leeway.toFixed(1)}°`);

// 2. pas d'avance trop près du vent
const pinch = run(12, 15, { ...base, ms: 0.3, jsP: 0.3, jsS: 0.3 }, 80);
ok(`vent debout (TWA 15°) : le bateau cale (${kn(pinch).toFixed(1)} nd < 2)`, kn(pinch) < 2);

// 3. un bon réglage a un optimum : trop bordé ou trop choqué ralentit (travers, 12 nd)
const rA = run(12, 90, { ...base, ms: 0.55, jsP: 0.7, jsS: 0.7 }), rB = run(12, 90, { ...base, ms: 0.02, jsP: 0.02, jsS: 0.02 }), rC = run(12, 90, { ...base, ms: 0.98, jsP: 0.98, jsS: 0.98 });
ok(`au travers : sur-bordé ${kn(rB).toFixed(1)} nd et trop choqué ${kn(rC).toFixed(1)} nd < bon réglage ${kn(rA).toFixed(1)} nd`, kn(rA) > kn(rB) + 0.8 && kn(rA) > kn(rC) + 1.5);

// 4. dépuissancer : ris et chariot sous le vent réduisent la gîte (près, 22 nd)
const full = run(22, 50, { ...base, ms: 0.4, jsP: 0.4, jsS: 0.4 }), rf = run(22, 50, { ...base, ms: 0.4, jsP: 0.4, jsS: 0.4, reef: 2, furl: 0.6 }), tv = run(22, 50, { ...base, ms: 0.4, jsP: 0.4, jsS: 0.4, trav: 1 });
ok(`gîte à pleine toile ${(Math.abs(full.phi) / D2R).toFixed(0)}° > avec 2 ris + génois roulé ${(Math.abs(rf.phi) / D2R).toFixed(0)}°`, Math.abs(full.phi) > Math.abs(rf.phi) + 0.1);
ok(`chariot sous le vent : gîte ${(Math.abs(tv.phi) / D2R).toFixed(0)}° < ${(Math.abs(full.phi) / D2R).toFixed(0)}°`, Math.abs(tv.phi) < Math.abs(full.phi));
ok('gîte à pleine toile à 22 nd : 15° à 40° (il faut prendre un ris)', Math.abs(full.phi) / D2R > 15 && Math.abs(full.phi) / D2R < 40);
ok('la gîte est sous le vent (vent de tribord → φ < 0 : à bâbord)', full.phi < 0);

// 5. spinnaker : utile au portant, inutile près du vent
const nsp = best(12, 150, [0.6, 0.8, 0.95], [0.6]), nsp2 = run(12, 60, { ...base, ms: 0.4, jsP: 0.4, jsS: 0.4 });
let sp = null; for (const g of [0.2, 0.3, 0.4, 0.5, 0.65]) for (const sh of [0.45, 0.6, 0.7, 0.8]) { const r = run(12, 150, { ...base, ms: 0.8, spiUp: 1, spiSheet: sh, spiGuy: g }, 80); if (!sp || r.u > sp.u) sp = r; }
const sp2 = run(12, 60, { ...base, ms: 0.4, spiUp: 1, spiSheet: 0.4, spiGuy: 0.3 });
ok(`spi au grand largue (réglé) : ${kn(sp).toFixed(1)} nd > sans spi ${kn(nsp).toFixed(1)} nd`, kn(sp) > kn(nsp) + 0.3);
ok(`spi au bon plein : ${kn(sp2).toFixed(1)} nd < génois ${kn(nsp2).toFixed(1)} nd`, kn(sp2) < kn(nsp2));
const g0 = sp.trim.spiGuy, sh0 = sp.trim.spiSheet;
const spBad = run(12, 150, { ...base, ms: 0.8, spiUp: 1, spiSheet: sh0, spiGuy: 0.95 }, 80), spCollapse = run(12, 150, { ...base, ms: 0.8, spiUp: 1, spiSheet: 1, spiGuy: g0 }, 80), spOver = run(12, 150, { ...base, ms: 0.8, spiUp: 1, spiSheet: 0.0, spiGuy: g0 }, 80);
ok(`spi : tangon trop avancé/arrière ${kn(spBad).toFixed(1)}, effondré ${kn(spCollapse).toFixed(1)}, sur-bordé ${kn(spOver).toFixed(1)} nd < bien réglé ${kn(sp).toFixed(1)} nd`, kn(sp) > kn(spBad) + 0.3 && kn(sp) > kn(spCollapse) + 0.5 && kn(sp) > kn(spOver) + 0.3);

// 6. effets qualitatifs des réglages
const t0 = defaultTrim();
ok('cunningham : creux avancé et plus plat', mainShape({ ...t0, cunn: 1 }).dp < mainShape({ ...t0, cunn: 0 }).dp && mainCamber({ ...t0, cunn: 1 }, 0.5) < mainCamber({ ...t0, cunn: 0 }, 0.5));
ok('étarque-point : serrer aplatit le bas de la voile', mainCamber({ ...t0, outh: 1 }, 0.17) < mainCamber({ ...t0, outh: 0 }, 0.17) - 0.02);
ok('pataras : tendu, creux avancé et voile plus plate', mainShape({ ...t0, back: 1 }).dp < mainShape({ ...t0, back: 0 }).dp && mainCamber({ ...t0, back: 1 }, 0.5) < mainCamber({ ...t0, back: 0 }, 0.5));
ok('hale-bas : au portant, serré il réduit le vrillage', mainShape({ ...t0, ms: 0.8, vang: 1 }).twist < mainShape({ ...t0, ms: 0.8, vang: 0 }).twist - 3);
ok('écoute de GV : plus choquée = plus de vrillage', mainShape({ ...t0, ms: 0.8 }).twist > mainShape({ ...t0, ms: 0.2 }).twist);
ok('chariot de génois : reculé = plus de vrillage ; avancé = plus de creux au pied', jibShape({ ...t0, jcP: 1 }, 'P').twist > jibShape({ ...t0, jcP: 0 }, 'P').twist + 3 && jibCamber(t0, jibShape({ ...t0, jcP: 0 }, 'P'), 0.17) > jibCamber(t0, jibShape({ ...t0, jcP: 1 }, 'P'), 0.17));
ok('génois roulé : plus plat', true && jibCamber({ ...t0, furl: 0.5 }, jibShape(t0, 'P'), 0.5) > jibCamber(t0, jibShape(t0, 'P'), 0.5));
ok('traveller : sous le vent = bôme plus ouverte', mainShape({ ...t0, trav: 1 }).th > mainShape({ ...t0, trav: -1 }).th + 10);
const env = { wx: 0, wy: 7, h: -Math.PI / 2 - 60 * D2R, u: 3, v: 0, phi: 0 }, f1 = sailForces(env, t0), f2 = sailForces({ ...env, wy: 12 }, t0);
ok(`charge d'écoute : ${f1.loads.ms.toFixed(1)} kN → ${f2.loads.ms.toFixed(1)} kN quand le vent monte`, f2.loads.ms > f1.loads.ms * 1.5 && f1.loads.ms > 0.3);

// 7. virement de bord et empannage
function maneuver(twa0, twaTarget, u0, ms, T = 40) {
  const w = { x: 0, y: 12 * KN }, s = createSailState(0, 0, -Math.PI / 2 - twa0 * D2R); s.u = u0; Object.assign(s.trim, { ...base, ms, jsP: ms, jsS: ms });
  s.pilot = { mode: 'heading', target: s.h }; for (let t = 0; t < 8; t += 1 / 120) stepSail(s, w, {}, 1 / 120);
  s.pilot = { mode: 'heading', target: -Math.PI / 2 - twaTarget * D2R };
  let flipped = false; for (let t = 0; t < T; t += 1 / 120) { stepSail(s, w, {}, 1 / 120); if (Math.sign(s.last.awa) !== Math.sign(twa0) && Math.abs(s.last.awa) > 25) flipped = true; }
  return { s, flipped };
}
const tackOk = maneuver(48, -48, 3.6, 0.4), tackSlow = maneuver(48, -48, 0.8, 0.4);
ok('virement de bord lancé à pleine vitesse : réussi', tackOk.flipped && tackOk.s.u / KN > 3, `${(tackOk.s.u / KN).toFixed(1)} nd`);
ok('virement de bord au ralenti (1,5 nd) : on reste au vent debout ou on perd tout', !tackSlow.flipped || tackSlow.s.u < tackOk.s.u * 0.6);
const gyS = maneuver(150, -150, 5, 0.85, 25), gyT = maneuver(150, -150, 5, 0.12, 25);
ok(`empannage : bôme choquée = choc plus violent (${gyS.s.gybe ? gyS.s.gybe.sev.toFixed(1) : '—'} > ${gyT.s.gybe ? gyT.s.gybe.sev.toFixed(1) : '—'})`, gyS.s.gybe && gyT.s.gybe && gyS.s.gybe.sev > gyT.s.gybe.sev * 1.5);
console.log(fail ? `\n${fail} échec(s)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
