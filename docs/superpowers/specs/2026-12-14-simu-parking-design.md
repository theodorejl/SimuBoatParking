# Simu Parking Bateau — design (v1)

**Intention** : s'entraîner réellement aux manœuvres de port d'un voilier sous moteur (pas un jeu d'arcade). Local, navigateur (Three.js + Vite).

**Choix validés** : 5 voiliers 30→50 ft (dont Dufour 41), hélice fixe/repliable au choix, 1 ou 2 safrans (hélice toujours dans l'axe), vent réglable (direction, force, rafales, variation), clavier AZERTY : Q/D roue persistante, ↑/↓ manette, plusieurs vues.

**Non-objectifs v1** : amarres/garcettes, propulseur d'étrave, courant/marée, multijoueur, dégâts visuels.

**Approche retenue** : moteur physique maison 3 DDL (cavalement/dérive/lacet, pas fixe 120 Hz, sans dépendance Three.js, testé sous Node) ; gîte/tangage visuels seulement. Alternatives écartées : moteur rigide générique (Rapier/Cannon) — pas de modèle hydrodynamique adapté ; moteur de jeu complet — trop lourd.

**Modèle physique** : résistance de coque quadratique calée sur la vitesse max ; poussée ∝ régime², décroît avec la vitesse ; marche AR = efficacité réduite (repliable : plus faible + ouverture des pales) ; effet d'hélice (hélice à droite, poupe à bâbord en AR, fort à basse vitesse) ; safran = portance avec décrochage, alimenté par la vitesse du bateau **et** par le flux d'hélice (1 safran dans l'axe = fort ; 2 safrans écartés = quasi aucun flux) ; résistance latérale par tranches (pivot réaliste) ; vent ½ρV²·Cd·A avec centre de dérive avancé, rafales (OU + rafales ponctuelles) ; collisions cercles-contre-rectangles à ressort amorti.

**Valeurs des bateaux** : typiques de leur classe, pas des fiches constructeur.

**Marina** : 3 allées (A large 30 m, B 22 m, C 15,5 m) avec catways de pas 6,0/5,0/4,2 m, bateaux amarrés, ponton visiteur pour l'accostage, digue + entrée.

## v2 — direction artistique et monde physique « à la Bruno Simon »

**Demande** : « améliore beaucoup plus les graphismes et la physique pour coller beaucoup plus au site bruno-simon.com ».

**Interprétation** : reprendre la direction artistique du site, c'est-à-dire :
- chaud, saturé, « maquette » ;
- monde vivant qui réagit physiquement ;
- vent visible partout.

Le cœur de manœuvre 3 DDL et ses tests restent inchangés, car l'objectif d'entraînement prime. La « physique Bruno » est mise dans le monde autour.

**Physique ajoutée** :
- rafales = champ spatial advecté par le vent, avec une formule commune JS et GLSL ;
- voisins amarrés = corps 3 DDL sur 4 amarres élastiques (tension seule) ;
- bouées sur chaîne ;
- contacts action/réaction avec raideur de défense ;
- clapot à 5 trains, ω² = gk, qui pilote à la fois l'eau et la flottaison (pilonnement, roulis, tangage amortis) ;
- gîte, cabrage ;
- secousse et gerbe aux chocs.

**Rendu ajouté** :
- eau à reflets réels, avec écume de rivage calculée par champ de distance, risées visibles, écume d'étrave, sillage et remous d'hélice ;
- ciel stylisé à 4 heures de la journée ;
- herbe en triangles instanciés, palmiers et feuillage qui bougent au vent ;
- manches à air et drapeaux au vent local ;
- lignes de vent, mouettes ;
- village méditerranéen ;
- bloom et étalonnage ;
- vue 9 « maquette 3/4 » par défaut ;
- transitions de caméra douces ;
- résolution adaptative.

**Écartés** :
- passer à WebGPU/TSL, comme le site : trop de risque de compatibilité pour un outil local ;
- reprendre ses modèles ou son code : on ne reprend que les techniques ;
- moteur physique générique : il n'a pas de modèle hydrodynamique adapté.

## v3 — HUD, semi-rigide, propulseur d'étrave, pare-battages

Demande : HUD central affiné ; barre (degrés) et manette regroupées en bas à droite ; manette 30 % plus vive ; semi-rigide 10 m hors-bord 250 ch ; propulseur d'étrave sur tous les bateaux (← / →) ; 8 pare-battages par bateau, placés via un menu utilisable à tout moment (4 + 4 répartis à l'activation) ; code sur GitHub.

Choix :
- « +30 % de réactivité » = vitesse de course de la manette (0,4 → 0,52 /s). La dynamique du moteur ne change pas.
- Semi-rigide : gouverne par orientation de la poussée. Carène planante (résistance de Froude avec bosse, calée pour ~40 nd). Flotteurs = contacts amortis. Valeurs typiques, pas un modèle précis.
- Propulseur : poussée selon la taille du bateau (Side-Power SE40–SE130), montée 0,3 s, efficacité 1/(1+(u/1,2)²), coupure thermique.
- Pare-battages : petits corps de contact souples (rayon 0,11 m, dépassant de 0,18 m, raideur progressive). Protection locale uniquement. Panneau F : vue de dessus, glisser pour placer et changer de bord, clic pour rentrer ou sortir, préréglages. Réglage gardé par bateau et à chaque essai.
- Anti-traversée : chaque contact garde la normale d'entrée, pour qu'un bateau rapide ne passe pas à travers un catway ou un voisin.
- HUD : le bandeau central se décale si l'écran est trop étroit. Vérifié sans chevauchement en 1280×720 et 1024×640.
- Barre +50 % (demande suivante) : vitesse de rotation de la roue et vitesse de suivi du safran (ou du hors-bord) × 1,5 (`HELM_K`). Les butées et la démultiplication ne changent pas.
- Demande suivante :
  - hors-bord 3 fois plus puissant : 750 ch. La carène reste calée sur la référence 250 ch / 40 nd. La poussée statique suit P^(2/3), l'hélice est au pas adapté, et la vitesse max sort de l'équilibre poussée = résistance (≈ 60 nd). Le ralenti embrayé passe à ≈ 4,6 nd ;
  - sensibilité de la barre +80 % (`HELM_SENS`) : degrés de safran par degré de roue × 1,8, la butée de roue est réduite d'autant, et le suivi du safran est × 1,8 pour ne pas brider l'effet ;
  - touches inversées : ← / → pour la roue, Q / D pour le propulseur d'étrave.

## v4 — navigation au large, catamarans

Demande : étendre la carte pour naviguer plus loin hors du port (surtout en semi-rigide) ; ajouter des catamarans des mêmes tailles que les voiliers, sans propulseur, avec Q/A pour le moteur bâbord et D/E pour le moteur tribord.

Choix :
- Touches lues ainsi (AZERTY, A au-dessus de Q, E au-dessus de D) : A = bâbord avant, Q = bâbord arrière, E = tribord avant, D = tribord arrière. ↑ / ↓ manœuvrent les deux manettes ensemble, Espace met les deux au point mort, ← / → restent la roue.
- Catamarans : 2 moteurs à ±0,39 B, chacun avec manette, inverseur, effet d'hélice (hélices tournant vers l'extérieur) ; un safran par coque dans le flux de son moteur ; pas de propulseur. Le pivot se fait moteurs opposés, barre du côté où l'on tourne (roue au centre, les safrans freinent la rotation : comportement conservé, il est réaliste). Valeurs typiques (Lagoon 40, Leopard 45, Lagoon 50) ; le 30 ft est extrapolé.
- Carte : zone navigable d'environ 1,5 km × 1 km au sud du port, bordée d'un mur souple (sans choc compté, avec message d'alerte). Côtes rocheuses, cap, îlot au phare, roche balisée (cardinale sud) et chenal balisé sont des obstacles rectangulaires qui servent aussi de contours au décor. La collision de la digue est ramenée au pied de l'enrochement visible.
- Rendu : le plan d'eau suit la caméra par pas de 50 m (vagues en coordonnées monde, pas de saut). L'écume de coque est plafonnée en largeur (à 60 nd, elle faisait une tache blanche). Catamaran : écume par coque, remous par moteur, deux manettes dans le HUD et dans le modèle 3D.
