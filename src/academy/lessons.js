// Académie de manœuvres : une vingtaine d'exercices, du plus simple au plus difficile. Données pures (pas de Three.js) :
// le jeu, le pilote de démonstration et les tests lisent la même description d'un exercice.
import { buildLayout } from '../world/layout.js';
import { BOATS } from '../physics/boats.js';

export const LEVELS = [
  { id: 1, title: 'Premiers pas', sub: 'Pas de vent : on apprend ce que fait le bateau' },
  { id: 2, title: 'Le vent', sub: 'Il pousse l’étrave, la poupe ou le travers : il faut le prévoir' },
  { id: 3, title: 'Marche arrière', sub: 'La façon méditerranéenne : la poupe au ponton' },
  { id: 4, title: 'Allées difficiles', sub: 'Virage en L, rafales, clapot' },
  { id: 5, title: 'Autres bateaux, autres manœuvres', sub: 'Deux moteurs, gros yacht, mouillage, homme à la mer' },
];

const SEED = 7;   // marina fixe : mêmes places libres, mêmes voisins à chaque essai
// kind : 'bow' (entrée étrave en avant), 'stern' (marche arrière), 'quay' (le long du ponton), 'anchor', 'mob'
export const LESSONS = [
  // ---------- 1. Premiers pas ----------
  { id: 'bases', level: 1, title: 'Barre, manette et inertie', kind: 'bow', boat: 'd41', fairway: 'A', side: 1, y: 60, wdir: 0, wkn: 0,
    goal: 'Entrer dans une grande place, étrave la première, sans toucher.',
    brief: 'Un bateau de 8 tonnes ne s’arrête pas quand on lâche la manette. Cet exercice sert à sentir son inertie : la grande allée A laisse 21 m pour tourner et 1,4 m de jeu dans la place.',
    tips: ['Allez doucement : la manette au ralenti en prise donne déjà 2 nœuds et demi. Passez au point mort et laissez filer.',
      'Pour s’arrêter, un coup de marche arrière (↓) puis de nouveau le point mort : le bateau met 2 à 3 secondes à réagir.',
      'La barre ne fonctionne bien qu’avec de l’eau sur le safran : à l’arrêt, il faut un coup de gaz pour faire tourner.',
      'Placez-vous en face de la place, arrêtez-vous, tournez sur place, puis entrez tout droit.'],
    stars: 'Trois étoiles : aucun choc et moins de 25 cm d’écart latéral.' },
  { id: 'moyenne', level: 1, title: 'Une place plus étroite', kind: 'bow', boat: 'd41', fairway: 'B', side: 1, y: 60, wdir: 0, wkn: 0,
    goal: 'Entrer dans une place de l’allée B (1 m de jeu au total).',
    brief: 'L’allée B est 25 % plus étroite et la place ne laisse que 50 cm de chaque côté. Tout se joue sur l’alignement avant d’entrer.',
    tips: ['Visez le milieu de la place et regardez les deux catways : ils doivent rester symétriques.',
      'N’entrez que quand le bateau est parallèle à la place. Un bateau de travers dans la place, c’est un choc.',
      'Dans la place, avancez à très petits coups : une impulsion de gaz, puis point mort.'],
    stars: 'Trois étoiles : aucun choc et moins de 20 cm d’écart latéral.' },
  { id: 'etroite', level: 1, title: 'La place étroite', kind: 'bow', boat: 'd41', fairway: 'C', side: 1, y: 60, wdir: 0, wkn: 0,
    goal: 'Entrer dans l’allée C : 70 cm de jeu au total, 35 de chaque côté.',
    brief: 'C’est la place la plus serrée de la marina, avec une allée de seulement 1,25 longueur de bateau. Sans vent, c’est un exercice de précision pure.',
    tips: ['Pour tourner dans l’allée, arrêtez-vous en face de la place et pivotez sur place en alternant coup d’avant et coup d’arrière.',
      'Le propulseur d’étrave (Q / D) règle le cap sans avancer : c’est ici qu’il est le plus utile. Essayez avec, puis sans.',
      'Ne cherchez pas la vitesse : ici, une minute de plus ne coûte rien.'],
    stars: 'Trois étoiles : aucun choc.' },
  { id: 'quai', level: 1, title: 'Accoster le long du ponton', kind: 'quay', boat: 'd41', fairway: 'Q', wdir: 0, wkn: 0,
    goal: 'Vous ranger le long du ponton visiteur, parallèle et à moins de 90 cm.',
    brief: 'Accoster à couple, c’est amener le bateau parallèle au ponton à vitesse presque nulle. On arrive en biais (20 à 30°) et on redresse au dernier moment.',
    tips: ['Arrivez à 20 ou 30° du ponton, très lentement, puis passez au point mort : l’erre vous amène au bord.',
      'Redressez avec un coup de marche arrière : la poupe se déplace vers le ponton (effet d’hélice) et le bateau se range.',
      'Sortez les pare-battages (F) avant d’arriver : un choc léger ne compte pas quand ils sont sortis.'],
    stars: 'Trois étoiles : aucun choc et moins de 40 cm du ponton.' },

  // ---------- 2. Le vent ----------
  { id: 'vent-face', level: 2, title: 'Vent de face dans la place', kind: 'bow', boat: 'd41', fairway: 'A', side: 1, y: 60, wdir: 90, wkn: 10,
    goal: 'Entrer dans la place avec 10 nœuds de vent debout.',
    brief: 'Quand l’étrave pointe dans le vent, le bateau est stable et ralentit tout seul : c’est la situation la plus facile. Remarquez qu’il faut un peu plus de gaz pour avancer.',
    tips: ['Vent debout, le bateau se met droit comme une girouette : profitez-en.',
      'Dans le vent, le bateau freine tout seul : le point mort suffit à vous arrêter.',
      'Gardez un peu d’erre jusqu’au bout : si le bateau s’arrête trop tôt, le vent le refoule vers l’allée.'],
    stars: 'Trois étoiles : aucun choc et moins de 25 cm d’écart latéral.' },
  { id: 'vent-arriere', level: 2, title: 'Vent dans le dos', kind: 'bow', boat: 'd41', fairway: 'A', side: 1, y: 60, wdir: 270, wkn: 10,
    goal: 'Entrer dans la place avec 10 nœuds de vent dans le dos.',
    brief: 'Cette fois le vent pousse vers l’estacade : le bateau accélère tout seul et ne s’arrête plus. Il faut freiner plus tôt, et le safran répond moins bien.',
    tips: ['Coupez les gaz bien avant : le vent entretient l’erre.',
      'Pour freiner, un coup de marche arrière franc, puis point mort : ne laissez pas le bateau « glisser » jusqu’à l’estacade.',
      'Gardez la barre au milieu en fin de manœuvre : le vent arrière rend le bateau instable.'],
    stars: 'Trois étoiles : aucun choc et moins de 25 cm d’écart latéral.' },
  { id: 'vent-babord', level: 2, title: 'Vent de travers par bâbord', kind: 'bow', boat: 'd41', fairway: 'A', side: 1, y: 60, wdir: 0, wkn: 10,
    goal: 'Entrer dans la place avec 10 nœuds de vent qui arrive par bâbord.',
    brief: 'Le vent de travers pousse tout le bateau sur le côté, vers le catway voisin. Il faut le « crabber » : viser un peu au vent de la place.',
    tips: ['Visez le catway du côté d’où vient le vent : le bateau dérivera vers la place.',
      'Le vent pousse surtout l’étrave (la proue est haute) : gardez de l’erre pour que le safran tienne le cap.',
      'À l’arrêt, le bateau tombe sous le vent : il faut agir avant de s’arrêter.'],
    stars: 'Trois étoiles : aucun choc et moins de 25 cm d’écart latéral.' },
  { id: 'vent-tribord', level: 2, title: 'Vent de travers par tribord', kind: 'bow', boat: 'd41', fairway: 'A', side: 1, y: 60, wdir: 180, wkn: 10,
    goal: 'Même exercice, vent par tribord : l’effet d’hélice joue de l’autre côté.',
    brief: 'Avec un vent de l’autre bord, ce que l’hélice fait à la poupe s’ajoute au vent au lieu de s’y opposer. Comparez avec l’exercice précédent.',
    tips: ['L’hélice à droite pousse la poupe à tribord en avant (faiblement) et à bâbord en arrière (fortement).',
      'Vent par tribord : le bateau est poussé vers la place voisine côté bâbord… sauf que vous vous placez pour le compenser.',
      'Si ça ne passe pas, sortez de la place en marche arrière et recommencez : personne n’en veut à celui qui s’y reprend.'],
    stars: 'Trois étoiles : aucun choc et moins de 25 cm d’écart latéral.' },
  { id: 'quai-plaquant', level: 2, title: 'Accoster, vent qui plaque', kind: 'quay', boat: 'd41', fairway: 'Q', wdir: 0, wkn: 12,
    goal: 'Accoster le long du ponton avec 12 nœuds de vent qui vous pousse contre lui.',
    brief: 'Quand le vent plaque le bateau sur le ponton, il suffit de le laisser venir : c’est la situation la plus simple en accostage. Le danger, c’est d’arriver trop vite.',
    tips: ['Arrivez presque parallèle et très lentement : le vent fera le reste.',
      'Sortez les pare-battages : le bateau va s’appuyer sur eux.',
      'Si vous êtes trop vite, vous toucherez le ponton de l’étrave : ralentissez plus tôt.'],
    stars: 'Trois étoiles : aucun choc.' },
  { id: 'quai-deventant', level: 2, title: 'Accoster, vent qui déporte', kind: 'quay', boat: 'd41', fairway: 'Q', wdir: 180, wkn: 12,
    goal: 'Accoster avec 12 nœuds de vent qui vous éloigne du ponton.',
    brief: 'Cette fois le vent éloigne le bateau dès qu’il s’arrête. Il faut arriver avec plus d’angle et de l’erre, puis bondir à terre avec une amarre.',
    tips: ['Arrivez avec 30 à 40° d’angle et un peu plus de vitesse : le bateau va se faire repousser.',
      'Dès que vous êtes à moins de 5 m du ponton, frappez l’amarre d’étrave : elle tient le bateau en place.',
      'Une fois à couple, ne coupez pas tout de suite : un peu de gaz vers le ponton maintient le bateau.'],
    stars: 'Trois étoiles : aucun choc.' },

  // ---------- 3. Marche arrière ----------
  { id: 'arriere-a', level: 3, title: 'Reculer dans la grande place', kind: 'stern', boat: 'd41', fairway: 'A', side: 1, y: 60, wdir: 0, wkn: 0,
    goal: 'Entrer dans la place en marche arrière, la poupe vers l’estacade.',
    brief: 'En Méditerranée on se met presque toujours poupe au ponton. En marche arrière le safran est peu efficace sous un nœud, et l’hélice pousse la poupe sur le côté : on apprend à faire avec.',
    tips: ['Arrêtez-vous en face de la place, pivotez pour présenter la poupe, puis reculez droit.',
      'En marche arrière, la barre fonctionne à l’envers : tournez la roue du côté où vous voulez que la poupe aille.',
      'Gardez un peu d’erre : au-dessous de 0,5 nœud, le safran ne fait presque plus rien.'],
    stars: 'Trois étoiles : aucun choc et moins de 25 cm d’écart latéral.' },
  { id: 'arriere-b', level: 3, title: 'Reculer dans l’allée B', kind: 'stern', boat: 'd41', fairway: 'B', side: 1, y: 60, wdir: 0, wkn: 0,
    goal: 'Même manœuvre dans une place d’un mètre de jeu.',
    brief: 'La place est plus étroite et l’allée aussi : l’alignement avant de reculer devient la partie importante de la manœuvre.',
    tips: ['Alignez la poupe sur le milieu de la place avant de commencer à reculer : corriger en reculant est lent.',
      'Un petit coup d’avant barre à fond corrige le cap sans reculer.',
      'Regardez la poupe, pas l’étrave : c’est elle qui entre la première (vue 7, « poste de barre arrière », ou vue du dessus).'],
    stars: 'Trois étoiles : aucun choc et moins de 20 cm d’écart latéral.' },
  { id: 'helice', level: 3, title: 'Effet d’hélice en marche arrière', kind: 'stern', boat: 'd41', fairway: 'B', side: 1, y: 60, wdir: 0, wkn: 0, prop: 'folding',
    goal: 'Reculer dans la place avec une hélice repliable (moins d’effet d’hélice).',
    brief: 'Une hélice repliable s’ouvre en marche arrière et se replie en avant : elle pousse moins bien en arrière mais la poupe se déplace moins sur le côté. Essayez avec l’hélice fixe pour sentir la différence.',
    tips: ['Hélice fixe : en arrière, la poupe part franchement à bâbord (hélice à droite). Prévoyez-le en vous plaçant à tribord de la place.',
      'Hélice repliable : elle met une seconde à s’ouvrir. Laissez le temps avant de demander du gaz.',
      'Un coup d’arrière suffit à déplacer la poupe sans prendre de vitesse : c’est le « coup de poupe » du marin.'],
    stars: 'Trois étoiles : aucun choc et moins de 20 cm d’écart latéral.' },
  { id: 'arriere-vent', level: 3, title: 'Reculer par vent de travers', kind: 'stern', boat: 'd41', fairway: 'B', side: 1, y: 60, wdir: 0, wkn: 8,
    goal: 'Reculer dans la place avec 8 nœuds de vent de travers.',
    brief: 'Voici la manœuvre la plus difficile du quotidien : le vent pousse l’étrave sous le vent et le safran ne répond presque pas en marche arrière. Il faut de l’erre et de l’anticipation.',
    tips: ['Placez-vous au vent de la place : le vent vous poussera dedans.',
      'Le bateau a tendance à abattre : l’étrave part sous le vent. Reculez avec un peu plus de gaz pour que le safran morde.',
      'Le propulseur d’étrave règle le cap à faible vitesse. Sans propulseur, utilisez de petits coups d’avant pour redresser.'],
    stars: 'Trois étoiles : aucun choc et moins de 20 cm d’écart latéral.' },
  { id: 'arriere-c', level: 3, title: 'Reculer dans la place étroite', kind: 'stern', boat: 'd41', fairway: 'C', side: 1, y: 60, wdir: 0, wkn: 0,
    goal: 'Reculer dans l’allée C : 70 cm de jeu au total.',
    brief: 'Le plus serré, à l’envers. C’est un exercice d’expert : le moindre écart de cap se paie sur un catway.',
    tips: ['Prenez votre temps : chaque correction se prépare 10 m à l’avance.',
      'Si l’arrière part mal, ressortez et recommencez : en marche arrière on ne rattrape pas un mauvais alignement.'],
    stars: 'Trois étoiles : aucun choc.' },

  // ---------- 4. Allées difficiles ----------
  { id: 'allee-l', level: 4, title: 'L’allée en L', kind: 'bow', boat: 'd41', fairway: 'D', side: 1, y: 54, wdir: 0, wkn: 0,
    goal: 'Entrer dans l’allée D, tourner à 90° dans le coude, puis entrer dans une place.',
    brief: 'L’allée D tourne à angle droit. La difficulté est l’espace de manœuvre : on tourne dans un couloir plus étroit que l’allée A.',
    tips: ['Longez le côté extérieur du coude pour tourner plus large.',
      'Dans le coude, ralentissez : un bateau lancé ne tourne pas mieux avec plus de vitesse.',
      'Une fois dans le bras, la place est comme dans les autres allées.'],
    stars: 'Trois étoiles : aucun choc.' },
  { id: 'allee-l-arriere', level: 4, title: 'L’allée en L, en marche arrière', kind: 'stern', boat: 'd41', fairway: 'D', side: 1, y: 54, wdir: 0, wkn: 0,
    goal: 'Même allée, mais poupe la première dans la place.',
    brief: 'Un virage serré suivi d’une marche arrière : c’est ici que le propulseur d’étrave se mérite.',
    tips: ['Pivotez dans le coude, puis reculez dans l’allée.', 'Sans propulseur, prenez plus de recul avant de reculer.'],
    stars: 'Trois étoiles : aucun choc.' },
  { id: 'rafales', level: 4, title: 'Rafales et clapot', kind: 'bow', boat: 'd41', fairway: 'B', side: 1, y: 60, wdir: 20, wkn: 14, gust: 40, shift: 15, amp: 0.3, per: 3,
    goal: 'Entrer dans la place par 14 nœuds de vent rafaleux et un petit clapot.',
    brief: 'Le vent n’est plus constant : une rafale de 20 nœuds peut vous pousser de deux mètres en trois secondes. Les vagues font tanguer le bateau et secouent la vue.',
    tips: ['Regardez l’eau : une zone sombre, c’est une rafale qui arrive.',
      'Gardez du gaz en réserve : il faut pouvoir répondre à la rafale.',
      'Les vagues freinent l’étrave : prévoyez un peu plus de gaz qu’en eau plate.'],
    stars: 'Trois étoiles : aucun choc.' },

  // ---------- 5. Autres bateaux, autres manœuvres ----------
  { id: 'catamaran', level: 5, title: 'Catamaran : deux moteurs', kind: 'bow', boat: 'k35', fairway: 'A', side: 1, y: 60, wdir: 0, wkn: 0, noThruster: true,
    goal: 'Entrer dans une place avec un catamaran : pas de propulseur, deux moteurs.',
    brief: 'Deux moteurs très écartés permettent de pivoter sur place : l’un en avant, l’autre en arrière. C’est la meilleure façon de manœuvrer un catamaran.',
    tips: ['A / Q : moteur bâbord. E / D : moteur tribord. Avant sur l’un, arrière sur l’autre : le bateau tourne sur place.',
      'Les deux moteurs en avant font avancer : en réglant l’un plus que l’autre, on tourne.',
      'La prise au vent d’un catamaran est grande : surveillez la dérive.'],
    stars: 'Trois étoiles : aucun choc.' },
  { id: 'yacht', level: 5, title: 'Yacht de 30 mètres au ponton visiteur', kind: 'quay', boat: 'y30', fairway: 'Q', wdir: 0, wkn: 8,
    goal: 'Accoster un yacht de 105 tonnes avec un propulseur très puissant.',
    brief: 'Un bateau de cette taille ne s’arrête pas vite et ne tourne pas vite non plus : tout est anticipation. Le propulseur d’étrave (W / X) fait l’essentiel du travail.',
    tips: ['Approchez parallèle et à moins d’un nœud : un yacht de 105 tonnes a une énorme erre.',
      'Le propulseur d’étrave règle le cap, et les deux moteurs font l’avance et le recul.',
      'Accostez en douceur : un choc avec 105 tonnes se paie.'],
    stars: 'Trois étoiles : aucun choc.' },
  { id: 'mouillage', level: 5, title: 'Mouiller l’ancre', kind: 'anchor', boat: 'd41', fairway: 'K', wdir: 90, wkn: 10,
    goal: 'Mouiller devant la falaise et laisser l’ancre croche.',
    brief: 'On mouille face au vent, on file la chaîne à 4 ou 5 fois la profondeur, et on recule doucement pour que l’ancre s’enfonce.',
    tips: ['Placez-vous face au vent, étrave à l’emplacement voulu.', '<kbd>O</kbd> file la chaîne, <kbd>L</kbd> la remonte.', 'Une fois la chaîne filée, reculez doucement au moteur pour planter l’ancre.'],
    stars: 'Réussi quand l’ancre est crochée.' },
  { id: 'mob', level: 5, title: 'Homme à la mer', kind: 'mob', boat: 'd41', fairway: 'M', wdir: 200, wkn: 10,
    goal: 'Récupérer l’équipier tombé à l’eau, le long du bord et au point mort.',
    brief: 'Dès la chute, on ne perd plus la personne de vue. On fait demi-tour sans la heurter, on s’en approche sous le vent et on passe au point mort à côté d’elle.',
    tips: ['Ne la perdez pas de vue : la vue du dessus aide.', 'Approchez par le vent, la personne dans votre sillage, pour que le bateau la protège.', 'Hélice au point mort au contact : jamais d’hélice près d’une personne.'],
    stars: 'Réussi quand la personne est à bord.' },
];

export function lessonById(id) { return LESSONS.find(l => l.id === id); }
export function nextLesson(id) { const i = LESSONS.findIndex(l => l.id === id); return LESSONS[i + 1] || null; }

// ---------- scénario : ce que le jeu et le banc d'essai construisent à partir d'un exercice ----------
// Renvoie { boat, layout, berth, spawn, wind } ; l'exercice choisit la place libre la plus proche de l'ordonnée visée, du côté voulu.
export function lessonScenario(les, buildFn = buildLayout) {
  const boat = BOATS.find(b => b.id === les.boat);
  const layout = buildFn(SEED, boat);
  const wind = { fromDeg: les.wdir || 0, kn: les.wkn || 0, gustPct: les.gust || 0, shiftDeg: les.shift || 0 };
  if (les.kind === 'quay') return { boat, layout, berth: { ...layout.quayTarget, alongside: true }, spawn: { x: 88, y: 128, h: Math.PI }, wind };
  if (les.kind === 'anchor') return { boat, layout, berth: null, spawn: layout.anchorage.spawn, wind };
  if (les.kind === 'mob') return { boat, layout, berth: null, spawn: { x: (layout.gap[0] + layout.gap[1]) / 2, y: 260, h: Math.PI / 2 }, wind };
  const f = layout.fairways.find(q => q.id === les.fairway);
  const free = layout.berths.filter(b => b.fairway === les.fairway && b.free);
  const sideOf = b => (b.cx > f.xc ? 1 : -1);
  const pool = free.filter(b => sideOf(b) === (les.side || 1)).length ? free.filter(b => sideOf(b) === (les.side || 1)) : free;
  const berth = pool.slice().sort((a, b) => Math.abs(a.cy - (les.y || 60)) - Math.abs(b.cy - (les.y || 60)))[0];
  const spawn = f.L ? layout.spawn(les.fairway) : { x: f.xc, y: Math.min(125, berth.cy + 45), h: -Math.PI / 2 };
  return { boat, layout, berth, spawn, wind };
}
