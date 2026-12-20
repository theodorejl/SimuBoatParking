// SeaZen : son synthétisé, champ de vision qui s'élargit avec la vitesse, embase de hors-bord allongée sur foils (vérifié sur le code).
import { readFileSync } from 'fs';
let fail = 0; const ok = (n, c) => { console.log((c ? 'OK   ' : 'FAIL ') + n); if (!c) fail++; };
const snd = readFileSync('src/special/solarSound.js', 'utf8'), main = readFileSync('src/special/main.js', 'utf8'), cat = readFileSync('src/render/solarCat.js', 'utf8');
ok('son : moteur, clapot, planing, foils, vent, claques, décollage et amerrissage',
  ['gHum', 'gWhine', 'gProp', 'gDisp', 'gPlane', 'gSpray', 'gFoil', 'gFoilHi', 'gVent', 'gWind', 'gLap', 'function slap', 'function tap', 'function whoosh', 'function slam'].every(k => snd.includes(k)));
ok('son : la coque se tait quand les foils portent (part de coque dans l\'eau = 1 − vol)', /hw = 1 - fl/.test(snd) && /gPlane\.gain\.setTargetAtTime\(0\.62 \* roar/.test(snd) && /roar = hw \*/.test(snd));
ok('son : débloqué par un geste, muet en pause, en menu et en fin de partie', /snd\.unlock\(\)/.test(main) && /run \? \(o\.warp > 1/.test(snd) && /run: false/.test(main));
ok('son : le choc d\'amerrissage de la physique (s.slam) est joué puis remis à zéro', /st\.slam > 0\) \{ slam\(st\.slam\); st\.slam = 0/.test(snd));
ok('champ de vision : s\'élargit avec la vitesse (vues de barre et de poursuite)', /fov = 72 \/ zoom \+ speedFov\(dt, s\.u\)/.test(main) && /fov \+= speedFov\(dt, s\.u\)/.test(main));
ok('foils : embase du hors-bord allongée pour que l\'hélice reste dans l\'eau', /ext = opts\.foils \? 1\.9 : 0/.test(cat) && /prop\.position\.set\(-0\.56, -1\.1 - ext, 0\)/.test(cat));
console.log(fail ? `\n${fail} échec(s)` : '\nTout est OK'); process.exit(fail ? 1 : 0);
