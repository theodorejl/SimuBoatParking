// Panneau « Réglages » du mode voile : lignes et touches, plage verte (bandFor) calculée avec la physique du bateau, sensibilité
// (faseyement juste après l'optimum), et un élève automatique qui suit la plage verte : il doit réussir chaque leçon de réglage,
// et sans rien toucher aucune étape d'action ne doit se valider seule.
import { createSailState, stepSail, wrap } from '../src/physics/sailsim.js';
import { defaultTrim, sailForces } from '../src/physics/sails.js';
import { KN } from '../src/physics/boats.js';
import { createWind, updateWind, windAt, windVector } from '../src/physics/wind.js';
import { LESSONS, settleStart } from '../src/sail/lessons.js';
import { LINE } from '../src/sail/lines.js';
import { trimRows, rowForKey, leeJib, leeCar, bandFor, bandState, stateWords, HAS_BAND } from '../src/sail/trim.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const D2R = Math.PI / 180, DT = 1 / 120;

// ---- lignes et touches ----
const keysOf = rows => rows.flatMap(g => g.rows.map(r => r.k));
for (const spi of [false, true]) { const k = keysOf(trimRows(spi, 1)); ok(`touches 1–9 et 0 uniques (spi ${spi ? 'hissé' : 'affalé'})`, k.length === 10 && new Set(k).size === 10 && k.every(x => /^[0-9]$/.test(x)), k.join('')); }
ok('écoute et chariot de génois : toujours ceux sous le vent', rowForKey(false, 1, '7').id === 'jsP' && rowForKey(false, -1, '7').id === 'jsS' && rowForKey(false, -1, '8').id === leeCar(-1) && leeJib(1) === 'jsP');
ok('spi hissé : 7–9 = écoute, bras, drisse de spi', ['7', '8', '9'].map(k => rowForKey(true, 1, k).id).join() === 'spiSheet,spiGuy,spiUp');
ok('chaque ligne du panneau existe', trimRows(false, 1).concat(trimRows(true, -1)).every(g => g.rows.every(r => LINE[r.id])));

// ---- état établi d'une leçon (départ comme dans le jeu, vent sans rafale) ----
function lessonStart(les, seed = 7) {
  let sd = seed; const rng = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const wind = createWind({ fromDeg: 0, kn: les.cond.wkn, gustPct: 15, shiftDeg: 4 }, rng); updateWind(wind, 0.01);
  const s = createSailState(0, 0, -Math.PI / 2 - les.start.twa * D2R); s.u = les.start.kn * KN;
  Object.assign(s.trim, defaultTrim(), les.start.trim); s.pilot = { mode: 'heading', target: s.h }; s.sideM = Math.sign(les.start.twa) || 1;
  settleStart(s, windVector(windAt(wind, 0, 0)));
  return { s, wind };
}
const envOf = (s, wv) => ({ wx: wv.x, wy: wv.y, h: s.h, u: s.u, v: s.v, phi: s.phi, sideM: s.sideM });
const L = id => LESSONS.find(l => l.id === id);

// ---- la plage verte : jamais un point, et dans le sens de chaque leçon dès le départ ----
{ const { s, wind } = lessonStart(L('penons')), wv = windVector(windAt(wind, s.x, s.y)), env = envOf(s, wv);
  const bm = bandFor('ms', env, s.trim), bj = bandFor('jsP', env, s.trim);
  ok('leçon 2 au départ : écoutes « trop choquées »', bandState('ms', bm) === 'out' && bandState('jsP', bj) === 'out' && stateWords('jsP', 'out') === 'trop choquée', `GV ${s.trim.ms} [${bm.lo.toFixed(2)}–${bm.hi.toFixed(2)}]`);
  ok('plage d\'écoute : une vraie plage (≥ 0,01), pas un point', bm.hi - bm.lo >= 0.01 && bj.hi - bj.lo >= 0.01, `GV ${(bm.hi - bm.lo).toFixed(3)}, génois ${(bj.hi - bj.lo).toFixed(3)}`);
  const t2 = { ...s.trim, ms: bm.best }; ok('valeur au meilleur : « bien réglé »', bandState('ms', bandFor('ms', env, t2)) === 'ok'); }
{ const { s, wind } = lessonStart(L('gite')), wv = windVector(windAt(wind, s.x, s.y)), env = envOf(s, wv), b = bandFor('trav', env, s.trim);
  ok('leçon 3 au départ : chariot de GV « trop au vent » (la leçon le fait descendre)', bandState('trav', b) === 'in' && stateWords('trav', 'in') === 'trop au vent', `[${b.lo.toFixed(2)}–${b.hi.toFixed(2)}], gîte ${(Math.abs(s.phi) / D2R).toFixed(0)}°`); }
{ const { s, wind } = lessonStart(L('vrillage')), wv = windVector(windAt(wind, s.x, s.y)), env = envOf(s, wv), b = bandFor('vang', env, s.trim);
  ok('leçon 4 au départ : hale-bas « trop lâche »', bandState('vang', b) === 'out', `[${b.lo.toFixed(2)}–${b.hi.toFixed(2)}]`); }
ok('pas de plage pour les réglages de forme et de surface', ['cunn', 'outh', 'back', 'reef', 'furl'].every(id => !HAS_BAND.has(id)));

// ---- sensibilité : le faseyement prévient juste après l'optimum ----
{ const s = createSailState(0, 0, 0); Object.assign(s.trim, defaultTrim(), { ms: 0.3, jsP: 0.3 });
  const wind = { x: -Math.cos(45 * D2R) * 12 * KN, y: -Math.sin(45 * D2R) * 12 * KN }; s.u = 3; s.pilot = { mode: 'heading', target: 0 }; s.sideM = 1;
  for (let t = 0; t < 50; t += 1 / 60) stepSail(s, wind, {}, 1 / 60);
  const env = envOf(s, wind);
  for (const [key, sail] of [['ms', 'main'], ['jsP', 'jib']]) {
    let best = null; for (let v = 0; v <= 1.0001; v += 0.005) { const F = sailForces(env, { ...s.trim, [key]: v }); if (!best || F.Fx > best.F) best = { v, F: F.Fx }; }
    let lu = null; for (let v = best.v; v <= 1.0001; v += 0.005) { const F = sailForces(env, { ...s.trim, [key]: v }); if (F[sail].secs.some(x => x.luff)) { lu = { d: v - best.v, loss: 1 - F.Fx / best.F }; break; } }
    ok(`près 45°, 12 nd : ${sail === 'main' ? 'GV' : 'génois'} faseye dès +${lu ? lu.d.toFixed(3) : '?'} d'écoute après l'optimum (≤ 0,07, perte < 15 %)`, lu && lu.d <= 0.07 && lu.loss < 0.15, lu ? `perte ${(lu.loss * 100).toFixed(0)} %` : '');
  }
  const F = sailForces(env, { ...s.trim, jsP: 1 }); ok('génois choqué en grand : il bat (penons levés), il ne passe pas pour réglé', F.jib.secs.every(x => x.luff)); }

// ---- élève automatique ----
const PLAN = {   // lignes réglées à chaque étape : 'band' = vers le meilleur de la plage verte, sinon valeur visée
  penons: [[['J', 'band']], [['ms', 'band'], ['J', 'band']], [['ms', 'band'], ['J', 'band']]],
  gite: [[], [['trav', 'band'], ['ms', 'band'], ['J', 'band']]],
  vrillage: [[], [['vang', 'band']], [['C', 'band'], ['vang', 'band']]],
  creux: [[['outh', 0.85]], [['cunn', 0.65]], [['back', 0.65]], [['ms', 'band'], ['J', 'band'], ['trav', 'band']]],
  ris: [[], [['reef', 1]], [['furl', 0.65]], [['ms', 'band'], ['J', 'band'], ['trav', 'band'], ['C', 'band']]],
  'petit-temps': [[], [['J', 'band']], [['ms', 'band'], ['J', 'band']], [['ms', 'band'], ['J', 'band']]],
  spi: [[['spiUp', 1]], [['spiGuy', 'band']], [['spiSheet', 'band'], ['spiGuy', 'band']]],
};
function runBot(les, plan, tMax) {
  const { s, wind } = lessonStart(les); let step = 0, hold = 0, t = 0, tStep = 0, bandT = 0, bands = {};
  while (t < tMax && step < les.steps.length) {
    const wv = windVector(windAt(wind, s.x, s.y)); updateWind(wind, DT); stepSail(s, wv, { steer: 0, center: false }, DT); t += DT; tStep += DT;
    const wl = windAt(wind, s.x, s.y), w2 = windVector(wl), twa = wrap(Math.atan2(-w2.y, -w2.x) - s.h) / D2R, side = Math.sign(twa) || 1, kn = s.speed / KN;
    const c = { s, F: s.last, a: Math.abs(twa), twa, awa: s.last.awa, aws: s.last.aws, tws: wl.kn, kn, vmg: kn * Math.cos(twa * D2R), heel: Math.abs(s.phi) / D2R, side, tr: s.trim, tacks: 0, gybes: 0, gybeSev: 0 };
    const idOf = k => k === 'J' ? leeJib(side) : k === 'C' ? leeCar(side) : k;
    if (t > 0.5) {
      bandT -= DT; if (bandT <= 0) { bandT = 0.4; bands = {}; for (const [k] of plan[step] || []) bands[idOf(k)] = bandFor(idOf(k), envOf(s, wv), s.trim); }
      for (const [k, goal] of plan[step] || []) {
        const id = idOf(k), l = LINE[id], cur = s.trim[l.key]; let target = goal;
        if (goal === 'band') { if (!bands[id]) continue; target = bands[id].best; }
        if (l.step) { if (Math.abs(target - cur) >= 1 && tStep > 1.2) s.trim[l.key] = cur + Math.sign(target - cur); continue; }
        const d = target - cur, mv = l.rate * DT; s.trim[l.key] = Math.abs(d) < mv ? target : cur + Math.sign(d) * mv;
      }
    }
    if (les.steps[step].check(c)) { hold += DT; if (hold >= (les.steps[step].hold || 0)) { step++; hold = 0; tStep = 0; } } else hold = Math.max(0, hold - DT * 0.5);
  }
  return { step, t };
}
for (const [id, plan] of Object.entries(PLAN)) {
  const les = L(id), r = runBot(les, plan, 90);
  ok(`leçon ${les.n} réussie en suivant la plage verte`, r.step === les.steps.length, `${r.t.toFixed(0)} s${r.step < les.steps.length ? ', bloquée à l\'étape ' + (r.step + 1) : ''}`);
  const firstAction = plan.findIndex(p => p.length), p = runBot(les, plan.map(() => []), 40);
  ok(`leçon ${les.n} sans rien toucher : l'étape ${firstAction + 1} (action) ne se valide pas seule`, p.step <= firstAction, `atteint l'étape ${p.step + 1}`);
}
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
