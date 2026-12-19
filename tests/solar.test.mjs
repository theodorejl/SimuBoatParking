// Catamaran solaire à moteurs (sans foils) : bosse, déjaugeage et hystérésis, vitesse max, trim, coût d'un mille,
// bilan d'énergie, mode secours de la batterie, giration, cohérence avec la page de jeu.
import { readFileSync } from 'fs';
import { SOLAR_BOAT as P, createSolarState, stepSolar, resistance, resistanceRaw, planing, bestTrim, powerFor, speedFor, thrustFor, shaftFor, leverFor, leverPower, solarKW, irradiance, KN, wrap } from '../src/physics/solar.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const calm = { elev: 60, cloudK: 1, wind: { x: 0, y: 0 } };
function run(thr, T = 150, env = calm, soc = 23, opt = {}) {
  const s = createSolarState(0, 0, 0, soc); s.thrCmd = thr; s.thr = thr; if (opt.u) s.u = opt.u; if (opt.trim != null) { s.trim = s.trimCmd = opt.trim; }
  for (let t = 0; t < T; t += 1 / 120) stepSolar(s, env, { steer: opt.steer || 0 }, 1 / 120); return s;
}
const kn = s => s.u / KN, W = P.m * 9.81;

// 1. Pas de foils : le modèle n'en a plus trace
ok('pas de foils dans la physique', !('fd' in createSolarState(0, 0, 0)) && !('foilSCL' in P));

// 2. Vitesse maximale ≈ 20 nd à 50 kW ; à 40 kW on n'y arrive pas (justifie les 2 × 25 kW)
const full = run(1, 120);
ok('plein gaz en eau calme : 20 à 21,5 nd', kn(full) > 20 && kn(full) < 21.5, kn(full).toFixed(1) + ' nd');
ok('avec 40 kW seulement : < 19 nd', speedFor(40, 0, 25 * KN) / KN < 19, (speedFor(40, 0, 25 * KN) / KN).toFixed(1) + ' nd');

// 3. Bosse : pic de résistance vers 10 nd (12–16 % du poids), puis la résistance baisse en déjaugeant
const rw = k => resistance(k * KN, 0).total / W;
const peak = [8, 9, 10, 11, 12].reduce((a, k) => rw(k) > rw(a) ? k : a, 8);
ok('pic de résistance entre 9 et 11 nd', peak >= 9 && peak <= 11, `${peak} nd`);
ok('bosse : 12 à 16 % du poids', rw(peak) > 0.12 && rw(peak) < 0.16, (rw(peak) * 100).toFixed(1) + ' %');
ok('déjaugé à 14 nd : résistance plus faible que sur la bosse', rw(14) < 0.85 * rw(peak), `${(rw(14) * 100).toFixed(1)} % contre ${(rw(peak) * 100).toFixed(1)} %`);
ok('assiette cabrée sur la bosse (5 à 7°), 2,5 à 4,5° déjaugé', resistance(10 * KN).tau > 5 && resistance(10 * KN).tau < 7 && resistance(19 * KN).tau > 2.5 && resistance(19 * KN).tau < 4.5,
  `${resistance(10 * KN).tau.toFixed(1)}° → ${resistance(19 * KN).tau.toFixed(1)}°`);
ok('régime : archimédien à 5 nd, planant à 17 nd', resistance(5 * KN).wP === 0 && resistance(17 * KN).wP > 0.99);

// 4. Savitsky à 20 nd : longueur mouillée plus courte que la flottaison, frottement et pression du même ordre
const sv = planing(20 * KN, 0);
ok('Savitsky 20 nd : longueur mouillée < flottaison', sv.lam * P.b < P.Lwl, `${(sv.lam * P.b).toFixed(1)} m / ${P.Lwl} m`);
ok('Savitsky 20 nd : frottement et pression comparables', sv.fric / sv.press > 0.6 && sv.fric / sv.press < 2, `${sv.fric.toFixed(0)} / ${sv.press.toFixed(0)} N`);

// 5. Déjauger : il faut ≈ 55–62 % de la puissance ; ensuite on tient le plan avec moins (hystérésis)
const up = f => speedFor(f * P.pMax, 0, 0) / KN, down = f => speedFor(f * P.pMax, 0, 22 * KN) / KN;
let fUp = 1; for (let f = 0.4; f <= 1; f += 0.01) if (up(f) > 13) { fUp = f; break; }
ok('seuil pour franchir la bosse : 52 à 62 % de la puissance', fUp > 0.52 && fUp < 0.62, Math.round(fUp * 100) + ' %');
ok('manette : régime → puissance au cube ; la bosse se passe vers 80–88 % de manette, 5 nd vers 30–45 %', Math.abs(leverPower(0.5) - P.pMax / 8) < 1e-9 && leverFor(fUp * P.pMax) > 0.8 && leverFor(fUp * P.pMax) < 0.88 && leverFor(powerFor(5 * KN)) > 0.3 && leverFor(powerFor(5 * KN)) < 0.45,
  `bosse ${Math.round(leverFor(fUp * P.pMax) * 100)} %, 5 nd ${Math.round(leverFor(powerFor(5 * KN)) * 100)} %`);
const fHold = fUp - 0.03;
ok('hystérésis : juste sous le seuil, on reste déjaugé si on l\'était', up(fHold) < 11 && down(fHold) > 13, `${up(fHold).toFixed(1)} nd en partant de 0, ${down(fHold).toFixed(1)} nd en partant déjaugé`);

// 6. Trim : rentrer aide sur la bosse ; trop rentré à pleine vitesse coûte ; meilleur trim près du neutre déjaugé
ok('trim rentré (−4°) : −8 % de puissance ou plus sur la bosse', powerFor(10 * KN, -4) < 0.92 * powerFor(10 * KN, 0), `${powerFor(10 * KN, 0).toFixed(1)} → ${powerFor(10 * KN, -4).toFixed(1)} kW`);
ok('trim très rentré à 20 nd : plus cher que neutre', powerFor(20 * KN, -4) > powerFor(20 * KN, 0));
const b18 = bestTrim(18 * KN), b10 = bestTrim(10 * KN);
ok('meilleur trim : rentré sur la bosse, entre −2,5° et +1° déjaugé', b10.best <= -3 && b18.best >= -2.5 && b18.best <= 1, `${b10.best}° à 10 nd, ${b18.best}° à 18 nd`);

// 7. Coût d'un mille (eau calme, sans soleil) : bon marché au soleil lent, pire sur la bosse, déjaugé entre les deux
const whnm = k => (powerFor(k * KN, 0) + P.hotel) * 1000 / k;
ok('4 nd : moins de 400 Wh par mille', whnm(4) < 400, whnm(4).toFixed(0) + ' Wh/mille');
ok('la bosse (10 nd) coûte plus par mille que le déjaugé (15 nd)', whnm(10) > 1.3 * whnm(15), `${whnm(10).toFixed(0)} contre ${whnm(15).toFixed(0)}`);
ok('déjaugé : 4 à 8 fois plus cher par mille qu\'à 4 nd', whnm(15) / whnm(4) > 4 && whnm(15) / whnm(4) < 8, (whnm(15) / whnm(4)).toFixed(1) + ' ×');
ok('à 3–4 nd les moteurs prennent ≈ le soleil de midi (0,6 à 1,3 kW)', powerFor(3.5 * KN) > 0.6 && powerFor(3.5 * KN) < 1.3, powerFor(3.5 * KN).toFixed(2) + ' kW');

// 8. Hélices et chaîne électrique
const Tb = thrustFor(shaftFor(P.pMax * 0.78) * 1000, 0);
ok('poussée à point fixe : 4 à 6 kN', Tb > 4000 && Tb < 6000, Tb.toFixed(0) + ' N');
ok('à l\'arrêt, gaz à zéro : aucun courant moteur', run(0, 5).pElec === 0);

// 9. Bilan d'énergie
const s = run(0.3, 120); const dBatt = 23 - s.soc, bal = s.E.prop + s.E.hotel - s.E.solar;
ok('conservation : décharge batterie = moteur + bord − solaire', Math.abs(dBatt - bal) < 0.01, `${dBatt.toFixed(3)} vs ${bal.toFixed(3)} kWh`);
const fullB = run(0, 60, calm, 22.99); ok('batterie pleine : le surplus solaire est perdu (≤ capacité)', fullB.soc <= 23.0001 && fullB.E.spilled > 0);
ok('1,6 kWp : soleil de midi ≈ 1,0–1,3 kW', solarKW(60) > 0.95 && solarKW(60) < 1.35, solarKW(60).toFixed(2) + ' kW');
ok('gros nuage : 14 % de la production', Math.abs(solarKW(60, 0.14) / solarKW(60) - 0.14) < 1e-9);
ok('soleil bas : moins de production', solarKW(10) < solarKW(60) * 0.35 && irradiance(-3) === 0);
const low = run(1, 60, calm, 1.0); ok('batterie < 10 % : moteurs bridés à 8 kW, plus de déjaugeage', low.pElec <= 8.01 && low.limp >= 1 && kn(low) < 9, `${low.pElec.toFixed(1)} kW, ${kn(low).toFixed(1)} nd`);
const dead = run(1, 30, { ...calm, cloudK: 0.14 }, 0.0); ok('batterie vide sous un nuage : quasi à l\'arrêt', kn(dead) < 2 && dead.limp === 2, kn(dead).toFixed(1) + ' nd');

// 10. Dynamique : déjauger en moins de 12 s plein gaz, giration, sens de la barre
const acc = createSolarState(0, 0, 0, 20); acc.thrCmd = 1; let tPlane = null;
for (let t = 0; t < 30; t += 1 / 120) { stepSolar(acc, calm, { steer: 0 }, 1 / 120); if (tPlane == null && acc.wP > 0.85) tPlane = acc.t; }
ok('plein gaz depuis l\'arrêt : déjaugé en 4 à 12 s', tPlane > 4 && tPlane < 12, tPlane?.toFixed(1) + ' s');
ok('l\'assiette suit : cabrée puis à plat', acc.tau < 4.5 && acc.rise > 0.1, `assiette ${acc.tau.toFixed(1)}°, coque levée de ${(acc.rise * 100).toFixed(0)} cm`);
const tr = run(0.38, 40, calm, 20, { steer: 1 }), rad = tr.speed / Math.abs(tr.r);
ok('giration lente (≈ 5 nd) : rayon de 2 à 5 longueurs', rad > 2 * P.L && rad < 5 * P.L, `${rad.toFixed(0)} m à ${kn(tr).toFixed(1)} nd`);
ok('barre à droite : le cap augmente (virage à tribord)', tr.r > 0);
const tf = run(1, 30, calm, 20, { steer: 1, u: 20 * KN }), radF = tf.speed / Math.abs(tf.r);
ok('giration déjaugée : rayon de 1 à 4 longueurs (la barre doit mordre)', radF > 1 * P.L && radF < 4 * P.L, `${radF.toFixed(0)} m à ${kn(tf).toFixed(1)} nd`);
const noThr = run(0, 20, calm, 20, { steer: 1, u: 1.5 * KN }); ok('sans gaz, à 1,5 nd, la barre agit à peine', Math.abs(noThr.r) < 0.02, (noThr.r * 57.3).toFixed(2) + ' °/s');
const sa = run(0, 40, { elev: 60, cloudK: 1, wind: { x: 0, y: 10 * KN } }); ok('vent seul : le bateau dérive sous le vent', sa.y > 1, `y=${sa.y.toFixed(1)} m`);

// 11. Table interpolée fidèle au calcul direct
let maxErr = 0; for (let k = 0.5; k < 30; k += 0.37) for (const t of [-3.3, 0, 2.6]) { const a = resistance(k * KN, t).total, b = resistanceRaw(k * KN, t).total; maxErr = Math.max(maxErr, Math.abs(a - b) / Math.max(50, b)); }
ok('table de résistance : écart < 2 % au calcul direct', maxErr < 0.02, (maxErr * 100).toFixed(2) + ' %');

// 12. Page de jeu : commandes et textes cohérents avec la physique
const main = readFileSync(new URL('../src/special/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../seazen.html', import.meta.url), 'utf8');
ok('page : foils seulement en option du menu (pas de touche F ni de bouton en jeu), désactivés par défaut', !/foilOn|toggleFoil|\.fd\b|'f'/.test(main) && !/foilBtn/.test(html) && /foils: false/.test(main) && /id="foilOpt"/.test(html));
ok('page : trim sur E / D, gaz ↑ ↓, barre ← →', /keys\.has\('e'\)/.test(main) && /keys\.has\('d'\)/.test(main) && /arrowup/.test(main) && /arrowright/.test(main));
ok('page : contrôle d\'occultation exposé (__proj)', /window\.__proj\s*=/.test(main));
ok('page : hors-bord de 50 kW annoncé comme hypothèse, écart avec la brochure dit', /50 kW/.test(html) && /hypothèse/.test(html) && /6 kW et 7 nœuds/.test(html) && P.pMax === 50);
const model = readFileSync(new URL('../src/render/solarCat.js', import.meta.url), 'utf8');
ok('dessin : un seul hors-bord, au centre du tableau', (model.match(/motors\.push\(/g) || []).length === 1 && /steer\.position\.set\([^)]*, 0\)/.test(model) && /le hors-bord central pivote/.test(main));
// ---- choix du moteur : 4, 20, 50 (base) et 1 100 kW (= 1 500 ch du semi-rigide) ----
{
  const keep = P.pMax, v = {};
  for (const k of [4, 20, 50, 1100]) { P.pMax = k; v[k] = kn(run(1, k > 100 ? 30 : 90)); }  // 1 100 kW : batterie vide en ≈ 70 s, on mesure avant
  P.pMax = 1100; const big = run(1, 40, calm, 23, { steer: 1 }); P.pMax = keep;
  ok('moteurs : 4 kW ≈ 5 nd, 20 kW ≈ 8 nd (vitesse de coque), 50 kW déjauge ≈ 20 nd', v[4] > 4.5 && v[4] < 6 && v[20] > 7 && v[20] < 9 && v[50] > 19 && v[50] < 22, JSON.stringify(v));
  ok('moteurs : 1 100 kW (1 500 ch) beaucoup plus vite que 50 kW, nombres finis même braqué à fond', v[1100] > 60 && Number.isFinite(big.x) && Number.isFinite(big.h) && Math.abs(big.r) < 1.2, `${v[1100].toFixed(1)} nd, r ${big.r.toFixed(2)}`);
  ok('moteurs : le menu propose 4, 20, 50 et 1 100 kW, un classement par moteur', /v: 4,/.test(main) && /v: 20,/.test(main) && /v: 50,/.test(main) && /v: 1100,/.test(main) && /seazen\.race\.v2\.\$\{cfg\.motor\}kw/.test(main) && /id="motors"/.test(html));
  const MODEL = readFileSync(new URL('../src/render/solarCat.js', import.meta.url), 'utf8');
  ok('dessin : plus de mât de feu ni de banc derrière le poste, dossier plat, volant et manette animés', !/mât de feu blanc/.test(MODEL) && !/-2\.05/.test(MODEL) && /const back = add\(tilt, rbox/.test(MODEL) && /spin\.rotation\.z/.test(MODEL) && /lever\.rotation\.z/.test(MODEL) && /m\.steer\.rotation\.y = rud;/.test(MODEL));
}
// ---- giration à pleine vitesse : le bateau dérape, ralentit, se couche, le lacet s'installe en ≈ 1 s ----
{
  const s0 = createSolarState(0, 0, 0, 23); s0.thrCmd = s0.thr = 1; for (let t = 0; t < 60; t += 1 / 120) stepSolar(s0, calm, { steer: 0 }, 1 / 120);
  const u0 = s0.u; let tR = null, rMax = 0, rollMax = 0;
  for (let t = 0; t < 20; t += 1 / 120) { stepSolar(s0, calm, { steer: 1 }, 1 / 120); rMax = Math.max(rMax, Math.abs(s0.r)); rollMax = Math.max(rollMax, Math.abs(s0.rollExt)); if (tR === null && Math.abs(s0.r) > 0.8 * 0.1485) tR = t; }
  const rad = s0.speed / Math.abs(s0.r), beta = Math.atan2(Math.abs(s0.v), s0.u) * 180 / Math.PI;
  ok('virage à 20 nd, barre à fond : perd 10 à 65 % de vitesse', s0.speed < 0.9 * u0 && s0.speed > 0.35 * u0, `${(u0 / KN).toFixed(1)} → ${(s0.speed / KN).toFixed(1)} nd`);
  ok('virage à 20 nd : dérapage de 3 à 12°, rayon de 1 à 5 longueurs, gîte de 2 à 12° vers l\'extérieur', beta > 3 && beta < 12 && rad > 1 * 7.5 && rad < 5 * 7.5 && rollMax > 0.035 && rollMax < 0.21, `dérapage ${beta.toFixed(1)}°, rayon ${rad.toFixed(0)} m, gîte ${(rollMax * 57.3).toFixed(1)}°`);
  ok('virage à 20 nd : le lacet ne s\'installe pas d\'un coup (> 0,25 s pour 80 % de la vitesse de rotation)', tR !== null && tR > 0.25, `${tR && tR.toFixed(2)} s`);
}
{
  const mainSrc = readFileSync(new URL('../src/special/main.js', import.meta.url), 'utf8'), mod = readFileSync(new URL('../src/render/solarCat.js', import.meta.url), 'utf8');
  ok('touches : chiffres lus par la position de la touche (& é " \' sur AZERTY), Espace coupe le moteur', /Digit\|Numpad/.test(mainSrc) && /k === 'x' \|\| k === ' '\) R\.thrSet = 0/.test(mainSrc) && !/k === 'p' \|\| k === ' '/.test(mainSrc));
  ok('drapeau : amplitude et fréquence dépendent de la vitesse, pas de trappe, étrave à pointe basse', /speed \/ 12/.test(mod) && /animate\(rud, trimDeg, thr, dt, speed/.test(mod) && !/trappe du pont/.test(mod) && /yTip = -0\.14/.test(mod));
  ok('parcours de la rade de Villefranche, limite de plan d\'eau de 4,2 km conservée', /Rade de Villefranche/.test(mainSrc) && /> 4200/.test(mainSrc));
}
// très grande vitesse : on doit pouvoir tourner (moteur de 1 100 kW, braquage à fond pendant 5 s)
{ const pm = P.pMax; P.pMax = 1100; const out = {};
  for (const lim of [40, 60, 90]) { const st = createSolarState(0, 0, 0, 23); const run = (n, steer) => { for (let i = 0; i < n; i++) { const k = st.speed / KN; stepSolar(st, { elev: 60, cloudK: 1, wind: { x: 0, y: 0 } }, { steer, dThr: 0, thrSet: k > lim ? Math.max(0, st.thrCmd - 0.002) : Math.min(1, st.thrCmd + 0.002), dTrim: 0, trimSet: k > 3 ? bestTrim(st.u).best : null }, 1 / 120); st.soc = 23; } };
    run(120 * 60, 0); run(120 * 5, 1); out[lim] = { rate: st.r * 180 / Math.PI, rad: Math.hypot(st.u, st.v) / Math.abs(st.r), kn: st.speed / KN }; }
  P.pMax = pm;
  ok('1 100 kW, barre à fond à ≈ 40, 60 et 90 nd : on tourne encore (≥ 20°/s, 20°/s, 12°/s ; rayon < 100 m)', out[40].rate > 20 && out[60].rate > 20 && out[90].rate > 12 && out[90].rad < 100, JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, `${v.rate.toFixed(0)}°/s ${v.rad.toFixed(0)} m ${v.kn.toFixed(0)} nd`])))); }
// foils (option) : portance au-dessus de ≈ 16 nd, vol à 1 m, traînée réduite ; sans l'option, rien ne change
{ const pm = P.pMax; P.pMax = 50; const top = f => { P.foil = f; const st = createSolarState(0, 0, 0, 23); for (let i = 0; i < 120 * 100; i++) stepSolar(st, { elev: 60, cloudK: 1, wind: { x: 0, y: 0 } }, { steer: 0, dThr: 0, thrSet: i === 0 ? 1 : null, dTrim: 0, trimSet: st.speed / KN > 3 ? bestTrim(st.u).best : null }, 1 / 120); st.soc = 23; return st; };
  const a = top(false), b = top(true), c = (() => { P.foil = true; const st = createSolarState(0, 0, 0, 23); for (let i = 0; i < 120 * 30; i++) stepSolar(st, { elev: 60, cloudK: 1, wind: { x: 0, y: 0 } }, { steer: 0, dThr: 0, thrSet: i === 0 ? 0.55 : null, dTrim: 0, trimSet: null }, 1 / 120); return st; })(); P.foil = false; P.pMax = pm;
  ok('foils : à fond le bateau vole à ≈ 0,9 m (0,6 à 1,15) et va plus vite ; sans foils, hauteur nulle', b.fh > 0.6 && b.fh < 1.15 && a.fh === 0 && b.speed > a.speed + 1 * KN, `${(a.speed / KN).toFixed(1)} → ${(b.speed / KN).toFixed(1)} nd, vol ${b.fh.toFixed(2)} m`);
  ok('foils : à faible allure le bateau reste sur ses coques', c.fh < 0.05 && c.speed > 6 * KN, `${(c.speed / KN).toFixed(1)} nd, vol ${c.fh.toFixed(2)} m`); }
// foils : vol dynamique, pas de hauteur figée — le bateau oscille sur la houle, s'enfonce en virage serré, redescend sur ses coques en ralentissant
{ const pm = P.pMax; P.pMax = 1100; P.foil = true;
  const fly = (A, T, turn) => { const st = createSolarState(0, 0, 0, 23); st.thrCmd = st.thr = 1; const hs = []; let hmin = 9;
    for (let i = 0; i < 120 * T; i++) { const t = i / 120, k = st.speed / KN; stepSolar(st, { elev: 60, cloudK: 1, wind: { x: 0, y: 0 }, waveA: A }, { steer: turn && t > 35 && t < 41 ? 0.5 : 0, dThr: 0, thrSet: i === 0 ? 1 : null, dTrim: 0, trimSet: k > 3 ? bestTrim(st.u).best : null }, 1 / 120); st.soc = 23; if (t > 20) { hs.push(st.fh); if (!turn || t > 35) hmin = Math.min(hmin, st.fh); } }
    const m = hs.reduce((x, y) => x + y, 0) / hs.length; return { sd: Math.sqrt(hs.reduce((x, y) => x + (y - m) ** 2, 0) / hs.length), hmin, kn: st.speed / KN, fh: st.fh }; };
  const calm = fly(0, 50), sea = fly(0.2, 50), tn = fly(0.1, 60, true); P.foil = false; P.pMax = pm;
  ok('foils : la hauteur de vol varie avec la houle (écart-type ≥ 3 cm sur mer formée, plus que sur mer plate) sans retomber sur les coques', sea.sd > 0.03 && sea.sd > calm.sd && sea.hmin > 0.2, `calme ${calm.sd.toFixed(3)} m ; houle ${sea.sd.toFixed(3)} m, min ${sea.hmin.toFixed(2)} m`);
  ok('foils : à 1 100 kW on vole vers 60-70 nd', calm.kn > 55 && calm.kn < 80 && calm.fh > 0.6, `${calm.kn.toFixed(0)} nd`);
  ok('foils : un virage serré à grande vitesse fait s\'enfoncer (hauteur mini < 0,6 m)', tn.hmin < 0.6, `mini ${tn.hmin.toFixed(2)} m`); }
// foils : le décollage ne pique pas du nez et ne reste pas bloqué sur les coques, même sur grosse houle
{ const pm = P.pMax; P.foil = true; const res = [];
  for (const kw of [50, 1100]) for (const A of [0.04, 0.25, 0.55]) { P.pMax = kw; const st = createSolarState(0, 0, 0, 23); let tk = null, minp = 9, hs = 0, maxHs = 0, flew = false;
    for (let i = 0; i < 120 * 50; i++) { const t = i / 120, k = st.speed / KN; stepSolar(st, { elev: 60, cloudK: 1, wind: { x: 0, y: 0 }, waveA: A }, { steer: 0, dThr: 0, thrSet: i === 0 ? 1 : null, dTrim: 0, trimSet: k > 3 ? bestTrim(st.u).best : null }, 1 / 120); st.soc = 23;
      if (st.fh > 0) { tk = tk ?? t; flew = true; } if (tk !== null && t < tk + 5) minp = Math.min(minp, st.fp); if (flew && st.fh < 0.02 && k > (kw <= 50 ? 17 : 30)) { hs += 1 / 120; maxHs = Math.max(maxHs, hs); } else hs = 0; }
    res.push({ kw, A, minp: minp * 180 / Math.PI, maxHs, flew }); }
  P.pMax = pm; P.foil = false;
  ok('foils : toujours décollé, jamais de coup de nez au décollage (assiette ≥ −3° pendant 5 s) ni plus de 3 s collé aux coques à vitesse de vol, de mer plate à houle de 1,1 m', res.every(r => r.flew && r.minp > -3 && r.maxHs < 3), res.map(r => `${r.kw} kW/${r.A} : ${r.minp.toFixed(1)}°, ${r.maxHs.toFixed(1)} s`).join(' ; ')); }
// semi-rigide (code secret de la manette) : carène propre, 1 100 kW → 75 à 110 nd, vire encore à pleine vitesse
{ const { RIB_BOAT } = await import('../src/physics/solar.js'); const p = { ...RIB_BOAT, pMax: 1100, hull: RIB_BOAT }; const st = createSolarState(0, 0, 0, 23); st.thrCmd = st.thr = 1; let r = 0;
  for (let i = 0; i < 120 * 50; i++) { const k = st.speed / KN; stepSolar(st, { elev: 60, cloudK: 1, wind: { x: 0, y: 0 } }, { steer: i > 120 * 40 ? 0.7 : 0, dThr: 0, thrSet: i === 0 ? 1 : null, dTrim: 0, trimSet: k > 3 ? bestTrim(st.u, p).best : null }, 1 / 120, p); st.soc = 23; if (i > 120 * 43) r = Math.max(r, Math.abs(st.r) * 180 / Math.PI); }
  ok('semi-rigide de 10 m : 3,6 t, 1 100 kW : plus de 60 nd même en virage serré, et ≥ 15°/s', RIB_BOAT.m === 3600 && RIB_BOAT.L === 10 && st.speed / KN > 60 && r > 15, `${(st.speed / KN).toFixed(0)} nd, ${r.toFixed(0)}°/s`); }
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
