// Carte de la baie (Beaulieu / Saint-Jean-Cap-Ferrat) : deux ports côte à côte, mêmes règles que la marina d'origine.
import { buildBay, shiftLayout, BAY_PORTS } from '../src/world/bay.js';
import { buildLayout } from '../src/world/layout.js';
import { BOATS } from '../src/physics/boats.js';
import { createTraffic, reserveBerths, stepTraffic } from '../src/physics/traffic.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const d41 = BOATS.find(b => b.id === 'd41'), c50 = BOATS.find(b => b.id === 'c50'), rib = BOATS.find(b => b.id === 'rib10'), yacht = BOATS.find(b => b.loa > 20);
const SOLID = ['catway', 'ponton', 'digue', 'côte', 'roche', 'quai'];
const inside = (o, x, y) => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1;

// 1) le décalage est exact : un port décalé de dx = le même port construit puis translaté
{ const A = buildLayout(5, d41, { bare: true }), B = buildLayout(5, d41, { bare: true }); shiftLayout(B, -300);
  const same = A.berths.every((b, i) => Math.abs(B.berths[i].cx - (b.cx - 300)) < 1e-9 && Math.abs(B.berths[i].lab.x - (b.lab.x - 300)) < 1e-9 && B.berths[i].cy === b.cy)
    && A.moored.every((m, i) => Math.abs(B.moored[i].x - (m.x - 300)) < 1e-9 && B.moored[i].anchors.every((a, k) => Math.abs(a.ax - (m.anchors[k].ax - 300)) < 1e-9))
    && A.obstacles.every((o, i) => Math.abs(B.obstacles[i].x0 - (o.x0 - 300)) < 1e-9 && B.obstacles[i].y0 === o.y0) && Math.abs(B.gap[0] - (A.gap[0] - 300)) < 1e-9
    && A.buoys.every((q, i) => Math.abs(B.buoys[i].x - (q.x - 300)) < 1e-9);
  ok('décalage d\'une marina : places, amarres, obstacles, bouées et passe suivent', same);
  ok('le layout d\'origine n\'est pas modifié par les options (bare=false garde la côte, le cap et l\'îlot)', buildLayout(5, d41).obstacles.some(o => o.kind === 'roche') && buildLayout(5, d41).sea && !A.obstacles.some(o => o.kind === 'roche')); }

for (const port of ['beaulieu', 'stjean']) for (const boat of [d41, c50, rib, yacht]) {
  const L = buildBay(5, boat, port), nm = `${port}/${boat.id}`, P = L.ports[port === 'stjean' ? 1 : 0];
  // 2) deux ports distincts, séparés par une presqu'île, le primaire est celui choisi
  ok(`${nm} : deux ports séparés par ≥ 160 m de terre`, L.ports.length === 2 && L.ports[0].ox - (L.ports[1].ox + L.ports[1].X1) >= 160 - 1e-9);
  ok(`${nm} : la passe, les places et le ponton visiteur sont ceux du port choisi`, Math.abs(L.gap[0] - (P.ox + P.gap[0])) < 1e-9 && L.berths.every(b => b.sx >= P.ox && b.sx <= P.ox + P.X1) && L.visitor.x0 >= P.ox && L.visitor.x1 <= P.ox + P.X1 + 1);
  ok(`${nm} : le ponton visiteur et la cible d'accostage sont dans le bon port`, L.quayTarget.x >= P.ox && L.quayTarget.x <= P.ox + P.X1 && L.qSpawn.x > L.quayTarget.x && L.qSpawn.x < P.ox + P.X1);
  // 3) points de départ libres de tout obstacle, passe dégagée jusqu'au large, mouillage inchangé
  const solid = L.obstacles.filter(o => SOLID.includes(o.kind)), cx = (L.gap[0] + L.gap[1]) / 2;
  const sp = [L.qSpawn, L.anchorage.spawn, { x: cx, y: 260 }, ...L.fairways.map(f => L.spawn(f.id))];
  ok(`${nm} : départs (accostage, mouillage, homme à la mer, allées) hors obstacles`, sp.every(p => !solid.some(o => inside(o, p.x, p.y))));
  let clear = true; for (let y = 150; y < 520; y += 2) if (solid.some(o => o.kind !== 'catway' && o.kind !== 'ponton' && inside(o, cx, y))) clear = false;
  ok(`${nm} : la passe ${L.gap.map(v => v.toFixed(0))} est dégagée du quai jusqu'à y = 520 m`, clear);
  ok(`${nm} : les allées sont celles du port (${L.fairways.map(f => f.id).join('')})`, port === 'beaulieu' ? L.fairways.length === 4 : L.fairways.map(f => f.id).join('') === 'ABC');
  // 4) bateaux amarrés et bouées des deux ports sont tous dans la liste de la physique
  ok(`${nm} : bateaux amarrés des deux ports`, L.moored.length >= 40 && L.moored.some(m => m.x < L.ports[1].ox + L.ports[1].X1) && L.moored.some(m => m.x > 0) && L.moored.every(m => Number.isFinite(m.x + m.y)));
  ok(`${nm} : bouées de chenal aux deux passes + cardinale`, L.buoys.filter(q => q.m === 300).length === 8 && L.buoys.some(q => q.type === 'cardinaleS'));
  // 5) géométrie de la baie : presqu'île à l'ouest, cap à l'est, limites douces
  const lim = L.obstacles.filter(o => o.kind === 'limite');
  ok(`${nm} : presqu'île (ouest), cap (est), phare et roche, limites`, L.peninsula.x1 < L.ports[1].ox && L.cape.x0 > L.ports[0].X1 + 200 && L.islet.y0 > L.peninsula.y1 && lim.length === 3 && L.span.x0 === L.ports[1].ox && L.span.x1 === L.ports[0].X1);
  // 6) les places sont sans obstacle solide autre que les catways du port
  const cells = L.berths.filter(b => b.free).every(b => !L.obstacles.some(o => ['digue', 'côte', 'roche', 'quai'].includes(o.kind) && inside(o, b.cx, b.cy)));
  ok(`${nm} : places libres hors terre`, cells);
}

// 7) trafic intense pendant 10 min dans chaque port : mêmes garanties que dans la marina d'origine (dont les passages au large, bornés par la presqu'île)
for (const port of ['stjean', 'beaulieu']) { const L = buildBay(3, d41, port), pl = { x: L.gap[0] + 17, y: 1000, h: 0, L: 12.4, B: 4 };
  const target = L.berths.find(b => b.free); reserveBerths(L, 'int', target); const tr = createTraffic(L, 'int', { seed: 3, player: pl });
  const solid = L.obstacles.filter(o => SOLID.includes(o.kind)); let nan = 0, hit = 0, minSep = 1e9;
  for (let t = 0; t < 600; t += 1 / 20) { stepTraffic(tr, 1 / 20, pl);
    for (const b of tr.boats) { if (![b.x, b.y, b.h].every(Number.isFinite)) nan++; if (solid.some(o => inside(o, b.x, b.y))) hit++; }
    for (let i = 0; i < tr.boats.length; i++) for (let j = i + 1; j < tr.boats.length; j++) minSep = Math.min(minSep, Math.hypot(tr.boats[i].x - tr.boats[j].x, tr.boats[i].y - tr.boats[j].y) - (tr.boats[i].B + tr.boats[j].B) / 2); }
  ok(`${port}, trafic intense : pas de NaN, personne dans un obstacle, bateaux distincts`, nan === 0 && hit === 0 && minSep > 0, `écart ${minSep.toFixed(1)} m`);
  ok(`${port}, trafic intense : des arrivées, départs et passages dans CE port`, tr.stats.arrived + tr.stats.departed >= 4 && tr.stats.passed >= 3, `arrivées ${tr.stats.arrived}, départs ${tr.stats.departed}, passages ${tr.stats.passed}`); }

console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
