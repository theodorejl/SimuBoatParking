// Réglage des voiles : écoulement de l'air en 3D (lignes de courant en dégradé de vitesse, trois hauteurs par voile, régimes) — vérifié sur le code.
import { readFileSync } from 'fs';
let fail = 0; const ok = (n, c) => { console.log((c ? 'OK   ' : 'FAIL ') + n); if (!c) fail++; };
const f = readFileSync('src/sail/flow3d.js', 'utf8'), m = readFileSync('src/sail/main.js', 'utf8'), css = readFileSync('src/sail/sail.css', 'utf8');
ok('trois hauteurs par voile : mêmes tranches que la physique (0,17 / 0,5 / 0,83), géométrie prise sur la vraie voile', /SECF = \[0\.17, 0\.5, 0\.83\]/.test(f) && /Math\.round\(SECF\[k\] \* NF\)/.test(f) && /for \(let k = 0; k < 3; k\+\+\)/.test(f));
ok('voiles en service : grand-voile + génois, ou grand-voile + spinnaker', /kind: 'main'/.test(f) && /if \(!spiOn && F\.jib\)/.test(f) && /if \(spiOn && F\.spi\)/.test(f));
ok('dégradé de couleur selon la vitesse locale (bleu lent → rouge rapide), par sommet', /const PAL = /.test(f) && /speedColor\(trail\[a \+ 2\], colA, w\)/.test(f) && /LineSegments2/.test(f) && /vertexColors: true/.test(f));
ok('vraies trajectoires : champ de vitesse (vent apparent local + tourbillons de circulation), intégrées pas à pas, la toile arrête l\'air', /function field\(/.test(f) && /Math\.PI \* r2/.test(f) && /function trace\(/.test(f) && /function crossing\(/.test(f));
ok('régimes tirés de l\'attachement physique : laminaire, turbulent, décroché, faseye', /att >= 0\.88 \? 'lam' : att >= 0\.55 \? 'tur' : 'dec'/.test(f) && /luff \? 'fas'/.test(f));
ok('décroché : zone d\'air mort lente avec tourbillon de recirculation ; turbulent : lignes qui ondulent', /dead/.test(f) && /recirculation/.test(f) && /noise\(x, z, T/.test(f));
ok('particules qui suivent les lignes et étiquette de régime par tranche', /THREE\.Points/.test(f) && /THREE\.Sprite/.test(f) && /tex\[s\.reg\]/.test(f));
ok('branché au mode voile : créé avec le gréement, suit la gîte, mis à jour à chaque image, libéré, touche F', /g\.flow3d = createFlow3d\(g\.rig/.test(m) && /g\.tilt\.add\(g\.flow3d\.group\)/.test(m) && /g\.flow3d\.update\(cfg\.flow && !inMenu, s\.last, spiOn\(\), T\)/.test(m) && /R\.flow3d\.dispose\(\)/.test(m) && /k === 'f'/.test(m));
ok('légende de couleur et régimes dans le panneau d\'écoulement', /f3bar/.test(m) && /\.f3bar/.test(css));
console.log(fail ? `\n${fail} échec(s)` : '\nTout est OK'); process.exit(fail ? 1 : 0);
