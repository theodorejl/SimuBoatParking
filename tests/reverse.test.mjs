// Marche arrière : vitesse maximale réaliste pour chaque type de bateau, et la marche avant n'est pas modifiée.
import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim } from '../src/physics/sim.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const dt = 1 / 120, calm = { x: 0, y: 0 };
function vmax(b, dir) { const p = makeParams(b, {}), s = createState(p, 0, 0, 0); s.lever = 0; let v = 0; for (let t = 0; t < 120; t += dt) { stepSim(s, p, { thr: dir }, calm, [], dt, null); v = Math.max(v, Math.abs(s.u)); } return v / KN; }
const lim = { voilier: [2.5, 4.5], catamaran: [3.5, 5.5], 'semi-rigide': [5, 9], yacht: [5, 8.5] };
for (const b of BOATS) { const r = vmax(b, -1), [a, c] = lim[b.type]; ok(`${b.id} (${b.type}) : marche arrière max ${r.toFixed(1)} nd, entre ${a} et ${c}`, r >= a && r <= c); }
for (const b of BOATS) { const f = vmax(b, 1), r = vmax(b, -1); ok(`${b.id} : l'arrière reste plus lent que l'avant (${r.toFixed(1)} < ${f.toFixed(1)} nd)`, r < f * 0.85); }
ok('semi-rigide : toujours 119,6 nd vers l\'avant', Math.abs(vmax(BOATS.find(b => b.id === 'rib10'), 1) - 119.6) < 1);
console.log(fail ? `\n${fail} échec(s)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
