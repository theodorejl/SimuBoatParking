// Règle le pilote de démonstration de chaque exercice : essaie des combinaisons de réglages sur la vraie physique et garde la plus sûre.
// usage : node tools/academy-tune.mjs <id d'exercice> [maxEssais]   (écrit src/academy/tuned/<id>.json)
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { LESSONS } from '../src/academy/lessons.js';
import { runLesson, GRIDS } from '../src/academy/runner.js';

const [id, max = '90'] = process.argv.slice(2);
const les = LESSONS.find(l => l.id === id);
if (!les || !GRIDS[les.kind]) { console.log('exercice inconnu ou sans démonstration :', id); process.exit(1); }
const grid = GRIDS[les.kind], keys = Object.keys(grid);
let combos = [{}]; for (const k of keys) { const nx = []; for (const c of combos) for (const v of grid[k]) nx.push({ ...c, [k]: v }); combos = nx; }
let seed = +(process.argv[5] || 4242); const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296; combos.sort(() => rnd() - 0.5);
const file = new URL(`../src/academy/tuned/${id}.json`, import.meta.url), out = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, onlyMissing = process.argv[4] !== 'all';
const seedArg = +(process.argv[5] || 4242);
for (const thr of [0, 1]) {
  if (onlyMissing && out[thr ? 'thruster' : 'plain']) { console.log(`${id} ${thr ? 'avec' : 'sans'} propulseur : déjà réglé, conservé`); continue; }
  const wins = []; let n = 0;
  for (const opt of combos.slice(0, +max)) { if (wins.length >= +(process.env.CAP || 1e9)) break; const r = runLesson(les, opt, { thruster: !!thr }); n++; if (r.ok) wins.push({ opt, t: +r.t.toFixed(0), ang: +r.ang.toFixed(1), lat: r.lat === undefined ? undefined : +r.lat.toFixed(2), off: r.off === undefined ? undefined : +r.off.toFixed(2) }); }
  const score = w => Math.abs(w.lat ?? w.off - 0.4) + w.ang * 0.06 + w.t / 600; wins.sort((a, b) => score(a) - score(b));
  console.log(`${id} ${thr ? 'avec propulseur' : 'sans propulseur'} : ${wins.length}/${n} réussis`, wins[0] ? JSON.stringify(wins[0]) : '');
  if (wins[0]) out[thr ? 'thruster' : 'plain'] = { opt: wins[0].opt, t: wins[0].t, rate: wins.length / n };
}
mkdirSync(new URL('../src/academy/tuned/', import.meta.url), { recursive: true });
writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
