// Cuit la baie de Beaulieu / Saint-Jean-Cap-Ferrat pour SeaZen à partir de données ouvertes :
//  - trait de côte, jetées, bâtiments, occupation du sol, routes : © contributeurs OpenStreetMap (ODbL), requêtes Overpass ;
//  - relief : tuiles « Terrarium » (altitudes mondiales agrégées, domaine public / sources ouvertes) zoom 14.
// usage : node tools/bay/bake.mjs <dossier des données brutes> [dossier de sortie]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { decodePNG, elevAt, writePNG } from './png-dem.mjs';
const DATA = process.argv[2], OUT = process.argv[3] || fileURLToPath(new URL('../../src/special/bay/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const J = f => JSON.parse(readFileSync(`${DATA}/${f}.json`, 'utf8'));
// ---------- projection locale : x est, y sud (repère du jeu), origine au milieu de la baie ----------
const LAT0 = 43.6935, LON0 = 7.3380, KX = 80666, KY = 111107;
const px = lon => (lon - LON0) * KX, py = lat => -(lat - LAT0) * KY;
const geo = g => g.map(p => [px(p.lon), py(p.lat)]);
// ---------- grille fine (6 m) ----------
const C = 6, X0 = -3800, Y0 = -2520, NX = Math.ceil((3400 + 3800) / C) + 1, NY = Math.ceil((2400 + 2520) / C) + 1;
const gx = i => X0 + i * C, gy = j => Y0 + j * C, idx = (i, j) => j * NX + i;
// ---------- trait de côte : segments (terre à gauche en regardant le sens du tracé, vue du nord) ----------
const coast = J('coast').elements.map(e => geo(e.geometry));
const segs = []; for (const pl of coast) for (let k = 0; k + 1 < pl.length; k++) segs.push([pl[k][0], pl[k][1], pl[k + 1][0], pl[k + 1][1]]);
// une extrémité de tracé qui s'arrête à moins de 40 m du bord de la grille laisse une brèche : on la prolonge jusqu'au bord
for (const pl of coast) for (const [p, q] of [[pl[0], pl[1]], [pl[pl.length - 1], pl[pl.length - 2]]]) {
  const dx = p[0] - q[0], dy = p[1] - q[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const dEdge = Math.min(p[0] - X0, X0 + (NX - 1) * C - p[0], p[1] - Y0, Y0 + (NY - 1) * C - p[1]);
  if (dEdge > 0 && dEdge < 40) segs.push([p[0], p[1], p[0] + ux * 60, p[1] + uy * 60]);
}
// index spatial des segments (cases de 60 m)
const HB = 60, hash = new Map(), hk = (a, b) => a * 100000 + b;
segs.forEach((s, n) => { const i0 = Math.floor(Math.min(s[0], s[2]) / HB) - 1, i1 = Math.floor(Math.max(s[0], s[2]) / HB) + 1, j0 = Math.floor(Math.min(s[1], s[3]) / HB) - 1, j1 = Math.floor(Math.max(s[1], s[3]) / HB) + 1; for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const k = hk(a, b); (hash.get(k) || hash.set(k, []).get(k)).push(n); } });
// distance signée (m, > 0 sur terre) au trait de côte le plus proche, bornée à lim ; signe par le produit vectoriel (y nord = -y jeu)
function nearest(x, y, lim = 60) {
  const cand = hash.get(hk(Math.floor(x / HB), Math.floor(y / HB))); if (!cand) return null;
  let best = 1e9, sg = 0;
  for (const n of cand) { const [ax, ay, bx, by] = segs[n], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(x - qx, y - qy);
    if (d < best) { best = d; sg = (dx * (-(y - ay)) - (-dy) * (x - ax)) > 0 ? 1 : -1; } }   // composantes en repère nord vers le haut
  return best > lim ? null : { d: best, s: sg };
}
// barrière : segments tracés sur la grille, remplissage de la mer depuis le bord sud
const bar = new Uint8Array(NX * NY);
for (const [ax, ay, bx, by] of segs) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (C * 0.5)));
  for (let t = 0; t <= n; t++) { const i = Math.round((ax + (bx - ax) * t / n - X0) / C), j = Math.round((ay + (by - ay) * t / n - Y0) / C); if (i >= 0 && j >= 0 && i < NX && j < NY) bar[idx(i, j)] = 1; }
}
// épaissir en 8-connexité n'est pas nécessaire : le remplissage est en 4-connexité
const sea = new Uint8Array(NX * NY), stack = [];
for (let i = 0; i < NX; i += 7) { const k = idx(i, NY - 1); if (!bar[k]) { sea[k] = 1; stack.push(k); } }
while (stack.length) { const k = stack.pop(), i = k % NX, j = (k / NX) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NY) continue; const q = idx(a, b); if (!sea[q] && !bar[q]) { sea[q] = 1; stack.push(q); } } }
// ---------- altitudes ----------
const tiles = new Map(); const Z = 14, tileX = lon => (lon + 180) / 360 * 2 ** Z, tileY = lat => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** Z; };
function demAt(x, y) {
  const lon = LON0 + x / KX, lat = LAT0 - y / KY, fx = tileX(lon) * 256, fy = tileY(lat) * 256, i0 = Math.floor(fx - 0.5), j0 = Math.floor(fy - 0.5), tx = fx - 0.5 - i0, ty = fy - 0.5 - j0;
  const at = (i, j) => { const X = Math.floor(i / 256), Y = Math.floor(j / 256), k = X + '_' + Y; let im = tiles.get(k); if (im === undefined) { const f = `${DATA}/t_${X}_${Y}.png`; im = existsSync(f) ? decodePNG(f) : null; tiles.set(k, im); } return im ? Math.max(0, elevAt(im, i - X * 256, j - Y * 256)) : 0; };
  return (at(i0, j0) * (1 - tx) + at(i0 + 1, j0) * tx) * (1 - ty) + (at(i0, j0 + 1) * (1 - tx) + at(i0 + 1, j0 + 1) * tx) * ty;
}
// lissage léger du relief (ses tuiles sont à ~9 m par pixel) : moyenne 3×3 sur la grille
const dem = new Float32Array(NX * NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) dem[idx(i, j)] = demAt(gx(i), gy(j));
const dem2 = new Float32Array(NX * NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let s = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < NX && jj < NY) { s += dem[idx(ii, jj)]; n++; } } dem2[idx(i, j)] = s / n; }
// ---------- hauteur finale par sommet, distance signée ----------
const H = new Int16Array(NX * NY), SD = new Float32Array(NX * NY), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  const k = idx(i, j), x = gx(i), y = gy(j), nr = nearest(x, y), land = !sea[k];
  let s; if (nr) { s = nr.d * (nr.d < 3.2 ? nr.s : (land ? 1 : -1)); } else s = land ? 60 : -60;   // près du trait : signe local, au-delà : signe du remplissage
  SD[k] = s;
  let h;
  if (s <= 0) h = s > -9 ? 0.35 * s : -3.15 - Math.min(12, (-s - 9) * 0.1);
  else { const t = sm(0, 25, s), base = 0.35 * s, hl = Math.max(dem2[k], base); h = base * (1 - t) + hl * t; }
  H[k] = Math.round(h * 20);   // 5 cm
}
writeFileSync(`${OUT}/height.bin`, Buffer.from(H.buffer));
// aperçu
{ const W = NX, Hh = NY, img = Buffer.alloc(W * Hh * 3);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const k = idx(i, j), h = H[k] / 20, o = k * 3; if (h < 0) { img[o] = 40; img[o + 1] = 90 + Math.max(-60, h * 8); img[o + 2] = 150; } else { const v = Math.min(255, 90 + h * 1.2); img[o] = v; img[o + 1] = Math.min(255, v + 30); img[o + 2] = v - 30; } }
  writePNG(`${DATA}/overview_h.png`, W, Hh, img); }
console.log('grille', NX, 'x', NY, 'segments de côte', segs.length, 'terre %', (100 * (1 - sea.reduce((a, b) => a + b, 0) / sea.length)).toFixed(1));
export { NX, NY, X0, Y0, C, px, py, geo, J, DATA, OUT, SD, H, idx, gx, gy, nearest, dem2 };

// =====================================================================================================================
// Partie 2 : occupation du sol, bâtiments, piscines, routes, jetées, amers
// =====================================================================================================================
const CLS = { sol: 0, foret: 1, maquis: 2, jardin: 3, plage: 4, roche: 5, culture: 6, urbain: 7, BATI: 128 };
const cls = new Uint8Array(NX * NY);
function fillPoly(poly, val, only) {   // remplissage pair-impair aux sommets de la grille
  let ymin = 1e9, ymax = -1e9; for (const p of poly) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }
  const j0 = Math.max(0, Math.ceil((ymin - Y0) / C)), j1 = Math.min(NY - 1, Math.floor((ymax - Y0) / C));
  for (let j = j0; j <= j1; j++) {
    const y = gy(j), xs = [];
    for (let k = 0; k < poly.length - 1; k++) { const a = poly[k], b = poly[k + 1]; if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let n = 0; n + 1 < xs.length; n += 2) { const i0 = Math.max(0, Math.ceil((xs[n] - X0) / C)), i1 = Math.min(NX - 1, Math.floor((xs[n + 1] - X0) / C)); for (let i = i0; i <= i1; i++) { const k = idx(i, j); if (!only || only(cls[k])) cls[k] = (cls[k] & 128) | val; } }
  }
}
const landEls = J('land').elements;
const classOf = t => t.natural === 'beach' || t.natural === 'sand' ? CLS.plage : t.natural === 'wood' || t.landuse === 'forest' ? CLS.foret : t.natural === 'scrub' || t.natural === 'heath' ? CLS.maquis
  : t.natural === 'bare_rock' || t.natural === 'cliff' ? CLS.roche : t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'grass' || t.landuse === 'cemetery' ? CLS.jardin : t.landuse === 'greenhouse_horticulture' ? CLS.culture
  : (t.landuse === 'residential' || t.landuse === 'industrial' || t.landuse === 'railway' || t.landuse === 'military' || t.landuse === 'brownfield' || t.leisure === 'pitch') ? CLS.urbain : -1;
const order = e => { const t = e.tags; return t.landuse ? 0 : t.natural ? 1 : 2; };
for (const e of [...landEls].sort((a, b) => order(a) - order(b))) {
  const v = classOf(e.tags); if (v < 0) continue;
  if (e.type === 'way' && e.geometry) fillPoly(geo(e.geometry), v);
  else if (e.type === 'relation') for (const m of e.members) if (m.role === 'outer' && m.geometry) fillPoly(geo(m.geometry), v);
}
// ---------- bâtiments ----------
const bEls = J('build').elements, B = [], pools = [];
function polyInfo(g) {   // aire, centre, rectangle englobant d'orientation minimale
  const pts = g.slice(0, -1); if (pts.length < 3) return null; let A = 0, cx = 0, cy = 0;
  for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], cr = a[0] * b[1] - b[0] * a[1]; A += cr; cx += (a[0] + b[0]) * cr; cy += (a[1] + b[1]) * cr; }
  if (Math.abs(A) < 1e-6) return null; cx /= 3 * A; cy /= 3 * A; A = Math.abs(A) / 2;
  let best = null;
  for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], th = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(th), s = Math.sin(th);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of pts) { const u = (p[0] - cx) * c + (p[1] - cy) * s, v = -(p[0] - cx) * s + (p[1] - cy) * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const ar = (u1 - u0) * (v1 - v0); if (!best || ar < best.ar) best = { ar, th, w: u1 - u0, d: v1 - v0, mu: (u0 + u1) / 2, mv: (v0 + v1) / 2 }; }
  const c = Math.cos(best.th), s = Math.sin(best.th);
  return { A, x: cx + best.mu * c - best.mv * s, y: cy + best.mu * s + best.mv * c, th: best.th, w: best.w, d: best.d };
}
let hs = 12345; const rnd = () => (hs = (hs * 16807) % 2147483647) / 2147483647;
for (const e of bEls) {
  if (!e.geometry) continue; const info = polyInfo(geo(e.geometry)); if (!info || info.A < 10) continue;
  const t = e.tags, k = idx(Math.round((info.x - X0) / C), Math.round((info.y - Y0) / C)); if (info.x < X0 || info.y < Y0 || info.x > X0 + (NX - 1) * C || info.y > Y0 + (NY - 1) * C) continue;
  if (SD[k] < 1.5) continue;
  let h = parseFloat(t.height) || (parseFloat(t['building:levels']) ? parseFloat(t['building:levels']) * 3.1 + 1 : 0);
  const big = info.A > 900, mid = info.A > 240;
  const type = info.A < 40 ? 0 : (t.building === 'house' || t.building === 'detached') ? 0 : (t.building === 'apartments' || t.building === 'hotel' || big) ? (big ? 2 : 1) : mid ? 1 : 0;
  if (!h) h = info.A < 40 ? 3 : type === 0 ? 5.5 + rnd() * 3 : type === 1 ? 11 + rnd() * 6 : 15 + rnd() * 10;
  h = Math.min(h, 60);
  B.push([+info.x.toFixed(1), +info.y.toFixed(1), +info.th.toFixed(3), +info.w.toFixed(1), +info.d.toFixed(1), +h.toFixed(1), type, Math.floor(rnd() * 6)]);
  // emprise réservée aux arbres : sommets de la grille dans le rectangle élargi de 4 m
  const c = Math.cos(info.th), s = Math.sin(info.th), R = Math.hypot(info.w, info.d) / 2 + 5;
  for (let j = Math.max(0, Math.floor((info.y - R - Y0) / C)); j <= Math.min(NY - 1, Math.ceil((info.y + R - Y0) / C)); j++) for (let i = Math.max(0, Math.floor((info.x - R - X0) / C)); i <= Math.min(NX - 1, Math.ceil((info.x + R - X0) / C)); i++) {
    const dx = gx(i) - info.x, dy = gy(j) - info.y, u = dx * c + dy * s, v = -dx * s + dy * c; if (Math.abs(u) < info.w / 2 + 4 && Math.abs(v) < info.d / 2 + 4) cls[idx(i, j)] |= 128; }
}
for (const e of landEls) if (e.tags.leisure === 'swimming_pool' && e.geometry) { const info = polyInfo(geo(e.geometry)); if (info && info.A > 6 && info.A < 400) pools.push([+info.x.toFixed(1), +info.y.toFixed(1), +info.th.toFixed(3), +info.w.toFixed(1), +info.d.toFixed(1)]); }
// zone urbaine : tout sommet à moins de 22 m d'un bâtiment sans classe devient « urbain » (jardins, cours, rues)
{ const mark = new Uint8Array(NX * NY); const R = Math.ceil(22 / C);
  for (const b of B) { const ci = Math.round((b[0] - X0) / C), cj = Math.round((b[1] - Y0) / C); for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) if (i >= 0 && j >= 0 && i < NX && j < NY && Math.hypot(i - ci, j - cj) * C < 22 + Math.hypot(b[3], b[4]) / 2) mark[idx(i, j)] = 1; }
  for (let k = 0; k < cls.length; k++) if (mark[k] && (cls[k] & 127) === 0) cls[k] |= CLS.urbain; }
writeFileSync(`${OUT}/cls.bin`, Buffer.from(cls.buffer));
// ---------- routes (rubans posés sur le relief) ----------
const ROADW = { primary: 8, primary_link: 6, secondary: 7, secondary_link: 5, tertiary: 6, residential: 5, unclassified: 5, living_street: 4, service: 3, pedestrian: 3 };
const simp = (pl, tol) => { if (pl.length < 3) return pl; const out = [pl[0]]; for (let k = 1; k < pl.length - 1; k++) { const a = out[out.length - 1], b = pl[k], c = pl[k + 1], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1, d = Math.abs(dx * (b[1] - a[1]) - dy * (b[0] - a[0])) / L; if (d > tol) out.push(b); } out.push(pl[pl.length - 1]); return out; };
const roads = []; for (const e of J('roads').elements) { if (!e.geometry) continue; const pl = simp(geo(e.geometry), 0.6).filter(p => p[0] > X0 && p[0] < X0 + NX * C && p[1] > Y0 && p[1] < Y0 + NY * C); if (pl.length < 2) continue; roads.push({ w: ROADW[e.tags.highway] || 4, p: pl.flatMap(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) }); }
// ---------- jetées, môles, pontons ----------
const marine = J('marine').elements, breakw = [], piers = [], quays = [];
for (const e of marine) { if (!e.geometry) continue; const t = e.tags, pl = simp(geo(e.geometry), 0.3).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
  if (t.man_made === 'breakwater') breakw.push(pl); else if (t.man_made === 'pier') piers.push(pl); else if (t.man_made === 'quay') quays.push(pl); }
// ---------- amers (OSM seamark:*) ----------
const marks = [];
for (const e of J('seamark').elements) {
  const t = e.tags, ty = t['seamark:type']; let lat = e.lat, lon = e.lon;
  if (e.type === 'way' && e.geometry) { lat = e.geometry.reduce((a, p) => a + p.lat, 0) / e.geometry.length; lon = e.geometry.reduce((a, p) => a + p.lon, 0) / e.geometry.length; }
  if (lat === undefined) continue;
  const m = { type: ty, x: +px(lon).toFixed(1), y: +py(lat).toFixed(1), name: t['seamark:name'] || t.name || '' };
  if (ty === 'light_minor' || ty === 'light_major') m.colour = t['seamark:light:colour'] || t['seamark:light:1:colour'] || 'white';
  if (ty === 'beacon_cardinal') m.cardinal = t['seamark:beacon_cardinal:category'];
  if (['light_minor', 'light_major', 'beacon_cardinal'].includes(ty) && m.x > X0 + 30) marks.push(m);   // hors grille (port de Nice) : écartés
}
const data = { origin: { lat: LAT0, lon: LON0 }, grid: { x0: X0, y0: Y0, c: C, nx: NX, ny: NY }, buildings: B, pools, roads, breakwaters: breakw, piers, quays, marks,
  attribution: 'Données © contributeurs OpenStreetMap (ODbL) ; relief : tuiles Terrarium (AWS Open Data).' };
writeFileSync(`${OUT}/bay.json`, JSON.stringify(data));
console.log('bâtiments', B.length, 'piscines', pools.length, 'routes', roads.length, 'jetées', breakw.length, 'pontons', piers.length, 'amers', marks.length);
console.log(marks.map(m => `${m.type} ${m.name} ${m.colour || m.cardinal || ''} (${m.x},${m.y})`).join('\n'));

// ---------- relief lointain (grille de 30 m, tuiles zoom 12) : arrière-pays montagneux ----------
{ const CC = 30, cx0 = -6000, cy0 = -9500, cnx = Math.ceil((6500 + 6000) / CC) + 1, cny = Math.ceil((3000 + 9500) / CC) + 1, Zc = 12, ct = new Map();
  const tX = lon => (lon + 180) / 360 * 2 ** Zc, tY = lat => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** Zc; };
  const at = (i, j) => { const X = Math.floor(i / 256), Y = Math.floor(j / 256), k = X + '_' + Y; let im = ct.get(k); if (im === undefined) { const f = `${DATA}/c12_${X}_${Y}.png`; im = existsSync(f) ? decodePNG(f) : null; ct.set(k, im); } return im ? Math.max(0, elevAt(im, i - X * 256, j - Y * 256)) : 0; };
  const out = new Int16Array(cnx * cny);
  for (let j = 0; j < cny; j++) for (let i = 0; i < cnx; i++) { const x = cx0 + i * CC, y = cy0 + j * CC, lon = LON0 + x / KX, lat = LAT0 - y / KY, fx = tX(lon) * 256 - 0.5, fy = tY(lat) * 256 - 0.5, i0 = Math.floor(fx), j0 = Math.floor(fy), tx = fx - i0, ty = fy - j0;
    const h = (at(i0, j0) * (1 - tx) + at(i0 + 1, j0) * tx) * (1 - ty) + (at(i0, j0 + 1) * (1 - tx) + at(i0 + 1, j0 + 1) * tx) * ty; out[j * cnx + i] = Math.round((h < 1.2 ? -3 : h) * 10); }
  writeFileSync(`${OUT}/coarse.bin`, Buffer.from(out.buffer)); data.coarse = { x0: cx0, y0: cy0, c: CC, nx: cnx, ny: cny }; writeFileSync(`${OUT}/bay.json`, JSON.stringify(data)); console.log('relief lointain', cnx, cny);
}
