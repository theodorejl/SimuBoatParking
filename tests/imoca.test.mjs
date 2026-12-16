// IMOCA Initiatives-Cœur : polaire calée (≈ 38 nd de pointe), pas de vol complet (pas d'élévateur), vérins (rake limité à 5°,
// sortie et rentrée des foils), quille pendulaire nécessaire dans la brise, couché et largage, virement dans la brise, réglage
// des voiles sous plafond de gîte (sailTrim), sortie de bout au vent, et trois régates courues par quatre équipages automatiques.
import { IMOCA, KN, DEG, wrap, createImoca, stepImoca } from '../src/physics/imoca.js';
import { createCrew, crewStep, trueWind, startSet, sailPlan, sailTrim, family } from '../src/physics/imocaBot.js';
import { sailForces } from '../src/physics/ultim.js';
import { buildCourse, createEntry, raceStep, contacts, tactic, startGrid, START_CLOCK, PROFILES } from '../src/special/regatta.js';
import { createWind, updateWind, windAt, windVector } from '../src/physics/wind.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const DT = 1 / 120;

// bateau seul, vent établi du nord, équipage parfait, réglages de départ adaptés (toile, quille au vent, écoutes choquées)
function boat(tws, twa, u0 = 8, set = null) {
  const wv = { x: 0, y: tws * KN }, wf = Math.atan2(-wv.y, -wv.x);
  const s = createImoca(0, 0, wrap(wf - twa * DEG), { u: u0 * KN, set: set || startSet(tws, twa) });
  return { s, c: createCrew(1, () => 0.5), wv, env: { wv, wave: null }, twa };
}
function sail(o, secs, parts = {}, each) {
  const st = { n: 0, sum: 0, air: 0, knock: 0, heel: 0 };
  for (let i = 0; i < secs * 120; i++) {
    crewStep(o.c, o.s, o.wv, DT, { twa: o.twa }, parts); if (each) each(o.s, i); stepImoca(o.s, o.env, DT);
    for (const e of o.s.events) if (e.k === 'knock') st.knock++; o.s.events.length = 0;
    st.air = Math.max(st.air, o.s.airT);
    if (i >= (secs - 30) * 120) { st.n++; st.sum += o.s.u; st.heel = Math.max(st.heel, Math.abs(o.s.ph) / DEG); }
  }
  st.kn = st.sum / st.n / KN;
  return st;
}

// ----- repos et stabilité -----
{
  const o = boat(0.01, 90, 0, { keel: 0, jib: 2, reef: 0 }); o.s.u = 0;
  for (let i = 0; i < 20 * 120; i++) stepImoca(o.s, o.env, DT);
  ok('au repos : flotte droit, centre de gravité sous l’eau (bulbe), assiette faible', Math.abs(o.s.z - IMOCA.z0) < 0.15 && Math.abs(o.s.ph) < 0.01 && Math.abs(o.s.th) < 2 * DEG, `z ${o.s.z.toFixed(2)} m, assiette ${(o.s.th / DEG).toFixed(2)}°`);
  // moment de redressement à gîte tenue (20°, tribord enfoncé), coque stabilisée en hauteur, sans voiles ni foils ; quille
  // dans l'axe puis basculée de 38° au vent (bulbe à bâbord)
  const rm = keel => { const s = createImoca(0, 0, 0, { set: { keel, posP: 0, posS: 0 } }); for (let i = 0; i < 30 * 120; i++) { stepImoca(s, { wv: { x: 0, y: 0 }, wave: null }, DT); s.ph = 20 * DEG; s.p = 0; s.th = 0; s.q = 0; } return -s.last.F.K; };
  const r0 = rm(0), r38 = rm(-38);
  ok('quille basculée au vent (38°) : + 30 % de moment de redressement à 20° de gîte', r0 > 100e3 && r38 > 1.3 * r0, `${(r0 / 1e3).toFixed(0)} → ${(r38 / 1e3).toFixed(0)} kN·m`);
}

// ----- polaire (équipage parfait, 120 s, moyenne des 30 dernières) -----
const PTS = [[12, 50, 8, 12.5], [12, 90, 14, 20], [20, 50, 11.5, 17], [20, 90, 23, 31], [20, 130, 24, 33], [25, 110, 26, 35], [30, 130, 34, 41]];
let maxAir = 0, knocks = 0;
for (const [tws, twa, lo, hi] of PTS) {
  const r = sail(boat(tws, twa), 120); maxAir = Math.max(maxAir, r.air); knocks += r.knock;
  ok(`polaire ${tws} nd à ${twa}° : ${lo}–${hi} nd`, r.kn > lo && r.kn < hi, `${r.kn.toFixed(1)} nd, gîte max ${r.heel.toFixed(0)}°`);
}
ok('polaire : jamais de couché de 12 à 30 nd', knocks === 0, `${knocks}`);
{
  const a = boat(30, 130), b = boat(40, 130); sail(a, 150); const rb = sail(b, 150); maxAir = Math.max(maxAir, rb.air);
  ok('vitesse de pointe ≈ 38 nd : ≥ 36 nd par 30 nd de vent, ≤ 42 nd par 40 nd', a.s.maxKn >= 36 && b.s.maxKn <= 42, `${a.s.maxKn.toFixed(1)} / ${b.s.maxKn.toFixed(1)} nd`);
}
ok('pas de vol complet : la coque ne quitte jamais l’eau (pas d’élévateur sur les safrans)', maxAir === 0, `${maxAir.toFixed(2)} s`);

// ----- vérins -----
{
  const o = boat(15, 90); o.s.cmd.rakeP = 10; o.s.cmd.rakeS = -10;
  for (let i = 0; i < 20 * 120; i++) stepImoca(o.s, o.env, DT);
  ok('rake limité aux 5° de la jauge (−1 à 4°)', Math.abs(o.s.act.rakeP - 4) < 1e-6 && Math.abs(o.s.act.rakeS + 1) < 1e-6, `${o.s.act.rakeP.toFixed(2)} / ${o.s.act.rakeS.toFixed(2)}`);
  const s = createImoca(0, 0, 0, { set: { posP: 0, posS: 1 } }); s.cmd.posP = 1; s.cmd.posS = 0; let tOut = null, tIn = null;
  for (let i = 0; i < 40 * 120; i++) { stepImoca(s, { wv: { x: 0, y: 0 }, wave: null }, DT); if (tOut === null && s.act.posP > 0.999) tOut = s.t; if (tIn === null && s.act.posS < 0.001) tIn = s.t; }
  ok('foils : ≈ 25 s pour sortir, ≈ 15 s pour rentrer', Math.abs(tOut - 25) < 0.5 && Math.abs(tIn - 15) < 0.5, `${tOut?.toFixed(1)} / ${tIn?.toFixed(1)} s`);
  const st = startSet(20, 50), st2 = startSet(20, -50);
  ok('réglages de départ : quille au vent (vent de tribord → bulbe à tribord), foil sous le vent sorti', st.keel > 30 && st2.keel < -30 && st.posP === 1 && st.posS === 0, `${st.keel.toFixed(0)} / ${st2.keel.toFixed(0)}`);
}

// ----- quille pendulaire : indispensable au près dans la brise (au reaching, le foil sous le vent redresse aussi) -----
{
  const a = boat(20, 50), b = boat(20, 50, 8, { ...startSet(20, 50), keel: 0 });
  const ra = sail(a, 120), rb = sail(b, 120, { keel: false }, s => { s.cmd.keel = 0; });
  ok('20 nd au près : quille dans l’axe nettement plus lente qu’avec la quille basculée', rb.kn < ra.kn - 2 || rb.knock > 0, `${ra.kn.toFixed(1)} nd contre ${rb.kn.toFixed(1)} nd${rb.knock ? `, ${rb.knock} couché(s)` : ''}`);
}

// ----- couché : au-delà de 50°, les écoutes filent et le bateau se relève sur sa quille -----
{
  const o = boat(18, 60); sail(o, 30); let ev = null;
  o.s.ph = 55 * DEG * (o.s.lee > 0 ? 1 : -1);
  for (let i = 0; i < 12 * 120; i++) { crewStep(o.c, o.s, o.wv, DT, { twa: o.twa }); stepImoca(o.s, o.env, DT); if (!ev && o.s.events.length) ev = { k: o.s.events[0].k, ms: o.s.cmd.ms }; o.s.events.length = 0; }
  ok('couché à 55° : largage (écoutes choquées), le bateau se relève', ev && ev.k === 'knock' && ev.ms === 1 && Math.abs(o.s.ph) < 30 * DEG, `${ev && ev.k}, gîte ${(o.s.ph / DEG).toFixed(0)}° après 12 s`);
}

// ----- virement dans 24 nd : sans couché, quille passée de l'autre bord -----
{
  const o = boat(24, 55); sail(o, 50); let kn = 0, maxH = 0;
  for (let i = 0; i < 40 * 120; i++) { crewStep(o.c, o.s, o.wv, DT, { twa: -55 }); stepImoca(o.s, o.env, DT); for (const e of o.s.events) if (e.k === 'knock') kn++; o.s.events.length = 0; maxH = Math.max(maxH, Math.abs(o.s.ph) / DEG); }
  const tw = trueWind(o.s, o.wv);
  ok('virement par 24 nd : sans couché, gîte < 45°, quille de l’autre bord, reparti', kn === 0 && maxH < 45 && tw.twa < -45 && o.s.act.keel < -30 && o.s.u > 10 * KN, `gîte max ${maxH.toFixed(0)}°, quille ${o.s.act.keel.toFixed(0)}°, ${(o.s.u / KN).toFixed(1)} nd`);
}

// ----- bout au vent, arrêté : l'équipage abat et repart -----
{
  const o = boat(15, 0, 0); o.twa = 60;
  const r = sail(o, 60);
  ok('arrêté bout au vent : il abat et repart', r.kn > 8 && Math.abs(trueWind(o.s, o.wv).twa) > 40, `${r.kn.toFixed(1)} nd`);
}

// ----- réglage des voiles : plafond de gîte respecté, toile choisie selon l'allure -----
{
  const o = boat(20, 60); sail(o, 30);
  const r = sailTrim(o.s, o.wv, o.s.cmd, 120e3), K = Math.abs(sailForces({ ...o.s, act: { ...o.s.act, ms: r.ms, trav: r.trav, js: r.js } }, o.wv).K);
  ok('sailTrim : moment de gîte des voiles sous le plafond (120 kN·m), plages vertes ordonnées', K < 120e3 * 1.05 && ['ms', 'trav', 'js'].every(k => r.bands[k].lo <= r[k] && r[k] <= r.bands[k].hi), `${(K / 1e3).toFixed(0)} kN·m`);
  ok('toile : J2 au près, FR0 au reaching, gennaker au portant ; réduite dans la brise', family(50) === 'up' && family(95) === 'reach' && family(140) === 'down' && sailPlan(10, 50).jib === 2 && sailPlan(10, 95).jib === 1 && sailPlan(10, 140).jib === 0 && sailPlan(28, 50).reef >= 2);
}

// ----- régates complètes : quatre équipages automatiques, vent à 18 nd et risées, sur les trois parcours -----
function race(cid, tws) {
  let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wind = createWind({ fromDeg: 0, kn: tws, gustPct: 15, shiftDeg: 4 }, rng); updateWind(wind, 0.01);
  const course = buildCourse(cid, PROFILES.imoca), w0 = windVector(windAt(wind, 0, 0)), from = Math.atan2(-w0.y, -w0.x), grid = startGrid(course, 4, from);
  const boats = [1, 0.85, 0.7, 0.55].map((sk, i) => ({ s: createImoca(grid[i].x, grid[i].y, grid[i].h, { u: 8 * KN, set: startSet(tws, wrap(from - grid[i].h) / DEG) }), c: createCrew(sk, rng), t: { bias: (i - 1.5) * 1.5, lane: grid[i].lane }, e: createEntry('B' + i) }));
  let clock = START_CLOCK, hits = 0, early = 0, kn = 0; const mem = {};
  for (let i = 0; i < 2400 * 120; i++) {
    updateWind(wind, DT);
    for (const b of boats) {
      if (b.e.finish !== null) continue;
      const wv = windVector(windAt(wind, b.s.x, b.s.y)), g = tactic(b.t, course, b.e, b.s, wv, clock, boats.filter(o => o !== b).map(o => o.s));
      crewStep(b.c, b.s, wv, DT, { twa: g.twa, prep: g.prep, power: g.power }); stepImoca(b.s, { wv, wave: null }, DT);
      for (const e of b.s.events) if (e.k === 'knock') kn++; b.s.events.length = 0;
      if (raceStep(course, b.e, b.s, clock) === 'ocs') early++;
    }
    hits += contacts(boats, mem, clock).length; clock += DT;
    if (boats.every(b => b.e.finish !== null)) break;
  }
  return { boats, hits, early, kn };
}
for (const [cid, lo, hi] of [['tri', 14, 21], ['reach', 6, 9], ['banane', 11, 17]]) {
  const r = race(cid, 18), t = r.boats.map(b => b.e.finish === null ? null : b.e.finish / 60);
  ok(`régate IMOCA ${cid} à 18 nd : les quatre finissent sans se coucher`, t.every(x => x !== null) && r.kn === 0, t.map(x => x?.toFixed(1)).join(' / ') + ` min, ${r.kn} couché(s)`);
  ok(`régate IMOCA ${cid} : temps de course ${lo}–${hi} min, peu d’abordages`, t.every(x => x !== null && x > lo && x < hi) && r.hits <= 8, `${r.hits} abordages, ${r.early} départs anticipés`);
}

console.log(fail ? `\n${fail} échec(s)` : '\nTout est OK');
process.exit(fail ? 1 : 0);
