// Mode voile : piano (winch attribué), capacité des winches, chariot à la main (limite de force, ligne qui file), cran fin, ris, leçons.
import { LINES, LINE, WINCHES, HAND_MAX, TAP, createControl, actOnLine, lineLoad, winchFor } from '../src/sail/lines.js';
import { LESSONS } from '../src/sail/lessons.js';
import { defaultTrim } from '../src/physics/sails.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const F = { loads: { ms: 0.4, js: 0.3, spiSheet: 0.2, spiGuy: 0.2 }, side: 1 };
const FH = { loads: { ms: 6, js: 5, spiSheet: 3, spiGuy: 3 }, side: 1 };
const keys = new Set(Object.keys(defaultTrim()));
ok('chaque manœuvre pilote un réglage existant', LINES.every(l => keys.has(l.key)), LINES.length + ' lignes');
ok('les winches ont une capacité', WINCHES.length === 4 && WINCHES.every(w => w.cap > 1.5));
ok('chaque ligne a nom, explication, bornes', LINES.every(l => l.name && l.what && l.hi > l.lo));
// la ligne choisie passe d'elle-même sur son winch (piano) ; seul le chariot de GV se règle à la main
ok('winch attribué : génois sous le vent → primaire sous le vent, bras → primaire au vent, chariot GV → main',
  winchFor('jsP', 1) === 'wP' && winchFor('jsS', -1) === 'wS' && winchFor('spiSheet', 1) === 'wP' && winchFor('spiGuy', 1) === 'wS' && winchFor('ms', 1) === 'wCS' && winchFor('vang', 1) === 'wCP' && winchFor('trav', 1) === null);
let tr = defaultTrim(), c = createControl(); c.sel = 'ms'; const a0 = tr.ms;
for (let i = 0; i < 60; i++) actOnLine(c, tr, F, 1, +1, 1 / 60);
ok('border l\'écoute de GV (au winch de rouf), charge faible', tr.ms < a0, `${a0.toFixed(2)}→${tr.ms.toFixed(2)}`);
const dL = a0 - tr.ms; tr = defaultTrim(); for (let i = 0; i < 60; i++) actOnLine(c, tr, FH, 1, +1, 1 / 60);
const dH = a0 - tr.ms; ok('forte charge : le winch borde plus lentement', dH > 0 && dH < dL * 0.85, `${dL.toFixed(3)} / s contre ${dH.toFixed(3)} / s`);
const FX = { loads: { ms: 14, js: 22, spiSheet: 3, spiGuy: 3 }, side: 1 };
tr = defaultTrim(); let r = actOnLine(c, tr, FX, 1, +1, 0.5);
ok('au-delà de la capacité du winch : refus et conseil', r && r.msg && tr.ms === defaultTrim().ms, r && r.msg ? r.msg.slice(0, 50) : '');
// appui bref : un cran fin
tr = defaultTrim(); c = createControl(); c.sel = 'jsP'; const j0 = tr.jsP; actOnLine(c, tr, F, 1, +1, TAP);
ok('appui bref : un cran de ~2 % sur l\'écoute de génois', j0 - tr.jsP > 0.015 && j0 - tr.jsP < 0.025, (j0 - tr.jsP).toFixed(4));
// chariot de GV, à la main : limite de force, et la ligne file si on la choque sous charge
tr = defaultTrim(); c = createControl(); c.sel = 'trav'; for (let i = 0; i < 30; i++) actOnLine(c, tr, F, 1, +1, 1 / 60);
ok('chariot de GV à la main, charge faible : on le monte au vent', tr.trav < defaultTrim().trav, tr.trav.toFixed(2));
tr = defaultTrim(); r = actOnLine(c, tr, FH, 1, +1, 0.5);
ok(`chariot sous ${lineLoad('trav', tr, FH, 1).toFixed(1)} kN (> ${HAND_MAX}) : « trop dur à la main »`, r && r.msg && tr.trav === defaultTrim().trav, r && r.msg ? r.msg.slice(0, 50) : '');
const t1 = defaultTrim(), c1 = createControl(); c1.sel = 'trav'; actOnLine(c1, t1, FH, 1, -1, 0.3);
const t2 = defaultTrim(), c2 = createControl(); c2.sel = 'trav'; actOnLine(c2, t2, F, 1, -1, 0.3);
ok('chariot choqué sous charge : il file sous le vent', c1.runaway && !c2.runaway && t1.trav - defaultTrim().trav > (t2.trav - defaultTrim().trav) * 2, `${t1.trav.toFixed(2)} contre ${t2.trav.toFixed(2)}`);
// ris par crans
tr = defaultTrim(); c = createControl(); c.sel = 'reef'; for (let i = 0; i < 120; i++) actOnLine(c, tr, F, 1, +1, 1 / 60);
ok('ris : crans entiers 0..3', Number.isInteger(tr.reef) && tr.reef >= 1 && tr.reef <= 3, 'ris=' + tr.reef);
// bornes
tr = defaultTrim(); c = createControl(); c.sel = 'cunn'; for (let i = 0; i < 600; i++) actOnLine(c, tr, F, 1, +1, 1 / 60);
ok('réglage borné', tr.cunn <= LINE.cunn.hi && tr.cunn >= LINE.cunn.lo);
ok('charge d\'écoute croît avec la force du vent', lineLoad('ms', defaultTrim(), FH, 1) > lineLoad('ms', defaultTrim(), F, 1));
// leçons
ok('10 leçons, chacune avec étapes vérifiables', LESSONS.length === 10 && LESSONS.every(l => l.steps.length >= 2 && l.steps.every(s => typeof s.check === 'function' && s.t)));
ok('virement et empannage expliquent les types de bateau', LESSONS.filter(l => l.manoeuvre).length === 2);
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
