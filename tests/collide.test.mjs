import { BOATS, makeParams } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
import { buildLayout } from '../src/world/layout.js';
const L = buildLayout(3), dt = 1 / 120; let bad = 0;
for (const b of BOATS) {
  const p = makeParams(b, {}), f = L.fairways[2], s = createState(p, f.xc, 100, -Math.PI / 2); s.lever = 1; s.u = 3;
  let maxPen = 0;
  for (let t = 0; t < 60; t += dt) { stepSim(s, p, {}, { x: 0, y: 0 }, L.obstacles, dt); }
  const ok = s.y > 8 + 0 && isFinite(s.x + s.y) && s.y < 60;
  console.log(b.name, ok ? 'OK' : 'FAIL', 'stopped at y=', s.y.toFixed(1), 'x', s.x.toFixed(1), 'hits', s.hits, 'maxImpact', s.maxImpact.toFixed(2));
  if (!ok) bad++;
}
// wall crash at speed
{ const p = makeParams(BOATS[4], {}), s = createState(p, 40, 30, -Math.PI / 2); s.lever = 1; s.u = 4; for (let t = 0; t < 30; t += dt) stepSim(s, p, {}, { x: 0, y: 0 }, L.obstacles, dt); console.log('50ft au quai, y=', s.y.toFixed(1), s.y > 8 ? 'OK' : 'FAIL'); if (s.y <= 8) bad++; }
process.exit(bad ? 1 : 0);
