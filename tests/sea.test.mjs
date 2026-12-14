// Navigation au large : le semi-rigide sort du port et va loin, reste dans la zone, touche la côte, le cap et la roche.
import { BOATS } from '../src/physics/boats.js';
import { makeParams } from '../src/physics/boats.js';
import { createState, stepSim, setLevers } from '../src/physics/sim.js';
import { buildLayout } from '../src/world/layout.js';
const dt = 1 / 120, calm = { x: 0, y: 0 };
const rib = BOATS.find(b => b.id === 'rib10'), d41 = BOATS.find(b => b.id === 'd41');
let fail = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const L = buildLayout(5, rib), sea = L.sea, obs = L.obstacles;
const run = (boat, x, y, h, secs, lev = 1) => {
  const p = makeParams(boat, {}), s = createState(p, x, y, h); setLevers(s, lev);
  let ymax = y, nan = false;
  for (let t = 0; t < secs; t += dt) { stepSim(s, p, {}, calm, obs, dt); ymax = Math.max(ymax, s.y); if (!Number.isFinite(s.x + s.y + s.h)) { nan = true; break; } }
  return { s, ymax, nan };
};

// 1) depuis la sortie du chenal, plein gaz 60 s dans 16 directions : jamais de NaN, jamais hors de la zone
{ let bad = 0, far = 0, out = 0;
  for (let k = 0; k < 16; k++) {
    const h = k / 16 * 2 * Math.PI, r = run(rib, (L.gap[0] + L.gap[1]) / 2, 200, h, 60);
    if (r.nan) bad++;
    if (r.s.x < sea.x0 - 3 || r.s.x > sea.x1 + 3 || r.s.y > sea.y1 + 3 || r.s.y < -30) out++;
    if (r.ymax > 700) far++;
  }
  ok('16 caps plein gaz 60 s : pas de NaN', bad === 0, bad + ' NaN');
  ok('reste dans la zone de navigation', out === 0, out + ' sortie(s)');
  ok('va loin au large (y > 700 m)', far >= 3, far + ' cap(s) au-delà de 700 m');
}
// 2) la limite sud arrête le bateau sans compter de choc
{ const r = run(rib, -400, 300, Math.PI / 2, 60);
  ok('limite sud : arrêté au bord', r.s.y < sea.y1 + 1 && r.s.y > sea.y1 - 30, 'y ' + r.s.y.toFixed(1) + ' (bord ' + sea.y1 + ')');
  ok('limite : aucun choc compté', r.s.hits === 0, r.s.hits + ' choc(s)'); }
// 3) le cap à l'est et la roche balisée sont solides (chocs comptés)
{ const cp = L.cape, r = run(rib, cp.x0 - 120, (cp.y0 + cp.y1) / 2 + 40, 0, 20, 0.4);
  ok('cap : on le touche, on ne le traverse pas', r.s.hits > 0 && r.s.x < cp.x0 + 0.5, 'x ' + (r.s.x - cp.x0).toFixed(2) + ' m du bord, ' + r.s.hits + ' choc(s)'); }
{ const rk = L.rock, r = run(d41, (rk.x0 + rk.x1) / 2, rk.y1 + 40, -Math.PI / 2, 60, 1);
  ok('roche : un voilier qui fonce dessus la touche', r.s.hits > 0 && r.s.y > rk.y1 - 0.5, 'y ' + (r.s.y - rk.y1).toFixed(2) + ' m du bord, ' + r.s.hits + ' choc(s)'); }
// 4) l'entrée du port reste libre : on sort du port par le chenal sans rien toucher
{ const r = run(rib, (L.gap[0] + L.gap[1]) / 2, 130, Math.PI / 2, 12, 0.5);
  ok('sortie par le chenal sans choc', r.s.hits === 0 && r.s.y > 230, 'y ' + r.s.y.toFixed(0) + ', ' + r.s.hits + ' choc(s)'); }
process.exit(fail ? 1 : 0);
