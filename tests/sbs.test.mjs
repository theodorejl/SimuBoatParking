// SBS (Seazen Boat Simulator) : nom du jeu, page d'accueil (liens, images, point d'entrée) et jaquette A4 paysage.
import { readFileSync, existsSync } from 'fs';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const sbs = rd('sbs.html'), idx = rd('index.html'), poch = rd('pochette.html'), vite = rd('vite.config.js'), home = rd('src/home/main.js');

// 1. nom du jeu
for (const f of ['sbs.html', 'index.html', 'seazen.html', 'speciaux.html', 'voile.html', 'manette.html', 'pochette.html'])
  ok(`titre de ${f} : contient « SBS »`, /<title>[^<]*SBS[^<]*<\/title>/.test(rd(f)));
ok('le titre de l\'accueil donne le nom complet', /<title>SBS · Seazen Boat Simulator<\/title>/.test(sbs));

// 2. accueil : modes, autres simulateurs, jaquette
for (const m of ['Course chronométrée', 'Défi énergie', 'Course multijoueur', 'Vomitomag']) ok(`accueil : carte « ${m} »`, sbs.includes(m));
for (const l of ['./seazen.html', './seazen.html#multi', './voile.html', './speciaux.html', './index.html#port', './index.html#acad', './index.html#menu', './pochette.html']) ok(`accueil : lien ${l}`, sbs.includes(`href="${l}"`));
const imgs = [...sbs.matchAll(/\/src\/home\/img\/([\w-]+\.jpg)/g)].map(m => m[1]);
ok('accueil : huit aperçus, tous présents sur le disque', new Set(imgs).size === 8 && [...new Set(imgs)].every(n => existsSync(new URL('../src/home/img/' + n, import.meta.url))), [...new Set(imgs)].join());
ok('accueil : fond animé branché sur le canevas #bg', sbs.includes('id="bg"') && home.includes('startHome') && existsSync(new URL('../src/home/scene.js', import.meta.url)));
ok('accueil : ciel au coucher du soleil, catamaran SeaZen sans foils', /ensureEnv\('coucher'/.test(rd('src/home/scene.js')) && rd('src/home/scene.js').includes('createSolarCatModel'));
ok('accueil : le catamaran du fond est sans foils', rd('src/home/scene.js').includes('foils: false'));
ok('accueil : séquence de fond 5 s 3D + 5 s multijoueur + 5 s Vomitomag (deux extraits vidéo présents)', ['multi', 'vomitomag'].every(n => sbs.includes(`/src/home/vid/${n}.webm`) && existsSync(new URL(`../src/home/vid/${n}.webm`, import.meta.url))) && /setTimeout\(run, 5000\)/.test(home) && /d: 5,/.test(rd('src/home/scene.js')));
ok('accueil : le moteur du catamaran ne peut plus disparaître (pas de division par dt = 0 pour la barre)', rd('src/home/scene.js').includes('if (dt > 1e-4) S.rud'));
ok('vite : sbs.html et pochette.html sont des entrées de la compilation', /sbs:\s*resolve\(__dirname, 'sbs\.html'\)/.test(vite) && /pochette:\s*resolve\(__dirname, 'pochette\.html'\)/.test(vite));

// 3. point d'entrée et retours
ok('index.html#menu reste le menu historique (visite guidée « ? » de l\'ancien accueil)', rd('src/tour/content.js').includes("root: '#landing'") && !/location\.hash\s*=\s*['"]{2}|replaceState/.test(rd('src/main.js')));
ok('index.html sans ancre renvoie vers sbs.html', /if \(!location\.hash\) location\.replace\("sbs\.html"\)/.test(idx));
ok('ancres #port et #acad gérées par le port', rd('src/main.js').includes('"#port"') && rd('src/main.js').includes('"#acad"'));
for (const f of ['seazen.html', 'speciaux.html', 'voile.html']) ok(`${f} : retour « Accueil » vers sbs.html`, rd(f).includes('href="./sbs.html">← Accueil'));
ok('#multi ouvre le salon multijoueur', rd('src/special/main.js').includes("location.hash === '#multi'"));

// 4. jaquette : A4 paysage, trois volets 138 + 21 + 138 mm, arrière à gauche, tranche au milieu, avant à droite
ok('jaquette : @page A4 paysage 297 × 210 mm sans marge', /@page\s*\{\s*size:\s*297mm 210mm;\s*margin:\s*0/.test(poch));
const cols = poch.match(/grid-template-columns:\s*(\d+)mm (\d+)mm (\d+)mm/);
ok('jaquette : volets 138 + 21 + 138 = 297 mm', !!cols && +cols[1] + +cols[2] + +cols[3] === 297 && +cols[1] === 138 && +cols[2] === 21 && +cols[3] === 138, cols && cols.slice(1).join('+'));
ok('jaquette : arrière en colonne 1, tranche en 2, avant en 3', /\.back\s*\{[^}]*grid-column:\s*1/.test(poch) && /\.spine\s*\{[^}]*grid-column:\s*2/.test(poch) && /\.front\s*\{[^}]*grid-column:\s*3/.test(poch));
ok('jaquette : les quatre modes SeaZen au dos, rien d\'autre', ['course', 'energie', 'multi', 'vomitomag'].every(n => poch.includes(`docs/pochette/${n}.jpg`)) && !/manœuvres de port|Académie|voilier/i.test(poch));
ok('jaquette : images et PDF présents', ['avant', 'course', 'energie', 'multi', 'vomitomag'].every(n => existsSync(new URL(`../docs/pochette/${n}.jpg`, import.meta.url))) && existsSync(new URL('../docs/pochette-sbs.pdf', import.meta.url)));
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est OK'); process.exit(fail ? 1 : 0);
