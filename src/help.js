import { MOB } from './physics/mob.js';
import { KN } from './physics/boats.js';

// Aide en jeu (touche H) : liste complète des touches et règles de l'exercice.
// Une seule table de touches par type de bateau : elle sert au panneau d'aide, au rappel du menu et aux tests.
// Les touches réellement lues par la boucle de jeu sont dans main.js ; tests/help.test.mjs vérifie qu'aucune touche n'est promise deux fois.

// kind : 'mono' (voilier), 'rib' (semi-rigide, un moteur et un propulseur), 'cat' (deux moteurs), 'yacht' (deux moteurs + propulseur W/X)
export function boatKind(g) { return g.yacht ? 'yacht' : g.cat ? 'cat' : g.rib ? 'rib' : 'mono'; }

const THRUSTER_QD = ['Q', 'D'];
export function keyTable(kind, ex) {
  const twin = kind === 'cat' || kind === 'yacht';
  const steer = kind === 'rib'
    ? [[['←', '→'], 'Barre : oriente le hors-bord à bâbord / tribord (la roue reste où on la laisse)'], [['C'], 'Recentrer la roue']]
    : [[['←', '→'], 'Roue à bâbord / tribord (elle reste où on la laisse)'], [['C'], 'Recentrer la roue']];
  const power = twin
    ? [[['A', 'Q'], 'Moteur bâbord : avant / arrière'], [['E', 'D'], 'Moteur tribord : avant / arrière'], [['↑', '↓'], 'Les deux moteurs ensemble : avant / arrière'], [['Espace'], 'Point mort sur les deux moteurs']]
    : [[['↑', '↓'], 'Manette : avant / arrière (passer par le point mort pour inverser)'], [['Espace'], 'Point mort']];
  const thruster = kind === 'yacht' ? [[['W', 'X'], 'Propulseur d\'étrave : étrave vers bâbord / tribord']]
    : kind === 'cat' ? []
    : [[THRUSTER_QD, 'Propulseur d\'étrave : étrave vers bâbord / tribord']];
  const place = ex === 'Q' || ex === 'M' ? [] : [[['N'], 'Autre place libre']];
  return [
    { t: 'Barre et moteur', rows: [...steer, ...power, ...thruster] },
    { t: 'Équipement', rows: [[['F'], 'Pare-battages : sortir, placer, rentrer']] },
    { t: 'Caméra', rows: [[['1', '–', '9'], 'Choisir une vue'], [['V'], 'Vue suivante'], [['B'], 'Regarder derrière (vues à bord)'], [['T'], 'Vue du dessus : nord en haut ou cap en haut'], [['souris'], 'Glisser : regarder autour · molette : zoom']] },
    { t: 'Partie', rows: [[['R'], ex === 'M' ? 'Recommencer l\'exercice' : 'Recommencer, même place'], ...place, [['Échap'], 'Menu (la partie est mise en pause)'], [['M'], 'Son : activer / couper'], [['H'], 'Cette aide']] },
  ];
}
// toutes les touches « lettres » d'une table, pour les tests (hors flèches, Espace, Échap, souris et séparateur)
export function letterKeys(kind, ex) {
  const out = [];
  for (const grp of keyTable(kind, ex)) for (const [ks, ] of grp.rows) for (const k of ks) if (k.length === 1 && /[A-Z]/.test(k)) out.push(k);
  return out;
}

export const VIEW_HELP = '1 Poste de barre · 2 Arrière tribord · 3 Arrière bâbord · 4 Étrave · 5 Haut de mât · 6 Poursuite · 7 Dessus · 8 Ponton · 9 Maquette 3/4';

export function rules(ex, kind) {
  const common = ['Les chocs sont comptés : le contact léger sur les pare-battages ne compte pas, la coque contre un obstacle oui.', 'Le vent et ses rafales poussent le bateau : anticipez-les.'];
  if (ex === 'M') return {
    t: 'Exercice : homme à la mer',
    items: [
      'Le bateau part au large, face à l\'entrée du port. Accélérez en marche avant (↑) et attendez.',
      `Après ${MOB.accelS} secondes de marche avant, un équipier tombe à l\'eau, à l'arrière. Le chrono démarre : revenez le chercher.`,
      'La personne dérive sous le vent. Le bateau dérive plus vite qu\'elle : l\'approche par le côté sous le vent compte.',
      `Récupérée : la personne est à moins de 2 m de la coque, le bateau est presque arrêté (moins de ${Math.round(MOB.sog / KN)} nœud), le moteur au point mort, pendant ${MOB.holdS} secondes.`,
      `Échec : une hélice embrayée à moins de ${MOB.prop} m de la personne, ou la coque qui la percute à plus de ${Math.round(MOB.hit / KN)} nœud. Mettez au point mort avant de vous approcher.`,
      'La vue 8 montre ce que voit la personne dans l\'eau.',
    ],
  };
  if (ex === 'Q') return {
    t: 'Exercice : ponton visiteur',
    items: [
      'Venez vous mettre le long du ponton visiteur, dans le cadre vert.',
      'Il faut être parallèle au ponton (moins de 7°), à moins de 90 cm de lui, et dans le cadre en longueur.',
      kind === 'yacht' ? 'Le yacht est long et lourd : approchez lentement, un moteur à la fois, et finissez au propulseur d\'étrave (W / X).' : 'Sortez les pare-battages (F) avant d\'arriver : ils protègent la coque côté ponton.',
      'Une fois immobile 2,5 secondes dans le cadre, le bateau est amarré.',
      ...common,
    ],
  };
  return {
    t: 'Exercice : garage dans une place',
    items: [
      'Mettez le bateau dans la place indiquée en vert, à quai, en marche avant ou en marche arrière.',
      'Il faut être parallèle à la place (moins de 6°), centré entre les voisins, et entièrement dans la place.',
      'Une fois immobile 2,5 secondes dans la place, le bateau est amarré.',
      ex === 'A' ? 'Allée A : large, environ 2 longueurs de bateau. Pour débuter.' : ex === 'B' ? 'Allée B : moyenne, environ 1,5 longueur.' : 'Allée C : étroite, environ 1,25 longueur. Pour les confirmés.',
      ...common,
    ],
  };
}

const kbd = k => `<kbd>${k}</kbd>`;
export function keysHtml(kind, ex) {
  return keyTable(kind, ex).map(grp => `<div class="hg"><h3>${grp.t}</h3>${grp.rows.map(([ks, d]) => `<div class="hr"><span class="hk">${ks.map(k => k === '–' || k === '/' ? k : kbd(k)).join(ks.length === 2 ? ' ' : '')}</span><span>${d}</span></div>`).join('')}</div>`).join('');
}
export function helpHtml(kind, ex) {
  const r = rules(ex, kind);
  return `<div class="hh"><b>Aide</b><span class="lab">${kbd('H')} ou ${kbd('Échap')} pour fermer</span></div>
<div class="hcols"><div class="hcol"><h3>${r.t}</h3><ul>${r.items.map(i => `<li>${i}</li>`).join('')}</ul></div><div class="hcol">${keysHtml(kind, ex)}</div></div>
<div class="hf">La partie est en pause tant que l'aide est ouverte.</div>`;
}
// rappel court pour le menu : les touches propres au bateau choisi
export function menuHint(kind) {
  const t = keyTable(kind, 'A').slice(0, 1)[0].rows.map(([ks, d]) => `${ks.map(kbd).join(' ')} ${d.split(':')[0].split('(')[0].trim().toLowerCase()}`);
  return t.join(' · ') + ' · ' + kbd('F') + ' pare-battages · ' + kbd('H') + ' règles et touches en jeu. Passer d\'avant en arrière impose un arrêt au point mort. Valeurs des bateaux : typiques de leur classe, non constructeur.';
}
