// Multijoueur de SeaZen : géométrie des portes (franchissement, parcours en eau libre à plus de 150 m de la terre, durée plausible).
import { readFileSync } from 'node:fs';
import { makeBay } from '../src/special/bay/bayData.js';
import { crossing, sinuous, loop } from '../src/multi/courses.js';
import { SOLAR_BOAT as P, createSolarState, stepSolar, withPower, KN, bestTrim } from '../src/physics/solar.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const D = new URL('../src/special/bay/', import.meta.url);
const buf = f => { const b = readFileSync(new URL(f, D)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const json = JSON.parse(readFileSync(new URL('bay.json', D), 'utf8'));
const bay = makeBay({ json, height: new Int16Array(buf('height.bin')), cls: new Uint8Array(buf('cls.bin')), coarse: new Int16Array(buf('coarse.bin')) });
const G = json.grid, lands = []; for (let j = 0; j < G.ny; j += 3) for (let i = 0; i < G.nx; i += 3) if (bay.fine(i, j) >= 0) lands.push(G.x0 + i * G.c, G.y0 + j * G.c);
const far = (x, y) => { let b = 1e18; for (let k = 0; k < lands.length; k += 2) { const d = (lands[k] - x) ** 2 + (lands[k + 1] - y) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
const C = sinuous(), M = loop();
ok('course : 14 portes ou plus, longueur 0,8 à 1,0 km (2 à 2 min 30)', C.gates.length >= 14 && C.length > 800 && C.length < 1000, `${C.gates.length} portes, ${Math.round(C.length)} m`);
ok('course : toutes les portes à plus de 150 m de la terre', C.gates.every(g => far(g.c.x, g.c.y) > 150) && bay.hAt(C.gates[0].c.x, C.gates[0].c.y) < 0, `${Math.round(Math.min(...C.gates.map(g => far(g.c.x, g.c.y))))} m`);
ok('course : départ et tracé en eau libre', C.starts(4).every(p => far(p.x, p.y) > 150));
ok('tour de Magali : 6 portes + arrivée, cercle de 130 m (≈ 800 m), à plus de 150 m de la terre', M.gates.length === 7 && Math.abs(M.length - 817) < 5 && M.gates.every(g => far(g.c.x, g.c.y) > 150) && Math.min(...Array.from({ length: 72 }, (_, k) => far(M.centre.x + (M.R + 40) * Math.cos(k * Math.PI / 36), M.centre.y + (M.R + 40) * Math.sin(k * Math.PI / 36)))) > 150);
{ const C3 = sinuous(300, -300, 3), M3 = loop(900, -300, 390), ring = Array.from({ length: 72 }, (_, k) => far(M3.centre.x + 430 * Math.cos(k * Math.PI / 36), M3.centre.y + 430 * Math.sin(k * Math.PI / 36)));
  ok('échelle ×3 (moteur de 1 100 kW) : course de 2,5 à 3,2 km et tour de 2,4 km, toujours à plus de 150 m de la terre', C3.length > 2500 && C3.length < 3200 && Math.abs(M3.length - 2451) < 10 && C3.gates.every(g => far(g.c.x, g.c.y) > 150) && Math.min(...ring) > 150 && C3.starts(8).every(p => far(p.x, p.y) > 150) && M3.starts(8).every(p => far(p.x, p.y) > 150), `${Math.round(C3.length)} m`); }
const g0 = C.gates[0];
ok('franchissement dans le bon sens = +1, à contresens = −1, à côté = 0', crossing(g0.c.x - 5, g0.c.y, g0.c.x + 5, g0.c.y, g0) === 1 && crossing(g0.c.x + 5, g0.c.y, g0.c.x - 5, g0.c.y, g0) === -1 && crossing(g0.c.x - 5, g0.c.y + 40, g0.c.x + 5, g0.c.y + 40, g0) === 0);
ok('porte large de 36 m : on passe à 17 m du centre, pas à 19 m', crossing(g0.c.x - 5, g0.c.y + 17, g0.c.x + 5, g0.c.y + 17, g0) === 1 && crossing(g0.c.x - 5, g0.c.y + 19, g0.c.x + 5, g0.c.y + 19, g0) === 0);
ok('chaque porte suit la précédente de moins de 130 m (aucun saut)', C.gates.every((g, i) => i === 0 || Math.hypot(g.c.x - C.gates[i - 1].c.x, g.c.y - C.gates[i - 1].c.y) < 130));
ok('8 places de départ distinctes, en eau libre', (() => { const a = C.starts(8), b = M.starts(8); return new Set(a.map(p => p.x + ',' + p.y)).size === 8 && new Set(b.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1))).size === 8 && [...a, ...b].every(p => far(p.x, p.y) > 150); })());
ok('4 places de départ distinctes, derrière la première porte', (() => { const s = C.starts(4); return s.length === 4 && new Set(s.map(p => p.y)).size === 4 && s.every(p => p.x < g0.c.x); })());
// code secret : +30 % de puissance → vitesse maxi plus haute (la table de résistance est partagée avec la coque d'origine)
{ P.pMax = 50; const top = p => { const s = createSolarState(0, 0, 0, 20); for (let i = 0; i < 120 * 80; i++) stepSolar(s, { elev: 60, cloudK: 1, wind: { x: 0, y: 0 } }, { steer: 0, dThr: 0.01, thrSet: i === 0 ? 1 : null, dTrim: 0, trimSet: s.speed / KN > 3 ? bestTrim(s.u).best : null }, 1 / 120, p); return s.speed / KN; };
  const a = top(P), b = top(withPower(P, 1.3)), a2 = top(P); ok('+30 % de puissance : vitesse maxi plus haute de 2 à 5 nœuds', b - a > 2 && b - a < 5, `${a.toFixed(1)} → ${b.toFixed(1)} nd`); ok('la variante de puissance ne change pas le bateau d\'origine (même vitesse avant et après)', Math.abs(a - a2) < 1e-9); }
console.log(fail ? `${fail} ÉCHEC(S)` : 'Tout est bon'); process.exit(fail ? 1 : 0);
