// Aide en jeu (touche H) : la table des touches est complète, sans doublon, et suit les touches lues par la boucle de jeu.
import fs from 'node:fs';
import { keyTable, letterKeys, rules, helpHtml, menuHint, boatKind } from '../src/help.js';
import { MOB } from '../src/physics/mob.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const kinds = ['mono', 'rib', 'cat', 'yacht'], exs = ['A', 'B', 'C', 'D', 'Q', 'M', 'K'];

// 1) aucune touche promise deux fois pour un même bateau
for (const k of kinds) { const l = letterKeys(k, 'A'), dup = l.filter((x, i) => l.indexOf(x) !== i); ok('pas de touche en double · ' + k, dup.length === 0, l.join(' ') + (dup.length ? ' doublon : ' + dup : '')); }
// 2) les touches de la table = les touches lues par le jeu (aucune touche cachée, aucune touche fantôme)
const read = new Set([...src.matchAll(/keys\.has\('([a-z])'\)/g)].map(m => m[1].toUpperCase()).concat([...src.matchAll(/k === '([a-z])'/g)].map(m => m[1].toUpperCase())));
const listed = new Set(kinds.flatMap(k => exs.flatMap(e => letterKeys(k, e))));
const hidden = [...read].filter(x => !listed.has(x)), ghost = [...listed].filter(x => !read.has(x));
ok('toutes les touches lues par le jeu sont dans l\'aide', hidden.length === 0, hidden.length ? 'manquent : ' + hidden.join(' ') : [...read].sort().join(' '));
ok('aucune touche de l\'aide n\'est ignorée par le jeu', ghost.length === 0, ghost.length ? 'fantômes : ' + ghost.join(' ') : '');
// 3) touches propres à chaque type
const L = k => new Set(letterKeys(k, 'A'));
ok('voilier et semi-rigide : propulseur Q / D, pas de A E W X', ['Q', 'D'].every(x => L('mono').has(x)) && !['A', 'E', 'W', 'X'].some(x => L('mono').has(x)) && L('rib').has('Q'));
ok('catamaran : moteurs A Q E D, pas de propulseur W X', ['A', 'Q', 'E', 'D'].every(x => L('cat').has(x)) && !L('cat').has('W') && !L('cat').has('X'));
ok('yacht : moteurs A Q E D et propulseur W X', ['A', 'Q', 'E', 'D', 'W', 'X'].every(x => L('yacht').has(x)));
ok('N (autre place) absent pour le ponton visiteur et l\'homme à la mer', !letterKeys('mono', 'Q').includes('N') && !letterKeys('mono', 'M').includes('N') && letterKeys('mono', 'A').includes('N'));
// 4) règles : une page par exercice, liées aux vraies constantes
for (const e of exs) { const r = rules(e, 'mono'); ok('règles · exercice ' + e, r.t.length > 8 && r.items.length >= 4, r.items.length + ' points'); }
const m = rules('M', 'mono').items.join(' ');
ok('règles homme à la mer : 5 s, 2 s, 3 m depuis les constantes', m.includes(`${MOB.accelS} secondes de marche avant`) && m.includes(`pendant ${MOB.holdS} secondes`) && m.includes(`à moins de ${MOB.prop} m de la personne`) && MOB.accelS === 5);
ok('mouillage : touches O / L et pas de N', letterKeys('mono', 'K').includes('O') && letterKeys('mono', 'K').includes('L') && !letterKeys('mono', 'K').includes('N') && !letterKeys('mono', 'A').includes('O'));
ok('règles ponton visiteur du yacht : propulseur W / X', rules('Q', 'yacht').items.join(' ').includes('W / X') && !rules('Q', 'mono').items.join(' ').includes('W / X'));
// 5) rendu HTML
for (const k of kinds) { const h = helpHtml(k, 'A'); ok('aide HTML · ' + k, h.includes('<kbd>Échap</kbd>') && h.includes('<kbd>H</kbd>') && (h.match(/<kbd>/g) || []).length >= 20, (h.match(/<kbd>/g) || []).length + ' touches'); }
ok('rappel du menu : yacht cite W X, catamaran non', menuHint('yacht').includes('<kbd>W</kbd>') && !menuHint('cat').includes('<kbd>W</kbd>'));
ok('type de bateau', boatKind({ yacht: true }) === 'yacht' && boatKind({ cat: true }) === 'cat' && boatKind({ rib: true }) === 'rib' && boatKind({}) === 'mono');
process.exit(fail ? 1 : 0);
