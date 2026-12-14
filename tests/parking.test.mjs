import { BOATS, makeParams } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
import { buildLayout, parkingStatus } from '../src/world/layout.js';
import { createDyn, stepDyn } from '../src/physics/dynamics.js';
import { createWind } from '../src/physics/wind.js';
const dt = 1 / 120; let bad = 0;
for (const b of BOATS) {
  const L = buildLayout(5, b), p = makeParams(b, {});
  // le yacht de 30 m n'a pas de place dans les allées (marina dimensionnée sur un 50 pieds) : seulement le ponton visiteur
  const targets = b.type === 'yacht' ? [] : ['A', 'B', 'C'].map(id => [id, L.berths.find(q => q.fairway === id && q.free)]);
  targets.push(['Q', { ...L.quayTarget, alongside: true }]);
  for (const [id, t] of targets) {
    let x, y, h;
    if (t.alongside) { x = t.x; y = 138 - b.beam / 2 - 0.3; h = 0; } else { x = t.xs + t.dir * t.fl / 2; y = t.yc; h = t.axis; }
    const s = createState(p, x, y, h);
    const st0 = parkingStatus(s, p, t);
    const dyn = createDyn(L), w = createWind({ kn: 0, gustPct: 0 });
    for (let k = 0; k < 240; k++) { stepSim(s, p, {}, { x: 0, y: 0 }, L.obstacles, dt, dyn); stepDyn(dyn, w, dt); }
    const st = parkingStatus(s, p, t);
    const ok = st0.inside && st.inside && s.hits === 0 && !s.contactNow;
    console.log((ok ? 'OK   ' : 'FAIL ') + b.name + ' ' + id + (t.clear ? ' jeu ' + (t.clear - b.beam).toFixed(2) + ' m' : '') + ' inside=' + st0.inside + ' contact=' + s.contactNow);
    if (!ok) bad++;
  }
  const fw = L.fairways.map(f => (f.fw / Math.min(b.loa, 15.2)).toFixed(2) + 'L'); console.log('     allées', fw.join(' / '), ' voisins amarrés:', L.moored.length);
}
process.exit(bad ? 1 : 0);
