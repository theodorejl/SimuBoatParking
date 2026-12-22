// Académie de manœuvres : cohérence des exercices, scénarios résolus sur le vrai port, et chaque démonstration réglée
// (src/academy/tuned/*.json) doit se rejouer jusqu'à la réussite, sans aucun choc, avec et sans propulseur d'étrave.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { LESSONS, LEVELS, lessonById, nextLesson, lessonScenario } from '../src/academy/lessons.js';
import { runLesson, GRIDS } from '../src/academy/runner.js';
import { demoChoice } from '../src/academy/demo.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };

ok('entre 20 et 40 exercices', LESSONS.length >= 20 && LESSONS.length <= 40, String(LESSONS.length));
ok('identifiants uniques', new Set(LESSONS.map(l => l.id)).size === LESSONS.length);
ok('chaque exercice : niveau existant, titre, but, consignes, conseils',
  LESSONS.every(l => LEVELS[l.level - 1] && l.title && l.goal && l.brief && Array.isArray(l.tips) && l.tips.length >= 2), LESSONS.filter(l => !(LEVELS[l.level - 1] && l.title && l.goal && l.brief && l.tips && l.tips.length >= 2)).map(l => l.id).join());
ok('niveaux croissants dans l\'ordre de la liste', LESSONS.every((l, i) => i === 0 || l.level >= LESSONS[i - 1].level));
ok('chaque niveau a au moins un exercice', LEVELS.every((_, i) => LESSONS.some(l => l.level === i + 1)));
ok('lessonById / nextLesson', lessonById(LESSONS[0].id) === LESSONS[0] && nextLesson(LESSONS[0].id) === LESSONS[1] && nextLesson(LESSONS.at(-1).id) === null);

// scénarios : une place (ou le quai) trouvée pour chaque exercice, départ dans le plan d'eau
for (const l of LESSONS) {
  let sc = null, err = ''; try { sc = lessonScenario(l); } catch (e) { err = e.message; }
  ok(`scénario « ${l.id} » : place et départ définis`, !!sc && !!sc.spawn && Number.isFinite(sc.spawn.x) && (l.kind === 'quay' || l.kind === 'anchor' || l.kind === 'mob' || !!sc.berth), err);
}

// démonstrations réglées : rejouées sur la même physique que le jeu
const dir = new URL('../src/academy/tuned/', import.meta.url);
const files = readdirSync(dir).filter(f => f.endsWith('.json'));
let nDemo = 0;
for (const f of files) {
  const id = f.replace('.json', ''), les = lessonById(id), tuned = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  ok(`réglage « ${id} » : exercice connu avec un plan de démonstration`, !!les && !!GRIDS[les.kind]);
  if (!les) continue;
  for (const [variant, flag] of [['plain', false], ['thruster', true]]) {
    if (!tuned[variant]) continue;
    nDemo++;
    const r = runLesson(les, tuned[variant].opt, { thruster: flag });
    ok(`démo « ${id} » ${flag ? 'avec' : 'sans'} propulseur : réussie, 0 choc`, r.ok && r.hits === 0, `t=${r.t.toFixed(0)} s, écart ${r.lat === undefined ? '' : r.lat.toFixed(2)} m, cap ${r.ang.toFixed(1)}°`);
  }
}
ok('niveau « plus de vent » : chaque exercice a une démonstration avec ET sans propulseur, et au moins 10 nœuds', LESSONS.filter(l => l.level === 6).length >= 5 && LESSONS.filter(l => l.level === 6).every(l => { const f = new URL(l.id + '.json', dir); const t = existsSync(f) && JSON.parse(readFileSync(f, 'utf8')); return t && t.plain && t.thruster && l.wkn >= 10; }), LESSONS.filter(l => l.level === 6).map(l => l.id + ':' + l.wkn).join(' '));
ok('au moins 12 exercices ont une démonstration', files.filter(f => { const t = JSON.parse(readFileSync(new URL(f, dir), 'utf8')); return t.plain || t.thruster; }).length >= 12);
ok('choix de démonstration : repli honnête sans propulseur', (() => {
  const t = { plain: { opt: {}, t: 1 } }; const a = demoChoice(t, true, true), b = demoChoice(t, false, true), c = demoChoice(null, false, true);
  return a && !a.thruster && a.noteNoThruster && b && !b.noteNoThruster && c === null;
})());
console.log(`${nDemo} démonstrations rejouées`);
if (fail) { console.log(fail + ' échec(s)'); process.exit(1); }
