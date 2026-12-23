# SBS · Seazen Boat Simulator

(anciennement « Simu Parking Bateau ». Le dépôt GitHub garde son nom.)

Entraînement aux manœuvres de port sous moteur (5 voiliers, 5 catamarans, un semi-rigide et un yacht de 30 m), dans le navigateur, avec une zone de navigation au large du port.
La physique de manœuvre est réaliste. Le monde autour est vivant et réagit, dans l'esprit de bruno-simon.com.

## Accueil SBS (`sbs.html`)

C'est la page d'entrée (`index.html` sans ancre y renvoie). Fond animé 3D : le catamaran SeaZen (sans foils) file au coucher du soleil dans la baie (même décor, même eau, même ciel que le jeu), filmé par sept plans de caméra qui s'enchaînent (drone, contre-jour, rasant, orbite, proue basse, grand plan, sillage). Le fond tourne en boucle : 5 s de plan cinématique 3D (un plan différent à chaque tour), 5 s d'extrait de course multijoueur, 5 s d'extrait de Vomitomag (`src/home/vid/`, enregistrés dans le jeu ; le titre s'efface et le rendu 3D se met en pause pendant les extraits ; sans animation si le navigateur le demande). `?cine` sur l'adresse ne garde que les plans 3D. Dessous : aperçu des quatre modes SeaZen (course chronométrée, défi énergie, multijoueur, Vomitomag), du multijoueur à téléphones-manettes, et des autres simulateurs (manœuvres de port, académie, voile, bateaux spéciaux). Les liens `index.html#port`, `index.html#acad` et `seazen.html#multi` ouvrent directement le port, l'académie et le salon multijoueur. Code : `src/home/`. Sans WebGL, la page reste lisible (fond dégradé). Les aperçus sont des captures du jeu dans `src/home/img/`.

## Jaquette (`pochette.html`)

Jaquette de boîtier A4 paysage (297 × 210 mm) : arrière à gauche (138 mm, aperçus des quatre modes SeaZen), tranche au milieu (21 mm, titre vertical), avant à droite (138 mm, le SeaZen sur foils au coucher du soleil). Imprimer en taille réelle, sans marges, fond graphique activé ; `docs/pochette-sbs.pdf` est une version déjà exportée. Le visuel avant est un rendu du jeu (`tools/still/still.html`, paramètres d'URL : angle, cap, foils, vitesse). Style inspiré des affiches de jeux de grande production, sans logo ni marque tiers.

## Accueil historique

L'accueil des simulateurs de manœuvres propose quatre cartes : **Manœuvres de port** (ce simulateur), **Réglage des voiles** (`voile.html`), **Catamaran solaire SeaZen** (`seazen.html`, voir plus bas) et **Bateaux spéciaux** (`speciaux.html`). Le mode voile : océan sans fin, panneau « Réglages » au clavier (touches 1 à 9 et 0, ↑ ↓ par crans, plage verte de bon réglage calculée par la physique, winches attribués d'office), écoulement de l'air (touche F : panneau vu de dessus et lignes de courant 3D colorées selon la vitesse, à trois hauteurs de chaque voile, avec régime laminaire / turbulent / décroché / faseye), gîte, virement/empannage, spi, leçons guidées et mode libre dans le port. Code du mode voile : `src/physics/sails.js`, `src/physics/sailsim.js`, `src/sail/`, `src/render/sailRig.js`. Détails et hypothèses : `JOURNAL.md`.

## Catamaran solaire SeaZen (`seazen.html`)

Carte à part sur l'accueil. Au menu, choix du **moteur** : 4 kW, 20 kW, 50 kW (base du jeu) ou 1 100 kW (= les 1 500 ch du semi-rigide du mode manœuvre, ≈ 75 nd, batterie vide en une minute), chacun avec son classement. Le **SeaZen SRE 23** est dessiné d'après les photos de la brochure du constructeur : coques fines à fond bleu marine, plateforme en teck à avant arrondi, pavois gris, ombrière de 2 × 4 panneaux, poste de barre à bâbord, un gros hors-bord central. Il déjauge sur ses coques (pas de foils) grâce à un moteur de 50 kW, hypothèse du jeu qui donne 20 nd ; la brochure annonce 6 kW et 7 nd. Manette <kbd>↑</kbd> <kbd>↓</kbd>, barre <kbd>←</kbd> <kbd>→</kbd>, trim <kbd>E</kbd> <kbd>D</kbd>, vues <kbd>&amp;</kbd> <kbd>é</kbd> <kbd>"</kbd> <kbd>'</kbd> (ou 1 à 4, comme en manœuvres), <kbd>Espace</kbd> coupe le moteur. Deux modes sur les mêmes six bouées :
- **Course chronométrée** : le nom du joueur est demandé à chaque départ (le dernier est proposé). Le chrono, au dixième, part au premier coup de gaz. À chaque bouée, on voit l'écart au record. Conditions fixes pour tous : vent de 8 nd, vagues de 20 cm, batterie pleine, mêmes rafales. Le classement garde les 50 meilleurs temps par parcours dans le navigateur (`localStorage`, propre à l'adresse : les temps faits sur un autre port ou un autre ordinateur n'y sont pas). Repère mesuré avant la nouvelle physique de virage (étape 46, qui ralentit un peu dans les virages) : à plein gaz en barrant au plus court, 5 min 45 s sur la boucle courte et 11 min 28 s sur le grand tour.
- **Défi énergie** (le jeu d'avant) : boucler dans le délai en tirant le moins possible sur la batterie, avec la courbe « coût d'un mille » en direct (bosse, déjaugé, allure du délai), les nuages noirs et leurs ombres.

Code : `src/special/main.js`, `src/special/leaderboard.js`, `src/physics/solar.js`, `src/render/solarCat.js`.

### Multijoueur (SeaZen, 1 à 4 joueurs)

Bouton « Multijoueur… » du menu SeaZen (visible seulement quand le jeu est lancé par `Lancer.command`, qui exécute `npm run dev:lan`). Écran partagé (1, 2 ou 2 × 2 vues), un liseret de la couleur du joueur en haut à gauche de sa vue et de sa manette : rouge, bleu, jaune, vert. Deux parties :
- **Course** : 15 portes (deux bouées, 36 m de passage) à franchir dans l'ordre sur ≈ 950 m : ligne droite, deux slaloms, arrivée ; de 2 à 3 min selon l'allure (les slaloms ne se passent pas à 20 nd : il faut freiner). Temps maxi 4 min. Les bateaux se traversent sans choc. Le plus rapide gagne.
- **Vomitomag** (« Ne pas faire vomir Magali ») : un tour de 800 m (6 portes puis l'arrivée, cercle de 130 m, ≈ 2 min) dans une houle de 1,1 m et 16 nd de vent, avec Magali en tenue de ville assise à l'étrave. Son malaise monte avec le pilonnement, le roulis, le tangage, les virages et la vitesse sur la houle ; elle vomit (de plus en plus facilement, avec un bruitage synthétisé) quand il dépasse un seuil. **Celui dont Magali vomit le moins gagne** parmi ceux qui finissent le tour (égalité : le plus rapide) ; temps maxi 4 min, les non-arrivés sont classés après, par portes franchies.

Collisions : les bateaux se touchent pour de bon (chaque coque est une capsule : écartement, rebond avec rotation, le plus léger repart le plus loin ; `src/multi/contact.js`). Un choc à plus de 1 m/s de rapprochement abîme la coque des deux bateaux : **cinq touches** (jauge « Coque » en haut de chaque vue), après quoi le bateau coule (3 s) et repart de la ligne de départ, parcours à zéro, coque neuve et 3 s de protection. Effets : éclair, étincelles, éclats et gerbe d'eau au choc, secousse de la vue et contour rouge, coup sourd, vibration de la manette ; ensuite une fumée de plus en plus épaisse et noire (puis des braises) selon les dégâts (`src/special/fx.js`). Le vomi sur l'objectif est dessiné en 2D (`src/special/vomitFx.js`) : jet irrégulier, gouttes, morceaux de repas (carottes, petits pois, riz, maïs, pain, peau de tomate) qui glissent sur la vitre et s'effacent en 5 s.

Manette : on ouvre `http://<IP du Mac>:5173/manette.html` sur le téléphone (QR code dans le salon), à l'horizontale. À gauche : Avancer / Couper les gaz / Reculer (on maintient pour monter ou baisser les gaz) ; à droite : deux flèches de barre ; en haut : boutons de vue. Rien à installer ; le Mac fait toute la physique, le téléphone n'envoie que ses boutons (WebSocket du serveur de développement, `tools/lan-plugin.mjs`, ≈ 1 ms sur la même machine). Une manette qui se déconnecte garde sa place 90 s et la retrouve en se reconnectant. Le joueur 1 peut aussi jouer au clavier (flèches, 1 à 4, Espace). Limites : même Wi-Fi sans isolation des clients (sinon, partage de connexion du téléphone), pare-feu macOS à autoriser, écran de téléphone non maintenu allumé (le verrouillage d'écran demande du HTTPS), pas de multijoueur sur le site compilé.

Code : `src/special/multi.js`, `src/special/magali.js`, `src/special/vomitSound.js`, `src/multi/` (courses, manette, liaison).

## Bateaux spéciaux (`speciaux.html`)

Sommaire de trois bateaux, chacun sur sa page. **Kiteboat SP80** (`kiteboat.html`) : trimaran à kite qui part au planing (pas de foil), grande dérive inclinée qui l'empêche de décoller. Pilotage et commandes du kite repris du mode expert d'Aether Swiss Kite (projet 5-Code) : <kbd>Espace</kbd> lance ou rentre l'aile, <kbd>←</kbd> <kbd>→</kbd> la dirigent, <kbd>↓</kbd> borde, <kbd>↑</kbd> choque, <kbd>Q</kbd> <kbd>D</kbd> tiennent la barre ; surface (20, 35, 50 m²) et lignes (25, 100, 200 m) au choix, kite rangé ; mode « kite assisté » ; couloir de mesure de 500 m. **Trimaran volant SVR Lazartigue** (`ultim.html`) : Ultim de 32 m qui vole sur le foil du flotteur sous le vent, la dérive et les élévateurs des safrans, en régate contre trois Ultim (triangle, aller-retour au travers, banane ; départ lancé d'une minute, abordages, classement). Panneau « Réglages » : <kbd>1</kbd> rake, <kbd>2</kbd> <kbd>3</kbd> foils sous le vent et au vent (descente bloquée dans l'eau au-dessus de 9 nd), <kbd>4</kbd> volet de dérive, <kbd>5</kbd> élévateurs, <kbd>6</kbd>–<kbd>8</kbd> écoutes et chariot, <kbd>9</kbd> voile d'avant (J0–J3), <kbd>0</kbd> ris, puis <kbd>↑</kbd> <kbd>↓</kbd> ; la plage verte du vol est le réglage qu'annonce un navigant. Quatre partages du travail avec l'équipage, de « Équipage complet » à « Tout à la main » ; <kbd>←</kbd> <kbd>→</kbd> barre ou pilote, <kbd>P</kbd> pilote, <kbd>Entrée</kbd> virer ou empanner, <kbd>L</kbd> largage d'urgence. ≈ 40 nd au reaching, décollage vers 12 nd de vent (JOURNAL §8.4). **IMOCA Initiatives-Cœur** (`imoca.html`) : monocoque à foils de 18,28 m, étrave scow, en régate contre trois IMOCA aux couleurs inventées (mêmes parcours). Sans élévateur sur les safrans, il ne vole pas : le foil sous le vent porte une part du poids, la quille pendulaire (bulbe au vent jusqu'à 38°) tient le bateau ; au-delà de 50° de gîte il se couche puis se relève. Panneau « Réglages » : <kbd>1</kbd> rake (5° de jauge), <kbd>2</kbd> <kbd>3</kbd> foils sous le vent et au vent (≈ 25 s pour sortir), <kbd>4</kbd> quille au vent, <kbd>5</kbd>–<kbd>7</kbd> écoutes et chariot, <kbd>8</kbd> voile d'avant (J3, J2, FR0, gennaker), <kbd>9</kbd> ris ; jauge vue de l'arrière avec inclinomètre (gîte visée 12–22°). Quatre partages du travail, de « Équipage complet » à « Tout à la main » (dont « Quille et foils à vous ») ; mêmes commandes de barre que l'Ultim. Avant le canon, si vous tenez les voiles, les plages vertes des écoutes indiquent la vitesse pour couper la ligne au signal (Ultim aussi). ≈ 38 nd de pointe (JOURNAL §8.5). Code : `src/physics/kite.js`, `src/physics/kiteboat.js`, `src/physics/ultim.js`, `src/physics/ultimBot.js`, `src/physics/imoca.js`, `src/physics/imocaBot.js`, `src/render/sp80.js`, `src/render/ultimModel.js`, `src/render/imocaModel.js`, `src/special/` (dont `regatta.js`).

## Vagues (manœuvres de port)

Deux réglages au menu : l'amplitude (0 à 20 m, soit un creux de 0 à 40 m) et la période (1 à 60 s). La longueur d'onde suit la période (λ = gT²/2π) et la hauteur est plafonnée au déferlement (creux ≤ λ/7) : 20 m d'amplitude demande au moins 14 s de période.

## Lancer / arrêter

- **Lancer** : double-clic sur `Lancer.command`. Il démarre le serveur et ouvre http://127.0.0.1:5173.
- **Arrêter** : double-clic sur `Arreter.command`.
- **En ligne de commande** :

```
npm install
npm run dev      # puis ouvrir http://127.0.0.1:5173
npm test         # tests de la physique (Node, sans navigateur)
npm run build    # version statique dans dist/
```

## Commandes (clavier AZERTY)

| Touche | Action |
|---|---|
| **← / →** | Roue à bâbord / tribord. La roue reste où on la laisse. |
| **C** | Recentrer la roue |
| **↑ / ↓** | Manette avant / arrière. Pas de cran au point mort : la manette passe d'avant en arrière sans s'arrêter (Espace la remet à zéro). Sur un catamaran ou le yacht : les deux manettes ensemble. |
| **O / L** | Exercice mouillage : filer / relever la chaîne (maintenir ; aussi les boutons du panneau) |
| **Espace** | Point mort (les deux moteurs sur un catamaran ou le yacht) |
| **Q / D** | Propulseur d'étrave : étrave vers bâbord / tribord (voiliers et semi-rigide) |
| **A / Q** | Catamaran et yacht : moteur bâbord avant / arrière |
| **E / D** | Catamaran et yacht : moteur tribord avant / arrière |
| **W / X** | Yacht : propulseur d'étrave, étrave vers bâbord / tribord |
| **F** | Panneau des pare-battages : sortir, placer, rentrer (à tout moment) |
| **1 – 9**, **V** | Changer de vue (transition douce) |
| Souris (glisser) / molette | Regarder autour / zoom |
| **B** | Regarder derrière (vues à bord) |
| **T** | Vue du dessus : nord en haut ou cap en haut |
| **N** | Autre place libre |
| **R** | Recommencer, même place |
| **Échap** | Menu |
| **M** | Son |
| **H** | Aide : règles de l'exercice et liste complète des touches du bateau (la partie est en pause tant qu'elle est ouverte). H, Échap ou un clic ailleurs la referme. |

Les vues :
1. Poste de barre (timonerie sur le yacht)
2. Arrière tribord, assis
3. Arrière bâbord, assis
4. Étrave
5. Haut de mât (haut du T-top sur le semi-rigide, mât radar sur le yacht)
6. Poursuite
7. Dessus
8. Spectateur sur le ponton
9. **Maquette 3/4** : vue par défaut, angle fixe et téléobjectif, comme sur le site de Bruno Simon.

## Menu

- **Vignettes** : chaque bateau a sa vignette dans le menu (vue trois-quarts avant, flottaison nette, lumière du jour neutre). Elles sont dessinées une fois au chargement, hors écran, avec les mêmes modèles 3D que le jeu (`src/render/thumbs.js`) : le mât des voiliers sort du cadre pour que la coque reste grande.
- **Bateau** : 5 voiliers de 30 à 50 ft, dont le Dufour 41, et un **semi-rigide de 10 m** avec un hors-bord de 1500 ch (environ 120 nœuds).
- **Catamaran** : 5 catamarans de croisière de 30 à 50 ft (mêmes longueurs que les voiliers), deux moteurs, sans propulseur.
- **Yacht** : un yacht de 30 m, deux moteurs et un propulseur d'étrave, avec un hélicoptère posé sur le pont supérieur arrière. Il ne tient pas dans les places des allées : exercices ponton visiteur et homme à la mer seulement (A, B, C grisés).
- **Hélice** : fixe ou repliable (voiliers).
- **Safrans** : 1 ou 2. L'hélice reste toujours dans l'axe (voiliers). Sans objet sur un catamaran : un safran par coque, derrière son hélice.
- **Vent** : direction, force, rafales, variation de direction.
- **Exercice** : allée A, B, C, accostage au ponton visiteur, ou **homme à la mer**.
- **Heure** : matin, midi, fin d'après-midi, coucher, nuit.
- **Graphismes** : Haute ou Économie.

## Écran de jeu

- **Habillage « instruments »** : verre sombre à filets fins, chiffres tabulaires, un seul accent turquoise ; vitesse fond en grand, manette graduée.

- **Coin haut droit** : le nom de la vue et le bouton **H** (aide). Le bouton **clignote en jaune pendant 5 secondes au début de chaque partie** (à « Appareiller » et à chaque R), puis s'arrête ; avec « réduire les animations » activé dans le système, il reste jaune fixe pendant 5 secondes. Un clic dessus, ou la touche H, ouvre l'aide : à gauche les règles de l'exercice choisi (garage, ponton visiteur, homme à la mer), à droite toutes les touches du bateau choisi (voilier, semi-rigide, catamaran, yacht). Le texte de l'aide est généré depuis une table unique (`src/help.js`).
- **Bandeau central (bas)** : vent vrai et apparent, vitesse fond et dérive, cap et vitesse de giration.
- **Coin bas droit** : roue (angle de barre et de safran, ou de moteur sur le semi-rigide), manette avec marche, régime et poussée, propulseur d'étrave (flèche allumée et jauge d'échauffement), état des pare-battages.
- Sur un catamaran : deux manettes (bâbord rouge, tribord verte), marche, régime et poussée de chaque moteur. La manette qu'on actionne est soulignée. Pas de propulseur.
- Sur le yacht : les deux manettes, et le propulseur (touches W / X).
- Sur un écran étroit, le bandeau central se décale vers la gauche pour ne jamais passer sous les commandes.

## Repérer la place de loin

- **Pastille à l'écran** : nom de la cible (place, « Ponton », ou « MOB » en orange) et distance, au-dessus de la cible quand elle est visible. Hors champ ou derrière la caméra, la pastille se colle au bord de l'écran avec une flèche vers la cible (les coins restent libres pour les panneaux). De près (moins de 15 à 30 m) elle s'efface : le contour au sol suffit.
- **Faisceau vert vertical** de 80 m sur la place, sans brouillard, qui s'élargit avec la distance et disparaît de près pour ne pas gêner la manœuvre.
- **Contour au sol** dont l'épaisseur grandit avec la distance (jusqu'à 7 fois), avec un remplissage vert léger. Le losange flottant grossit aussi.

## Pare-battages (touche F)

- Chaque bateau en a **8**.
- **Sortir** en fait apparaître 4 de chaque bord, répartis à intervalles égaux le long de la partie droite de la coque.
- On les place sur une vue de dessus du bateau :
  - glisser un pare-battage le long de la coque, ou de l'autre bord ;
  - un clic le rentre ou le ressort ;
  - préréglages : 4 + 4, 8 bâbord, 8 tribord.
- Le panneau reste utilisable pendant la manœuvre. Le réglage est gardé quand on recommence (R).
- Physique : chaque pare-battage est un petit corps souple qui dépasse de la coque d'environ 18 cm et se raidit quand il s'écrase. Il ne protège que là où il est. Un contact entre deux pare-battages, à l'étrave, ou du mauvais bord, reste un choc de coque.

## Ce qui est simulé

### Bateau du joueur (`src/physics/sim.js`)

Le modèle a 3 degrés de liberté (avance, dérive, lacet) et tourne à 120 Hz. Il comprend :
- masses ajoutées et moment de Munk ;
- résistance latérale par tranches (point de pivot réaliste) ;
- safran avec décrochage, alimenté par la vitesse et par le flux d'hélice ;
- effet d'hélice : en marche arrière, l'arrière part à bâbord ;
- différences hélice fixe / repliable ;
- **marche arrière limitée** : la poussée s'annule à une vitesse propre à chaque type (hélice à l'envers : mauvais rendement, ventilation du hors-bord). Maximum mesuré : voiliers ≈ 4 nd, catamarans ≈ 4,7 nd, yacht ≈ 7,4 nd, semi-rigide ≈ 8,6 nd (au lieu de 95 nd, 6 à 7 nd et 12 nd) ; la marche avant n'a pas changé ;
- inverseur avec délai de passage (la manette n'a plus de cran au point mort ; Espace la remet à zéro) ;
- manette : 1,04 /s de course (0,4 /s à l'origine, 0,52 /s ensuite, puis doublée) : de point mort à plein avant en moins d'une seconde. La montée en régime du moteur n'a pas changé ;
- barre :
  - réactivité +50 % : la roue tourne 50 % plus vite sous ← / →, et le safran (ou le hors-bord) suit 50 % plus vite ;
  - sensibilité × 3,6 par rapport à l'origine (+80 %, puis doublée) : chaque degré de roue donne 3,6 fois plus de safran. La roue va donc moins loin (±92° sur les voiliers, ±167° sur le semi-rigide) ;
  - au total, la butée du safran est atteinte en environ 0,9 s, contre 3,2 s à l'origine ;
- propulseur d'étrave sur tous les bateaux :
  - poussée selon la taille, de 40 à 130 kgf (gammes Side-Power / Sleipner) ;
  - 0,3 s pour démarrer ;
  - efficacité qui chute avec la vitesse : environ 60 % à 2 nœuds, 40 % à 3 nœuds, 20 % à 5 nœuds ;
  - coupure thermique après environ 2,5 min d'utilisation cumulée ;
- vent : ½ρV²·Cd·A.

### Semi-rigide 10 m, hors-bord 1500 ch
- **Pont au sec** : le franc-bord n'est que de 30 cm, donc en gîtant ou en tanguant le clapot passait au-dessus du pont et on voyait l'eau « remplir » le bateau. Un masque d'eau (prisme sans couleur qui n'écrit que la profondeur, dessiné avant l'eau) empêche l'eau d'apparaître à l'intérieur des flotteurs.

- **On gouverne en orientant le moteur** : la poussée suit l'angle du hors-bord. On manœuvre donc aussi en marche arrière, et à l'arrêt dès qu'on met un coup de gaz. Au point mort, tourner la roue ne fait rien.
- **Carène planante** : bosse de résistance vers 9 à 11 nœuds, puis déjaugeage (la résistance retombe vers 15 nœuds).
- **Puissance et vitesse** : 1500 ch et 119,6 nœuds, le double de la version précédente (750 ch, 59,8 nœuds). La poussée à l'arrêt suit toujours la référence 250 ch / 40 nœuds, proportionnelle à P^(2/3) : 57,8 kN. La carène est recalée pour que cette motorisation tienne 119,6 nœuds ; 0 à 100 nœuds en 6,6 s. **Ce n'est plus un semi-rigide réaliste** : à cette vitesse, c'est un bateau de record. Le ralenti embrayé est d'environ 5,8 nœuds.
- **Bord de la zone de navigation** : ce n'est pas un mur. Le bateau est freiné progressivement (6 m/s², soit 315 m depuis 120 nœuds) et s'arrête au bord sans rebondir ; il peut glisser le long du bord. Le message « Limite de la zone » s'affiche dès que le freinage commence.
- **Léger et haut sur l'eau** : il dérive beaucoup plus au vent qu'un voilier et s'arrête plus vite.
- **Flotteurs** : un contact modéré est amorti et n'est pas compté comme un choc.
- **Pont autovideur** : il est visible d'en haut et ferme le fond du bateau (ses triangles étaient tournés vers le bas : on voyait l'eau à travers la coque). Un test vérifie le sens des triangles du pont.
- Valeurs typiques de la catégorie, pas celles d'un modèle mesuré.

### Catamarans 30 à 50 ft, deux moteurs

- **Deux moteurs indépendants**, un dans chaque coque, écartés de ±0,39 × la largeur. Chaque moteur a sa manette, son inverseur (passage au point mort obligatoire) et son effet d'hélice ; les hélices tournent vers l'extérieur.
- **Un safran par coque**, chacun dans le flux de son hélice.
- **Pas de propulseur d'étrave** : on manœuvre aux moteurs.
- **Pivot sur place** : un moteur en avant, l'autre en arrière. Pour tourner vers tribord : bâbord avant (**A**) et tribord arrière (**D**), roue à tribord. Roue au centre, les safrans dans les flux d'hélice freinent la rotation ; barre du côté où l'on tourne, un 41 ft pivote à environ 10°/s en se déplaçant de 1 à 3 m.
- **Fardage important** : au vent de travers, un catamaran dérive nettement plus qu'un voilier de même longueur (environ 12 m contre 8 m en 20 s par 20 nœuds pour le 41 ft).
- **Faible gîte**, roulis court.
- Valeurs typiques de la catégorie (Lagoon 40, Leopard 45, Lagoon 50 pour l'ordre de grandeur), pas celles d'un modèle mesuré. Les catamarans de croisière de 30 ft sont rares : le 30 ft est extrapolé.

### Yacht 30 m, deux moteurs et propulseur d'étrave

- **Dimensions** : 30 m de long, 7 m de large, 2,05 m de tirant d'eau, 105 t (à mi-charge). Ce sont les valeurs d'un 30 m de série (Azimut Grande 30 Metri, Sunseeker 30 Metre), pas celles d'un modèle précis.
- **Moteurs** : 2 × 1920 ch (classe MTU 12V 2000 M96L), hélices d'arbre à pas fixe qui tournent vers l'extérieur, un safran derrière chaque hélice. Vitesse max **29 nœuds** ; la carène passe une bosse de résistance avant de déjauger (0 à 20 nœuds en environ 17 s).
- **Inverseur lent** (1,2 s) et moteurs lourds à monter en régime : tout est lent, il faut anticiper.
- **Ralenti embrayé** : environ 6 nœuds sur les deux moteurs, environ 4 nœuds sur un seul (et le yacht tourne). On manœuvre au port un moteur à la fois.
- **Propulseur d'étrave hydraulique** de 310 kgf (touches **W / X**), sans coupure thermique.
- **Pivot** : un moteur en avant, l'autre en arrière, comme sur un catamaran ; on finit au propulseur.
- **Place** : au ponton visiteur, le long du quai, avec ±7 m de marge en longueur.
- **Modèle 3D** (`src/render/yachtModel.js`) : coque en V avec plateforme de bain, salon principal, pont supérieur avec timonerie vitrée, mât radar, bain de soleil à l'avant. Sur le pont supérieur arrière, une aire d'hélicoptère (cercle jaune et « H ») avec un hélicoptère léger posé dessus. Les postes de manœuvre arrière (vues 2 et 3) sont sous le surplomb du pont supérieur.
- **Son** : deux gros diesels V12, à gauche et à droite.

### La baie (`src/world/bay.js`) — carte par défaut
Menu « Carte » : **Beaulieu-sur-Mer** (grand port, allées A–D), **Saint-Jean-Cap-Ferrat** (plus petit, allées A–C) ou la **marina générique** d'origine. Deux marinas voisines séparées par une presqu'île, la presqu'île de Cap Ferrat (et son phare) à l'ouest, le cap d'Èze à l'est avec la falaise du mouillage. Géographie simplifiée, resserrée (~0,5 km entre ports) et **tournée d'un quart de tour** par rapport à la photo aérienne : le nord du jeu n'est pas le vrai nord.

### Zone de navigation (`src/world/layout.js`)

- **Quatre allées, toutes différentes** : A large (≈ 2 longueurs), B moyenne (1,5), C étroite (1,25) et **D en L** (≈ 1,45). L'allée D n'est pas une ligne droite : on entre par un couloir qui monte vers le nord le long de la dernière estacade, puis il faut tourner à 90° vers l'est ; le bras compte 5 places au nord et 4 au sud, perpendiculaires à celles des autres allées. Le trafic n'y réserve jamais de place. Exercice « Allée D — en L » dans le menu.
- Le port ouvre au sud sur une zone d'environ 1,5 km d'est en ouest et 1 km vers le large, surtout pour le semi-rigide.
- Côtes rocheuses de part et d'autre du port, un cap à l'est, un îlot avec un phare, une roche à fleur d'eau balisée par une cardinale sud, un chenal d'approche balisé (IALA A).
- Côtes, cap, îlot et roche sont solides : un contact compte comme un choc (« Sur les rochers ! »).
- Au bord de la zone, un frein progressif arrête le bateau sans choc ni rebond ; un message prévient dès que le freinage commence.

### Trafic (`src/physics/traffic.js`)
Menu « Trafic » : **Aucun** (défaut), **Modéré** ou **Intense**.

| Mode | Places réservées | Bateaux en même temps | Nouveau bateau | Passages au large |
|---|---|---|---|---|
| Modéré | 3 | 4 | toutes les ~30 s | 2 |
| Intense | 8 | 9 | toutes les ~9 s | 5, dont un yacht |

- Les bateaux entrent par le chenal, vont dans une allée, pivotent, s'amarrent, restent un moment, puis ressortent en marche arrière et repartent au large. D'autres traversent la mer sans entrer.
- Ils sont cinématiques (suivent des trajets) mais ont une vraie coque : un contact avec eux est un choc comme avec un voisin. Vitesse limitée par zone (3 nd dans le port, 4 nd à l'entrée), priorité au joueur, circulation à droite, une seule manœuvre à la fois par allée.
- Leurs places sont retirées de celles proposées au joueur ; la tienne et ses voisines immédiates ne sont jamais prises.

### Amarres à la souris (`src/physics/mooring.js`)
Actives par défaut (menu « Amarres » pour les retirer), dans les exercices avec une place ou le ponton visiteur. Le panneau « Amarres » apparaît dès que le bateau est à moins de 5 m de la place. Une amarre frappée avant d'être en place est tenue en main (aucun effort) ; elle est prise quand le bateau entre en place ou quand on règle sa tension :
1. cliquez un des quatre points blancs sur le bateau (pointes avant bâbord / tribord, gardes arrière bâbord / tribord) ou la ligne du panneau ;
2. cliquez un taquet jaune du ponton : l'aussière est frappée ;
3. cliquez l'aussière : une petite jauge permet de la régler de lâche à tendue, avec la tension réelle en dessous ; « Détacher » la retire.
- Chaque aussière est un ressort qui ne travaille qu'en tension (raideur 1,5 × la masse du bateau par mètre, amortissement 30 %), appliqué à son point d'attache : le bateau est vraiment tenu, dans le vent et dans les rafales.
- Réglage : 0 % = 1 m de mou, 100 % = 15 cm trop courte. Réussi : 4 amarres frappées, réglées entre 50 et 96 % (ni lâches ni raides), bateau immobile 3 s.

### Exercice « mouillage » (`src/physics/anchor.js`)
- Zone à l'ouest du cap, dont la face ouest sert de falaise (26 m). Fond de 4,5 m au pied de la falaise à 17 m au large. Le vent d'est est préréglé en choisissant l'exercice.
- Chaîne : on la file avec **O** (2 m/s) et on la relève avec **L** (0,35 m/s, moins vite sous charge), ou avec les deux boutons du panneau. Le schéma montre le profil réel (caténaire) : fond, bateau, chaîne, et en vert la partie posée sur le fond.
- La tension vient de la caténaire (chaîne de 10 mm, 22 N/m) ; elle s'applique à l'étrave. L'ancre croche après 2,5 s de traction. Sa tenue dépend de la portée (longueur de chaîne / (fond + écubier)) : faible sous 2:1, pleine vers 5:1. Au-delà, elle chasse.
- Une dizaine de bateaux (5 en zone dense, 4 moyenne, 3 clairsemée) pivotent autour de leur ancre, étrave au vent local. Par vent d'est, la falaise crée un rotor : reflux contre la paroi, tourbillons de part et d'autre, vent affaibli. Par vent d'ouest, il bute contre la paroi et glisse le long d'elle.
- Réussi : ancre crochée, portée d'au moins 3:1, bateau presque immobile et à plus de 4 m de tout voisin, pendant 20 s.

### Exercice « homme à la mer » (`src/physics/mob.js`)

- Départ au large, devant l'entrée du port, étrave vers le large (entre le port et l'îlot). Consigne : accélérer et attendre.
- Après **5 s de marche avant** (manette à plus de 20 %), un équipier tombe à l'eau à l'arrière, d'un côté au hasard. Le chrono démarre.
- La personne dérive sous le vent à environ 1,5 % de la vitesse du vent (gilet gonflé). Le bateau dérive plus vite qu'elle : le côté par lequel on revient compte.
- Le panneau en haut à gauche donne le chrono, la distance et le relèvement (« 30° tribord », « droit derrière »). Une étiquette « MOB » reste visible de loin. La nuit, le feu à éclats du gilet clignote.
- **Récupérée** quand elle est le long du bord (à moins de 2 m de la coque), bateau presque arrêté (moins de 1 nœud), **moteur au point mort**, pendant 2 s.
- **Échec** si une hélice embrayée passe à moins de 3 m d'elle (avertissement à 7 m), ou si la coque la percute à plus de 1 nœud. Les 3 premières secondes après la chute ne comptent pas pour l'hélice : le bateau s'éloigne.
- Vue 8 : ce que voit la personne dans l'eau, les yeux à 40 cm de la surface. R recommence.

### Vent (`src/physics/wind.js`)

Les rafales forment un **champ qui se déplace avec le vent**. La même formule sert :
- à la physique ;
- au shader de l'eau : les risées sont visibles, plus sombres et plus agitées ;
- à l'herbe, aux manches à air et aux drapeaux.

On voit donc la rafale arriver sur l'eau avant de la sentir sur le bateau.

### Monde réactif (`src/physics/dynamics.js`)

- **Voisins amarrés** : chacun est un vrai corps 3 DDL tenu par 4 amarres élastiques, qui ne travaillent qu'en tension. Ils bougent au vent. Si on les touche, ils sont poussés sur leurs défenses puis reviennent.
- **Bouées** : chacune est sur une chaîne. Le contact est en action/réaction avec le joueur.

### Clapot (`src/physics/wave.js`)

Il y a 5 trains de vagues (ω² = gk), orientés par le vent. Les mêmes vagues servent :
- à dessiner l'eau ;
- à faire pilonner, rouler et tanguer chaque coque (`src/render/float.js`).

Gîte au vent et en giration, cabrage à l'accélération, secousse et gerbe d'eau aux chocs.

**Hauteur réglable de 0 cm à 2 m** (curseur « Hauteur des vagues » du menu, 20 cm par défaut). H = creux à crête = 2 × la somme des amplitudes. Au-delà de 20 cm les longueurs d'onde grandissent en √H (jusqu'à ×3,2 à 2 m, pente d'un train < 0,12) pour garder une cambrure réaliste.
- **Relief réel** : le maillage d'eau (polaire, centré sur la caméra, fin près des bateaux) est déplacé dans le vertex shader avec les mêmes trains que la physique ; les trains plus courts que le maillage local sont estompés.
- **Abri du port** : derrière la digue (y < 150 m) la houle est réduite à 18 % de sa hauteur (≤ 0,4 m creux-crête avec 2 m au large), avec une rampe lisse jusqu'à 100 % à 240 m (`shelterAt`). Physique, coques, bouées, shader et son utilisent le même facteur. Les caméras restent au-dessus des crêtes.
- **Résistance ajoutée** (`src/physics/seaway.js`, `waveDragFx`) : R = 0,18·ρ·g·ζa²·B²/L, proportionnelle à H², pleine de face, nulle de l'arrière et à l'arrêt. Un voilier de 41 pieds passe de 6,8 à 3,8 nd de face dans 2 m, à manette identique.
- **Tape d'étrave** (`stepSlam`) : quand l'étrave retombe dans l'eau montante plus vite qu'un seuil (1,6 m/s pour le semi-rigide, 1,4 + 0,06·L sinon), on a un coup sourd de la coque, une gerbe, une secousse de caméra, un cabrage inverse et une petite perte de vitesse.
- **Son** : la mer plus forte rend le ressac plus présent et plus brillant ; quand la proue plonge la poupe se soulève, le régime monte (jusqu'à +11 %) et la charge baisse (hélice qui se désamorce) ; quand elle remonte, le moteur peine. La tape ajoute un coup grave, un claquement et une gerbe.

## Rendu (`src/render/`, `src/world/scene.js`)

- **Eau** : reflets réels distordus par les vagues, Fresnel, reflets du soleil. Écume et rides le long des pontons, calculées à partir d'un champ de distance pré-calculé. Écume d'étrave, sillage, remous d'hélice (vers l'avant en marche arrière), par coque et par moteur sur un catamaran. Le plan d'eau suit la caméra, ce qui permet d'aller loin.
- **Ciel** : dégradé stylisé. Lumière, brouillard et couleur de l'eau selon l'heure. Nuages qui dérivent avec le vent, sans reflet.
- **Décor** :
  - pontons en bois, quais pavés ;
  - capitainerie, terrasses, village méditerranéen, collines, montagnes ;
  - phares d'entrée au balisage IALA A : rouge à bâbord en entrant ;
  - au large : côtes rocheuses avec pins et villas, cap, îlot avec phare, roche et cardinale sud, chenal balisé ;
  - 70 000 brins d'herbe (22 000 en Économie) et palmiers qui ploient au vent ;
  - arbres en feuillage « billboard » ;
  - manches à air et drapeaux orientés par le vent **local** ;
  - lignes de vent dans l'air, mouettes.
- **Nuit** : clair de lune, étoiles, fenêtres allumées au hasard, phares d'entrée à éclats (Fl 4 s, vert décalé), phare de l'îlot Fl(2) 10 s avec ses faisceaux tournants, bouées à feux (Fl 2,5 s, jaune Fl 4 s, cardinale sud Q(6)+LFl 15 s), feux de poupe et de tête de mât, projecteur de pont posé devant l'étrave.
- **Post-traitement** : anticrénelage, halo (bloom), étalonnage chaud, vignette.

## Son (`src/audio.js`, `src/engineSound.js`)

- **Moteur** : chaque explosion de cylindre est dessinée (poussée de la combustion, claquement bref, petites irrégularités d'un cylindre et d'un cycle à l'autre) sur 2 cycles moteur. Cette forme d'onde est rejouée au régime réel, sans repliement, quel que soit le régime.
- Les résonances du bloc, de l'échappement et de la coque sont des filtres fixes que chaque explosion fait sonner : le timbre ne monte pas « en dessin animé » avec le régime.
- La charge (poussée) ouvre le son et le sature légèrement : le moteur grogne quand on accélère embrayé ; il est rond et feutré au point mort.
- **Voiliers** : diesel 3 cylindres (moins de 40 ch) ou 4 cylindres, cliquetis et échappement humide. **Catamarans** : deux diesels, un par moteur, à gauche et à droite. **Semi-rigide** : gros hors-bord V8 (allumages inégaux : « glouglou » au ralenti, échappement sous l'eau), deux voix légèrement désaccordées, admission et sifflement de l'embase en charge. **Yacht** : deux diesels V12, grave et régulier.
- **Son sourd (v2)** : deux passe-bas en série (≈ 330 Hz au ralenti), second jeu d'explosions désaccordé et d'une autre graine (plus de motif répété), vacillement lent du régime, grondement d'échappement (bruit filtré sous 100 Hz) et, sur le hors-bord, rugissement large bande à la place d'une note pure. Plus de sifflement ni de souffle aigu. Mesuré sur le rendu hors ligne : centroïde spectral 50 à 230 Hz pour les diesels, 120 à 450 Hz pour le hors-bord à plein régime.
- Claquement de l'inverseur quand une vitesse s'engage. Compresseur doux en sortie : pas de saturation quand moteur, choc et gerbe s'additionnent.
- **Performance** : géométries fusionnées et instanciées, soit environ 200 à 550 appels de dessin par image. Résolution adaptative : elle baisse automatiquement si l'image ralentit.

## Visites guidées

Un bouton rond « ? » en haut à droite des menus (accueil, manœuvres, voile, SeaZen, kiteboat, Ultim, IMOCA, bateaux spéciaux) lance une visite : l'écran s'assombrit, l'endroit expliqué est cerné d'un cadre jaune qui pulse, une carte crème l'explique, avec des points de progression. Flèches ou boutons pour avancer, Échap pour fermer. En partie, la touche H ouvre l'aide, qui propose « Visite guidée du tableau de bord » : la partie reste en pause et les touches du jeu sont bloquées pendant la visite. Une étape dont la cible n'est pas à l'écran est sautée. Le style reprend celui de la visite de ZikoSect3D.

Code : `src/tour/tour.js` (moteur), `src/tour/content.js` (textes, une entrée par page), `src/tour/boot.js` (une ligne dans chaque page HTML).

## Académie de manœuvres

Carte « Académie de manœuvres » sur l'accueil : 28 exercices en 6 niveaux (premiers pas, vent, marche arrière, allées en L et rafales, autres bateaux et mouillage / homme à la mer, plus de vent). Chaque exercice donne le but, des conseils et, pour 24 d'entre eux, une **démonstration commentée** : un pilote automatique conduit le vrai bateau avec les mêmes commandes que le clavier (barre, manette, propulseur) et annonce chaque phase (remonter l'allée, s'arrêter, pivoter, entrer…). « À moi de jouer » reprend la main à tout instant. Interrupteur **avec / sans propulseur d'étrave** : sans, le bouton d'étrave est caché et la touche Q/D n'a aucun effet. Les étoiles sont gardées dans le navigateur.

Le pilote (`src/academy/pilot.js`, `plans2.js`) suit un tracé sur la physique réelle ; ses réglages par exercice sont trouvés par recherche (`node tools/academy-tune.mjs <id>`) et rangés dans `src/academy/tuned/`. Un exercice ou une variante sans réglage fiable n'a pas de démonstration, et l'écran le dit : quai avec vent déventant (ni l'une ni l'autre variante), allée en L en marche arrière sans propulseur, rafales, mouillage et homme à la mer (pas de plan de pilote écrit). Les 24 exercices démontrables ont les deux variantes, sauf l'allée en L en marche arrière (avec propulseur seulement). Le niveau 6 « Plus de vent » (10 à 20 nœuds, allées A, B, C et quai, en avant et en marche arrière) n'a que des exercices démontrés avec et sans propulseur : le pilote ne réussit pas au-delà d'environ 10 à 12 nœuds dans les allées (voir JOURNAL §8.24).

## SeaZen : la baie de Beaulieu / Saint-Jean-Cap-Ferrat

Le plan d'eau de SeaZen n'est plus un océan vide : c'est la baie réelle, à l'échelle 1:1 (7,2 km × 4,9 km détaillés, de la rade de Villefranche-sur-Mer à Beaulieu, relief lointain jusqu'aux montagnes ; troisième parcours « Rade de Villefranche »). Le bateau s'arrête s'il touche la côte ou une digue ; le plan d'eau est limité à 4,2 km du centre du parcours.

| Élément | Source | Fidélité |
|---|---|---|
| Trait de côte, anses, môles, jetées, pontons | OpenStreetMap (ODbL), requêtes Overpass | position réelle, relevé collaboratif |
| 5 375 bâtiments (emprise, orientation, hauteur si renseignée) | OpenStreetMap | emprises réelles ; **façades, toits, couleurs et hauteurs non renseignées : trois types répétés** (villa à toit à quatre pans, immeuble à deux pans, grand bloc à toit plat) |
| 700 piscines, routes | OpenStreetMap | positions réelles |
| Relief | tuiles Terrarium zoom 14 (≈ 9 m) autour du plan d'eau, zoom 12 au loin | altitudes réelles, lissées |
| 7 feux de port, phare du cap Ferrat, cardinale Ouest « Le Voet » | OpenStreetMap (`seamark:*`) | position et couleur relevées ; éclats relevés sur la liste des feux de France ([ibiblio](https://www.ibiblio.org/lighthouse/)) ; **seuls les deux feux verts de Beaulieu ont un rythme inventé** (non documenté) |
| Arbres, bateaux au mouillage le long des pontons, couleurs du sol | générés (graine fixe) | **non réels** : l'occupation du sol n'est tracée que pour 851 zones, le reste est de la pinède et du maquis par défaut |
| Bouées du parcours | hexagones choisis à plus de 200 m de toute côte | **pas un balisage réel** |

Non repris faute de source ouverte : le balisage maritime hors feux (bouées jaunes de la bande des 300 m, bouées des zones de baignade), les sondes et la bathymétrie (les arrêtés de la préfecture maritime ont répondu « 403 »), les bateaux au mouillage dans la baie.

Fabrication : `node tools/bay/bake.mjs <données brutes> [sortie]` (données OpenStreetMap + tuiles) écrit `src/special/bay/*` ; le trait de côte est exactement la courbe de niveau 0 de la grille (hauteur = 0,35 × distance signée à moins de 9 m), ce qui aligne le relief, l'écume et le contact avec la côte. Code : `src/special/bay/bayData.js` (accès pur, testé), `bayWorld.js` (décor), `bayLoad.js`.

## Tests

`npm test` lance 1072 vérifications. Elles portent sur :
- vitesse max des 12 bateaux ;
- baie de SeaZen : fichiers, trait de côte, amers, bâtiments, parcours à plus de 150 m de la côte ;
- multijoueur SeaZen : salon de 4 manettes (places, reconnexion), portes (franchissement dans le bon sens), parcours en eau libre, +30 % de puissance ;
- académie : exercices cohérents, scénario résolu sur le port, 35 démonstrations rejouées jusqu'à la réussite sans choc ;
- visites guidées : chaque page charge le module, chaque cible écrite en dur existe dans le HTML de la page ;
- vagues de 0 à 2 m : hauteur, cambrure, résistance ajoutée, tapes d'étrave, vitesse perdue de face ;
- catamarans : longueurs, pivot sur place, un seul moteur, manettes indépendantes, point mort, pas de propulseur, dérive au vent, contacts au catway ;
- navigation au large : plein gaz dans 16 directions sans sortir de la zone, limite sans choc, cap et roche solides, sortie par le chenal ;
- semi-rigide : pont tourné vers le haut (plus d'eau visible dans le fond), vitesse (1500 ch, ~120 nœuds), ralenti, pivot au moteur, dérive au vent, pas de traversée de catway ni de voisin jusqu'à 120 nœuds ; arrêt au bord de la zone depuis 120 nœuds sans rebond ;
- propulseur d'étrave (voiliers et semi-rigide), manette × 2 (1,04 /s), barre +50 % en réactivité et sensibilité × 3,6 (mesurées dans la simulation) ;
- yacht : vitesse (29 nœuds), passage de la bosse, ralenti sur un ou deux moteurs, pivot, propulseur W / X sans coupure, place au ponton visiteur ;
- homme à la mer : chute après 5 s de marche avant (voilier, semi-rigide, catamaran, yacht), dérive au vent, récupération le long du bord au point mort, échecs hélice et coque ;
- aide (H) : table des touches sans doublon et identique aux touches lues par le jeu, règles par exercice liées aux constantes de l'exercice homme à la mer ;
- pastille de la cible : placement à l'écran, bord, derrière la caméra, coins libres ;
- pare-battages : pas de choc compté, coque tenue écartée du ponton, mauvais bord, 4 + 4 à l'activation ;
- effet d'hélice ;
- carte de la baie : décalage des marinas, ports et passes, départs hors obstacles, trafic intense 10 min dans chaque port ;
- 1 safran contre 2 ;
- cercle de giration ;
- arrêt d'urgence ;
- garage dans chaque allée et accostage ;
- voisins tenus au vent ;
- voisin poussé qui revient ;
- bouée ;
- bateaux spéciaux : catamaran solaire (`solar.test.mjs`), kiteboat SP80 (`kite.test.mjs`), trimaran Ultim et régate (`ultim.test.mjs` : polaire, décollage, vérins et règle des 9 nœuds, rake faux, chavirage, bout au vent, navigant, grille de départ, abordages, classement, trois régates complètes), IMOCA et régate (`imoca.test.mjs` : couple de redressement de la quille, polaire, vitesse de pointe, pas de vol complet, vérins, couché et redressement, virement dans la brise, bout au vent, plafond de gîte des voiles, plan de voilure, trois régates complètes).

## Fichiers

| Fichier | Rôle |
|---|---|
| `src/physics/boats.js` | 5 voiliers, 5 catamarans, le semi-rigide et le yacht, paramètres (valeurs typiques de la classe, pas constructeur) |
| `src/physics/sim.js` | Bateau du joueur et collisions |
| `src/physics/wind.js` | Vent et rafales |
| `src/physics/wave.js` | Houle (0 à 2 m) |
| `src/physics/seaway.js` | Résistance ajoutée par la houle, tape d'étrave |
| `src/physics/dynamics.js` | Monde dynamique |
| `src/physics/mob.js` | Exercice homme à la mer |
| `src/render/thumbs.js` | Vignettes des bateaux du menu (rendu hors écran des modèles 3D) |
| `src/physics/anchor.js` | Mouillage : profondeur, chaîne (caténaire), tenue de l'ancre, vent déformé par la falaise, bateaux au mouillage |
| `src/physics/traffic.js` | Trafic : arrivées, départs, passages au large (logique pure, testée) |
| `src/marker.js` | Placement de la pastille de la cible à l'écran |
| `src/help.js` | Aide en jeu (H) : touches par type de bateau et règles par exercice |
| `src/world/layout.js` | Plan du port (places dimensionnées selon le bateau choisi) et zone de navigation au large |
| `src/world/scene.js` | Décor |
| `src/render/*.js` | Ciel, eau, coques (`boatModel.js`, `ribModel.js`, `catModel.js`, `yachtModel.js`), pare-battages (`fenders.js`), écume, flottaison, post-traitement |
| `src/audio.js`, `src/engineSound.js` | Sons : moteurs, vent, clapot, propulseur, mouettes, chocs |
| `src/main.js` | Boucle, caméras, HUD, menu |
| `tests/*.mjs` | Tests de la physique |

## Sources

- Dimensionnement des propulseurs d'étrave : gammes Side-Power / Sleipner SE40 à SE130 (fiches produit et brochure : https://defender.ca/assets/pdf/sleipner-side-power/sidepower_brochure.pdf).
- Catamarans (ordres de grandeur : longueur, largeur, déplacement, motorisation) : Lagoon 40 (https://en.wikipedia.org/wiki/Lagoon_40, https://catamaranguru.com/wp-content/uploads/2018/03/lagoon-40-specifications-october-2018.pdf), Leopard 45 (https://www.boat-specs.com/sailing/sailboats/robertson-and-caine/leopard-45, https://www.leopardcatamarans.com/wp-content/uploads/2025/08/2025-Leopard-45-46-Comparison-Chart-NEW.pdf), Lagoon 50 (https://multihulls-world.com/technical-specifications/lagoon-catamarans/lagoon-50).
- Semi-rigides de 10 m en mono-moteur : essais publiés (powerboatandrib.com, boattest.com). Aucun essai exact d'un 10 m avec un seul 250 ch n'a été trouvé : les ~40 nœuds de référence sont une valeur typique, et les ~60 nœuds à 750 ch en sont déduits par le calcul.

- Yacht de 30 m : Azimut Grande 30 Metri (https://itboat.com/models/7638-30-metri, https://yachtbuyer.com/en/azimut/new/grande-30-metri, https://boats.iboats.com/2020-azimut-yachts-grande-30-metri/2148337.html : 111,3 t en charge), Sunseeker 30 Metre (https://www.sunseeker.com/yachts-and-boats/previous-models/30m-yacht : 104 100 kg à mi-charge), Sanlorenzo SL96 (https://www.boatinternational.com/yachts/the-superyacht-directory/sanlorenzo-sl96--93501, https://www.yachtbuyer.com/en/sanlorenzo/new/sl96/engines : 2 × MTU 12V 2000 M96L de 1920 ch, 29 nœuds). Propulseur : Vetus BOW310HMD, 310 kgf (https://webshop.vetus.com/en/product/bow310hmd-bow-thruster-310kgf) et guide de dimensionnement (https://cdn.shoplightspeed.com/shops/610564/files/15811777/how-to-choose-bow-and-stern.pdf).

## Sources d'inspiration

- Étude de cas du portfolio 2025 de Bruno Simon : https://www.awwwards.com/brunos-portfolio-case-study.html
- Code source de ce portfolio (MIT) : https://github.com/brunosimon/folio-2025

Ont été repris l'esprit et les techniques, pas les modèles ni le code :
- herbe en triangles instanciés ;
- feuillage en billboards ;
- vent qui anime l'herbe, le feuillage et des lignes dans l'air ;
- rides de rivage ;
- caméra 3/4 en téléobjectif ;
- monde qui réagit physiquement.
