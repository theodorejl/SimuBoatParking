// Trimaran volant SVR Lazartigue (Ultim) : polaire calée sur les sources (≈ 40 nd au reaching, décollage vers 12 nd de vent),
// vérins et règle de descente des foils (9 nd), rake faux, chavirage voiles bordées, sortie de bout au vent, réglage d'équilibre
// (settingFor), navigant en ombre (flightAdvice) et régate : grille, puissance avant le départ, abordages, classement, trois
// parcours courus par quatre équipages automatiques.
import { ULTIM, KN, DEG, wrap, createUltim, stepUltim, flightInfo, settingFor, equilibrium } from '../src/physics/ultim.js';
import { createCrew, crewStep, trueWind, sailPlan, flightAdvice } from '../src/physics/ultimBot.js';
import { buildCourse, createEntry, raceStep, ranking, contacts, collide, tactic, startGrid, startPower, lineSide, START_CLOCK, LINE_HALF } from '../src/special/regatta.js';
import { createWind, updateWind, windAt, windVector } from '../src/physics/wind.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const DT = 1 / 120;

// bateau seul, vent établi du nord (wv : vers le sud), équipage parfait ; parts : ce que l'équipage règle
function boat(tws, twa, u0 = 10, opt = {}) {
  const wv = { x: 0, y: tws * KN }, wf = Math.atan2(-wv.y, -wv.x), env = { wv, wave: null };
  const s = createUltim(0, 0, wrap(wf - twa * DEG), { u: u0 * KN, ...opt }), c = createCrew(1, () => 0.5);
  return { s, c, wv, env, twa };
}
function sail(o, secs, parts = {}, each) {
  const st = { n: 0, fly: 0, sum: 0, touch: 0, vent: 0, maxLee: -9 }; let was = null;
  for (let i = 0; i < secs * 120; i++) {
    if (each) each(o.s, i);
    crewStep(o.c, o.s, o.wv, DT, { twa: o.twa }, parts); stepUltim(o.s, o.env, DT);
    if (o.s.capsized) { st.cap = o.s.t; break; }
    if (i >= (secs - 30) * 120) { const fi = flightInfo(o.s); st.n++; st.sum += o.s.u; st.fly += fi.flying; st.vent += fi.vent; st.maxLee = Math.max(st.maxLee, fi.leeH); if (was && !fi.flying) st.touch++; was = fi.flying; }
  }
  st.kn = st.n ? st.sum / st.n / KN : 0; st.flyR = st.n ? st.fly / st.n : 0;
  return st;
}

// ----- polaire (équipage parfait, 150 s, moyenne des 30 dernières) -----
{
  const p = (tws, twa) => sail(boat(tws, twa), 150);
  const a = p(25, 65), b = p(25, 110), c = p(18, 110), d = p(18, 45), e = p(12, 110), f = p(8, 110), g = p(10, 110);
  ok('≈ 40 nd au reaching sous 25 nd de vent à 65° (Yachting World, VPLP)', a.kn > 37 && a.kn < 43 && a.flyR > 0.9, `${a.kn.toFixed(1)} nd`);
  ok('pointe au largue dans la brise : 42–50 nd, en vol', b.kn > 42 && b.kn < 50 && b.flyR > 0.9, `${b.kn.toFixed(1)} nd`);
  ok('18 nd de vent au largue : ≈ 40 nd', c.kn > 36 && c.kn < 44 && c.flyR > 0.9, `${c.kn.toFixed(1)} nd`);
  ok('au près (45°), plus lent qu’au largue', d.kn < c.kn - 5, `${d.kn.toFixed(1)} nd`);
  ok('décollage dès ≈ 12 nd de vent (bateaux.com) : vole à 12 nd', e.flyR > 0.9 && e.kn > 25, `${e.kn.toFixed(1)} nd`);
  ok('sous 10 nd de vent, il reste sur ses coques', f.flyR < 0.05 && g.flyR < 0.05, `8 nd : ${f.kn.toFixed(1)} nd, 10 nd : ${g.kn.toFixed(1)} nd`);
}

// ----- vérins et foils -----
{
  const o = boat(0, 90, 0), s = o.s; s.cmd.rakeP = 6; stepUltim(s, o.env, DT); for (let i = 1; i < 120; i++) stepUltim(s, o.env, DT);
  ok('rake : 1,2°/s au vérin', Math.abs(s.act.rakeP - (2.5 + 1.2)) < 0.02, `${s.act.rakeP.toFixed(2)}°`);
  ok('élévateurs 1°/s, volet 2°/s', ULTIM.rates.elev === 1 && ULTIM.rates.flap === 2);
  // foil à moitié descendu, dans l'eau : bloqué au-dessus de 9 nd (au premier pas, l'état « dans l'eau » n'est pas encore
  // connu : un pas de vérin passe), libre en dessous ; hors de l'eau : descend à toute vitesse
  const w = boat(0, 90, 15, { set: { posP: 0.5 } }); w.s.cmd.posP = 1;
  for (let i = 0; i < 120; i++) { w.s.u = 15 * KN; stepUltim(w.s, w.env, DT); }
  ok('foil dans l’eau : ne descend plus au-dessus de 9 nd (« le trimaran ne doit pas être au-dessus de 8-9 nœuds »)', Math.abs(w.s.act.posP - 0.5) < 0.001 && w.s.posBlocked === 'P', `pos ${w.s.act.posP.toFixed(3)}`);
  for (let i = 0; i < 120; i++) { w.s.u = 5 * KN; stepUltim(w.s, w.env, DT); }
  ok('… et descend sous 9 nd (60 s pour toute la course)', Math.abs(w.s.act.posP - (0.5 + 1 / 60)) < 0.002, `pos ${w.s.act.posP.toFixed(3)}`);
  const h = boat(0, 90, 15, { set: { posS: 0 } }); h.s.z = 4; h.s.cmd.posS = 1;
  for (let i = 0; i < 120; i++) { h.s.u = 15 * KN; h.s.z = 4; h.s.w = 0; stepUltim(h.s, h.env, DT); }
  ok('foil hors de l’eau : descend à toute vitesse', h.s.act.posS > 0.015, `pos ${h.s.act.posS.toFixed(3)}`);
}

// ----- rake faux, équipage hors du vol (il barre et règle les voiles) -----
{
  const run = d => { const o = boat(18, 90, 25); sail(o, 90); const lee = flightInfo(o.s).lee; o.s.cmd['rake' + lee] = o.s.act['rake' + lee] + d; return sail(o, 30, { flight: false }); };
  const lo = run(-1), hi = run(+2);
  ok('rake trop faible (−1°) : le flotteur touche, le bateau retombe', lo.flyR < 0.5 && lo.touch >= 1, `en vol ${(100 * lo.flyR).toFixed(0)} %`);
  ok('rake trop fort (+2°) : le flotteur monte à plus de 3 m et le foil ventile', hi.maxLee > 3 && hi.vent > 0, `flotteur ${hi.maxLee.toFixed(1)} m`);
}

// ----- chavirage : toile du petit temps bordée à fond dans la brise, sans régleur ; avec régleur, pas de chavirage -----
{
  const run = sails => { const o = boat(24, 100, 25); sail(o, 60); if (!sails) Object.assign(o.s.cmd, { jib: 0, reef: 0, ms: 0.25, trav: 0.3, js: 0.25 }); return sail(o, 60, { sails }); };
  const a = run(false), b = run(true);
  ok('J0 et grand-voile haute, bordés, sous 24 nd de vent : chavirage', a.cap !== undefined, a.cap ? `à ${a.cap.toFixed(0)} s` : 'pas chaviré');
  ok('le même bateau avec son régleur : pas de chavirage', b.cap === undefined);
}

// ----- bout au vent, à l'arrêt : l'équipage en sort (barre inversée en marche arrière, voile d'avant à contre) -----
{
  const o = boat(18, 0, 0); o.twa = 60; o.c = createCrew(0.7, () => 0.5); sail(o, 45);
  const tw = trueWind(o.s, o.wv);
  ok('bout au vent arrêté : reparti en moins de 45 s', Math.abs(tw.twa) > 40 && o.s.u > 5 * KN, `${tw.twa.toFixed(0)}°, ${(o.s.u / KN).toFixed(1)} nd`);
}

// ----- réglage d'équilibre et navigant -----
{
  const o = boat(18, 70, 20); sail(o, 60); const s = o.s, lee = flightInfo(s).lee, keys = ['rake' + lee, 'rake' + (lee === 'P' ? 'S' : 'P')];
  const r05 = settingFor(s, o.env, keys, ULTIM.foil.rake, e => e.leeH, 0.5), r15 = settingFor(s, o.env, keys, ULTIM.foil.rake, e => e.leeH, 1.5);
  ok('settingFor : plus de rake pour un flotteur plus haut', r05 !== null && r15 !== null && r15 > r05, `${r05?.toFixed(2)}° → ${r15?.toFixed(2)}°`);
  const e = equilibrium(s, o.env, { [keys[0]]: r15, [keys[1]]: r15 });
  ok('… et l’équilibre à ce rake met bien le flotteur à 1,5 m', e.ok && Math.abs(e.leeH - 1.5) < 0.1, `${e.leeH.toFixed(2)} m`);
  ok('raideur : un quart de degré de rake déplace le flotteur de plus de 0,3 m', (1 / (r15 - r05)) * 0.25 > 0.3, `${(0.25 / (r15 - r05)).toFixed(2)} m pour 0,25°`);
  const c = createCrew(1, () => 0.5), f = flightInfo(s);
  const a1 = flightAdvice(c, s, f, DT), fast = { ...s, u: s.u + 5 * KN }, a2 = flightAdvice(createCrew(1, () => 0.5), fast, f, DT);
  ok('navigant : plus vite, moins de rake et moins de volet (la portance croît comme le carré de la vitesse)', a2.rake < a1.rake && a2.flap < a1.flap, `rake ${a1.rake.toFixed(2)} → ${a2.rake.toFixed(2)}`);
  const slow = createUltim(0, 0, 0, { u: 8 * KN }); slow.last = null;
  const a3 = flightAdvice(createCrew(1, () => 0.5), slow, flightInfo(slow), DT);
  ok('navigant au décollage (sous 16 nd, coques dans l’eau) : rake 5°, volet 6°', a3.rake === 5 && a3.flap === 6);
}

// ----- plan de voilure -----
{
  const a = sailPlan(10, 110), b = sailPlan(27, 110), c = sailPlan(16, 60);
  ok('J0 au largue dans le petit temps, petite voile et ris dans la brise', a.jib === 0 && a.reef === 0 && b.jib >= 1 && b.reef >= 2, JSON.stringify([a, b]));
  ok('pas de J0 au près', c.jib >= 1);
}

// ----- régate : grille, puissance, abordages, classement -----
{
  const tri = buildCourse('tri'), ban = buildCourse('banane'), from = -Math.PI / 2;   // vent du nord (−y)
  const g = startGrid(tri, 4, from), gb = startGrid(ban, 4, from);
  const lanes = g.map(p => p.lane);
  ok('grille : 4 couloirs à 170 m, tous sous la ligne', lanes.every((l, i) => i === 0 || Math.abs(l - lanes[i - 1] - 170) < 1e-9) && g.every(p => lineSide(tri.start, p.x, p.y).along < 0), lanes.join(' '));
  ok('départ au près (banane) : 300 m sous la ligne, à 60° du vent ; sinon 700 m, cap sur la ligne', Math.abs(lineSide(ban.start, gb[0].x, gb[0].y).along + 300) < 1 && Math.abs(Math.abs(wrap(from - gb[0].h)) - 60 * DEG) < 1e-9 && Math.abs(lineSide(tri.start, g[0].x, g[0].y).along + 700) < 1);
  ok('ligne de départ : ±450 m', LINE_HALF === 450 && START_CLOCK === -60);
  // puissance : trop vite pour la ligne → on choque ; trop lent → on borde (au plus 0,12/s)
  const sA = createUltim(-200, 0, 0, { u: 30 * KN }), sB = createUltim(-600, 0, 0, { u: 5 * KN }), reach = buildCourse('reach');
  const tA = {}, tB = {}; for (let i = 0; i < 120; i++) { startPower(tA, reach, sA, -30, DT); startPower(tB, reach, sB, -30, DT); }
  ok('avant le départ : trop vite pour la ligne, on choque ; trop lent, on borde', tA.power < 0.5 && tB.power > 0.5 && Math.abs(tA.power - 0.5) <= 0.12 + 1e-9, `${tA.power.toFixed(2)} / ${tB.power.toFixed(2)}`);
  // abordage : séparés ; perte de vitesse au premier contact seulement
  const a = createUltim(0, 0, 0, { u: 20 }), b = createUltim(10, 5, 0, { u: 20 });
  const o = collide(a, b, true);
  ok('abordage : les deux bateaux sont séparés et ralentis', o > 0 && collide(a, b, false) === null && a.u < 20 && b.u < 20, `chevauchement ${o.toFixed(1)} m`);
  const c1 = createUltim(0, 0, 0, { u: 20 }), c2 = createUltim(10, 5, 0, { u: 20 }), list = [{ s: c1, e: createEntry('A') }, { s: c2, e: createEntry('B') }], mem = {};
  const n1 = contacts(list, mem, 0).length; c2.x = 10; c2.y = 5; const n2 = contacts(list, mem, 1).length; c2.x = 10; c2.y = 5; const n3 = contacts(list, mem, 6).length;
  ok('un contact qui dure ne compte qu’une fois (4 s)', n1 === 1 && n2 === 0 && n3 === 1 && list[0].e.hits === 2);
  // classement : arrivés d'abord (au temps), puis en course (distance restante), chavirés derniers
  const mk = (n, x, fin = null, cap = false) => { const e = createEntry(n); e.leg = 0; e.finish = fin; e.capsized = cap; return { s: createUltim(x, 0, 0), e }; };
  const rk = ranking(reach, [mk('loin', 0), mk('chav', 4000, null, true), mk('près', 4000), mk('2e', 0, 600), mk('1er', 0, 550)]).map(b => b.e.name);
  ok('classement : arrivés au temps, puis distance restante, chavirés derniers', rk.join(',') === '1er,2e,près,loin,chav', rk.join(','));
}

// ----- régates complètes : quatre équipages automatiques, vent à 18 nd et risées, sur les trois parcours -----
function race(cid, tws) {
  let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wind = createWind({ fromDeg: 0, kn: tws, gustPct: 15, shiftDeg: 4 }, rng); updateWind(wind, 0.01);
  const course = buildCourse(cid), w0 = windVector(windAt(wind, 0, 0)), grid = startGrid(course, 4, Math.atan2(-w0.y, -w0.x));
  const boats = [1, 0.85, 0.7, 0.55].map((sk, i) => ({ s: createUltim(grid[i].x, grid[i].y, grid[i].h, { u: 8 * KN }), c: createCrew(sk, rng), t: { bias: (i - 1.5) * 1.5, lane: grid[i].lane }, e: createEntry('B' + i) }));
  let clock = START_CLOCK, hits = 0, early = 0; const mem = {};
  for (let i = 0; i < 2400 * 120; i++) {
    updateWind(wind, DT);
    for (const b of boats) {
      if (b.s.capsized || b.e.finish !== null) continue;
      const wv = windVector(windAt(wind, b.s.x, b.s.y)), g = tactic(b.t, course, b.e, b.s, wv, clock, boats.filter(o => o !== b).map(o => o.s));
      crewStep(b.c, b.s, wv, DT, { twa: g.twa, prep: g.prep, power: g.power }); stepUltim(b.s, { wv, wave: null }, DT);
      if (b.s.capsized) b.e.capsized = true;
      if (raceStep(course, b.e, b.s, clock) === 'ocs') early++;
    }
    hits += contacts(boats, mem, clock).length; clock += DT;
    if (boats.every(b => b.e.finish !== null || b.s.capsized)) break;
  }
  return { boats, hits, early, course };
}
for (const [cid, lo, hi] of [['tri', 16, 23], ['reach', 8.5, 11], ['banane', 12.5, 17]]) {
  const r = race(cid, 18), t = r.boats.map(b => b.e.finish / 60);
  ok(`régate ${cid} à 18 nd : les quatre finissent sans chavirer`, r.boats.every(b => b.e.finish !== null && !b.s.capsized), t.map(x => x?.toFixed(1)).join(' / ') + ' min');
  ok(`régate ${cid} : temps de course ${lo}–${hi} min, peu d’abordages`, t.every(x => x > lo && x < hi) && r.hits <= 8, `${r.hits} abordages, ${r.early} départs anticipés`);
}

console.log(fail ? `\n${fail} échec(s)` : '\nTout est OK');
process.exit(fail ? 1 : 0);
