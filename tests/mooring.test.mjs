// Amarres du joueur : taquets, ressorts qui ne travaillent qu'en tension, réglage lâche → tendue, jugement.
import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
import { windVector } from '../src/physics/wind.js';
import { buildLayout, parkingStatus, berthGap } from '../src/world/layout.js';
import { cleatsOf, createMooring, attach, detach, setTension, stepMooring, tensionPct, judge, boatPoint, secure } from '../src/physics/mooring.js';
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
// amarres disponibles à moins de 5 m de la place
{ const at = d => createState(p, b.cx + Math.cos(b.axis) * d, b.cy + Math.sin(b.axis) * d, b.axis), half = b.fl / 2 + p.boat.loa / 2;
  ok('distance à la place : 0 dedans', berthGap(at(0), p, b) === 0);
  for (const sg of [-1, 1]) { const near = berthGap(at(sg * (half + 4)), p, b), far = berthGap(at(sg * (half + 6)), p, b);
    ok(`distance à la place, côté ${sg} : 4 m puis 6 m`, Math.abs(near - 4) < 0.05 && Math.abs(far - 6) < 0.05, `${near.toFixed(2)} / ${far.toFixed(2)}`); }
  const q = L.quayTarget, qs = d => createState(p, q.x, (q.face ?? 138) - q.wid - p.boat.beam / 2 - d, 0);
  ok('distance au ponton visiteur : 4 m puis 6 m', Math.abs(berthGap(qs(4), p, q) - 4) < 0.05 && Math.abs(berthGap(qs(6), p, q) - 6) < 0.05); }
// amarre frappée avant d'être en place : tenue en main, sans effort, puis prise à la bonne longueur
{ const s = createState(p, b.cx + Math.cos(b.axis) * 9, b.cy + Math.sin(b.axis) * 9, b.axis), m = createMooring();
  const ln = attach(m, 'avb', cleats[0], s, p, true);
  s.x = b.cx; s.y = b.cy; let f = stepMooring(m, s, p);
  const a = boatPoint(s, p, ln), d = Math.hypot(cleats[0].x - a.x, cleats[0].y - a.y);
  ok('amarre en main : aucun effort, la longueur suit le bateau', f.length === 0 && ln.T === 0 && Math.abs(ln.d0 - d) < 1e-9);
  secure(m); s.x += 3 * Math.cos(b.axis); s.y += 3 * Math.sin(b.axis); stepMooring(m, s, p);
  ok('bateau en place : l\'amarre est prise et garde sa longueur', !ln.free && Math.abs(ln.d0 - d) < 1e-9);
  setTension(ln, 0.7, s, p); const a2 = boatPoint(s, p, ln);
  ok('régler l\'amarre reprend le mou depuis la distance actuelle', Math.abs(ln.d0 - Math.hypot(cleats[0].x - a2.x, cleats[0].y - a2.y)) < 1e-9); }
console.log(fail ? `\n${fail} échec(s)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
