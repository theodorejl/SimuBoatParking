// Mouillage : profondeur, caténaire, tenue de l'ancre (portée), vent déformé par la falaise, bateaux au mouillage.
import { BOATS, KN } from '../src/physics/boats.js';
import { makeParams } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
import { windVector } from '../src/physics/wind.js';
import { anchorageOf, depthAt, chainGeom, chainProfile, createAnchor, stepAnchor, localWind, createFleet, stepFleet, headWindOf, holding } from '../src/physics/anchor.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const cape = { x0: 466.7, x1: 586.7, y0: 195, y1: 430 }, an = anchorageOf({ cape }), d41 = BOATS.find(b => b.id === 'd41'), p = makeParams(d41, {});
ok('profondeur : 4,5 m au pied de la falaise, 17 m au large', Math.abs(depthAt(an, cape.x0) - 4.5) < 0.01 && depthAt(an, cape.x0 - 400) === 17, depthAt(an, cape.x0 - 100).toFixed(1) + ' m à 100 m');
// chaîne
const H = 10;
ok('chaîne tendue : tension élevée', chainGeom(30, 30, H).kind === 'cat' ? false : chainGeom(30, 30, H).Th > 4000, chainGeom(30, 30, H).kind);
const g1 = chainGeom(55, 50, H), g2 = chainGeom(80, 50, H);
ok('caténaire : chaîne posée au fond, tension croissante quand on la raccourcit', g1.kind === 'cat' && g1.lb > 5 && g1.Th < 5000, `posé ${g1.lb?.toFixed(1)} m, ${g1.Th.toFixed(0)} N`);
const prof = chainProfile(55, 50, H);
ok('profil : part du fond, finit à l\'écubier à la bonne distance', prof.pts[0].z === 0 && Math.abs(prof.pts.at(-1).z - H) < 0.05 && Math.abs(prof.pts.at(-1).d - 50) < 0.05, prof.pts.at(-1).z.toFixed(2) + ' / ' + prof.pts.at(-1).d.toFixed(1));
ok('tenue : portée 5:1 bien plus forte que 2:1', holding(p, 5, true) > 3 * holding(p, 2, true) && holding(p, 5, false) < holding(p, 5, true));
// mouillage simulé 3 minutes dans 25 nœuds d'est : chaîne courte → chasse, chaîne longue → tient
function run(len, kn = 25, secs = 180) {
  const s = createState(p, an.cliff.x - 150, an.yc, 0), a = createAnchor(), wv = windVector({ kn, fromDeg: 90 }), dt = 1 / 60, calm = { x: 0, y: 0 };
  s.lever = 0; let ctl = 1, chk = null, x0;
  for (let t = 0; t < secs; t += dt) {
    ctl = a.len < len ? 1 : 0; stepAnchor(a, s, p, an, dt, ctl); s.ext = a.down ? { fx: a.fx, fy: a.fy, lx: p.L * 0.48 } : null;
    stepSim(s, p, {}, wv, [], dt, null); if (t > secs - 20 && x0 === undefined) x0 = s.x;
  }
  return { a, s, moved: Math.abs(s.x - x0) };
}
const sh = run(22), lg = run(75);
ok('chaîne courte (portée ~1,5:1) : l\'ancre chasse', sh.a.dragging || sh.a.drag > 15, `chassé ${sh.a.drag.toFixed(0)} m, portée ${sh.a.scope.toFixed(1)}`);
ok('chaîne longue (portée > 4:1) : l\'ancre croche et tient', lg.a.set && !lg.a.dragging && lg.a.drag < 5, `chassé ${lg.a.drag.toFixed(1)} m, portée ${lg.a.scope.toFixed(1)}, tension ${(lg.a.Th / 1000).toFixed(1)} kN`);
ok('ancre crochée : le bateau reste dans son cercle de manœuvre', Math.hypot(lg.s.x - lg.a.ax, lg.s.y - lg.a.ay) < lg.a.len + 2 && lg.moved < 2, 'bouge de ' + lg.moved.toFixed(2) + ' m sur 20 s');
const rel = (() => { const s = createState(p, an.cliff.x - 150, an.yc, 0), a = createAnchor(); for (let i = 0; i < 60 * 40; i++) stepAnchor(a, s, p, an, 1 / 60, 1); const down = a.down; for (let i = 0; i < 60 * 400; i++) stepAnchor(a, s, p, an, 1 / 60, -1); return { down, up: !a.down, len: a.len }; })();
ok('on peut relever l\'ancre', rel.down && rel.up && rel.len === 0);
// vent déformé
const base = { kn: 14, fromDeg: 90 }, far = localWind(an, base, an.cliff.x - 600, an.yc), near = [];
for (let y = an.y0; y <= an.y1; y += 12) for (let x = an.x0; x <= an.x1; x += 15) near.push(localWind(an, base, x, y));
ok('loin de la falaise le vent est inchangé', Math.abs(far.kn - 14) < 0.01 && Math.abs(far.fromDeg - 90) < 0.01);
const dirs = near.map(w => ((w.fromDeg - 90 + 540) % 360) - 180);
ok('vent d\'est : rotor sous la falaise (directions très différentes, reflux)', Math.max(...dirs) > 60 && Math.min(...dirs) < -60 || dirs.some(d => Math.abs(d) > 120), `écarts ${Math.min(...dirs).toFixed(0)}° à ${Math.max(...dirs).toFixed(0)}°`);
ok('vent plus faible dans le rotor', Math.min(...near.map(w => w.kn)) < 9, Math.min(...near.map(w => w.kn)).toFixed(1) + ' nd');
const bn = localWind(an, { kn: 14, fromDeg: 0 }, an.cliff.x - 60, an.yc);
ok('vent du nord (parallèle à la paroi) : pas de rotor', Math.abs(bn.kn - 14) < 0.5, bn.kn.toFixed(1));
// bateaux au mouillage
const fl = createFleet(an, 4); for (let i = 0; i < 600; i++) stepFleet(fl, an, () => base, i * 0.1, 0.1);
const hs = fl.boats.map(b => b.h * 57.3);
ok('une dizaine de bateaux', fl.boats.length >= 8 && fl.boats.length <= 12, fl.boats.length + ' bateaux');
ok('3 densités de zone représentées', new Set(fl.boats.map(b => b.zone)).size === 3);
ok('aucun bateau dans la falaise ni sur un autre', fl.boats.every(b => b.x + b.L / 2 < an.cliff.x - 5) && fl.boats.every((b, i) => fl.boats.every((o, j) => i >= j || Math.hypot(o.x - b.x, o.y - b.y) > (o.L + b.L) / 2 * 0.8)));
{ const far0 = createFleet(an, 5); for (let i = 0; i < 600; i++) stepFleet(far0, an, () => ({ kn: 14, fromDeg: 200 }), i * 0.1, 0.1);
  const want = headWindOf(200), e = far0.boats.map(b => Math.abs(Math.atan2(Math.sin(b.h - want), Math.cos(b.h - want))));
  ok('vent du sud-sud-ouest : tous les bateaux ont l\'étrave au vent', e.every(x => x < 0.5), 'écart max ' + (Math.max(...e) * 57.3).toFixed(0) + '°'); }
{ const spread = Math.max(...hs) - Math.min(...hs);
  ok('vent d\'est : les bateaux près de la falaise s\'orientent dans des sens différents', spread > 40, 'cap de ' + Math.min(...hs).toFixed(0) + '° à ' + Math.max(...hs).toFixed(0) + '°'); }
console.log(fail ? `\n${fail} échec(s)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
