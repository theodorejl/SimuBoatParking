import { BOATS, makeParams, isRib } from '../src/physics/boats.js';
import { createState, stepSim, setLevers } from '../src/physics/sim.js';
import { buildLayout } from '../src/world/layout.js';
const L = buildLayout(3), dt = 1 / 120; let bad = 0;
// plein gaz vers le quai nord depuis l'allée C : jamais à travers le quai (y = 8) ; un voilier reste plaqué au quai,
// le semi-rigide (≈ 35 nd à l'impact) rebondit mais doit rester dans le port
for (const b of BOATS) {
  const p = makeParams(b, {}), f = L.fairways[2], s = createState(p, f.xc, 100, -Math.PI / 2); setLevers(s, 1); s.u = 3;
  let minY = 1e9;
  for (let t = 0; t < 60; t += dt) { stepSim(s, p, {}, { x: 0, y: 0 }, L.obstacles, dt); minY = Math.min(minY, s.y); }
  const inPort = s.x > 1.5 && s.x < L.world.x1 && s.y > 8 && s.y < 150;
  const ok = isFinite(s.x + s.y) && minY > 8 && inPort && (isRib(b) || s.y < 60);
  console.log(b.name, ok ? 'OK' : 'FAIL', 'fin y=', s.y.toFixed(1), 'x', s.x.toFixed(1), 'y min', minY.toFixed(1), 'chocs', s.hits, 'impact max', s.maxImpact.toFixed(2));
  if (!ok) bad++;
}
// wall crash at speed
{ const p = makeParams(BOATS[4], {}), s = createState(p, 40, 30, -Math.PI / 2); s.lever = 1; s.u = 4; for (let t = 0; t < 30; t += dt) stepSim(s, p, {}, { x: 0, y: 0 }, L.obstacles, dt); console.log('50ft au quai, y=', s.y.toFixed(1), s.y > 8 ? 'OK' : 'FAIL'); if (s.y <= 8) bad++; }
process.exit(bad ? 1 : 0);
