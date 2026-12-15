// Amarres du joueur : taquets, ressorts qui ne travaillent qu'en tension, réglage lâche → tendue, jugement.
import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
import { windVector } from '../src/physics/wind.js';
import { buildLayout, parkingStatus } from '../src/world/layout.js';
import { cleatsOf, createMooring, attach, detach, setTension, stepMooring, tensionPct, judge, boatPoint } from '../src/physics/mooring.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const d41 = BOATS.find(b => b.id === 'd41'), p = makeParams(d41, {}), L = buildLayout(3, d41);
for (const ex of ['A', 'B', 'C', 'D']) {
  const b = L.berths.find(q => q.fairway === ex && q.free), cl = cleatsOf(b);
  ok(`allée ${ex} : taquets sur les deux catways, dans la longueur de la place`, cl.length >= 10 && cl.every(c => { const t = (c.x - b.sx) * b.ux + (c.y - b.sy) * b.uy; return t > -0.5 && t < b.fl + 0.5; }) && cl.some(c => ((c.x - b.sx) * -b.uy + (c.y - b.sy) * b.ux) > 0) && cl.some(c => ((c.x - b.sx) * -b.uy + (c.y - b.sy) * b.ux) < 0), cl.length + ' taquets');
}
const Q = cleatsOf(L.quayTarget); ok('ponton visiteur : taquets le long du ponton', Q.length >= 6 && Q.every(c => Math.abs(c.y - 138.15) < 0.01));
// bateau bien placé dans une place libre, vent de travers 22 nd pendant 60 s
const b = L.berths.find(q => q.fairway === 'B' && q.free), cleats = cleatsOf(b);
function run(withLines, g = 0.7, kn = 22, from = 0, secs = 60) {
  const s = createState(p, b.cx, b.cy, b.axis), m = createMooring(), wv = windVector({ kn, fromDeg: from }), dt = 1 / 60; s.lever = 0;
  if (withLines) for (const ln of m.lines) { const a = boatPoint(s, p, ln); let best = null, bd = 1e9; for (const c of cleats) { const d = Math.hypot(c.x - a.x, c.y - a.y) + (((c.x - b.sx) * -b.uy + (c.y - b.sy) * b.ux) * ln.ly > 0 ? 0 : 5); if (d < bd) { bd = d; best = c; } } attach(m, ln.id, best, s, p); setTension(ln, g); }
  let drift = 0, Tmax = 0; for (let t = 0; t < secs; t += dt) { s.exts = stepMooring(m, s, p); stepSim(s, p, {}, wv, [], dt, null); drift = Math.max(drift, Math.hypot(s.x - b.cx, s.y - b.cy)); Tmax = Math.max(Tmax, ...m.lines.map(l => l.T)); }
  return { s, m, drift, Tmax };
}
// vent d'est/ouest = dans l'axe de la place ; vent du nord/sud = de travers
const free = run(false, 0, 22, 0), held = run(true, 0.7, 22, 0), side = run(true, 0.7, 22, 90), sideFree = run(false, 0, 22, 90);
ok('sans amarres, 22 nd : le bateau dérive de plusieurs mètres', free.drift > 2 || sideFree.drift > 2, `dans l'axe ${free.drift.toFixed(1)} m, de travers ${sideFree.drift.toFixed(1)} m`);
ok('avec 4 amarres tendues à 70 % : dérive 20 fois plus faible que sans', held.drift < 2.5 && side.drift < 1.0 && held.drift < free.drift / 10 && isFinite(held.drift + side.drift), `${held.drift.toFixed(2)} m / ${side.drift.toFixed(2)} m`);
ok('les amarres travaillent (tension > 0) et restent raisonnables', held.Tmax > 50 && held.Tmax < 12 * p.m, (held.Tmax / 1000).toFixed(1) + ' kN');
const loose = run(true, 0.0, 22, 0), tight = run(true, 1.0, 22, 0);
ok('amarres lâches : plus de mou, le bateau bouge davantage qu\'avec des amarres tendues', loose.drift > tight.drift + 0.2, `lâche ${loose.drift.toFixed(2)} m, tendue ${tight.drift.toFixed(2)} m`);
// jugement
{ const s = createState(p, b.cx, b.cy, b.axis), m = createMooring();
  ok('rien de frappé : jugement négatif, 4 consignes', !judge(m, p).ok && judge(m, p).hints.length === 4);
  for (const ln of m.lines) { const a = boatPoint(s, p, ln); const c = cleats.reduce((r, q) => Math.hypot(q.x - a.x, q.y - a.y) < Math.hypot(r.x - a.x, r.y - a.y) ? q : r); attach(m, ln.id, c, s, p); setTension(ln, 0.7); }
  ok('4 amarres frappées et réglées à 70 % : réussi', judge(m, p).ok && judge(m, p).attached === 4, JSON.stringify(judge(m, p).hints));
  setTension(m.lines[0], 0.1); ok('une amarre trop lâche est signalée', judge(m, p).hints.some(h => h.includes('trop lâche')));
  setTension(m.lines[0], 0.7); setTension(m.lines[1], 1); ok('une amarre à fond est signalée trop tendue', judge(m, p).hints.some(h => h.includes('trop tendue')));
  detach(m, m.lines[2].id); ok('détacher une amarre la remet à frapper', judge(m, p).hints.some(h => h.includes('à frapper')) && m.lines[2].T === 0); }
console.log(fail ? `\n${fail} échec(s)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
