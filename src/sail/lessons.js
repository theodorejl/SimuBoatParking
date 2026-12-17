// Tutoriels : une leçon par famille de réglages, avec des objectifs mesurés sur la physique (vitesse, gîte, penons, tension).
// ctx : { a (|TWA|°), twa, awa, aws, tws (nd), kn (vitesse fond), vmg, heel (°, abs), side (+1 vent de tribord), tr, F, tacks, gybes, gybeSev }
import { stepSail } from '../physics/sailsim.js';
// Départ « établi » : avant de rendre la main, le bateau navigue quelques secondes avec le réglage de départ (cap tenu), pour
// partir avec sa vitesse et sa gîte d'équilibre. Sinon il part droit et prend un coup de gîte les premières secondes (47° au
// départ de la leçon 6), ce qui fausse la lecture des voiles et du panneau.
export function settleStart(s, wv, sec = 5) {
  const x = s.x, y = s.y, h = s.h, p = s.pilot; s.pilot = { mode: 'heading', target: h };
  for (let t = 0; t < sec; t += 1 / 120) stepSail(s, wv, { steer: 0, center: false }, 1 / 120);
  s.x = x; s.y = y; s.pilot = p;
}
const okSec = (sec, i) => sec && sec[i].att > 0.6 && !sec[i].luff;                     // penons sous le vent à plat, pas de faseyement
const allOk = sec => !!sec && [0, 1, 2].every(i => okSec(sec, i));
const ang = ctx => `TWA ${ctx.a.toFixed(0)}°`;
export const LESSONS = [
  {
    id: 'allures', n: 1, title: 'Les allures et le vent apparent', fam: 'Barre',
    cond: { wkn: 10, wave: 10 }, start: { twa: 90, kn: 5.5, trim: { ms: 0.6, jsP: 0.65, jsS: 0.65 }, pilot: true },
    intro: 'Le voilier n\'avance pas « avec » le vent mais grâce à lui : en tournant, vous changez la direction du vent <b>apparent</b> (celui que ressentent les voiles). Touches <kbd>←</kbd>/<kbd>→</kbd> : barre. <b>Abattre</b> = s\'éloigner du vent, <b>lofer</b> = s\'en rapprocher.',
    steps: [
      { t: 'Abattez jusqu\'au <b>grand largue</b> (vent vrai entre 135° et 165°) et tenez-le 3 s.', hold: 3, check: c => c.a > 135 && c.a < 165, why: 'Plus on abat, plus la vitesse du bateau s\'<b>ajoute à contre-vent</b> : le vent apparent faiblit et passe vers l\'arrière. La gîte diminue, la grand-voile se choque.' },
      { t: 'Repassez au <b>travers</b> (vent vrai entre 80° et 100°) et tenez-le 3 s.', hold: 3, check: c => c.a > 80 && c.a < 100, why: 'Au travers, le vent apparent est plus fort que le vent vrai : c\'est l\'allure la plus rapide du voilier.' },
      { t: 'Lofez jusqu\'au <b>près</b> (vent vrai entre 42° et 55°). Bordez les écoutes (<kbd>7</kbd> puis <kbd>1</kbd>, <kbd>↑</kbd>) pour que les voiles ne faseyent pas.', hold: 4, check: c => c.a > 42 && c.a < 55 && c.kn > 4, why: 'Au près, le vent apparent est plus fort et plus de face : les voiles travaillent comme des ailes et la force de dérive est maximale (la gîte aussi).' },
      { t: 'Lofez encore, <b>dans la zone interdite</b> (vent vrai &lt; 32°) : observez les voiles qui faseyent et le bateau qui cale.', hold: 1, check: c => c.a < 32 && c.kn < 3.5, why: 'Sous environ 35–40° du vent, les voiles ne peuvent plus créer de force vers l\'avant : le bateau perd sa vitesse et on ne gouverne plus. Il faut abattre pour repartir.' },
    ],
  },
  {
    id: 'penons', n: 2, title: 'Border à la limite du faseyement', fam: 'Écoutes', cond: { wkn: 12, wave: 10 },
    start: { twa: 50, kn: 5.5, trim: { ms: 0.85, jsP: 0.95, jsS: 0.95, vang: 0.4, cunn: 0.2, outh: 0.5 }, pilot: true },
    intro: 'Ici les voiles sont <b>trop choquées</b>. Réglez toujours le <b>génois d\'abord</b>, puis la grand-voile. La bonne incidence se lit aux <b>penons</b> : horizontaux des deux côtés = écoulement attaché. Touche <kbd>7</kbd> (écoute de génois), puis <kbd>↑</kbd> par petits coups. La plage verte du panneau montre où la voile porte le mieux.',
    steps: [
      { t: 'Bordez l\'<b>écoute de génois</b> (<kbd>7</kbd>, <kbd>↑</kbd>) jusqu\'à ce que les trois penons soient à plat. Le panneau prend toujours l\'écoute du côté où est le génois.', hold: 3, check: c => allOk(c.F && c.F.jib && c.F.jib.secs), why: 'Si l\'écoute est trop choquée, le penon <b>au vent</b> se soulève (la voile faseye) ; trop bordée, le penon <b>sous le vent</b> décroche (rouge) : l\'écoulement se détache et la voile ne porte plus.' },
      { t: 'Réglez ensuite la <b>grand-voile</b> (<kbd>1</kbd>) à la limite du faseyement : bordez jusqu\'à ce qu\'elle ne batte plus, pas plus.', hold: 3, check: c => allOk(c.F && c.F.main && c.F.main.secs), why: 'Le génois dévie l\'air vers la grand-voile (« effet de fente »). Régler le génois d\'abord évite de refaire la grand-voile ensuite.' },
      { t: 'Objectif : <b>6 nœuds</b> au près pendant 6 secondes.', hold: 6, check: c => c.kn > 6, why: 'Un bon réglage donne la meilleure vitesse : vous venez de transformer des penons verts en nœuds.' },
    ],
  },
  {
    id: 'gite', n: 3, title: 'Écoute de grand-voile et chariot : maîtriser la gîte', fam: 'Écoutes', cond: { wkn: 18, wave: 20 },
    start: { twa: 50, kn: 6.5, trim: { ms: 0.32, jsP: 0.36, jsS: 0.36, trav: 0, vang: 0.45, cunn: 0.2, outh: 0.4 }, pilot: true },
    intro: 'Dans la brise, la <b>gîte</b> mesure la puissance en excès : au-delà de 20°, le safran freine, la carène dérive et la vitesse baisse. Le <b>chariot</b> (traveller) règle l\'angle de la bôme <i>sans</i> toucher au vrillage ; l\'<b>écoute</b> règle les deux ensemble.',
    steps: [
      { t: 'Constatez : le bateau gîte de plus de <b>20°</b>.', hold: 1.5, check: c => c.heel > 20, why: 'À 18 nœuds vrais, la voilure pleine donne un moment de gîte supérieur à ce que le bateau peut redresser sans traîner.' },
      { t: 'Descendez le <b>chariot sous le vent</b> (<kbd>2</kbd>, puis <kbd>↓</kbd>), puis ajustez l\'écoute (<kbd>1</kbd>) : gîte ≤ 17° <b>et</b> vitesse ≥ 6 nœuds, pendant 6 s.', hold: 6, check: c => c.heel < 17 && c.kn > 6, why: 'En descendant le chariot vous ouvrez le haut de la voile (elle porte moins) mais gardez la chute tendue : la voile reste bien formée. Le bateau se redresse et gagne souvent en vitesse.' },
    ],
  },
  {
    id: 'vrillage', n: 4, title: 'Le vrillage : hale-bas et chariot de génois', fam: 'Vrillage', cond: { wkn: 14, wave: 10 },
    start: { twa: 105, kn: 7, trim: { ms: 0.78, jsP: 0.85, jsS: 0.85, jcP: 0.95, jcS: 0.95, vang: 0, cunn: 0.2, outh: 0.4 }, pilot: true },
    intro: 'Le vent est plus fort en haut qu\'en bas et, vu du bateau, il vient plus de l\'arrière : le haut de la voile doit donc <b>vriller</b> (s\'ouvrir). Trop de vrillage = le haut décroche ou perd sa puissance ; pas assez = le haut est étouffé. Au portant, l\'écoute choquée laisse la bôme se lever : c\'est le rôle du <b>hale-bas</b>.',
    steps: [
      { t: 'Observez le penon du <b>haut</b> de la grand-voile : il décroche (rouge) car la voile vrille trop.', hold: 1.5, check: c => c.F && c.F.main && !okSec(c.F.main.secs, 2), why: 'Quand on choque, la bôme remonte : la chute se détend, le haut s\'ouvre trop et son incidence devient incorrecte.' },
      { t: 'Reprenez le <b>hale-bas</b> (<kbd>3</kbd>, <kbd>↑</kbd>) à plus de 60 % : le haut de la voile se referme et tous les penons de la grand-voile redeviennent attachés.', hold: 3, check: c => c.tr.vang > 0.6 && okSec(c.F && c.F.main && c.F.main.secs, 2), why: 'Le hale-bas remplace la tension que l\'écoute n\'exerce plus vers le bas : chute tendue, vrillage réduit.' },
      { t: 'Avancez le <b>chariot de génois</b> (<kbd>8</kbd>, <kbd>↑</kbd>) à plus de 60 % vers l\'avant, jusqu\'à ce que le haut du génois soit attaché.', hold: 3, check: c => { const j = c.side > 0 ? c.tr.jcP : c.tr.jcS; return j < 0.4 && okSec(c.F && c.F.jib && c.F.jib.secs, 2); }, why: 'Chariot avancé : l\'écoute tire plus vers le bas, la chute se tend (moins de vrillage) et le pied se creuse. Reculé : la chute s\'ouvre, le pied s\'aplatit.' },
    ],
  },
  {
    id: 'creux', n: 5, title: 'Le creux : cunningham, étarque-point, pataras', fam: 'Creux', cond: { wkn: 20, wave: 20 },
    start: { twa: 55, kn: 6.5, trim: { ms: 0.45, jsP: 0.45, jsS: 0.45, vang: 0.4, cunn: 0, outh: 0.1, back: 0, trav: 0 }, pilot: true },
    intro: 'Le <b>creux</b> (profondeur de la voile) donne la puissance. Dans la brise, on l\'<b>aplatit</b> et on l\'<b>avance</b>. <b>Étarque-point</b> (bordure) : aplatit le bas. <b>Cunningham</b> : avance le creux et aplatit l\'avant. <b>Pataras</b> : cintre le mât, aplatit la grand-voile et tend l\'étai du génois.',
    steps: [
      { t: 'Tendez la <b>bordure</b> (étarque-point, <kbd>5</kbd>, <kbd>↑</kbd>) à plus de 80 %.', hold: 1, check: c => c.tr.outh > 0.8, why: 'La bordure tendue allonge le bas de la voile : le profil s\'aplatit, la poussée diminue et la traînée aussi.' },
      { t: 'Tendez le <b>cunningham</b> (<kbd>4</kbd>) à plus de 60 %.', hold: 1, check: c => c.tr.cunn > 0.6, why: 'La voile s\'étire sur le guindant : le creux (point de profondeur maximale) avance vers le mât. Un creux avancé est plus stable dans la brise et dans le clapot.' },
      { t: 'Tendez le <b>pataras</b> (<kbd>0</kbd>) à plus de 60 %.', hold: 1, check: c => c.tr.back > 0.6, why: 'Le mât cintre, la grand-voile s\'aplatit en haut et l\'étai se tend : le génois perd son creux et pointe mieux.' },
      { t: 'Résultat : gîte ≤ 20° et vitesse ≥ 6,5 nœuds, tenus 6 s.', hold: 6, check: c => c.heel < 20 && c.kn > 6.5, why: 'Les trois réglages cumulés ont fait passer le bateau de « surtoilé » à « bien réglé » sans changer la surface.' },
    ],
  },
  {
    id: 'ris', n: 6, title: 'Prendre un ris, rouler le génois', fam: 'Surface', cond: { wkn: 26, wave: 50 },
    start: { twa: 55, kn: 6, trim: { ms: 0.4, jsP: 0.4, jsS: 0.4, vang: 0.4, cunn: 0.5, outh: 0.7, back: 0.5 }, pilot: true },
    intro: 'Quand aplatir ne suffit plus, on réduit la <b>surface</b> : le ris raccourcit la grand-voile et abaisse le centre de voilure ; l\'enrouleur réduit le génois. Un ris se prend <b>avant</b> d\'en avoir besoin, en lofant ou en choquant pour alléger la voile.',
    steps: [
      { t: 'Constatez la gîte excessive : plus de <b>25°</b>.', hold: 1.5, check: c => c.heel > 25, why: 'À 26 nœuds vrais, le bateau est nettement surtoilé : on perd de la vitesse et du contrôle.' },
      { t: 'Prenez <b>un ris</b> (<kbd>6</kbd>, <kbd>↑</kbd> maintenu) : le ris se prend en 1,2 s de traction.', hold: 1, check: c => c.tr.reef >= 1, why: 'Le ris réduit environ 20 % de la surface de la grand-voile et abaisse le centre de voilure : moins de couple de gîte pour moins de force.' },
      { t: 'Roulez le <b>génois</b> (<kbd>9</kbd>, <kbd>↑</kbd>) pour n\'en garder qu\'environ deux tiers.', hold: 1, check: c => c.tr.furl < 0.7, why: 'Un génois enroulé est plus plat et plus bas. Avancez aussi le chariot lorsque vous enroulez, sinon la chute se détend.' },
      { t: 'Objectif : gîte ≤ 20° et vitesse ≥ 6 nœuds, tenus 6 s.', hold: 6, check: c => c.heel < 20 && c.kn > 6, why: 'Moins de toile, mais mieux utilisée : vous allez aussi vite, plus droit et en sécurité.' },
    ],
  },
  {
    id: 'virement', n: 7, title: 'Le virement de bord', fam: 'Manœuvres', cond: { wkn: 12, wave: 10 },
    start: { twa: 48, kn: 6.2, trim: { ms: 0.4, jsP: 0.9, jsS: 0.4, jcP: 0.5, jcS: 0.5 }, pilot: false },
    intro: 'On vire de bord en faisant passer l\'<b>avant</b> du bateau par le vent. Il faut de la vitesse (élan), une barre franche mais progressive, et ne pas border l\'autre écoute trop tôt.',
    steps: [
      { t: '« <b>Parés à virer ?</b> » Au près, vitesse ≥ 5,5 nœuds, génois et grand-voile bordés. Tenez-le 3 s.', hold: 3, check: c => c.kn > 5.5 && c.a < 60, why: 'L\'élan est la clé : le bateau traverse la zone où les voiles ne portent plus grâce à sa vitesse acquise.' },
      { t: '« <b>On vire</b> » : lofez progressivement (vent de tribord : <kbd>→</kbd> maintenu) jusqu\'à passer le lit du vent ; le génois passe de l\'autre côté.', hold: 0.1, check: c => c.tacks >= 1, why: 'Trop brusque, le safran freine et le bateau perd son élan. Trop mou, il s\'arrête face au vent (« dans les choux »).' },
      { t: 'De l\'autre bord, la touche <kbd>7</kbd> règle l\'écoute du nouveau côté : <b>bordez-la</b> puis reprenez de la vitesse (≥ 5 nœuds).', hold: 4, check: c => c.tacks >= 1 && c.kn > 5 && c.a > 38 && c.a < 60 && (c.side > 0 ? c.tr.jsP : c.tr.jsS) < 0.6, why: 'Bordez d\'abord quasiment à la main, puis finissez au winch une fois le bateau lancé : le génois plein de vent ne se borde plus à la main.' },
    ],
    manoeuvre: 'virement',
  },
  {
    id: 'empannage', n: 8, title: 'L\'empannage', fam: 'Manœuvres', cond: { wkn: 14, wave: 20 },
    start: { twa: 150, kn: 7, trim: { ms: 0.75, jsP: 0.6, jsS: 0.6, vang: 0.6 }, pilot: false },
    intro: 'On empanne en faisant passer l\'<b>arrière</b> par le vent. Danger : la grand-voile, choquée, traverse d\'un coup et la bôme balaie le cockpit avec une grande énergie. On empanne donc <b>contrôlé</b> : grand-voile bordée au milieu avant, choquée après.',
    steps: [
      { t: 'Bordez la <b>grand-voile presque au milieu</b> (<kbd>1</kbd>, <kbd>↑</kbd>, bordée à plus de 70 %) tout en restant au portant.', hold: 2, check: c => c.tr.ms < 0.3 && c.a > 130, why: 'Bôme proche de l\'axe : quand elle traverse, elle parcourt un petit arc et le choc est faible.' },
      { t: 'Abattez doucement (vent de tribord : <kbd>←</kbd>) pour passer le <b>vent arrière</b> ; la voile passe d\'un bord à l\'autre.', hold: 0.1, check: c => c.gybes >= 1, why: 'Surveillez la bôme : elle va changer de bord ; personne ne doit se trouver sur sa trajectoire. Annoncez « Attention à la bôme ! ».' },
      { t: 'Une fois passé, <b>choquez</b> la grand-voile (<kbd>↓</kbd>, bordée à moins de 45 %) et stabilisez le cap.', hold: 3, check: c => c.gybes >= 1 && c.tr.ms > 0.55 && c.a > 120 && c.a < 170, why: 'Avec le vent de l\'autre bord, on reprend la voile plus ouverte pour retrouver la bonne allure.' },
      { t: 'Empannage réussi si la secousse a été <b>maîtrisée</b> (choc &lt; 3,5).', hold: 0.1, check: c => c.gybes >= 1 && c.gybeSev < 3.5, why: 'Un empannage « sauvage » (choc élevé) peut casser le hale-bas, le mât ou blesser quelqu\'un.' },
    ],
    manoeuvre: 'empannage',
  },
  {
    id: 'spi', n: 9, title: 'Le spinnaker', fam: 'Portant', cond: { wkn: 12, wave: 10 },
    start: { twa: 150, kn: 6.2, trim: { ms: 0.8, vang: 0.6, spiUp: 0, spiSheet: 0.6, spiGuy: 0.7, jsP: 0.6, jsS: 0.6 }, pilot: true },
    intro: 'Au portant, le génois est mal placé : on envoie le <b>spinnaker</b>, une voile très creuse et très grande (175 m²). Trois manœuvres : la <b>drisse</b> (hisser), le <b>bras</b> (oriente le tangon, perpendiculaire au vent apparent) et l\'<b>écoute</b> (ouvre ou ferme la voile).',
    steps: [
      { t: 'Envoyez le spinnaker : touche <kbd>K</kbd> (il monte en 5 s).', hold: 1, check: c => c.tr.spiUp > 0.9, why: 'Le génois s\'efface ; le spinnaker se gonfle devant le mât.' },
      { t: 'Orientez le <b>tangon</b> avec le bras (<kbd>8</kbd>) : tangon à ±12° de l\'idéal (✓ sur sa ligne ; l\'angle est aussi dans le panneau <kbd>F</kbd>).', hold: 3, check: c => c.F && c.F.spi && Math.abs(c.F.spi.poleDeg - c.F.spi.poleOpt) < 12, why: 'Tangon perpendiculaire au vent apparent : la voile présente sa plus grande surface au flux.' },
      { t: 'Réglez l\'<b>écoute</b> (<kbd>7</kbd>) : choquez jusqu\'à ce que le guindant rentre (colle), puis rebordez un peu. Efficacité ≥ 70 % pendant 5 s.', hold: 5, check: c => c.F && c.F.spi && c.F.spi.E > 0.7, why: 'À la limite de l\'effondrement, le spinnaker donne le plus de portance. Trop bordé, il décroche ; trop choqué, il s\'effondre.' },
    ],
  },
  {
    id: 'petit-temps', n: 10, title: 'Petit temps : choquer pour faire avancer', fam: 'Écoutes', cond: { wkn: 5, wave: 5 },
    start: { twa: 90, kn: 3.3, trim: { ms: 0.4, jsP: 0.45, jsS: 0.45, vang: 0.1, cunn: 0, outh: 0.2 }, pilot: true },
    intro: 'Dans peu de vent, le réflexe « border pour aller plus vite » est faux : une voile trop bordée <b>décroche</b> (l\'écoulement se détache, la voile ne porte plus). Il faut au contraire <b>choquer</b> et laisser du creux. Ici le bateau est au travers par 5 nœuds de vent, voiles trop bordées : les penons sont rouges.',
    steps: [
      { t: 'Constatez : le bateau fait moins de <b>3,6 nœuds</b> et les penons de la grand-voile sont décrochés.', hold: 1.5, check: c => c.kn < 3.6 && c.F && c.F.main && !allOk(c.F.main.secs), why: 'À 5 nœuds de vent, une voile bordée plat reçoit le vent trop de face pour son profil : l\'air ne suit plus la voile et la poussée s\'effondre.' },
      { t: 'Choquez l\'<b>écoute de génois</b> (<kbd>7</kbd>, <kbd>↓</kbd> par petits coups) jusqu\'à ce que les trois penons soient à plat.', hold: 3, check: c => allOk(c.F && c.F.jib && c.F.jib.secs), why: 'En choquant, vous rouvrez la voile vers le vent : l\'écoulement se rattache. Si vous choquez trop, le penon au vent se soulève : revenez un peu.' },
      { t: 'Faites de même avec la <b>grand-voile</b> (<kbd>1</kbd>, <kbd>↓</kbd>) : penons à plat, sans faseyement.', hold: 3, check: c => allOk(c.F && c.F.main && c.F.main.secs), why: 'Voile ouverte et creuse : dans le petit temps, le creux donne de la puissance que le vent ne peut pas donner.' },
      { t: 'Objectif : <b>4 nœuds</b> tenus 6 secondes.', hold: 6, check: c => c.kn > 4, why: 'Vous avez gagné près d\'un nœud sans changer de cap ni de voile : seulement en choquant.' },
    ],
  },
];

// Texte comparatif des manœuvres selon le type de bateau (le modèle physique simulé est un monocoque de croisière de 50 pieds)
export const BOAT_TYPES = {
  virement: `<h3>Virer selon le bateau</h3><table>
<tr><td><b>Croiseur lourd (ce modèle)</b></td><td>Bonne inertie : on vire facilement avec ≥ 5 nœuds ; barre progressive pour ne pas freiner. Le génois se passe en lâchant l\'écoute sous le vent quand le bateau est face au vent.</td></tr>
<tr><td><b>Dériveur léger / quillard sportif</b></td><td>Peu d\'inertie : barre très franche, mais l\'équipage passe d\'un bord à l\'autre pour compenser la gîte.</td></tr>
<tr><td><b>Catamaran de croisière</b></td><td>Peu d\'élan dans le clapot et deux étraves : on abat un peu avant de virer pour prendre de la vitesse, barre franche, et on laisse parfois le foc à contre quelques instants (« backer ») pour faire pivoter l\'étrave. Raté fréquent s\'il y a de la mer.</td></tr>
<tr><td><b>Voilier à foc auto-vireur</b></td><td>Le foc passe seul : aucune écoute à lâcher, juste réguler la grand-voile.</td></tr></table>`,
  empannage: `<h3>Empanner selon le bateau</h3><table>
<tr><td><b>Croiseur à grand-voile à rail (ce modèle)</b></td><td>Bordez la grand-voile, abattez au vent arrière, laissez passer, choquez. Un hale-bas serré limite la montée de la bôme. Dans plus de 20 nœuds, préférez un virement (en lofant) ou un empannage encore plus contrôlé (écoute de retenue).</td></tr>
<tr><td><b>Catamaran</b></td><td>Même principe, mais la grand-voile est très haute et la bôme lourde : retenue de bôme ou « bout de retenue » recommandés ; grand-voile choquée avec le pont large qui gêne la manœuvre.</td></tr>
<tr><td><b>Dériveur</b></td><td>Empannage dynamique : l\'équipage change de bord pendant que le barreur gouverne, sur la crête d\'une vague.</td></tr>
<tr><td><b>Avec spinnaker</b></td><td>Empannage « dip-pole » ou « end-for-end » : le tangon change d\'extrémité ; nécessite un équipage entraîné.</td></tr></table>`,
};
