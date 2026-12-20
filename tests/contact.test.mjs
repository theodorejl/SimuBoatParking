// Contact entre bateaux (multijoueur) : ils ne se traversent plus, l'impulsion conserve la quantité de mouvement, le choc de face est détecté
// et le bateau coule au bout de cinq touches puis repart du départ (règle vérifiée sur le code de la partie).
import { readFileSync } from 'fs';
import { contact, segClosest } from '../src/multi/contact.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const boat = (x, y, h, u) => ({ x, y, h, u, v: 0, r: 0, speed: Math.abs(u) }), hull = { L: 7.5, rad: 1.25, m: 1900 };
const mom = (A, B) => [A, B].reduce((s, b) => [s[0] + hull.m * (b.u * Math.cos(b.h) - b.v * Math.sin(b.h)), s[1] + hull.m * (b.u * Math.sin(b.h) + b.v * Math.cos(b.h))], [0, 0]);

ok('segments croisés : distance nulle', (() => { const [a, b, c, d] = segClosest(-1, 0, 1, 0, 0, -1, 0, 1); return Math.hypot(a - c, b - d) < 1e-9; })());
ok('segments parallèles à 2 m', (() => { const [a, b, c, d] = segClosest(-1, 0, 1, 0, -1, 2, 1, 2); return Math.abs(Math.hypot(a - c, b - d) - 2) < 1e-9; })());
ok('bateaux éloignés : pas de contact', contact(boat(0, 0, 0, 5), boat(30, 0, Math.PI, 5), hull, hull) === null);

// face à face à 12 m/s chacun : ils ne se traversent pas, ils repartent l'un de l'autre
{ const A = boat(0, 0, 0, 12), B = boat(40, 0.3, Math.PI, 12); let hit = null, minD = 1e9;
  for (let k = 0; k < 600 && !hit; k++) { A.x += A.u / 120; B.x -= B.u / 120; const c = contact(A, B, hull, hull); if (c && c.closing > 0) hit = c; minD = Math.min(minD, Math.hypot(A.x - B.x, A.y - B.y)); }
  ok('choc de face : détecté, vitesse de rapprochement ≈ 24 m/s', !!hit && Math.abs(hit.closing - 24) < 1.5, hit && hit.closing.toFixed(1));
  ok('choc de face : à l\'arrêt les coques se touchent sans se traverser (centres ≥ 7,5 m)', Math.hypot(A.x - B.x, A.y - B.y) >= 7.4, Math.hypot(A.x - B.x, A.y - B.y).toFixed(2));
  ok('choc de face : ils rebondissent (chacun repart en marche arrière)', A.u < 0 && B.u < 0, `${A.u.toFixed(1)} ${B.u.toFixed(1)}`);
}
// quantité de mouvement conservée (masses égales, pas de frottement dans l'impulsion)
{ const A = boat(0, 0, 0, 10), B = boat(7.0, 1.4, 0.4, 3), p0 = mom(A, B); const c = contact(A, B, hull, hull), p1 = mom(A, B);
  ok('impulsion : contact détecté', !!c && c.closing > 0);
  ok('impulsion : quantité de mouvement conservée', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 1e-6 * hull.m * 10, `${(p1[0] - p0[0]).toFixed(3)} ${(p1[1] - p0[1]).toFixed(3)}`);
  ok('choc décentré : les bateaux se mettent à tourner', Math.abs(A.r) > 0.001 && Math.abs(B.r) > 0.001, `${A.r.toFixed(3)} ${B.r.toFixed(3)}`);
}
// bateau plus lourd (semi-rigide) : le plus léger encaisse le plus
{ const A = boat(0, 0, 0, 0), B = boat(7.6, 0, Math.PI, 8), hb = { L: 10, rad: 1.7, m: 3600 }, ha = { ...hull }; const c = contact(A, B, ha, hb);
  ok('masses différentes : le plus léger (catamaran) est repoussé le plus loin', !!c && Math.abs(A.u) > Math.abs(B.u), `${A.u.toFixed(2)} ${B.u.toFixed(2)}`);
}
// bateaux qui s'éloignent déjà : seulement écartés, aucune impulsion, pas de dégât
{ const A = boat(0, 0, 0, 1), B = boat(3.5, 0, 0, 5), c = contact(A, B, hull, hull); ok('qui s\'éloignent : écartés sans choc', !!c && c.closing === 0 && Math.abs(A.u - 1) < 1e-9, A.u); }

// règles de la partie (lues dans le code)
const mp = readFileSync(new URL('../src/special/multi.js', import.meta.url), 'utf8');
ok('coque : 5 touches', /const HP = 5;/.test(mp) && /hp: HP/.test(mp));
ok('naufrage à 0 touche, puis retour au départ avec coque neuve et parcours remis à zéro', /if \(pl\.hp <= 0\) \{ pl\.sink = SINK_T/.test(mp) && /function respawn/.test(mp) && /pl\.next = 0; pl\.cnt = 0/.test(mp) && /createSolarState\(st\.x, st\.y, st\.h/.test(mp));
ok('dégâts seulement en course, pas pendant le décompte ni après la fin', /m\.phase === 'run' && !m\.done\) hit\(/.test(mp));
ok('protection de 3 s après le retour au départ', /pl\.prot = 3/.test(mp) && /pl\.prot > 0/.test(mp));
ok('jauge de coque au HUD et fumée croissante', /class="chip hull/.test(mp) && /createFx\(scene\)/.test(mp) && /m\.fx\.smoke\(/.test(mp));
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est OK'); process.exit(fail ? 1 : 0);
