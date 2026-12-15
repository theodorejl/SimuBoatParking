// Trafic : 10 minutes simulées. Pas de NaN, pas de recouvrement entre bateaux, personne dans un obstacle, places jamais en double,
// flux d'arrivées et de départs, arrêt devant le joueur, et rien en mode « aucun ».
import { buildLayout } from '../src/world/layout.js';
import { BOATS } from '../src/physics/boats.js';
import { createTraffic, reserveBerths, stepTraffic, TRAFFIC_MODES } from '../src/physics/traffic.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const DT = 1 / 20, d41 = BOATS.find(b => b.id === 'd41');
// écart réel entre deux coques : mini sur les cercles de collision (le joueur est approché par une rangée de cercles de rayon B/2)
const circ = b => { const c = Math.cos(b.h), s = Math.sin(b.h), cs = b.p ? b.p.circles : Array.from({ length: 5 }, (_, i) => ({ x: (i - 2) * b.L / 5, r: b.B / 2 }));
  return cs.map(q => ({ x: b.x + q.x * c, y: b.y + q.x * s, r: q.r })); };
const gap = (a, b) => { let m = 1e9; for (const p of circ(a)) for (const q of circ(b)) m = Math.min(m, Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r); return m; };

function run(mode, seconds, playerFn, seed = 3) {
  const layout = buildLayout(seed, d41), target = layout.berths.find(b => b.free);
  const berths = reserveBerths(layout, mode, target), tr = createTraffic(layout, mode, { seed, player: playerFn(0) });
  const r = { tr, layout, berths, target, minSep: 1e9, nan: 0, inObst: 0, dbl: 0, maxAct: 0, minPlayer: 1e9, speedMax: 0, clearance: 1e9 };
  const solid = layout.obstacles.filter(o => ['catway', 'ponton', 'digue', 'côte', 'roche', 'quai'].includes(o.kind));
  for (let t = 0; t < seconds; t += DT) {
    const pl = playerFn(t); stepTraffic(tr, DT, pl);
    r.maxAct = Math.max(r.maxAct, tr.boats.length);
    const seen = new Set();
    for (const b of tr.boats) {
      if (![b.x, b.y, b.h, b.vx, b.vy].every(Number.isFinite)) r.nan++;
      r.speedMax = Math.max(r.speedMax, Math.hypot(b.vx, b.vy));
      if (solid.some(o => b.x > o.x0 && b.x < o.x1 && b.y > o.y0 && b.y < o.y1)) r.inObst++;
      if (b.berth && b.berth.tr.boat === b) { if (seen.has(b.berth)) r.dbl++; seen.add(b.berth); }
      if (pl) r.minPlayer = Math.min(r.minPlayer, gap(b, pl));
    }
    for (let i = 0; i < tr.boats.length; i++) for (let j = i + 1; j < tr.boats.length; j++) { const a = tr.boats[i], b = tr.boats[j];
      { const g = gap(a, b); if (g < r.minSep) { r.minSep = g; r.worst = [a.tag + ' ' + a.leg?.k + ' ' + a.x.toFixed(0) + ',' + a.y.toFixed(0), b.tag + ' ' + b.leg?.k + ' ' + b.x.toFixed(0) + ',' + b.y.toFixed(0)]; } } }
  }
  return r;
}
const far = () => ({ x: 400, y: 1000, h: 0, L: 12.4, B: 4 });

// 1) mode « aucun » : rien
{ const r = run('none', 120, far); ok('aucun : aucun bateau, aucune place réservée', r.tr.boats.length === 0 && r.berths.length === 0 && r.tr.stats.spawned === 0); }
// 2) trafic intense, 10 minutes
{ const r = run('int', 600, far), s = r.tr.stats;
  ok('intense : aucune valeur non numérique', r.nan === 0);
  ok('intense : au plus 8 places réservées, jamais celle du joueur', r.berths.length === 8 && !r.berths.includes(r.target) && r.berths.every(b => !b.free && b.reserved));
  ok('intense : plusieurs arrivées et départs en 10 min', s.arrived >= 1 && s.departed >= 2 && s.arrived + s.departed >= 4, `arrivées ${s.arrived}, départs ${s.departed}, passages ${s.passed}, créés ${s.spawned}`);
  ok('intense : plafond de bateaux respecté', r.maxAct <= TRAFFIC_MODES.int.maxActive + r.berths.length + 2, 'max ' + r.maxAct + ' simultanés');
  ok('intense : pas de recouvrement entre bateaux', r.minSep > 0.3, 'écart mini ' + r.minSep.toFixed(1) + ' m entre coques ' + (r.worst || ''));
  ok('intense : jamais au centre d\'un obstacle (catway, ponton, digue, côte)', r.inObst === 0, r.inObst + ' pas');
  ok('intense : une place n\'a jamais deux bateaux', r.dbl === 0);
  ok('intense : vitesse max cohérente (≤ 16 nd)', r.speedMax <= 16 * 0.5144 + 0.2, (r.speedMax / 0.5144).toFixed(1) + ' nd'); }
// 3) modéré : moins que l'intense
{ const m = run('mod', 600, far), i = run('int', 600, far);
  ok('modéré : moins de manœuvres que l\'intense', m.tr.stats.spawned < i.tr.stats.spawned && m.berths.length === 3, `créés ${m.tr.stats.spawned} contre ${i.tr.stats.spawned}`); }
// 4) le trafic s'arrête devant le joueur (immobile dans l'allée), sans le toucher
{ const layout = buildLayout(5, d41), f = layout.fairways[0], target = layout.berths.find(b => b.free && b.fairway !== 'A');
  const pl = { x: f.xc + 3, y: 90, h: -Math.PI / 2, L: 12.4, B: 4 };
  const berths = reserveBerths(layout, 'int', target), tr = createTraffic(layout, 'int', { seed: 9, player: pl });
  let minGap = 1e9;
  for (let t = 0; t < 900; t += DT) { stepTraffic(tr, DT, pl); for (const b of tr.boats) minGap = Math.min(minGap, gap(b, pl)); }
  ok('joueur immobile dans une allée : jamais touché', minGap > 0.5, 'écart mini ' + minGap.toFixed(1) + ' m, bloqués ' + tr.stats.blocked + ' fois'); }
process.exit(fail ? 1 : 0);
