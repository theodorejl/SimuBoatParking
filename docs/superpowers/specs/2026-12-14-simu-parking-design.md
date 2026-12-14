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
