// Mode voile : piano, winches, limites de force à la main, file de l'écoute, ris par crans, leçons.
import { LINES, LINE, WINCHES, HAND_MAX, createControl, actOnLine, lineLoad } from '../src/sail/lines.js';
import { LESSONS } from '../src/sail/lessons.js';
import { defaultTrim } from '../src/physics/sails.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const F = { loads: { ms: 0.4, js: 0.3, spiSheet: 0.2, spiGuy: 0.2 }, side: 1 };
const FH = { loads: { ms: 6, js: 5, spiSheet: 3, spiGuy: 3 }, side: 1 };
const keys = new Set(Object.keys(defaultTrim()));
ok('chaque manœuvre pilote un réglage existant', LINES.every(l => keys.has(l.key)), LINES.length + ' lignes');
ok('les winches ont une capacité', WINCHES.length === 4 && WINCHES.every(w => w.cap > 1.5));
ok('chaque ligne a nom, explication, bornes', LINES.every(l => l.name && l.what && l.hi > l.lo));
// borde à la main sous faible charge
let tr = defaultTrim(), c = createControl(); c.sel = 'ms'; const a0 = tr.ms;
for (let i = 0; i < 60; i++) actOnLine(c, tr, F, 1, +1, 1 / 60);
ok('border l\'écoute de GV à la main, charge faible', tr.ms < a0, `${a0.toFixed(2)}→${tr.ms.toFixed(2)}`);
// sous forte charge : refus à la main, accepté au winch
tr = defaultTrim(); c = createControl(); c.sel = 'ms'; const r = actOnLine(c, tr, FH, 1, +1, 0.5);
ok('forte charge : « trop dur à la main »', r && r.msg && tr.ms === defaultTrim().ms, r && r.msg ? r.msg.slice(0, 40) : '');
c.winch.ms = 'wS'; for (let i = 0; i < 60; i++) actOnLine(c, tr, FH, 1, +1, 1 / 60);
ok('même charge, sur winch : on borde', tr.ms < defaultTrim().ms);
// choquer sans winch sous charge : ça file plus vite
const t1 = defaultTrim(), c1 = createControl(); c1.sel = 'ms'; actOnLine(c1, t1, FH, 1, -1, 0.5);
const t2 = defaultTrim(), c2 = createControl(); c2.sel = 'ms'; c2.winch.ms = 'wS'; actOnLine(c2, t2, FH, 1, -1, 0.5);
ok('choquer sans winch sous charge : la ligne file', c1.runaway && (t1.ms - defaultTrim().ms) > (t2.ms - defaultTrim().ms) * 2, `${(t1.ms - .5).toFixed(2)} vs ${(t2.ms - .5).toFixed(2)}`);
// ris par crans
tr = defaultTrim(); c = createControl(); c.sel = 'reef'; for (let i = 0; i < 120; i++) actOnLine(c, tr, F, 1, +1, 1 / 60);
ok('ris : crans entiers 0..3', Number.isInteger(tr.reef) && tr.reef >= 1 && tr.reef <= 3, 'ris=' + tr.reef);
// bornes
tr = defaultTrim(); c = createControl(); c.sel = 'cunn'; for (let i = 0; i < 600; i++) actOnLine(c, tr, F, 1, +1, 1 / 60);
ok('réglage borné', tr.cunn <= LINE.cunn.hi && tr.cunn >= LINE.cunn.lo);
ok('charge d\'écoute croît avec la force du vent', lineLoad('ms', defaultTrim(), FH, 1) > lineLoad('ms', defaultTrim(), F, 1));
// leçons
ok('9 leçons, chacune avec étapes vérifiables', LESSONS.length === 9 && LESSONS.every(l => l.steps.length >= 2 && l.steps.every(s => typeof s.check === 'function' && s.t)));
ok('virement et empannage expliquent les types de bateau', LESSONS.filter(l => l.manoeuvre).length === 2);
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
