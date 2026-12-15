import { placeMarker, fmtDist } from '../src/marker.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const W = 1280, H = 720;
let r = placeMarker(640, 300, true, W, H); ok('visible : à sa place', r.on && r.x === 640 && r.y === 300);
r = placeMarker(2000, 360, true, W, H); ok('à droite hors champ : bord droit, flèche vers la droite', !r.on && r.x > 1100 && r.x < W - 60 && Math.abs(r.y - 360) < 2 && Math.abs(r.ang) < 1, `${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.ang.toFixed(0)}°`);
r = placeMarker(640, -900, true, W, H); ok('en haut hors champ : flèche vers le haut', !r.on && r.y < 140 && r.ang < -89, `${r.y.toFixed(0)} ${r.ang.toFixed(0)}°`);
r = placeMarker(900, 300, false, W, H); ok('derrière la caméra : jamais « visible », côté inversé', !r.on && r.x < 640, r.x.toFixed(0));
r = placeMarker(640, 360, false, W, H); ok('pile derrière : en bas', !r.on && r.y > 560 && r.ang > 89);
for (const [sx, sy] of [[3000, 3000], [-3000, -3000], [3000, -3000], [-3000, 3000]]) { r = placeMarker(sx, sy, true, W, H); ok(`coin ${sx},${sy} : dans l'ellipse, coins libres`, ((r.x - 640) / 570) ** 2 + ((r.y - 360) / 242) ** 2 < 1.001 && r.x > 90 && r.x < 1190 && r.y > 100 && r.y < 620); }
ok('distances', fmtDist(48.4) === '48 m' && fmtDist(1234) === '1,2 km');
process.exit(fail ? 1 : 0);
