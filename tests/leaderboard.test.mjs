// Course chronométrée du SeaZen : classement local (tri, rang, égalités, coupe à 50, effacement par parcours, données
// abîmées), format du temps au dixième, nettoyage du nom ; page séparée et câblage de la course.
import { readFileSync } from 'fs';
import { createBoard, fmtT10, cleanName, LB_MAX } from '../src/special/leaderboard.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const store = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

// 1. temps au dixième
ok('temps : 0 → 0:00,0 ; 125,44 → 2:05,4 ; 59,96 → 1:00,0 (pas de « 0:60,0 »)', fmtT10(0) === '0:00,0' && fmtT10(125.44) === '2:05,4' && fmtT10(59.96) === '1:00,0', `${fmtT10(125.44)} ${fmtT10(59.96)}`);
ok('temps : 9 min 7,25 s → 9:07,3', fmtT10(547.25) === '9:07,3', fmtT10(547.25));

// 2. nom du joueur
ok('nom : espaces retirés et resserrés', cleanName('  Jean   Marc  ') === 'Jean Marc');
ok('nom : caractères de contrôle retirés, 20 caractères au plus', cleanName('A\u0007B\nC' + 'x'.repeat(40)).length === 20 && !/[\u0000-\u001f]/.test(cleanName('A\u0007B\nC')));
ok('nom : vide ou blanc → chaîne vide (refusé)', cleanName('   ') === '' && cleanName(null) === '');

// 3. classement : tri, rang, égalité, parcours séparés
const st = store(), B = createBoard('t', st), e = (name, t) => ({ name, t, splits: [], date: '2026-12-16T10:00:00Z' });
const r1 = B.add(0, e('Ana', 400.5)), r2 = B.add(0, e('Bob', 390.2)), r3 = B.add(0, e('Cid', 410));
ok('rang : 1er, puis 1er (plus rapide), puis 3e', r1.rank === 1 && r2.rank === 1 && r3.rank === 3 && r3.total === 3);
ok('liste triée par temps', B.list(0).map(x => x.name).join() === 'Bob,Ana,Cid');
const tie = B.add(0, e('Dan', 390.2));
ok('égalité : le temps le plus ancien reste devant', tie.rank === 2 && B.list(0)[0].name === 'Bob');
B.add(1, e('Eve', 800));
ok('parcours séparés', B.list(1).length === 1 && B.list(0).length === 4);
ok('enregistré dans le stockage (JSON)', JSON.parse(st.m.get('t'))['0'].length === 4);
ok('relu par un nouveau classement sur le même stockage', createBoard('t', st).list(0)[0].name === 'Bob');

// 4. coupe à 50, rang au-delà
const st2 = store(), B2 = createBoard('t', st2);
for (let i = 0; i < LB_MAX; i++) B2.add(0, e('P' + i, 300 + i));
const late = B2.add(0, e('Lent', 999));
ok(`coupe à ${LB_MAX} : un 51e temps a son rang mais n'est pas gardé`, late.rank === 51 && late.total === 51 && B2.list(0).length === LB_MAX && !B2.list(0).some(x => x.name === 'Lent'));

// 5. effacement par parcours, données abîmées, sans stockage
B.clear(0); ok('effacer un parcours garde l\'autre', B.list(0).length === 0 && B.list(1).length === 1);
const st3 = store(); st3.setItem('t', '{pas du json'); const B3 = createBoard('t', st3);
ok('stockage illisible : classement vide, puis réécrit proprement', B3.list(0).length === 0 && B3.add(0, e('Zoé', 300)).rank === 1 && B3.list(0).length === 1);
st3.setItem('t', JSON.stringify({ 0: [{ name: 'ok', t: 300 }, { name: 'nul', t: -1 }, { t: 200 }, null, { name: 'nan', t: 'x' }] }));
ok('entrées invalides ignorées', createBoard('t', st3).list(0).map(x => x.name).join() === 'ok');
const B4 = createBoard('t', { getItem() { throw new Error('refusé'); }, setItem() { throw new Error('refusé'); } });
ok('stockage refusé : classement en mémoire pour la session', B4.add(0, e('Ana', 300)).rank === 1 && B4.list(0).length === 1);

// 6. page séparée et câblage
const main = readFileSync(new URL('../src/special/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../seazen.html', import.meta.url), 'utf8');
const hub = readFileSync(new URL('../speciaux.html', import.meta.url), 'utf8'), vite = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8'), index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
ok('SeaZen à part : seazen.html construite, carte sur l\'accueil, absent du sommaire des bateaux spéciaux', /seazen: resolve\(__dirname, 'seazen\.html'\)/.test(vite) && /id="lgSea"/.test(index) && /kiteboat\.html/.test(hub) && /ultim\.html/.test(hub) && /imoca\.html/.test(hub) && !/main\.js/.test(hub) && !/id="boats"/.test(html));
ok('deux modes au menu : course chronométrée et défi énergie', /v: 'race'/.test(main) && /v: 'energy'/.test(main) && /id="modes"/.test(html));
ok('nom demandé à chaque départ de course (fenêtre, 20 caractères), échappé à l\'affichage', /id="nameIn"[^>]*maxlength="20"/.test(html) && /function requestStart/.test(main) && /else if \(k === 'r'\) requestStart\(\)/.test(main) && /\$\('sgo'\)\.onclick = \(\) => \{ snd\.unlock\(\); requestStart\(\); \}/.test(main) && /esc\(g\.player\)/.test(main) && /esc\(e\.name\)/.test(main));
ok('course : conditions fixes, batterie pleine, rafales à graine fixe, pas d\'accélération du temps', /K = race \? \{ \.\.\.cfg, \.\.\.RACE, soc: P\.battery \}/.test(main) && /mulberry32\(/.test(main) && /k === 't' && R\.mode === 'race'/.test(main));
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
