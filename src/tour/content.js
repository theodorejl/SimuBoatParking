// Contenu des visites guidées, page par page. Une étape : { at: où (sélecteur, liste ou fonction), title, text }.
// Sans « at » : carte au centre. Une étape dont la cible n'est pas à l'écran est sautée (ex. amarres hors exercice).
const $ = s => document.querySelector(s);
const head = s => () => { const e = $(s); return e ? [e.previousElementSibling && /^H[12]$/.test(e.previousElementSibling.tagName) ? e.previousElementSibling : null, e] : []; };   // un bloc et son titre
const row = id => () => { const e = $('#' + id); return e && (e.closest('.sl') || e.closest('label')); };
const rows = (...ids) => () => ids.map(id => row(id)());
const p = (...t) => t.map(x => `<p>${x}</p>`).join('');

const SPEC_BAR = [
  { at: '#tools', title: 'Boutons du haut', text: p('Les mêmes actions que le clavier : pause, vue, accélération du temps, rejouer, aide, menu.', 'La carte au-dessous montre le parcours vu de dessus.') },
];

export const PAGES = {
  index: {
    menus: [
      { root: '#landing', steps: [
        { title: 'Bienvenue', text: p('Quatre façons de naviguer, du plus technique au plus spectaculaire.', 'Cette visite explique chaque écran. Le bouton <kbd>?</kbd> en haut à droite la relance quand un menu est affiché ; en partie, ouvrez l’aide avec <kbd>H</kbd> et lancez la visite du tableau de bord.') },
        { at: '#lgPort', title: 'Manœuvres de port', text: p('Le cœur du simulateur : entrer dans une place, accoster, mouiller, récupérer un homme à la mer, avec du vent, des vagues et du trafic.') },
        { at: '#lgAcad', title: 'Académie de manœuvres', text: p('Vingt-deux exercices du plus simple au plus difficile. Pour la plupart, une démonstration où le bateau réussit la manœuvre en expliquant chaque geste, avec ou sans propulseur d’étrave, puis « À moi de jouer ».') },
        { at: '#lgSail', title: 'Réglage des voiles', text: p('Un croiseur de 50 pieds sans moteur. Chaque réglage a sa touche et sa plage verte de bon réglage. Leçons guidées ou navigation libre.') },
        { at: '#lgSea', title: 'Catamaran solaire SeaZen', text: p('Six bouées à boucler : le plus vite possible pour le classement, ou en ménageant la batterie.') },
        { at: '#lgSpec', title: 'Bateaux spéciaux', text: p('Kiteboat, trimaran volant et IMOCA : des bateaux de record et de régate à foils.') },
      ] },
      { root: '#menu', steps: [
        { title: 'Préparer une manœuvre', text: p('Choisissez le bateau, le temps, l’exercice, puis <b>Appareiller</b>. Tout se règle avant le départ ; <kbd>R</kbd> en partie recommence au même endroit.') },
        { at: () => [head('#boats')(), head('#cats')(), head('#yachts')()], title: 'Le bateau', text: p('Voiliers, semi-rigide, catamarans et un yacht de 30 m. Chacun a sa propre inertie, son hélice et sa prise au vent : un catamaran se manœuvre avec deux moteurs, le yacht avec un propulseur très puissant.') },
        { at: '#prop', pad: 6, title: 'Hélice et safran', text: p('<b>Hélice fixe</b> : pleine efficacité en marche arrière, effet d’hélice marqué. <b>Repliable</b> : marche arrière plus faible.', 'Un safran dans le flux de l’hélice fait tourner l’arrière à l’arrêt ; deux safrans, non.') },
        { at: rows('wdir', 'wkn_i'), title: 'Le vent', text: p('Direction d’où il vient et force moyenne. C’est la difficulté principale d’une manœuvre : le vent pousse la proue ou l’arrière, selon l’angle.') },
        { at: rows('wgust', 'wshift'), title: 'Rafales et variations', text: p('Les rafales font varier la force, la variation de direction fait tourner le vent autour de la valeur choisie. Plus c’est haut, moins la manœuvre se répète à l’identique.') },
        { at: () => [row('wamp')(), row('wper')(), $('#wlim')], title: 'Les vagues', text: p('Deux réglages : l’<b>amplitude</b> (demi-hauteur, de 0 à 20 m) et la <b>période</b> (1 à 60 s). Une période courte donne du clapot serré, une longue une houle.', 'Une vague trop haute pour sa période déferlerait : la hauteur est alors limitée, le menu l’indique.') },
        { at: head('#portrow'), title: 'La carte', text: p('La baie de Beaulieu-sur-Mer et Saint-Jean-Cap-Ferrat, ou l’ancienne marina générique.') },
        { at: head('#ex'), title: 'L’exercice', text: p('Trois niveaux d’allée pour une place, une allée en L, le ponton visiteur, le mouillage et l’homme à la mer. Plus l’allée est étroite, plus il faut de précision.') },
        { at: head('#moorrow'), title: 'Les amarres', text: p('Avec amarres : à moins de 5 m de la place, vous frappez les quatre aussières sur les taquets, puis vous les réglez. Sans : l’exercice est réussi dès que le bateau est bien placé.') },
        { at: head('#traffic'), title: 'Le trafic', text: p('Des bateaux qui entrent, sortent ou passent au large pendant que vous manœuvrez.') },
        { at: () => [head('#tod')(), head('#q')()], title: 'Heure et graphismes', text: p('L’heure change la lumière, la nuit allume les feux et les phares. « Économie » allège l’affichage sur un ordinateur moins puissant.') },
        { at: '#start', title: 'Appareiller', text: p('Lance l’exercice. En partie, l’aide (<kbd>H</kbd>) donne toutes les touches du bateau.') },
      ] },
    ],
    game: [
      { title: 'Le tableau de bord', text: p('Quelques panneaux, volontairement discrets pour laisser voir le bateau. Cette visite les passe en revue ; la partie reste en pause.') },
      { at: '#top-l', title: 'La place visée', text: p('Son nom, la distance, l’<b>écart d’axe</b> (angle entre le bateau et la place) et le <b>décalage latéral</b>. Visez zéro partout, à vitesse quasi nulle.', 'Le losange vert dans le décor et la pastille qui le suit vous montrent où elle est, même de loin.') },
      { at: '#top-r', title: 'Vues et aide', text: p('<kbd>1</kbd> à <kbd>9</kbd> ou <kbd>V</kbd> changent de vue : poste de barre, étrave, poursuite, vue du dessus, spectateur du ponton… Essayez la vue du dessus pour juger l’angle, le poste de barre pour sentir le vent.', '<kbd>H</kbd> ouvre l’aide.') },
      { at: '#bot', title: 'Vent, vitesse, cap', text: p('Le <b>vent vrai</b> et le vent apparent (ce que ressent le bateau), la vitesse sur le fond, la dérive et le cap. En marche arrière, la vitesse devient négative.') },
      { at: '#ctl', title: 'Les commandes', text: p('<b>Barre</b> <kbd>←</kbd> <kbd>→</kbd> : la roue reste en place quand vous lâchez, <kbd>C</kbd> la recentre. <b>Manette</b> <kbd>↑</kbd> <kbd>↓</kbd> : avant, point mort, arrière (le passage d’une marche à l’autre prend un instant). <kbd>Espace</kbd> remet au point mort.', 'Le safran n’agit que si de l’eau passe dessus : à l’arrêt, il faut un coup de gaz pour faire tourner.') },
      { at: '#btcol', title: 'Le propulseur d’étrave', text: p('<kbd>Q</kbd> pousse l’étrave à bâbord, <kbd>D</kbd> à tribord. Très efficace à l’arrêt, presque inutile en route. La jauge montre son échauffement : il se coupe s’il surchauffe.') },
      { at: '#moor', title: 'Les amarres', text: p('Cliquez un point blanc sur le bateau, puis un taquet du ponton ; cliquez une amarre pour régler sa tension. Ni lâche, ni raide.') },
      { at: '#anc', title: 'L’ancre', text: p('<kbd>O</kbd> file la chaîne, <kbd>L</kbd> la remonte. Visez une portée de 4 à 5 fois la profondeur, laissez le bateau reculer pour que l’ancre croche.') },
      { title: 'Pour réussir', text: p('Manœuvrez lentement : l’inertie d’un bateau de 10 tonnes ne se rattrape pas. Gardez de la vitesse tant qu’il faut du flux sur le safran, coupez avant la place. Si ça tourne mal, <kbd>R</kbd> recommence, <kbd>N</kbd> change de place.') },
    ],
  },
  voile: {
    menus: [{ root: '#smenu', steps: [
      { title: 'Réglage des voiles', text: p('Un croiseur de 50 pieds, sans moteur. L’objectif : comprendre ce que fait chaque réglage de voile, avec la physique réelle du bateau.') },
      { at: head('#modes'), title: 'Mode', text: p('<b>Leçons</b> : un exercice guidé à la fois, avec les conditions imposées. <b>Navigation libre</b> : vous choisissez tout.') },
      { at: '#lessonsWrap', title: 'Les leçons', text: p('De l’écoute de grand-voile au spinnaker, en passant par le vrillage, le creux, les ris, le virement et l’empannage. Chacune explique quoi régler et pourquoi.') },
      { at: head('.sliders'), title: 'Les conditions', text: p('Direction et force du vent, rafales, vagues. En leçon, la leçon les impose.') },
      { at: '#tods', title: 'L’heure', text: p('Seulement la lumière : le vent et les vagues ne changent pas.') },
      { at: '#sgo', title: 'Appareiller', text: p('Dans la partie, l’aide (<kbd>H</kbd>) liste toutes les touches ; la visite du tableau de bord s’y lance.') },
    ] }],
    game: [
      { title: 'Le tableau de bord', text: p('Les panneaux sont rangés dans les coins pour laisser voir le bateau et ses voiles.') },
      { at: '#lessonCard', title: 'La leçon', text: p('Ce qu’il faut faire, étape par étape. Elle se coche toute seule quand vous y êtes.') },
      { at: '#tools', title: 'Outils', text: p('<kbd>V</kbd> change de vue, <kbd>F</kbd> montre l’écoulement de l’air sur les voiles, <kbd>G</kbd> trace la vitesse sur 20 s, <kbd>P</kbd> engage le pilote automatique (cap tenu), <kbd>H</kbd> l’aide, <kbd>M</kbd> le menu.') },
      { at: '#flowp', title: 'L’écoulement', text: p('Le bateau vu de dessus, étrave en haut : l’air qui contourne les voiles. Un décollement ou des filets qui faseyent disent qu’il faut border ou choquer.') },
      { at: '#speed', title: 'Vitesse et vent', text: p('Vitesse, <b>VMG</b> (vitesse utile vers le vent ou dans son dos), dérive, vent vrai et apparent, gîte. La rose à droite montre l’angle du vent par rapport au bateau.') },
      { at: '#helm', title: 'La barre', text: p('<kbd>←</kbd> <kbd>→</kbd> pour barrer. Elle ne revient pas toute seule.') },
      { at: '#trim', title: 'Les réglages', text: p('Appuyez sur la touche d’un réglage (écoute, chariot, hale-bas…), puis <kbd>↑</kbd> pour border et <kbd>↓</kbd> pour choquer. La <b>plage verte</b> est le meilleur réglage dans les conditions du moment : visez-la, puis voyez la vitesse monter.') },
      { title: 'Pour réussir', text: p('Un réglage à la fois, et attendre que le bateau réagisse : les voiles et la gîte mettent quelques secondes. Si le bateau gîte trop, choquez l’écoute de grand-voile avant de réduire la voilure.') },
    ] },
  seazen: {
    menus: [{ root: '#pmenu', steps: [
      { title: 'Catamaran solaire SeaZen', text: p('Six bouées autour d’un hexagone. Le moteur tire sur la batterie, les panneaux la rechargent un peu : tout l’art est d’aller vite sans la vider.') },
      { at: head('#modes'), title: 'Mode de jeu', text: p('<b>Course chronométrée</b> : le plus vite possible, votre nom au classement. <b>Défi énergie</b> : boucler dans le délai en tirant le moins possible sur la batterie.') },
      { at: head('#courses'), title: 'Le parcours', text: p('Une boucle courte ou le grand tour. En course, le record de chaque parcours est affiché.') },
      { at: '#board', title: 'Le classement', text: p('Les meilleurs temps du parcours choisi, gardés dans ce navigateur.') },
      { at: () => [head('#tods')(), '#cloudsOpt'], title: 'Soleil et nuages', text: p('Le soleil donne la puissance des panneaux ; l’ombre d’un nuage la divise par sept.') },
      { at: () => ['#raceCond', '#sliders'], title: 'Les conditions', text: p('En course elles sont les mêmes pour tous, pour que les temps se comparent. En défi énergie, réglez la batterie de départ, le vent et les vagues.') },
      { at: '#sgo', title: 'Appareiller', text: p('En course, le nom du joueur est demandé à chaque départ.') },
    ] }],
    game: [
      { title: 'Le tableau de bord', text: p('Cinq panneaux : le parcours, les outils, la vitesse et les commandes, l’énergie.') },
      { at: '#run', title: 'Le parcours', text: p('La bouée suivante, la distance, l’écart avec le record. Guidez-vous sur le faisceau jaune dans le décor.') },
      { at: '#tools', title: 'Outils et carte', text: p('Pause, vue, accélération du temps (pas en course), rejouer, aide, menu. La carte montre les bouées et les ombres de nuages.') },
      { at: '#speed', title: 'Gaz et trim', text: p('<kbd>↑</kbd> <kbd>↓</kbd> règlent les gaz, <kbd>X</kbd> met au point mort. Le <b>trim</b> (<kbd>E</kbd> relève le moteur, <kbd>D</kbd> le rentre) a une <b>plage verte</b> : le meilleur réglage à la vitesse actuelle. Il fait gagner de la vitesse et économise la batterie.') },
      { at: '#energy', title: 'L’énergie', text: p('La courbe donne l’énergie tirée de la batterie pour un mille, selon la vitesse : une bosse entre 7 et 12 nœuds, puis le bateau déjauge (au-delà de 13 nœuds) et le coût redescend. Le point rose est le vôtre. Sous 10 % de batterie, le moteur est bridé et ne peut plus déjauger.') },
      { title: 'Pour réussir', text: p('La bosse de résistance (7 à 12 nœuds) est la pire zone : traversez-la vite, rentrez un peu le moteur (<kbd>D</kbd>) pour baisser l’étrave, puis relevez-le déjaugé. Lent, au soleil, c’est presque gratuit. Barrez au plus court entre les bouées.') },
    ] },
  kiteboat: {
    menus: [{ root: '#pmenu', steps: [
      { title: 'Kiteboat SP80', text: p('Un trimaran tiré par un kite que vous pilotez, sur un couloir de 500 m à chronométrer.') },
      { at: head('#pilots'), title: 'Pilotage du kite', text: p('À la main, comme dans le mode expert d’Aether Swiss Kite, ou assisté.') },
      { at: head('#tods'), title: 'Heure', text: p('Seulement la lumière.') },
      { at: head('.sliders'), title: 'Conditions', text: p('Force du vent, angle par rapport au couloir, vagues, rafales. Plus le vent est fort, plus le kite tire, mais plus il est dur à tenir.') },
      { at: '#sgo', title: 'Embarquer', text: p('Dans la partie, l’aide (<kbd>H</kbd>) donne toutes les commandes du kite.') },
    ] }],
    game: [
      { title: 'Le tableau de bord', text: p('Vitesse, barre, kite : trois panneaux.') },
      { at: '#run', title: 'Le couloir', text: p('Le départ, la distance parcourue sur 500 m, votre meilleur temps.') },
      { at: '#tools', title: 'Outils', text: p('<kbd>F</kbd> montre la fenêtre de vol du kite, <kbd>T</kbd> sa trace.') },
      { at: '#speed', title: 'Vitesse', text: p('Vitesse, pointe, état de la coque (posée, planante) et vent apparent.') },
      { at: '#helm', title: 'La barre', text: p('<kbd>Q</kbd> bâbord, <kbd>D</kbd> tribord.') },
      { at: '#kitebox', title: 'Le kite', text: p('<kbd>Espace</kbd> lance ou rentre l’aile. <kbd>←</kbd> <kbd>→</kbd> tournent l’aile (on la pilote comme un avion, en 8), <kbd>↓</kbd> borde (plus de puissance) et <kbd>↑</kbd> choque. La tension ne doit pas dépasser la zone rose de la barre plus d’une seconde, sinon une ligne casse.') },
      { title: 'Pour réussir', text: p('Au départ, faites des 8 dans la zone de puissance (en rose sur la fenêtre de vol, <kbd>F</kbd>) pour déjauger. Dès que le bateau accélère, le vent apparent passe sur l’avant : gardez l’aile basse, près du bord avant de la fenêtre, et bordez.') },
    ],
  },
  ultim: ULTIM(),
  imoca: ULTIM(true),
  speciaux: {
    menus: [{ root: '#pmenu', steps: [
      { title: 'Bateaux spéciaux', text: p('Trois bateaux de record et de course, chacun sur sa page.') },
      { at: () => document.querySelectorAll('a.opt')[0], title: 'Kiteboat SP80', text: p('Le couloir de 500 m le plus vite possible, tiré par un kite.') },
      { at: () => document.querySelectorAll('a.opt')[1], title: 'Trimaran volant', text: p('Un Ultim de 32 m qui vole sur ses foils, en régate contre trois autres.') },
      { at: () => document.querySelectorAll('a.opt')[2], title: 'IMOCA', text: p('Un monocoque à foils et quille pendulaire, en régate contre trois IMOCA.') },
    ] }],
  },
};

function ULTIM(imoca) {
  return {
    menus: [{ root: '#pmenu', steps: [
      { title: imoca ? 'IMOCA Initiatives-Cœur' : 'Trimaran volant SVR Lazartigue', text: p(imoca ? 'Un monocoque à foils qui se couche au vent et se tient grâce à sa quille pendulaire. Régate contre trois IMOCA.' : 'Un trimaran qui vole sur ses foils : ce sont vos réglages qui le tiennent en l’air. Régate contre trois Ultim.') },
      { at: head('#courses'), title: 'Le parcours', text: p('Triangle, aller-retour au travers ou banane. Le départ est lancé une minute avant le canon.') },
      { at: head('#crews'), title: 'Qui règle quoi', text: p('De « équipage complet » à « tout à la main » : plus vous gardez de réglages, plus il y a à gagner et à rater.') },
      { at: () => [head('#tods')(), '.sliders'], title: 'Conditions', text: p('Heure, vent, rafales, vagues.') },
      { at: '#sgo', title: 'Aller au départ', text: p('Dans la partie, l’aide (<kbd>H</kbd>) donne toutes les touches.') },
    ] }],
    game: [
      { title: 'Le tableau de bord', text: p('La course, le vol, la barre et les réglages.') },
      { at: '#race', title: 'La régate', text: p('Votre position, la prochaine marque, le compte à rebours et le classement.') },
      { at: '#tools', title: 'Outils', text: p('<kbd>P</kbd> engage le pilote (tient l’angle au vent), <kbd>V</kbd> change de vue, <kbd>T</kbd> accélère le temps.') },
      { at: '#flight', title: imoca ? 'Vitesse et stabilité' : 'Vitesse et vol', text: p(imoca ? 'Le bateau vu de l’arrière : gîte, quille et bulbe, foils. Le secteur vert est la gîte visée.' : 'Le bateau vu de l’arrière : hauteur des coques, foil sous le vent. <b>Vert</b> : plage de vol. <b>Rouge</b> : le foil risque de ventiler.') },
      { at: '#helm', title: 'La barre', text: p('<kbd>←</kbd> <kbd>→</kbd> barrer, <kbd>Entrée</kbd> virer ou empanner.') },
      { at: '#trim', title: 'Les réglages', text: p('Choisissez un réglage avec les chiffres, puis réglez avec <kbd>↑</kbd> <kbd>↓</kbd> : un appui bref donne un cran, maintenu la valeur défile. La plage verte est celle qu’annonce un navigant : visez-la.') },
      { title: 'Pour réussir', text: imoca
        ? p('Au près dans la brise, basculez la quille au vent : le bulbe redresse le bateau, on peut border plus. Trop de gîte (au-delà de 50°) : choquez avant (<kbd>L</kbd> largue tout).', 'Au virement, la quille met environ 15 s à passer de l’autre bord : choquez tant qu’elle n’y est pas. Le foil qui sera sous le vent doit être sorti (≈ 25 s) avant ou juste après.')
        : p('Sous 12 nœuds de vent, le bateau navigue sur ses coques. Au-delà, rake fort et volet sorti : les coques quittent l’eau vers 20 à 25 nœuds. Trop de rake : le foil ventile (rouge) et le bateau retombe. Trop de gîte : choquez (<kbd>L</kbd> largue tout).', 'Avant un virement, descendez le foil au vent (≈ 60 s) : c’est lui qui portera après la manœuvre.') },
    ],
  };
}
