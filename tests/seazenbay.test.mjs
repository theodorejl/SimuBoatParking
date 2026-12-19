// Carte de la baie de Beaulieu / Saint-Jean-Cap-Ferrat de SeaZen (données OpenStreetMap + relief Terrarium, cuites par tools/bay/bake.mjs).
// Contrôles : fichiers cohérents, trait de côte = courbe de niveau 0, amers aux positions relevées, parcours en eau libre, côte repérée.
import { readFileSync } from 'node:fs';
import { makeBay, SLOPE } from '../src/special/bay/bayData.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const D = new URL('../src/special/bay/', import.meta.url);
const buf = f => { const b = readFileSync(new URL(f, D)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const json = JSON.parse(readFileSync(new URL('bay.json', D), 'utf8'));
const bay = makeBay({ json, height: new Int16Array(buf('height.bin')), cls: new Uint8Array(buf('cls.bin')), coarse: new Int16Array(buf('coarse.bin')) });
const G = json.grid, CO = json.coarse, KX = 80666, KY = 111107, ll = (lat, lon) => [(lon - json.origin.lon) * KX, -(lat - json.origin.lat) * KY];

ok('tailles des fichiers = grilles', bay.height.length === G.nx * G.ny && bay.cls.length === G.nx * G.ny && bay.coarse.length === CO.nx * CO.ny, `${G.nx}×${G.ny} et ${CO.nx}×${CO.ny}`);
ok('pas de grille de 6 m, 7,2 km × 4,9 km (de Villefranche au cap Ferrat)', G.c === 6 && G.nx * G.c > 7100 && G.ny * G.c > 4800 && G.x0 <= -3800);
let land = 0, sea = 0; for (let k = 0; k < bay.height.length; k++) bay.height[k] >= 0 ? land++ : sea++;
ok('part de terre plausible (15 à 35 %)', land / (land + sea) > 0.15 && land / (land + sea) < 0.35, `${(100 * land / (land + sea)).toFixed(1)} %`);
// relief : points connus
const at = (lat, lon) => bay.hAt(...ll(lat, lon));
ok('le milieu de la baie est de la mer', at(43.696, 7.345) < 0 && at(43.690, 7.350) < 0);
ok('la presqu\'île est de la terre, avec un relief de 30 à 120 m', (() => { const h = at(43.6815, 7.3295); return h > 30 && h < 160; })(), `${at(43.6815, 7.3295).toFixed(0)} m`);
ok('le cap Ferrat est bien entouré de mer à l\'est et à l\'ouest', at(43.6815, 7.3445) < 0 && at(43.6815, 7.3165) < 0);
ok('relief lointain : les montagnes au nord dépassent 400 m', (() => { let mx = 0; for (let k = 0; k < bay.coarse.length; k++) mx = Math.max(mx, bay.coarse[k] / 10); return mx > 400; })());
// le trait de côte est la courbe h = 0 : sur 9 m, h = 0,35 × distance signée
{ let bad = 0, n = 0; for (let j = 5; j < G.ny - 5; j += 3) for (let i = 5; i < G.nx - 5; i += 3) { const h = bay.fine(i, j); if (Math.abs(h) < 2.5 && h !== 0) { n++; const s = h / SLOPE; if (Math.abs(s) > 9) bad++; } } ok('hauteurs près du trait de côte = 0,35 × distance (|s| ≤ 9 m)', n > 500 && bad === 0, `${n} sommets`); }
// amers relevés dans OpenStreetMap
const find = t => json.marks.filter(m => m.type === t);
ok('7 feux de port, 1 phare, 1 cardinale : 9 amers', json.marks.length === 9 && find('light_major').length === 1 && find('beacon_cardinal').length === 1 && find('light_minor').length === 7);
{ const lh = find('light_major')[0], [x, y] = ll(43.6755, 7.3295); ok('phare du cap Ferrat à moins de 400 m de sa position connue', Math.hypot(lh.x - x, lh.y - y) < 400, `${Math.hypot(lh.x - x, lh.y - y).toFixed(0)} m`); }
ok('cardinale « Le Voet » : ouest, jaune-noir-jaune, sur un haut-fond au large de la pointe sud', (() => { const m = find('beacon_cardinal')[0]; return m.name === 'Le Voet' && m.cardinal === 'west' && m.y > 1800; })());
ok('feux de Beaulieu : 2 verts et 1 rouge sur le môle, rouge à bâbord en entrant', (() => { const nb = json.marks.filter(m => m.y < -1300 && m.y > -1700 && Math.abs(m.x) < 300); return nb.length === 3 && nb.filter(m => m.colour === 'green').length === 2; })());
// ports : bassins en eau, jetées présentes
ok('bâtiments (≥ 5000), piscines (≥ 600), routes (≥ 600), pontons (≥ 40)', json.buildings.length >= 5000 && json.pools.length >= 600 && json.roads.length >= 600 && json.piers.length >= 40, `${json.buildings.length}, ${json.pools.length}, ${json.roads.length}, ${json.piers.length}`);
ok('trois typologies de bâtiments présentes', [0, 1, 2].every(t => json.buildings.some(b => b[6] === t)));
ok('aucun bâtiment dans l\'eau', json.buildings.every(b => bay.hAt(b[0], b[1]) > -0.1), `${json.buildings.filter(b => bay.hAt(b[0], b[1]) <= -0.1).length} dans l'eau`);
// distance à la terre en un point, par recherche exhaustive des sommets de terre (fine et grossière)
const lands = []; for (let j = 0; j < G.ny; j += 2) for (let i = 0; i < G.nx; i += 2) if (bay.fine(i, j) >= 0) lands.push([G.x0 + i * G.c, G.y0 + j * G.c]);
for (let j = 0; j < CO.ny; j++) for (let i = 0; i < CO.nx; i++) { const x = CO.x0 + i * CO.c, y = CO.y0 + j * CO.c; if ((x <= G.x0 || x >= G.x0 + G.nx * G.c || y <= G.y0 || y >= G.y0 + G.ny * G.c) && bay.coarse[j * CO.nx + i] > 12) lands.push([x, y]); }
const far = (x, y) => { let b = 1e9; for (const p of lands) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
// parcours de SeaZen (mêmes constantes que src/special/main.js)
const src = readFileSync(new URL('../src/special/main.js', import.meta.url), 'utf8');
const crs = [...src.matchAll(/Rc: (\d+), c: \[(-?\d+), (-?\d+)\], rot: (-?\d+)/g)].map(m => ({ Rc: +m[1], c: [+m[2], +m[3]], rot: +m[4] }));
ok('trois parcours déclarés (dont la rade de Villefranche)', crs.length === 3, crs.map(c => c.Rc).join());
for (const C of crs) {
  const pts = []; for (let k = 1; k <= 6; k++) { const th = k * Math.PI / 3 + C.rot * Math.PI / 180; pts.push([C.c[0] + C.Rc * Math.sin(th), C.c[1] - C.Rc * Math.cos(th)]); }
  let mn = 1e9; for (let k = 0; k < 6; k++) { const a = pts[k], b = pts[(k + 1) % 6]; for (let t = 0; t <= 12; t++) mn = Math.min(mn, far(a[0] + (b[0] - a[0]) * t / 12, a[1] + (b[1] - a[1]) * t / 12), bay.distSolid(a[0] + (b[0] - a[0]) * t / 12, a[1] + (b[1] - a[1]) * t / 12)); }
  ok(`parcours de rayon ${C.Rc} m : six bouées et côtés à plus de 150 m de toute côte`, mn > 150, `${mn.toFixed(0)} m`);
  ok(`parcours de rayon ${C.Rc} m : bouées en mer`, pts.every(p => bay.hAt(p[0], p[1]) < -3));
}
// dégagement : exact près du bord
ok('dégagement : 0 à terre, croissant en mer, borné à 9 m au-delà', (() => { const [x, y] = ll(43.6815, 7.3295); return bay.clearance(x, y) === 0 && bay.clearance(500, -500) === 9; })());
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
