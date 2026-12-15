// Allée D en L : couloir d'entrée vers le nord, coude vers l'est, places perpendiculaires des deux côtés du bras.
import { buildLayout, parkingStatus } from '../src/world/layout.js';
import { BOATS, makeParams } from '../src/physics/boats.js';
import { createState } from '../src/physics/sim.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const d41 = BOATS.find(b => b.id === 'd41');
for (const seed of [1, 5, 9]) {
  const L = buildLayout(seed, d41), D = L.fairways.find(f => f.id === 'D'), bs = L.berths.filter(b => b.fairway === 'D');
  if (seed === 1) {
    ok('4 allées de largeurs différentes', L.fairways.length === 4 && new Set(L.fairways.map(f => f.fw.toFixed(1))).size === 4, L.fairways.map(f => f.id + ' ' + f.fw.toFixed(1) + ' m').join(' · '));
    ok('allée D : 9 places perpendiculaires (5 nord, 4 sud)', bs.length === 9 && bs.filter(b => b.uy === 1).length === 5 && bs.filter(b => b.uy === -1).length === 4);
    ok('au moins 3 places libres en D', bs.filter(b => b.free).length >= 3);
    ok('couloir d\'entrée ouvert au sud, bras fermé à l\'est (pas de passage direct au bras)', !L.obstacles.some(o => o.x0 < D.xc && o.x1 > D.xc && o.y0 < D.yBot - 1 && o.y1 > D.yBot - 3 && o.kind !== 'limite') );
    // le bras est atteignable seulement par le couloir : depuis le couloir (x = D.xc, y = bas) vers le coude puis l'est, sans obstacle
    const free = (x, y) => !L.obstacles.some(o => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1);
    const ym = (D.arm.y0 + D.arm.y1) / 2; let path = true;
    for (let y = D.yBot; y >= ym; y -= 0.5) path = path && free(D.xc, y);
    for (let x = D.xc; x <= D.arm.x1 - 1; x += 0.5) path = path && free(x, ym);
    ok('trajet libre : couloir vers le nord, coude, bras vers l\'est', path);
    ok('on ne peut pas aller directement du bassin au bras (paroi est du couloir)', !free(D.x1 + 1, D.yBot - 2));
  }
  // chaque place : le bateau du joueur parfaitement placé est « amarré », décalé de 2 m ou tourné il ne l'est pas
  const b = bs.find(q => q.free), p = makeParams(d41, {});
  const s = createState(p, b.cx, b.cy, b.axis);
  const st = parkingStatus(s, p, b), s2 = createState(p, b.cx + 2.5 * (-b.uy || 1), b.cy, b.axis), s3 = createState(p, b.cx, b.cy, b.axis + 0.5);
  ok(`graine ${seed} : place ${b.id} bien placée = amarré`, st && st.inside, JSON.stringify({ lat: +st.lat.toFixed(2), ang: +st.angDeg.toFixed(1) }));
  ok(`graine ${seed} : décalé latéralement ou de travers = non amarré`, !parkingStatus(s2, p, b).inside && !parkingStatus(s3, p, b).inside);
  ok(`graine ${seed} : bateaux voisins dans leurs places, dans l'axe`, L.moored.filter(m => bs.some(q => q.id === m.berth)).every(m => { const q = bs.find(q => q.id === m.berth); const lat = Math.abs((m.x - q.sx) * -q.uy + (m.y - q.sy) * q.ux); return lat < 0.3; }));
}
console.log(fail ? `\n${fail} échec(s)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
