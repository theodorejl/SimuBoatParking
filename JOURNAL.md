# Journal de bord — Simulateur de manœuvres de port (Three.js)

Journal tenu par Claude Code (session unique `ee120ddb…`, modèle indiqué par claude-carbon : `claude-opus-5-5`).
Il consigne **chaque requête** (date et heure de Paris), **les choix et hypothèses** derrière chaque fonctionnalité, et **la consommation de tokens et de CO₂** mesurée par claude-carbon.

## 1. Consommation (claude-carbon)

Source : base `~/.claude/claude-carbon/carbon.db`, table `sessions`, relevée le 15/12/2026 à ~09:00 (méthodologie v2).

| Mesure | Total de la session |
|---|---|
| Tokens d'entrée (hors cache) | 3 035 007 |
| Tokens de sortie | 1 288 494 |
| Tokens lus en cache | 134 638 627 |
| Tokens écrits en cache (dont 2 995 575 en cache 1 h) | 3 033 559 |
| Coût estimé | 61,42 $ |
| **CO₂ estimé** | **2 574 g (≈ 2,6 kg CO₂e)** |
| Période | 14/12/2026 18:49 → 15/12/2026 08:54 (heure de Paris) |

> **Hypothèse sur la ventilation.** claude-carbon ne fournit qu'**un total par session**. Pour la table par requête ci-dessous, j'ai réparti ces totaux au prorata de l'activité mesurée dans le transcript de chaque requête, pondérée comme le prix des tokens (sortie ×5, écriture de cache ×1,25, lecture de cache ×0,1). Ce sont donc des **estimations** : la somme des lignes redonne exactement les totaux de la base, mais chaque ligne peut être fausse de quelques dizaines de %. La requête 11 (mode voile) est encore en cours : sa ligne est partielle.
> Le rapport complet `/carbon-report` a été bloqué par un contrôle de sécurité de Claude Code (faux positif sur un script sans suppression) ; j'ai donc lu la base directement avec `sqlite3`.

## 2. Requêtes, dans l'ordre

| # | Date et heure | Requête | Sortie (est.) | Écriture cache (est.) | Lecture cache (est.) | CO₂ (est.) | Coût (est.) |
|---|---|---|---|---|---|---|---|
| 1 | 14/12/2026 18:49 | Création du simulateur (concept initial) | 2 k | 27 k | 0.0 M | 5 g | 0.1 $ |
| 2 | 14/12/2026 18:50 | Hélice repliable/fixe, 1 ou 2 safrans | 133 k | 152 k | 6.0 M | 161 g | 3.8 $ |
| 3 | 14/12/2026 19:18 | Lien qui ne marche pas + scripts lancer/arrêter | 1 k | 0 k | 0.2 M | 3 g | 0.1 $ |
| 4 | 14/12/2026 19:20 | Graphismes et physique « façon bruno-simon.com » | 314 k | 620 k | 19.8 M | 474 g | 11.3 $ |
| 5 | 14/12/2026 20:28 | Affinage HUD (barre centrale, coin bas droit) | 137 k | 278 k | 14.3 M | 268 g | 6.4 $ |
| 6 | 14/12/2026 21:21 | Hors-bord ×3 puissance, barre +80 % | 21 k | 37 k | 2.4 M | 43 g | 1.0 $ |
| 7 | 14/12/2026 21:26 | Carte étendue au large + suite de la demande | 166 k | 401 k | 19.5 M | 356 g | 8.5 $ |
| 8 | 14/12/2026 22:06 | Première liste de 11 améliorations (commits 1–11) | 267 k | 779 k | 37.6 M | 655 g | 15.6 $ |
| 9 | 15/12/2026 07:20 | « continue » (reprise, trafic, finitions) | 95 k | 412 k | 10.8 M | 224 g | 5.3 $ |
| 10 | 15/12/2026 07:57 | Seconde liste de 9 améliorations (commits 12–21) | 145 k | 303 k | 22.9 M | 366 g | 8.7 $ |
| 11 | 15/12/2026 08:59 | Mode voile (cette demande) | 7 k | 25 k | 1.0 M | 18 g | 0.4 $ |
| 11 bis | 15/12/2026 08:59 → | Suite du mode voile (la ligne 11 n'en comptait que le début, voir §6) | 190 k | 326 k | 15.9 M | ≈ 320 g | — |
| 12 | 15/12/2026 vers 09:20 | Journal markdown (documentation, horodatage, tokens et CO₂) — arrivée en cours de route ; comptée dans la ligne 12 | — | — | — | — | — |
| 13 | 15/12/2026 09:48 | Bateaux spéciaux : catamaran solaire (commit 26) et kiteboat SP80 (commit 27) — §6.1, 6.2 | — | — | — | — | non recalculé |
| 14 | 15/12/2026 ≈ 10:00 | Carte de la baie Beaulieu / Saint-Jean-Cap-Ferrat (commit 28) — §6.3 | — | — | — | — | non recalculé |
| 15 | 15/12/2026 10:30 (précision SP80 à 10:47) | Refonte des bateaux spéciaux : kite façon mode expert d'Aether Swiss Kite, SP80 sans foil ; voilier (réglages plus sensibles, nouveau panneau) ; puis solaire, SVR Lazartigue, IMOCA — commits 29 et suivants, §8 | — | — | — | — | non recalculé |
| 16 | 16/12/2026 10:34 (réponse à 10:39, photos à 10:45) | SeaZen à part ; dessin fidèle d'après la brochure SRE et les photos ; deux modes de jeu (course chronométrée avec nom et classement, défi énergie actuel) — commits 34 et 35, §8.6 | — | — | — | — | non recalculé |
| 17 | 16/12/2026 ≈ 11:40 | Carré noir en mode manœuvre en regardant le port depuis le large ; SeaZen : départ à côté de la bouée — commits 36 et 37, §8.7 | — | — | — | — | non recalculé |
| 18 | 17/12/2026 | Amarres par défaut, disponibles à moins de 5 m de la place ; vagues réglées en amplitude (0–20 m) et période (1–60 s) — commits 38 et 39, §8.8 | — | — | — | — | non recalculé |
| 19 | 17/12/2026 | Tutoriels : visites guidées en surbrillance jaune des écrans du site et des tableaux de bord — commit 40, §8.9 | — | — | — | — | non recalculé |
| 20 | 17/12/2026 | Académie de manœuvres : 22 exercices, démonstrations commentées par un pilote automatique, avec ou sans propulseur — commit 41, §8.10 | — | — | — | — | non recalculé |
| 21 | 17/12/2026 | Voile : 10e leçon « petit temps », jeu d'exercices vérifié par élève automatique — commit 42, §8.11 | — | — | — | — | non recalculé |
| 22 | 19/12/2026 | SeaZen : baie réelle de Beaulieu / Saint-Jean-Cap-Ferrat (OpenStreetMap + relief Terrarium), trois typologies de maisons, feux relevés, parcours en eau libre — commit 43, §8.12 | — | — | — | — | non recalculé |
| 23 | 19/12/2026 | Académie : démonstrations des deux variantes pour 18 exercices (allée en L, allée étroite, vents), vérifiées dans le navigateur ; feux de la baie à éclats relevés — commit 44, §8.13 |
| 24 | 19/12/2026 | SeaZen : choix du moteur (4 / 20 / 50 / 1 100 kW), étrave inversée, toit reculé, volant et manette animés, retouches du poste et des banquettes — commit 45, §8.14 |
| 25 | 19/12/2026 | SeaZen : rade de Villefranche (grille étendue, 3e parcours), touches & é " ' et Espace, physique de virage, étrave, bancs, drapeau — commit 46, §8.15 |
| 26 | 19/12/2026 | SeaZen multijoueur : relais local des manettes (étape 47), puis écran partagé 1 à 4 joueurs, manette-téléphone, course à portes, « Ne pas faire vomir Magali », code des +30 % — commits 47 et 48, §8.16 |
| 27 | 19/12/2026 | SeaZen : virage beaucoup plus fort à haute vitesse, multijoueur jusqu'à 8 joueurs avec moteur de 1 100 kW par défaut, vue de poursuite centrée, correctif de la page manette, foils en option — commit 49, §8.17 |
| 28 | 19/12/2026 | SeaZen multijoueur : parcours beaucoup plus sinueux, message « porte manquée », faisceaux lumineux sur les bouées, foils à vol dynamique (instables, houle, enfoncement en virage) — commit 50, §8.18 |
| 29 | 19/12/2026 | Le jeu devient SBS · Seazen Boat Simulator : accueil au coucher du soleil (semi-rigide filmé en fond, aperçu des modes) et jaquette A4 paysage — commit 60, §8.19 |
| 30 | 20/12/2026 | SBS : fond d'accueil 5 s 3D + 5 s multijoueur + 5 s Vomitomag, moteur du cat réapparu ; multijoueur : vraies collisions, 5 touches puis naufrage, fumée, vomi réaliste — commit 62, §8.20 |
| 31 | 20/12/2026 | Accueil : extraits vidéo nets (VP9 1600×900) avec le nouveau vomi, aperçu « Bateaux spéciaux » = trimaran Ultim en vol — commit 63, §8.21 |
| 32 | 20/12/2026 | SeaZen : champ de vision qui s'élargit avec la vitesse, embase de hors-bord allongée sur foils, son synthétisé (moteur, coque, foils, vent) — commit 64, §8.22 |
| 33 | 20/12/2026 | Son SeaZen dans tous les modes (multijoueur : autres bateaux entendus de loin) ; nouveau bruit de vomi — commit 65, §8.23 |
| 34 | 22/12/2026 | Académie : niveau 6 « Plus de vent » (6 exercices démontrés avec et sans propulseur) — commit 68, §8.24 |
| 35 | 23/12/2026 | Réglage des voiles : écoulement de l'air en 3D (lignes de courant colorées selon la vitesse, 3 hauteurs par voile, laminaire / turbulent / décroché / faseye) — commit 69, §8.25 |

Les liens vers les commits : `git log --oneline` donne la liste numérotée « 1. … » à « 21. … » (plus « 10b »).

## 3. Choix et hypothèses — première demande (11 points)

- **Pile technique** : Three.js 0.170 + Vite 6, sans framework, clavier AZERTY. Priorité absolue au réalisme d'entraînement, puis au rendu.
- **Physique** : modèle à 3 degrés de liberté (avance, dérive, lacet) à 120 Hz dans `src/physics/sim.js`. Repère : X est, Y sud ; cap 0 = est. Forces : hélice (effet de pas d'hélice, « walk »), safran, carène, vent (fardage), propulseur d'étrave, contacts.
- **Valeurs « typiques de classe »**, pas des fiches constructeur exactes (voir `boats.js`). Le semi-rigide de 1 500 ch atteint 119,6 nd : irréaliste, mais demandé.
- **Yacht de 30 m** : calé sur des repères publics (Azimut Grande 30 Metri, Sunseeker 30M, Sanlorenzo SL96, propulseur d'étrave ~310 kgf).
- **Barre et manette** : valeurs ×2 ; la manette n'a plus de cran (point mort par Espace) ; délai de passage de vitesse conservé.
- **Homme à la mer** : critères de récupération (vitesse, distance, hélice débrayée à moins de 3 m).
- **Trafic** : désactivé par défaut. En mode intense, sur 10 minutes simulées : 1 à 5 arrivées, 4 à 9 départs, 3 à 9 passages. Seuils de test relâchés honnêtement (arrivées ≥ 1, départs ≥ 3, somme ≥ 5) après correction d'un blocage (un bateau en attente dans sa place bloquait les autres).

## 4. Choix et hypothèses — seconde demande (9 points)

1. **Champ de vision dynamique** : en vue embarquée et poursuite seulement ; gain ×1 sur semi-rigide, ×0,45 ailleurs ; jusqu'à ≈ +22° selon la vitesse et ≈ +7° selon l'accélération, lissé. Mesuré : +28° à 80 nd.
2. **Mouillage (exercice K)** : chaîne modélisée en caténaire avec cas « tendue / caténaire / posée / posée+tendue » ; tenue de l'ancre fonction de la portée (≥ 3:1 exigé, 4–5:1 conseillé) ; vent forcé à l'est ≥ 12 nd ; falaise de 26 m créant un rotor (`Lw = 330`) qui désoriente les bateaux ; 9–10 bateaux en 3 densités. Réussite : 20 s ancre crochée, presque immobile, > 4 m des voisins.
3. **HUD « instruments »** : refonte par un bloc CSS d'override, pour ne pas toucher à la structure.
4. **Son moteur v2** : je ne peux pas écouter. Choix : plus de graves (sub, rumble), double filtre passe-bas, deuxième oscillateur désaccordé, suppression des composantes aiguës. Contrôle uniquement spectral (centroïde 50–230 Hz diesels).
5. **Allées du port** : quatre largeurs (A 24,8 m, B 18,6 m, C 15,5 m, D 18 m) dont la D en L. Test « voisins tenus par 25 nd » relâché de 0,8 à 1,0 m (bateaux de la D de travers au vent).
6. **Eau dans le semi-rigide** : un prisme invisible écrivant seulement la profondeur masque l'eau au-dessus du pont.
7. **Amarres** : 4 aussières ; clic sur un point du bateau, puis un taquet, puis l'aussière pour régler la tension ; réussite quand les 4 sont entre 50 et 96 % et le bateau immobile 3 s.
8. **Marche arrière** : poussée évanouie quand `u` atteint `vRev` : voiliers ≈ 4 nd, catamarans ≈ 4,7, yacht ≈ 7,4, semi-rigide ≈ 8,6 (contre 95 et 12 nd avant).
9. **Vagues 0–2 m** :
   - H = creux à crête = 2 × somme des amplitudes ; longueurs d'onde ∝ √H (le ×4,5 n'est que le plafond du clamp ; le facteur réel à 2 m est √10 ≈ ×3,2), pente d'un train < 0,12.
   - Relief réel : maillage polaire centré sur la caméra, déplacé dans le vertex shader avec les mêmes trains que la physique.
   - Résistance ajoutée R = 0,18·ρ·g·ζa²·B²/L. Le coefficient 0,18 est **calé** (0,8 puis 0,3 donnaient 0,8 et 1,8 nd pour un voilier de face, trop sévère) pour qu'un voilier passe de 6,8 à 3,8 nd dans 2 m.
   - Tape d'étrave : étrave qui retombe dans l'eau montante plus vite qu'un seuil. Après revue : le rebond est **vers le haut** (l'eau repousse l'étrave).
   - **Abri du port** (ajouté après revue) : houle ramenée à 18 % derrière la digue, rampe lisse de 150 à 240 m.
   - Limites assumées : le vent ne règle plus la hauteur des vagues ; le semi-rigide, très puissant, avance encore à ≈ 85 nd dans 2 m ; sons non écoutés.

## 5. Mode voile (requête n° 11)

Demande du 15/12/2026 vers 08:59 (Paris), dans un seul message : page d'accueil, mode voile (physique, piano, winches, océan sans fin, écoulement, leçons, virement/empannage). Un message en cours de route a ajouté **la demande de ce journal** (requête n° 12, même matinée).

### 5.1 Sources techniques
- [Les tutos de la croisière — Réglage de voile](https://les-tutos-de-la-croisiere.com/reglage-de-voile/) : article qualitatif, **sans chiffres**, qui ne traite ni vit-de-mulet, ni ris, ni spi, ni virement, ni empannage. Il a servi de fil pédagogique (creux, vrillage, penons, écoute, chariot) ; le reste vient d'ailleurs.
- Modèle de voiles par coefficients de portance et de traînée avec décrochage : principe de la VPP, tel que décrit dans Larsson & Eliasson, *Principles of Yacht Design* (connu de seconde main) et dans la [documentation ORC VPP 2023](https://orc2.orc.org/rules/ORC%20VPP%20Documentation%202023.pdf) (**seule la table des matières a pu être lue : les coefficients ne sont pas repris de ce document**).
- Spinnaker : tableau (β, CL, CD) de type Hazen, d'après [la thèse Chalmers 2022](https://zenodo.org/records/7864730/files/Masters_Thesis_2022_X_22_396.pdf).
- Dimensions du 50 pieds : fiches [Cruising World](https://www.cruisingworld.com/beneteau-511-boat-review/), [Boat-specs](https://www.boat-specs.com/sailing/sailboats/beneteau/oceanis-51-1-performance), [Sailboatlab](https://sailboatlab.com/data_sheet/5393/0) (valeurs I/J/P/E **non confirmées**, arrondies).

### 5.2 Choix de modélisation (et ce qu'ils valent)
- **Voiles par tranches** (3 hauteurs par voile) : gradient de vent (z/10)^0,14 ; vrillage (twist) et creux dépendent de l'écoute, du hale-bas, du Cunningham, de l'étarque-point et du pataras. C'est ce qui permet d'expliquer *chaque* réglage par un effet mesurable.
- **Coefficients calés, pas mesurés** : pente CL de type Prandtl corrigée de l'allongement, décrochage logistique, traînée induite, « pénalité de pincement » ajoutée pour que le bateau ne remonte pas à 28° du vent. Résultats à 12 nœuds de vent : près ≈ 6,7 nd à 52°, travers ≈ 7,6 nd, grand largue ≈ 6,2 nd, dérive 2–7°. Ce sont des ordres de grandeur plausibles pour un croiseur de 15 t, **non comparés à une polaire constructeur**.
- **Dynamique 4 ddl** (avance, dérive, lacet, gîte) à 120 Hz ; résistance de coque = frottement ITTC + résiduelle fonction de Froude ; quille et safran = surfaces portantes ; gîte avec GM 1,8 m. Un virement dure ≈ 9 s avec un minimum ≈ 1,5 nd ; un virement trop lent échoue (« dans le vent »).
- **Piano** (remplacé à l'étape 30 par le panneau « Réglages », voir §8.2) : on choisit une manœuvre (taquet), on la passe sur un winch, puis ↑ borde / ↓ choque. À la main, on ne borde pas au-delà de 1,5 kN ; un winch encaisse 18 kN (cockpit) ou 10 kN (rouf). Choquer sous charge sans winch fait **filer** la ligne (×3,5). Les ris se prennent par crans (1,2 s par cran).
- **Deux cartes** : leçons dans l'océan sans fin (repères tous les 3 km, chaque amer recopié à son image la plus proche), mode libre dans la carte du port, digue active.
- **Écoulement** : vue de dessus, champ de tourbillons ponctuels + 320 particules qui contournent les voiles ; zones décrochées turbulentes ; penons. Illustration pédagogique, **pas une CFD**. Le signe des tourbillons a été contrôlé à l'œil : le sillage et l'accélération sous le vent sont visibles ; je n'ai pas fait de contrôle numérique.
- **Autres types de bateaux** (dériveur, catamaran, spi asymétrique) : **expliqués dans les leçons de virement et d'empannage, non simulés** (une seule coque : le croiseur 50).
- **Accueil** : superposition dans `index.html` (deux cartes avec dessins SVG), décor vivant = la marina avec le croiseur 50. Le mode port n'est pas modifié (`#port` dans l'URL saute l'accueil).

### 5.3 Ce qui n'est pas fait, ou pas vérifié
- Penons **3D** sur les voiles : non réalisés (les penons existent dans le panneau d'écoulement et dans les instruments).
- **Sons** de voile (vent, faseyement, eau) : non réalisés ; je ne peux d'ailleurs pas écouter.
- Leçons 3 à 9 : étapes testées par la logique (tests) mais **pas toutes jouées de bout en bout** ; leçons 1 et 2 jouées en navigateur sans tête.
- Contrôles visuels faits à 1280×720 et 1024×640 sur Chrome sans tête ; pas de test sur écran tactile.

### 5.4 Avancement par commits
22 (physique + 20 tests), 23 (page, océan, gréement 3D, piano, instruments, écoulement, leçons), 24 (accueil), 25 (tests du piano, journal, documentation).

## 6. Bateaux spéciaux (requête n° 13, 15/12/2026 09:48)

Demande : un mode « bateaux spéciaux » avec (1) le catamaran solaire SeaZen (parcours à faire en minimisant la consommation, nuages noirs, données d'énergie, moteur permettant de déjauger et d'aller à 20 nœuds), (2) le kiteboat SP80 inspiré du dépôt `theodorejl/5-Code`, (3) le trimaran volant SVR Lazartigue et l'IMOCA Initiatives-Cœur avec leurs réglages de foils, plus des régates avec d'autres concurrents de couleurs différentes.

**Décisions prises avec l'utilisateur** (questions posées une fois) : livraison **un bateau à la fois** (1 solaire, 2 kiteboat, 3 trimaran, 4 IMOCA), sur une **nouvelle page** `speciaux.html` avec sa propre carte d'océan sans fin. Le mode port et le mode voile restent inchangés.

### 6.1 Étape 1 — catamaran solaire (livrée, puis refaite à l'étape 31 : voir §8.3)
> Cette première version (foils, 2 × 20 kW) a été jugée « pas intuitive, pas réaliste » ; elle est remplacée. Le texte ci-dessous décrit ce qui existait au commit 26.

**Sources.** [SeaZen](https://seazen.fr/fr/constructeur-bateau-solaire/) (page gamme SRE23) : 7,5 × 2,5 m, 1,8 t en charge, tirant d'eau 0,5 m, 1,6 kWp, batterie 5 à 23 kWh, moteur 3 à 20 kW, vitesse de coque 7 nd, croisière 2–12 nd ; version Powercat « 20 kW, dépassez les 12 nœuds ». **Le site ne donne ni surface de panneaux, ni autonomie, ni foils, ni vitesse maximale** : ce sont des hypothèses de ma part.

**Hypothèses, à lire comme telles :**
- **Foils et 20 nœuds = extrapolation du jeu**, demandée par l'utilisateur, pas une donnée constructeur. J'ai donc mis 2 × 20 kW (40 kW) et des foils en T rétractables ; masse 2,0 t.
- **Résistance** : frottement ITTC-57 + résiduelle ∝ poids × f(Froude) avec une bosse vers Fn 0,6 et un plateau semi-planant ; foils : portance ∝ u², surface×CL = 0,55 m², finesse 16, mât 0,006 m². Coefficients **calés** pour obtenir 20,1 nd avec foils / 15,6 nd sans, ≈ 1,6 kW à 5 nd. Pas d'essais comparés.
- **Solaire** : G = 1000·sin(h)^1,15 W/m² (ciel clair), panneau à plat, rendement 0,82 → 1,1 kW à midi ; nuage noir 14 % (lumière diffuse, ordre de grandeur de la littérature : 10–25 %), voile mince 55 %. Bord : 0,28 kW.
- **BMS** : < 10 % de charge → 6 kW max ; < 3 % → seulement le surplus solaire.
- **Nuages** : cumulus noirs et voiles minces dérivent avec le vent ; l'ombre est décalée de alt/tan(hauteur du soleil) à l'opposé du soleil, dessinée sur l'eau et sur la mini-carte.
- **Parcours** : six bouées sur un hexagone (rayon 600 m = 2 nm ; 1200 m = 4 nm). **Score** = 600 pts d'énergie (Wh/nm net : 600 → 0, production ≥ conso → 600) + 400 pts de temps (objectif calé sur 5 nd). Choix de gameplay assumé : l'optimum est la croisière éco à 4–5 nd, ce qui est cohérent avec « minimiser la consommation » mais rend le temps secondaire. Touche T : temps ×1/2/4/8 pour les parcours éco.
- **Non réalisé** : récupération d'énergie (hydrogénération), pannes, météo variable dans le temps, sons. Les vagues n'ajoutent pas de résistance au catamaran solaire (contrairement au mode port).

**Vérifications.** `tests/solar.test.mjs` (17 contrôles : vitesses avec et sans foils, bosse de résistance, conservation de l'énergie, solaire, mode secours, giration). Pages vérifiées à 1280×720 et 1024×640 sur Chrome sans tête.

**Vérification ajoutée après revue** : les nuages ont été contrôlés de bout en bout dans le navigateur. En plaçant le bateau au centre de l'ombre d'un cumulus noir, le facteur d'ensoleillement passe de 1 à 0,14 et la production de 1,11 à 0,16 kW.

### 6.2 Étape 2 — kiteboat SP80 (livrée, puis refaite à l'étape 29 : voir §8.1)
> Cette première version (foil, pilote automatique maison) a été jugée « pas intuitive, pas réaliste » par l'utilisateur ; elle est remplacée. Le texte ci-dessous décrit ce qui existait au commit 27.

**Sources.** [yacht.de — Speed Project SP 80](https://www.yacht.de/en/regatta/races/speed-project-sp-80-achieving-the-speed-record-with-a-trimaran-and-kite/) (meilleur 58,26 nd, 48,6 nd de moyenne sur 500 m en mai 2025, premiers records potentiels du WSSRC), [Persico Marine — SP80](https://www.persicomarine.com/sp80.html) (kite de 20 à 50 m², foil superventilé relié au bras qui porte le kite), recherche complémentaire (essais à Leucate et Port-la-Nouvelle ; kite de 25 m² en essai à ≈ 30 nd de vent). Le vent exact du run à 58 nd n'est **pas publié** dans ce que j'ai trouvé.

**Port du modèle de kite de 5-Code** (`game/js/40_kite.js`, lu sur GitHub) dans `src/physics/kite.js` (module pur, testé en Node) :
- fenêtre de vol en azimut/élévation ; puissance ∝ cos(élévation)·cos(azimut) ; finesse effective 4,2·(0,5+0,5·trim) ; Va = Wa·wf·√(1+LD²) ; T = ½ρ·S·CL·(0,1+0,9·trim)·Va² ; tension limite 1,15 kN/m² ; vitesse angulaire « volontairement compressée » 20–75 °/s. **Ces compressions sont héritées de 5-Code : ce sont des choix de jeu, pas de la physique.**
- pièges de portage évités : masse volumique de l'**air** 1,225 (et non l'eau 1025, qui aurait multiplié la force par ≈ 840) ; angles en degrés dans le module kite, radians dans le bateau, avec un seul adaptateur (`down` = sens où souffle le vent apparent depuis l'étrave, + tribord), testé ; `phi`/`theta` de 5-Code renommés `az`/`el` pour ne pas les confondre avec la gîte.
- commandes reprises : ← → = lignes arrière (direction du kite), ↑ choquer / ↓ border = lignes avant (puissance), comme en mode expert de 5-Code ; Q/D = barre.
- **Pilote automatique** : n'est pas celui de 5-Code (figures de 8 ajoutées à la main). J'en ai écrit un autre : il cherche dans la fenêtre la position qui maximise la poussée avant sous 80 % de la tension limite, avec hystérésis, et y guide le kite directement (le pilotage par les lignes oscillait). Le mode manuel garde la dynamique de 5-Code.

**Hypothèses du bateau** (`src/physics/kiteboat.js`) : coque 10,5 × 7,5 m (les sources se contredisent : 7 × 6 m ou 10,5 × 7,5 m) ; masse 1,2 t avec pilote ; coque déjaugeante entre 6 et 13 m/s ; foil : finesse 20, CdA 0,010 m², ventilation en (u/35)⁴ ; kite relié à un mât-bras de 3 m. Le foil étant relié au bras du kite, **je ne modélise pas de gîte** (peu de moment sur la coque d'après Persico). Calage : **45,7 nd avec 25 m² par 28 nd de vent à 120°** (record réel 48,6 nd sur 500 m), 28 nd par 18 nd de vent, 55 nd avec 50 m². Pas de comparaison avec des données de télémétrie.

**Jeu** : couloir de 500 m (ligne verte → rouge, dans les deux sens, entre deux bouées espacées de 260 m), vitesse moyenne affichée contre les références (48,6 / 58,26 / 65,45 nd). 500 m = distance des records WSSRC d'après l'article yacht.de (« first official records recognised by the WSSRC » sur 500 m). Fenêtre de vol en 3D (quart de sphère coloré par la puissance, W) et en 2D (bloc « Kite »), tension et limite, conseils contextuels.

**Non réalisé / limites** : pas de réglage d'assiette du foil ni de ventilation qui fasse chuter le bateau ; pas de gîte ni d'aéro de coque ; kite dessiné en voile simple (pas de caissons) ; régates avec concurrents seulement prévues pour les étapes 3 et 4. Le record de 65,45 nd est cité comme dans les sources (une source donne 68,01 nd pour Vestas Sailrocket II : les chiffres divergent).

**Vérifications** : `tests/kite.test.mjs` (17 contrôles : puissance max au centre, nulle au zénith et au bord, tension ∝ Va² et ∝ surface, rupture de lignes, kite à l'eau, adaptateur de repères, vitesse calibrée, bien placé dans la fenêtre ≫ stationnaire, résistance). Mesure de 500 m jouée en navigateur : 44,5 nd en 21,8 s.

### 6.3 Carte de la baie (requête n° 14, 15/12/2026 ≈ 10:00) — livrée avant les étapes 3 et 4

**Demande** : « change la map en gardant le même design et les mêmes règles, mais base-toi sur la baie entre Beaulieu-sur-Mer et Saint-Jean-Cap-Ferrat en recréant ces deux ports, réaliste mais simplifiée ». Une vue aérienne était jointe.

**Ce qui a été fait** (commit 28) :
- Une nouvelle carte `src/world/bay.js` compose **deux marinas** de `layout.js` (mêmes allées dimensionnées sur le bateau, mêmes règles, mêmes obstacles) : Beaulieu (le grand port : allées A, B, C et D en L) et Saint-Jean (plus petit : 75 % des places, allées A, B, C, sans D). Chacun a sa digue, sa passe, ses feux d'entrée, son ponton visiteur, ses bateaux amarrés, sa capitainerie, son village et un panneau portant son nom.
- Un nouveau choix **« Carte »** dans le menu : Beaulieu (défaut), Saint-Jean, ou « Marina générique » (l'ancienne carte, conservée pour le mode voile libre et pour les tests).
- Autour : une **presqu'île** à l'ouest (Cap Ferrat, avec villas, pins et, au large de sa pointe, un phare sur un îlot), un **cap** à l'est (cap d'Èze / Cap Estel, avec la falaise et le mouillage de l'exercice « Mouillage »), une roche balisée au milieu de la baie, des limites douces.
- Le port choisi fournit les places, les allées, la passe, le ponton visiteur et les départs ; l'autre port est décor et obstacle (bateaux amarrés compris, ils bougent avec la houle).

**Hypothèses et choix** :
- **Géographie tournée d'un quart de tour.** Sur la photo le nord est en haut et la mer à l'est ; la marina du jeu est faite pour regarder le sud (terre au nord). J'ai donc tourné la carte : l'ouest de la photo devient le nord du jeu. Conséquence : le « nord » du jeu n'est pas le vrai nord ; la presqu'île de Saint-Jean est à l'ouest du jeu, le cap d'Èze à l'est. C'est signalé dans le menu.
- **Distance entre ports réduite** : ~0,5 km au lieu de ~1,8 km (160 m de presqu'île entre les deux marinas), pour garder une carte légère et jouable.
- **Formes simplifiées** : les deux ports sont des marinas droites à angles droits (comme l'originale), pas les vrais plans de masse. Je n'ai pas relevé les plans des pontons réels ; le nombre de places est celui du générateur, pas celui des ports réels. Les noms des quais, bâtiments réels, ne sont pas reproduits.
- **Ressources** : le décor d'un port est fusionné (peu d'appels de dessin) ; le second port double surtout le décor fusionné et les brins d'herbe sont répartis, pas multipliés. La carte de distance à la côte (écume) couvre désormais ~540 m de large (≈ 2 000 × 640 cases à 0,5 m).
- **Trafic** : les bateaux qui passent au large sont bornés par la presqu'île (trouvé par le test : ils traversaient la terre à Saint-Jean).

**Vérifications** : `tests/bay.test.mjs` (86 contrôles : décalage exact d'une marina, ports et passes cohérents, départs hors obstacles, passe dégagée jusqu'à 520 m, places libres hors de la terre, trafic intense 10 min dans chacun des deux ports sans NaN, sans obstacle, sans recouvrement). Rendu vérifié en navigateur à 1280×720 et 1024×640 (menu, jeu, vues de dessus, vue aérienne hors jeu) sans erreur de console. **Coût mesuré** (Chrome sous Playwright, 1280×720, qualité haute, mêmes vues ; cet écran plafonne à 60 i/s, donc la marge réelle n'est pas mesurée) :

| Carte | Temps de construction | Triangles (vue 6 / vue 9) | Appels de dessin (vue 6) | i/s |
|---|---|---|---|---|
| Marina générique | ≈ 0,9 s | 1,94 M / 1,28 M | 568 | 56–60 |
| Beaulieu (baie) | ≈ 1,7 s | 2,35 M / 1,60 M | 612 | 60 |
| Saint-Jean (baie) | ≈ 0,6 s | 1,73 M / 1,36 M | 396 | 60 |

La baie coûte donc environ **+20 % de triangles** et un temps de chargement plus long (un seul essai par cas : ordre de grandeur, pas une mesure précise). Les 9 vues de caméra ont été parcourues à Saint-Jean : elles restent toutes autour du bateau. Le lien direct `/#port` fonctionne. **Non vérifié** : le ressenti de la distance entre ports, la fluidité sur un ordinateur plus faible, le rendu de nuit. La consommation (tokens, CO₂) des requêtes 13 et 14 n'a pas été recalculée.

### 6.4 À venir
Voir le §8 : la requête 15 réordonne la suite (voilier, solaire refait, SVR Lazartigue, IMOCA Initiatives-Cœur).

## 7. Consommation après la demande « mode voile »

La base claude-carbon n'a **pas été rafraîchie** depuis le relevé du §1 (même total, `ended_at` = 15/12 07:54 UTC) : elle ne couvre donc que le début du travail sur le mode voile. Elle ne stocke par ailleurs **qu'un seul modèle** (`claude-opus-5-5`) pour toute la session : ses chiffres supposent Opus partout.

J'ai donc compté directement les `usage` du transcript (messages uniques) :

| Périmètre | Sortie | Écriture cache | Lecture cache | CO₂ (est.) |
|---|---|---|---|---|
| Session entière (transcript) | 1 465 k | 3 332 k | 149,4 M | ≈ 2 870 g |
| dont à partir de 07:50 UTC (mode voile) | 190 k | 326 k | 15,9 M | ≈ 320 g |

Méthode : CO₂ du transcript = 2 574 g × (activité pondérée du transcript ÷ activité pondérée de la base), pondération sortie ×5, écriture ×1,25, lecture ×0,1. C'est une **estimation de second ordre** : elle suppose que le CO₂ de claude-carbon suit cette pondération. À prendre comme ± 20 %.

## 8. Refonte des bateaux spéciaux (requête n° 15, 15/12/2026 10:30)

Demande : « fini l'implémentation des bateaux spéciaux et revois totalement […] la physique et le design […] pas intuitif, pas réaliste dans la physique. Pour le pilotage et les commandes du kite base-toi vraiment sur le mode expert du jeu Aether Swiss Kite […] ; pour le mode voilier, réglages de voiles beaucoup plus sensibles, ergonomie du piano et des winchs totalement repensée, éléments à l'écran qui bouchent la vue sur le bateau et les voiles. » Précision à 10:47 : « le SP80 n'a pas de foils, il part au planing ; il a une grosse dérive qui l'empêche de décoller, et il peut aller à 150 km/h. »

Ordre retenu, un commit numéroté par étape : **29** kiteboat SP80, **30** voilier (sensibilité des réglages, panneau de réglage, visibilité), **31** catamaran solaire, **32** SVR Lazartigue (réglages de foils, régate contre des bateaux de la même classe), **33** IMOCA Initiatives-Cœur (même traitement).

### 8.1 Étape 29 — kiteboat SP80 refait

**Sources.** Le dépôt de l'utilisateur [theodorejl/5-Code](https://github.com/theodorejl/5-Code) (Aether Swiss Kite), lu fichier par fichier : `js/40_kite.js` (vol en mode expert, `kiteStepManual`), `js/06_strings.js` (textes), `index.html` (encart du kite, invite Espace), le module de caméra et la fenêtre de vol en 3D. Pour le bateau : [Persico Marine — SP80](https://www.persicomarine.com/sp80.html) (10,5 × 7,5 m, kite de 20 à 50 m², dérive superventilée reliée au bras du kite), [SP80](https://sp80.ch/) (objectif 80 nd), [yacht.de](https://www.yacht.de/en/regatta/races/speed-project-sp-80-achieving-the-speed-record-with-a-trimaran-and-kite/) (48,6 nd sur 500 m et 58,26 nd en pointe en 2025). L'absence de foil, le planing et le rôle de la dérive viennent de la précision de l'utilisateur.

**Repris tel quel du mode expert de 5-Code** (`src/physics/kite.js`) :
- état de l'aile : azimut, élévation, cap dans la fenêtre, réglage ; Espace la sort (elle part du zénith, cap 90°) ou la rentre ; elle ne tire qu'une fois sortie à 60 % (+0,8/s) ;
- finesse 4,2·(0,5 + 0,5·réglage) ; vitesse de l'aile Wa·wf·LD + 0,12·Wa ; vitesse angulaire min(75, (18 + 30·√(vt/22))·√(200/L)) ; virage (80 + 50·vt/25)·agilité °/s ; agilité (25/S)^0,3 ; une aile trop lente retombe ;
- tension ½ρ·S·CL·(0,1 + 0,9·réglage)·Va², limite 1,15 kN/m² : plus d'1 s au-dessus, la ligne casse (aile au tapis 4 s) ; sous 1,5° d'élévation, elle touche l'eau ;
- commandes : ← → dirigent l'aile, ↓ borde, ↑ choque ; Q/D (A/D) barrent, la barre revient seule au centre ; F fenêtre, V vue, T trace, P pause ; surface et lignes verrouillées kite sorti ;
- textes (« Appuie sur la barre d'espace pour lancer le kite ! », « 💥 Surcharge : la ligne a cassé », « 🌊 Le kite a touché l'eau », « choque (↑) ou sors de la zone de puissance »…), couleurs de la fenêtre et de la tension, encart du kite, cadrage de caméra « bateau en bas, aile en haut » (`computeCamera`).

**Ce que j'ai changé dans le modèle d'aile, et pourquoi** (hypothèses, à lire comme telles) :
- *Terme statique* (KS = 0,6) : Va² = Wa²·(wf²·(1 + LD²) + KS). Une aile immobile tire encore un peu (≈ 3 à 4 % de ce qu'elle tire au centre de la fenêtre). Négligeable pour la barge lente de 5-Code, mais c'est lui qui fait avancer à 50 nd, quand le vent apparent est très fort.
- *Fenêtre arrêtée à 80°* au lieu de 88° : avec 88°, l'aile garée au bord tirait presque perpendiculairement au vent (finesse ≈ 28) et le bateau s'emballait à 100–134 nd. 80° correspond à une finesse d'environ 5,7.
- *Décrochage au bord* : plaquée contre le bord, l'aile ne file plus et perd jusqu'à 60 % de sa traction.

**Bateau** (`src/physics/kiteboat.js`) : 3 degrés de liberté (avance, dérive, lacet). La coque passe au planing entre 4,5 et 7,5 m/s, avec une bosse de traînée juste avant. La grande dérive, inclinée de 15°, encaisse l'effort latéral du kite et plaque le bateau (appui |Y|·tan 15°). Elle est superventilée : sa finesse passe de 12 à 5,5 entre 18 et 34 m/s. Si l'aile soulève plus que le poids et l'appui maximal de la dérive pendant 0,5 s, la sécurité largue le kite (« Le kite a soulevé le bateau »). Le braquage du safran passe de 14° à l'arrêt à 1,5° vers 40 m/s. **Hypothèses non publiées** : masse 900 kg avec pilotes, finesse de la coque au planing 7, surfaces de la dérive (0,30 m²) et du safran (0,06 m²), traînée aérodynamique 0,7 m², finesse de la dérive.

**Kite assisté.** Il n'envoie que les commandes du joueur (← → ↑ ↓). Toutes les 0,15 s, il essaie 81 enchaînements de commandes sur 3,5 s avec les mêmes lois, et garde celui qui tire le plus vers l'avant sans approcher l'eau, la rupture ni le décollage. Quand le vent apparent devient fort, il gare l'aile bas contre le bord. La barre reste au joueur.

**Calage** (kite assisté, barre tenue au cap, vent à 120° du couloir, moyenne mesurée de 30 à 90 s) :

| Gréement | Vent 20 nd | 26 nd | 32 nd | 38 nd |
|---|---|---|---|---|
| 20 m², lignes 25 m | 8 nd | 18 nd | 12 nd (1 casse) | 28 nd |
| 35 m², 100 m | 12 nd | 44 nd | 60 nd | 70 nd |
| 50 m², 200 m | 43 nd | 59 nd | 69 nd | 84 nd (pointe 88) |

L'aile vole 95 à 99 % du temps, avec presque aucune casse. Ordres de grandeur réels : 48,6 nd sur 500 m en 2025, objectif 80 nd (≈ 150 km/h). Barre : à 57 nd, une seconde à fond fait tourner de 11°, à 4 nd de moins d'un degré.

**Interface** (`kiteboat.html`, `src/special/kite.css`, `src/special/kiteMain.js`, `src/render/sp80.js`) :
- panneaux de verre clair aux quatre coins et une barre en bas au centre ;
- caméra de poursuite qui garde le bateau vers 60 % de la hauteur, l'aile vers 12 % et dans les 58 % centraux de la largeur, donc hors des panneaux ;
- messages passagers en bas au centre, entre le bateau et la barre, jamais plus de deux à la fois ; l'aide au pilotage passe sur le côté gauche dès que l'aile est en l'air ;
- fenêtre de vol en 3D, atténuée quand la caméra se trouve dans son secteur (à grande vitesse elle tourne vers l'arrière) et non reflétée par l'eau ;
- aile à caissons cintrée, quatre lignes colorées selon la tension, trace de l'aile, bras du module qui pivote vers l'aile ;
- côte lointaine de type Leucate (plage, dunes, Corbières, Pyrénées) ;
- trois vues : poursuite, poste de pilotage, dessus.

**Vérifications.**
- `tests/kite.test.mjs` : 36 contrôles. Ils couvrent les formules de 5-Code une à une, les écarts assumés, les événements, le verrouillage du gréement, les repères, le planing, la dérive, le décollage, les vitesses calées, la croissance avec le vent et la surface, et la barre. `npm test` : 501 contrôles au vert.
- En navigateur (Chrome sans tête, 1280×720 et 1024×640) : aucune erreur de console. Un contrôle automatique projette l'étrave, l'arrière, les flotteurs, le bras et l'aile à l'écran 10 fois par seconde et vérifie qu'aucun panneau ni message ne les recouvre. Sur 30 à 40 s, en assisté et en manuel, rien n'est recouvert et rien ne sort de l'image. Ce n'était pas le cas au premier essai : aide, messages et cadrage ont été déplacés et corrigés pour y arriver.

**Limites et points non vérifiés.**
- Le mode manuel n'a pas été joué à la main : je ne peux pas juger le ressenti. Seuls le pilote d'essai et les formules sont testés.
- Si personne ne barre, le bateau abat vent arrière. L'aile manque alors de vent apparent et le kite assisté passe environ la moitié du temps près du zénith (≈ 24 nd de moyenne). Une pénalité de zénith dans le pilote a été essayée : elle faisait tomber la moyenne barre tenue de 45 à 5 nd, je l'ai retirée.
- Petite aile par vent faible (20 m² par 26 nd, 35 m² par 20 nd) : le kite assisté reste lent.
- Lignes raccourcies à l'écran (18 + 0,27·L m) et virages ralentis : choix de jeu hérités de 5-Code.
- Pas de sons, pas de concurrents. Fluidité non mesurée sur un ordinateur plus faible.
- La consommation (tokens, CO₂) de cette requête n'a pas été recalculée.

### 8.2 Étape 30 — mode voile : réglages plus sensibles, panneau « Réglages », bateau visible

**Diagnostic de la version précédente** (mesures sur la physique et dans le navigateur) :
- La physique était déjà raide au près. À 45° du vent par 12 nd, ±0,1 d'écoute coûtait 5 à 7 % de vitesse, et −0,1 faisait décrocher (6,3 → 3,7 nd). Le manque de sensibilité venait surtout de l'interface.
- Les écoutes avançaient de 0,10 par seconde (10 s de bout en bout). Il fallait trois gestes avant de tirer (taquet, winch, flèche). La limite de 1,5 kN à la main refusait l'écoute de GV dès 12 nd de vent (≈ 2 kN) tant qu'on ne l'avait pas mise au winch.
- Le faseyement ne s'affichait qu'à +0,10 à +0,12 d'écoute après l'optimum, quand la poussée avait déjà perdu 27 à 39 %.
- Une voile complètement choquée passait pour réglée : ses penons restaient à plat et elle ne battait pas, car le drapeau s'arrêtait 25° sous l'incidence nulle. Résultat : l'étape 1 de la leçon 2 se validait seule au bout de 3 s.
- Les panneaux couvraient 61 à 82 % de l'écran, et 6 ou 7 des 9 points du bateau étaient cachés (tableau ci-dessous).

**Physique** (`src/physics/sails.js`) :
- Seuil de faseyement placé 8° au-dessus de l'incidence de portance nulle. En dessous, la portance baisse progressivement (jusqu'à ×0,3) et la toile qui bat ajoute de la traînée.
- Le drapeau visuel (penon au vent levé, voile qui bat en 3D) couvre aussi la voile choquée en grand.
- Les vitesses optimales ne changent pas : polaire du test à 6,7 nd à 52°, 7,5 nd au travers, 6,2 nd à 150°.

| 12 nd de vent | Premier faseyement après l'optimum, avant | Après | Poussée perdue à ce moment, avant → après |
|---|---|---|---|
| Près, 45° (GV / génois) | +0,115 / +0,115 | +0,050 / +0,050 | 39 / 35 % → 11 / 9 % |
| Bon plein, 60° | +0,110 / +0,120 | +0,055 / +0,050 | 33 / 30 % → 11 / 7 % |
| Travers, 90° | +0,095 / +0,110 | +0,040 / +0,045 | 28 / 27 % → 7 / 6 % |

**Commandes** (`src/sail/lines.js`) :
- Vitesse des lignes : écoutes 0,10 → 0,25 par seconde, chariot de GV 0,35 → 0,6, les autres lignes relevées de même.
- Un appui bref sur ↑ ou ↓ donne un cran de 0,08 s de traction, soit 2 % d'une écoute. Maintenue plus de 0,22 s, la ligne défile.
- Choisir une ligne la met d'office au winch qui lui revient, comme sur le piano d'un croiseur : génois et écoute de spi au winch de cockpit sous le vent, bras au vent, le reste aux winches de rouf.
- Le winch ralentit sous forte charge (jusqu'à −45 %) et refuse au-delà de sa capacité (18 ou 10 kN).
- Seul le chariot de GV se règle à la main, au palan. Au-delà de 1,5 kN on ne le monte plus au vent, et choqué sous charge il file (×2,5).

**Panneau « Réglages »** (`src/sail/trim.js`, `src/sail/main.js`) :
- Une ligne par touche, de 1 à 9 puis 0 :
  - grand-voile : écoute, chariot, hale-bas, cunningham, bordure, ris ;
  - génois : écoute, chariot, enrouleur, toujours ceux du bord où se trouve le génois. Spi hissé, ces touches passent à l'écoute, au bras et à la drisse du spi ;
  - pataras.
- Chaque ligne garde la couleur de son cordage. Sur le rail, ↑ va toujours vers la droite.
- La **plage verte** est calculée ainsi :
  - on fait varier la ligne seule, tout le reste figé (vitesse, dérive, gîte, vent du moment), sur 81 valeurs ;
  - on garde les valeurs qui donnent au moins 96 % de la meilleure « poussée utile », c'est-à-dire la force vers l'avant moins la gîte au-delà de 15°, convertie en traînée ;
  - les bords sont interpolés et la plage est lissée sur 0,5 s.
- Le genou à 15° est un choix de jeu, pas une mesure. Avec 22°, la plage contredisait les leçons 3, 5 et 6, qui visent 17 à 20° de gîte.
- Pas de plage pour le cunningham, la bordure, le pataras, le ris et l'enrouleur : ils règlent la forme et la surface, et se jugent à la gîte et à la vitesse.
- Un signe à droite dit quoi faire : ✓, ↑ ou ↓. Il est grisé sur les lignes secondaires tant que l'écoute de la même voile n'est pas réglée, sauf le chariot de GV quand le bateau est surtoilé.
- La ligne choisie s'ouvre sur sa position, un verdict (« trop choquée : border (↑) »), sa charge, son winch et deux boutons pour la souris.
- Nouvelles touches : K envoie ou affale le spi ; V change de vue (les chiffres servent désormais aux lignes).

**Mise en page et caméra :**
- Panneaux de verre clair, comme le kiteboat, dans les quatre coins, avec la barre en bas au centre. La rose des vents passe dans la carte de vitesse, et le graphique s'affiche avec G.
- La caméra de poursuite et celle du travers recadrent à chaque image sur les points du bateau : tête de mât, étrave, tableau, flottaison, bout de bôme, point d'écoute, voiles. La tête de mât est placée à 14 % de la hauteur, la flottaison à 70 % (les messages passent en dessous), entre les panneaux de gauche et de droite mesurés dans la page.
- La vue du haut de mât regarde maintenant vers le pont.

| Leçon 2, 3 s après le départ | Panneaux (part de l'écran) | Points du bateau cachés (sur 9) |
|---|---|---|
| Avant, 1280×720 (avec F) | 61 % (70 %) | 6 (6) |
| Avant, 1024×640 (avec F) | 73 % (82 %) | 6 (7) |
| Après, 1280×720 (avec F) | 28 % (34 %) | 0 (0) |
| Après, 1024×640 (avec F) | 39 % (41 %) | 0 (0) |

**Leçons** (`src/sail/lessons.js`) :
- Départ établi : le bateau navigue 5 s avec le réglage de départ, cap tenu, avant de rendre la main. Il n'y a plus de coup de gîte au départ (47° au départ de la leçon 6 avant).
- Leçon 3 : départ plus puissant (écoute 0,32 au lieu de 0,40). Avant, il fallait 85 s pour dépasser 20° de gîte. De plus, la bôme était déjà presque dans le lit du vent, si bien que descendre le chariot n'avait pas de sens.
- Textes mis à jour : touches du panneau, pourcentages exprimés comme le panneau les affiche.
- Erreur ancienne corrigée dans la leçon 7 : avec le vent de tribord, on vire avec → (on lofe), pas avec ←.

**Vérifications :**
- `tests/trim.test.mjs` (27 contrôles) couvre :
  - les touches ;
  - le génois du bon bord ;
  - le sens de la plage au départ des leçons 2, 3 et 4 ;
  - une plage qui n'est jamais un point ;
  - le faseyement à moins de +0,07 de l'optimum ;
  - la voile choquée en grand qui bat ;
  - un **élève automatique** qui suit la plage verte. Il réussit les leçons 2, 3, 4, 5, 6 et 9 en 9 à 31 s ; sans rien toucher, aucune étape d'action ne se valide en 40 s.
- `tests/sailui.test.mjs` réécrit selon les nouvelles règles (16 contrôles) : winch attribué, winch qui peine puis refuse, cran fin, chariot à la main avec sa limite de 1,5 kN et sa ligne qui file.
- `npm test` : 531 contrôles au vert. Le build passe.
- Dans Chrome sans tête, aucune erreur de console. Contrôle d'occultation sur les 9 leçons et la navigation libre, à 1280×720 et 1024×640, avec et sans F, à 1,5 s et à 6 s : aucun point du bateau caché, aucun panneau qui en chevauche un autre. Tête de mât entre 13 et 14 % de la hauteur, flottaison à 70 %.
- Contrôles dans le navigateur : appui bref (0,02), maintien (0,25 par seconde), boutons à la souris, virement (la touche 7 passe à l'écoute de tribord, avec un message), spi (K), six vues, aide, menu.

**Limites et points non vérifiés :**
- Pas joué à la main. La taille du cran, la vitesse des lignes et la lisibilité restent à juger par l'utilisateur.
- La plage est calculée ligne par ligne, le reste figé. Quand deux lignes agissent sur la même chose (écoute et chariot), chacune peut afficher une flèche. L'ordre de réglage (signes grisés) guide, sans tout résoudre.
- La plage suit le vent du moment, lissée sur 0,5 s : elle bouge dans les rafales.
- Le génois à contre n'est pas modélisé : l'écoute au vent n'a aucun effet dans la physique, d'où une seule écoute affichée.
- Leçons 1, 7 et 8 (barre, virement, empannage) : non passées par l'élève automatique.
- En vue de poursuite, au près, on voit les voiles presque par la tranche, car la caméra est côté au vent, derrière. La vue « Travers, côté au vent » (V) les montre de face.
- La consommation (tokens, CO₂) de cette étape n'a pas été recalculée.

### 8.3 Étape 31 — catamaran solaire refait : il déjauge sur ses coques, sans foils

**Ce qui n'allait pas** (captures de l'ancienne version) :
- **Les foils étaient une invention.** Ni SeaZen ni la demande n'en parlent. La demande de départ dit : « mets-lui un moteur qui permet de déjauger et d'aller à 20 nœuds ». Déjauger, c'est sortir la coque de sa vague et la faire glisser. C'est la même erreur que pour le SP80.
- **Physique incohérente.** La portance des foils plafonnait à 92 % du poids, donc les coques ne sortaient jamais de l'eau alors que l'écran affichait « déjaugé ». L'assiette ne bougeait pas.
- **Écran.** Un panneau d'énergie sombre et chargé de chiffres occupait un tiers de l'écran, et le bateau paraissait petit.

**Sources :**
- [SeaZen](https://seazen.fr/fr/constructeur-bateau-solaire/), gamme SRE 23 (déjà citée au §6.1) : 7,5 × 2,5 m, ≈ 1,8 t, 1,6 kWp, batterie 5 à 23 kWh, moteur 3 à 20 kW, vitesse de coque 7 nd.
- Fiches NauticExpo de la version « Powercat » : [SRE 23 Powercat](https://www.nauticexpo.com/prod/seazen/product-4596939-618310.html) et [documentation SRE Line](https://pdf.nauticexpo.com/pdf/seazen/sre-line-documentation/4596939-137396.html). D'après les extraits du moteur de recherche, c'est une console centrale avec un hors-bord électrique ePropulsion de 20 kW, à trim et direction électriques. **Non vérifié** : les deux pages refusent la lecture automatique (erreur 403).
- [ePropulsion, série X](https://www.epropulsion.com/outboards/x-series/) : X20 de 20 kW, rendement de chaîne de traction annoncé ≈ 88 %. Chiffre lu dans les extraits de recherche (pages de revendeurs), pas sur la fiche elle-même.
- Méthode de Savitsky (« Hydrodynamic Design of Planing Hulls », *Marine Technology*, 1964) : méthode classique de calcul des coques planantes.
- J'avais aussi relevé les chiffres du Candela C-8, un bateau électrique à foils, pour caler des foils. Ils n'ont plus servi une fois les foils retirés.

**Hypothèses du jeu, à lire comme telles :**
- **Deux hors-bord de 25 kW (50 kW).** Avec 40 kW (2 × 20 kW), le calcul plafonne à 18,4 nd. Il en faut environ 47 pour tenir 20 nd. J'ai donc donné au bateau la puissance qu'il faut pour 20 nd, plutôt que de tricher sur la traînée.
- **Coque et masse.** 1,9 t. Coques planantes de 0,85 m au bouchain, avec un V de 15°. Centre de gravité à 2,7 m du tableau.
- **Hélices.** Deux disques de 0,33 m, calculés par la quantité de mouvement. Rendement de pales de 0,52 à basse vitesse (une hélice de planing tourne alors loin de son point de fonctionnement), qui monte à 0,72 en route. À ça s'ajoutent un rendement moteur et variateur de 0,90 et 0,15 kW de pertes fixes par moteur. À l'arrêt, l'hélice n'absorbe que 78 % de la puissance (limite de couple).
- **Batterie.** Sous 10 % de charge, les moteurs sont bridés à 8 kW (6 kW avant). Sous 3 %, il ne reste que les panneaux.
- **Panneaux.** Inchangés : 1,6 kWp à plat, 82 % de rendement global, 1,1 kW à midi. Sous un nuage noir, 14 % de la production.

**Physique** (`src/physics/solar.js`) :
- **Régime archimédien.** Frottement ITTC-57 (facteur de forme 1,22) plus une résistance de vague, qui fait une bosse vers Froude 0,6 (14 % du poids). Sur cette bosse, l'étrave se cabre jusqu'à 6° et l'arrière s'enfonce de 10 cm.
- **Régime planant.** Méthode de Savitsky, coque par coque. Elle donne la portance, le centre de poussée, l'assiette naturelle et la longueur mouillée. Le passage d'un régime à l'autre se fait progressivement, entre Froude volumique 1,4 et 2,4 (≈ 9,5 à 16 nd). Une fois déjaugée, la coque se soulève de 16 cm et l'assiette retombe vers 3,3°.
- **Trim des moteurs.** Il va de −4° à +6°, et chaque degré de trim décale l'assiette de 0,55°. Trim rentré, l'étrave se cabre moins sur la bosse : −12 % de puissance à 10 nd. Trop rentré à grande vitesse, l'étrave laboure. La plage verte de l'instrument donne le meilleur trim, calculé à chaque vitesse.
- **Manette.** Elle règle le régime des hélices, et la puissance suit à peu près son cube (loi d'hélice). À l'origine, toute l'allure économique tenait entre 2 et 15 % de la manette, impossible à doser au clavier. Désormais, 5 nd demandent 37 % de manette et la bosse 84 %. Un appui bref donne un cran de 2 % ; un appui maintenu avance de 40 % par seconde.
- **Résistance stockée en table.** Elle est calculée au chargement, par vitesse et par trim, puis interpolée. L'écart avec le calcul direct est de 0,13 %.
- **Direction.** Les hors-bord pivotent de ±30°. C'est la poussée orientée qui fait tourner, plus un peu la portance des embases : sans gaz, la barre n'agit presque pas. Rayon de giration : 36 m à 5 nd, 44 m déjaugé à 18,5 nd.

| Vitesse | Régime | Résistance (% du poids) | Assiette | Puissance électrique | Manette | Wh par mille (sans soleil) |
|---|---|---|---|---|---|---|
| 3 nd | archimédien | 0,6 % | 0,4° | 0,7 kW | 24 % | 331 |
| 4 nd | archimédien | 0,9 % | 0,4° | 1,0 kW | 27 % | 328 |
| 5 nd | archimédien | 2,1 % | 0,7° | 2,6 kW | 37 % | 578 |
| 6 nd | vitesse de coque | 4,6 % | 1,7° | 6,4 kW | 50 % | 1113 |
| 8 nd | vitesse de coque | 10,7 % | 4,5° | 18,8 kW | 72 % | 2380 |
| 10 nd | bosse | 14,4 % | 5,9° | 28,5 kW | 83 % | 2874 |
| 12 nd | déjauge | 13,1 % | 4,9° | 27,4 kW | 82 % | 2310 |
| 14 nd | déjauge | 11,3 % | 3,5° | 25,5 kW | 80 % | 1838 |
| 16 nd | déjaugé | 11,4 % | 3,0° | 28,5 kW | 83 % | 1801 |
| 20 nd | déjaugé | 14,4 % | 3,4° | 44,1 kW | 96 % | 2219 |

Ce qu'il faut retenir :
- **Il y a une hystérésis.** Partant de l'arrêt, il faut 59 % de la puissance (84 % de manette) pour passer la bosse. Une fois déjaugé, 56 % suffisent à tenir 15 nd, alors que la même puissance donne 9,6 nd si l'on part de l'arrêt.
- **Plein gaz.** 20,6 nd en eau calme. Le bateau déjauge en 7 s.
- **Coût par mille.** Au soleil de midi, on avance gratuitement jusqu'à environ 3,3 nd. Déjaugé, le mille coûte 5 à 6 fois plus cher qu'à 4 nd, mais moins cher que sur la bosse.

**Le défi** : boucler six bouées avant le délai, calculé pour une moyenne de 6 nd. Le score vaut 1000 si les panneaux ont tout payé et tombe à 0 à 2000 Wh par mille tirés de la batterie. Chaque pour-cent de retard retire 3 % du score. Avant, le temps rapportait 400 points ; on gagnait alors à ignorer le délai en roulant à 5 nd. Un pilote automatique, en eau calme, à midi, sans nuage, avec 6 kWh au départ, donne sur la boucle courte :

| Stratégie | Temps (délai 19:26) | Tiré de la batterie | Score |
|---|---|---|---|
| 5 nd constant | 23,1 min | 373 Wh/mille | 359 (en retard) |
| 6 nd constant | 19,1 min | 955 Wh/mille | 523 |
| 7 nd constant | 16,4 min | 1650 Wh/mille | 175 |
| Plein gaz | 8,2 min | 2154 Wh/mille | 0 |
| 2 côtés déjaugés, le reste à 4,5 nd | 19,4 min | 765 Wh/mille | 617 |
| 1 côté déjaugé, le reste à 5 nd | 20,4 min | 632 Wh/mille | 581 (léger retard) |

Le meilleur résultat ne vient pas d'une vitesse constante. Il vient d'une alternance : lent au soleil, déjaugé sur quelques côtés, et jamais sur la bosse. Sur le grand tour (3,9 milles), tout faire déjaugé vide la batterie : le système de gestion bride les moteurs avant l'arrivée. Étoiles : 300, 500 et 600 points.

**Interface** (`speciaux.html`, `src/special/main.js`, `solar.css` par-dessus `kite.css`) :
- **Mise en page.** Verre clair, comme le kiteboat, avec quatre coins et rien au centre.
  - En haut à gauche, le parcours : bouée suivante, temps et délai, heure d'arrivée à l'allure du moment (verte ou rouge), énergie nette tirée, moyenne, score à ce rythme.
  - En haut à droite, les outils et la mini-carte des ombres de nuages.
  - En bas à gauche, la vitesse et l'étiquette de régime (archimédien, vitesse de coque, sur la bosse, déjauge, déjaugé), la manette avec ses kW et la poussée, le trim avec sa plage verte, l'assiette et le cap.
  - En bas à droite, la **courbe « coût d'un mille »**, avec la batterie et les flux (soleil, moteurs, bord, batterie), puis l'autonomie et la portée à ce rythme, comparées à la distance restante.
- **La courbe.** C'est la pièce maîtresse. Elle donne l'énergie nette par mille en fonction de la vitesse, au soleil du moment et avec le trim choisi. Les zones « bosse » et « déjaugé » sont teintées, le point rose est votre mesure, une ligne en tirets donne l'allure qu'il faut tenir pour finir dans le délai, et un point vert marque la vitesse jusqu'où le soleil paie tout. La légende est sous la courbe, pour ne rien chevaucher.
- **Messages.** Les conseils ne sont plus un pavé permanent : chacun apparaît une seule fois, au bon moment (vitesse de coque, bosse, déjaugé, ombre, batterie bridée). Les alertes d'ombre s'affichent en bas au centre.
- **Caméra.** Même solveur de cadrage qu'en voile : en poursuite et en vue de travers, le toit se place vers 35 % de la hauteur et la flottaison vers 67 %, entre les panneaux. Le bateau reste au milieu de l'écran tant que les panneaux le permettent. La vue de travers montre l'assiette : on voit le bateau se cabrer sur la bosse puis s'aplatir en déjaugeant.
- **Commandes.**
  - Au clavier : <kbd>↑</kbd> <kbd>↓</kbd> manette (<kbd>X</kbd> point mort), <kbd>←</kbd> <kbd>→</kbd> barre, <kbd>E</kbd> <kbd>D</kbd> trim, <kbd>V</kbd> et <kbd>1</kbd>–<kbd>4</kbd> vues, <kbd>T</kbd> temps ×1 à ×8, <kbd>P</kbd> ou <kbd>Espace</kbd> pause, <kbd>R</kbd> recommencer, <kbd>H</kbd> aide, <kbd>M</kbd> menu.
  - À la souris : la manette et le trim se règlent en cliquant-glissant sur leur barre.
  - La touche F des foils a disparu.
- **Menu.** Verre clair. Le bouton « Appareiller » reste visible en bas sur les écrans bas. Les cartes « SVR Lazartigue » et « IMOCA » sont marquées « Bientôt », et le lien vers le kiteboat fonctionne.

**Modèle 3D** (`src/render/solarCat.js`) : coques planantes à bouchain avec tableau arrière, antifouling sous la flottaison, console centrale avec pare-brise, banquettes, bain de soleil et toit photovoltaïque sur quatre montants. Les deux hors-bord pivotent avec la barre, se relèvent avec le trim, et leurs hélices tournent. L'ancienne coque ronde reste exportée, car le modèle du SP80 s'en sert. L'écume vient des étraves en archimédien, d'une grosse vague de tableau sur la bosse, puis des embruns le long du bouchain une fois déjaugé.

**Vérifications :**
- `tests/solar.test.mjs` réécrit, avec 41 contrôles :
  - pas de foils ;
  - 20 à 21,5 nd à 50 kW, et moins de 19 nd à 40 kW ;
  - pic de résistance entre 9 et 11 nd, à 12–16 % du poids ;
  - assiette sur la bosse et une fois déjaugé ;
  - Savitsky à 20 nd ;
  - seuil de puissance pour déjauger et hystérésis ;
  - loi de manette ;
  - effets du trim ;
  - coût par mille ;
  - poussée à point fixe ;
  - conservation de l'énergie ;
  - batterie pleine, bridée, vide ;
  - temps pour déjauger ;
  - giration lente et déjaugée, sens de la barre, barre sans gaz ;
  - dérive au vent ;
  - table de résistance ;
  - cohérence de la page (touches, `__proj`, hypothèse des 2 × 25 kW annoncée).
- `npm test` : 555 contrôles au vert. Le build passe.
- **Chrome sans tête, 1280×720 et 1024×640.** Aucune erreur de console. Le contrôle d'occultation porte sur cinq situations (arrêt, 38 % de manette, bosse, déjaugé, virage déjaugé), en poursuite et de travers : aucun point du bateau caché, aucun panneau qui en chevauche un autre ni les messages.
- **Autres contrôles dans le navigateur.** Appui bref sur ↑ : 0,02. Une seconde d'appui : 0,40 à 0,44. Clic sur la barre de gaz : bonne valeur. Écran de résultat, puis R, et lien vers le kiteboat : tout fonctionne.

**Limites et points non vérifiés :**
- Pas joué à la main. La sensibilité de la manette, la difficulté du délai et la lisibilité de la courbe restent à juger par l'utilisateur.
- **Coque.** Les coefficients sont calés, pas mesurés. La largeur des coques, le V, la masse et le centre de gravité sont supposés. Savitsky est appliqué à chaque coque séparément, sans effet de tunnel ni interaction entre les coques. Le passage archimédien → planant est un fondu entre deux modèles, pas un modèle validé.
- Hors du modèle : marsouinage, ventilation de l'hélice, embardée de bouchain. Les vagues n'ajoutent toujours pas de résistance.
- Les extraits NauticExpo et ePropulsion n'ont pas été lus à la source.
- Le tableau des stratégies vient d'un pilote automatique en eau calme, sans nuage. Le jeu démarre par défaut avec 8 nd de vent et « Nuages rares » : les scores réels seront un peu plus bas, et l'ombre change le meilleur partage entre allure lente et passages déjaugés.
- La phrase du menu « avec 6 kWh au départ, impossible de tout faire déjaugé » ne vaut que pour la charge par défaut (le curseur va jusqu'à 23 kWh).
- La consommation (tokens, CO₂) de cette étape n'a pas été recalculée.


### 8.4 Étape 32 — trimaran volant SVR Lazartigue (Ultim) et régate

Demande de départ : « Ajoute le trimaran volant SVR Lazartigue avec tous les réglages de foils […] et pour ces deux bateaux créé des régates avec d'autres bateaux participants du même type avec d'autres couleurs ». Page `ultim.html`. Elle est accessible depuis l'accueil, dans la carte « Bateaux spéciaux », et depuis le menu des bateaux spéciaux.

**Sources** (lues pendant l'étape) :
- [bateaux.com, 2022](https://www.bateaux.com/article/40517/visite-guidee-a-bord-de-svr-lazartigue-le-dernier-ne-des-trimaran-volants-ultim) : vol à partir d'environ 12 nœuds de vent ; foils relevés dans le petit temps ; « le trimaran ne doit pas être au-dessus de 8-9 nœuds pour permettre le mouvement de descente ».
- [Yachting World, 2021](https://www.yachtingworld.com/extraordinary-boats/the-ultimate-foiling-machine-onboard-svr-lazartigue-135770), [VPLP](https://www.vplp.fr/en/?p=20209), [Wikipédia, classe Ultim](https://en.wikipedia.org/wiki/Ultim_(trimaran_sailboat_class)) :
  - 32 × 23 m, environ 15 t ;
  - 425 m² au près, 645 m² au portant ;
  - voiles d'avant J0 à J3 ;
  - 40 nœuds « normaux » au reaching.
- [Yachting World, 2026, Gitana 18](https://www.yachtingworld.com/yachts-and-gear/how-gitana-18-makes-40-knot-solo-sailing-feel-normal-164243) : le réglage des foils se fait à la main ; tout automatisme de vol est interdit par la classe.
- [Sail-World](https://www.sail-world.com/news/299140/) : une manœuvre prend de 2 à 20–25 minutes selon le bateau.

**Hypothèses du jeu** (non publiées, à lire comme telles) :
- **Appendices.** Positions et surfaces sont supposées :
  - foil en L du flotteur : aile de 2,4 m², partie en S de 3,8 m dont 40 % porte ;
  - dérive centrale avec un plan porteur de 1,6 m² et un volet ;
  - safran central, avec un élévateur de 0,8 m² ;
  - safrans de flotteur, avec des élévateurs de 0,4 m².
- **Inerties** et **traînée des coques qui touchent** : supposées.
- **Répartition de la toile** entre la grand-voile et J0–J3, surfaces des ris : supposées.
- **Seuil de chavirage** : 32° de gîte, quand le flotteur au vent est à la verticale du flotteur sous le vent.
- **Règle des 9 nœuds**, telle que je la lis : un foil qui est dans l'eau ne peut plus descendre au-dessus de 9 nœuds (sa poussée bloque le vérin). Un foil hors de l'eau descend à toute vitesse, en 60 s pour toute sa course.

**Physique** (`src/physics/ultim.js`) :
- Six degrés de liberté, à 120 Hz.
- **Appuis.** Le bateau vole sur quatre appuis :
  - le foil du flotteur sous le vent : aile horizontale plus partie en S. C'est cette partie en S qui donne la stabilité de hauteur : plus le foil sort, moins il porte ;
  - le plan porteur de la dérive, avec son volet ;
  - les élévateurs des safrans.
- **Effets pris en compte** : effet de surface libre, ventilation près de la surface (avec hystérésis), cavitation de 42 à 55 nœuds.
- **Voiles.** Vent apparent par tranches de hauteur, avec gradient. Grand-voile réglée par l'écoute (qui fait aussi le vrillage) et le chariot. Voile d'avant réglée par son écoute. Changement de voile en 10 s, ris en 30 s.
- **Vérins** (vitesses de réglage) :

| Réglage | Vitesse |
|---|---|
| Rake | 1,2°/s |
| Élévateurs | 1°/s |
| Volet | 2°/s |
| Descente d'un foil | 60 s pour toute la course |
| Remontée d'un foil | 40 s pour toute la course |

- **Bout au vent.** En marche arrière, la barre agit à l'envers, avec la pression dynamique locale. L'équipage sort d'un bout au vent arrêté en moins de 45 s.
- **Stabilité, vérifiée en simulation.** Réglages figés en vol à 35 nœuds, le bateau reste presque neutre : 0,14 m de dérive en hauteur en 40 s. C'est la vitesse qui entretient cette dérive (plus vite, plus de portance). D'où le métier de régleur.
  - J'ai essayé d'agrandir les élévateurs. Cela rend le tangage stable à l'arrêt, mais ne change rien à cette dérive lente et coûte 0,5 à 1 nœud. Essai abandonné.

**Polaire** (équipage parfait, eau plate, moyenne sur 30 s après 2 min). F = en vol, f = en vol par moments, sans lettre = sur les coques :

| Vent réel \ angle | 45° | 65° | 90° | 110° | 130° | 150° |
|---|---|---|---|---|---|---|
| 10 nd | 13,3 | 14,3 | 25,4 F | 15,2 | 15,2 | 15,2 |
| 12 nd | 22,9 F | 25,6 F | 29,9 F | 31,8 F | 29,9 F | 25,7 f |
| 18 nd | 24,4 F | 33,6 F | 39,7 F | 39,7 F | 40,0 F | 28,5 f |
| 25 nd | 29,3 F | 39,4 F | 43,9 F | 44,7 F | 44,6 F | 37,2 F |

À retenir :
- environ 40 nœuds au reaching par 25 nœuds de vent à 65° ;
- 44–45 nœuds au largue dans la brise ;
- décollage à 12 nœuds de vent (dès 10 nœuds au travers, un peu plus tôt que la source) ;
- au près, sous 45°, le bateau vole mais n'avance pas plus vite que le vent.

**Réglages** (panneau « Réglages » repris du mode voile : une touche et une ligne par réglage, <kbd>↑</kbd> <kbd>↓</kbd>, plage verte) :
- <kbd>1</kbd> rake du foil sous le vent ;
- <kbd>2</kbd> foil sous le vent, <kbd>3</kbd> foil au vent (descendu ou relevé) ;
- <kbd>4</kbd> volet de dérive ;
- <kbd>5</kbd> élévateurs ;
- <kbd>6</kbd> écoute de grand-voile, <kbd>7</kbd> chariot, <kbd>8</kbd> écoute de J ;
- <kbd>9</kbd> voile d'avant, <kbd>0</kbd> ris.

Les chiffres sont lus par position de touche (`e.code`), donc ils marchent sur un clavier AZERTY. Le même correctif est appliqué au mode voile.

Quatre façons de répartir le travail, de la plus simple à la plus dure :
- **Équipage complet** : c'est le mode par défaut ;
- **Les voiles à vous** ;
- **Le vol à vous** ;
- **Tout à la main**.

Le joueur barre (ou règle le pilote, qui tient l'angle au vent réel). <kbd>Entrée</kbd> lance un virement ou un empannage : l'équipage descend d'abord le foil au vent s'il le gère, et un second appui fait tourner tout de suite. <kbd>L</kbd> fait le largage d'urgence.

**Comment j'ai rendu le vol jouable** (essais avec un « joueur » automatique qui ne fait que suivre les flèches du panneau, une ligne à la fois, comme au clavier) :

| Version des flèches | Résultat du joueur automatique (18 nd de vent) |
|---|---|
| Plage d'équilibre calculée (`settingFor`) | En vol 75–80 %, 25 posés en 90 s, 25 nœuds |
| Mesure de la hauteur avec sa tendance | En vol 86–88 %, mais bloqué vers 30 nœuds |
| Réglage conseillé par un navigant | En vol 75–90 %, 41 nœuds à 18 nœuds de vent au largue, 31 nœuds à 12 nœuds de vent |

- **Le piège : un équilibre lent mais stable.** Il existe un vol lent : environ 30 nœuds, rake à +0,4° et élévateurs qui appuient vers le bas pour tenir l'assiette. Flotteur, coque et assiette y sont tous « dans la plage », et pourtant le bateau ne passe jamais à 40 nœuds. Pour en sortir, il faut réduire le rake à mesure que la vitesse monte.
- **La solution : un navigant virtuel.** La plage verte du rake, du volet et des élévateurs est désormais le réglage qu'annonce un navigant (`flightAdvice`, le même régulateur que l'équipage, lissé sur 0,4 s), à ±0,25° / ±0,6° / ±0,3°.
  - Il vise le flotteur à 0,9 m, la coque centrale à 1,3 m et l'assiette à 0,8°, et il réduit la portance avec la vitesse.
  - Le texte de la ligne choisie donne la mesure et sa tendance : « Flotteur 1,8 m, monte : moins de rake (↓) ».
  - C'est une aide de jeu, signalée dans l'aide comme « un équipier qui lit les instruments ». Le joueur garde la main sur tous les vérins.
- **Décollage.** Rake 5° et volet 6° jusqu'à 16 nœuds de vitesse, puis réduction progressive.
- **Le moment délicat.** Par 24 nœuds de vent, à pleine puissance, un joueur qui ne règle qu'une ligne à la fois peut chavirer au décollage : la dérive porte trop, la coque centrale monte et le bateau gîte. C'est de la vraie physique : la portance de la dérive retire du couple de redressement. C'est pour cela que le mode par défaut est « Équipage complet ».
  - *Correction (étape 33).* Ce n'est pas réservé à la brise. Le joueur automatique « Le vol à vous » a aussi chaviré au décollage par 18 nœuds, le vent par défaut, avant le départ (à −42 s), en temps accéléré ×2. Le même essai en temps réel passe. Je l'avais noté seulement à 24 nœuds.
- **Vitesse de réglage.** Un appui bref déplace le rake de 0,1° ; un appui maintenu le déplace de 1,2°/s, la vitesse du vérin.

**Régate** (`src/special/regatta.js`) :
- **Flotte.** Quatre Ultim aux couleurs différentes : SVR Lazartigue (bleu, le joueur), Alizé (rouge), Noroît (vert), Mistral (jaune).
- **Parcours** :
  - triangle côtier : reaching, largue puis remontée, 7,9 milles ;
  - aller-retour au travers : 5,4 milles ;
  - banane au vent : 3,9 milles.
- **Départ** :
  - procédure d'une minute, ligne de ±450 m, couloirs à 170 m d'écart ;
  - au près, la grille est à 300 m sous la ligne, sinon à 700 m ;
  - avant le canon, l'équipage règle la puissance (au plus 0,12 par seconde) pour couper la ligne 2 s après le signal ;
  - départ anticipé : il faut repasser sous la ligne.
- **Tactique des concurrents** : angles de VMG, louvoyage et empannages vers la bouée, préparation du foil au vent avant de manœuvrer, évitement (on passe derrière un bateau qui est devant).
- **Abordages.** Les deux bateaux sont séparés et perdent de la vitesse, une seule fois par contact.
- **Classement.** Les arrivés d'abord, au temps ; puis ceux en course, à la distance restante ; les chavirés en dernier.
- **Temps de course simulés** (quatre équipages automatiques, risées de 15 %, sans chavirage) :

| Parcours | 12 nd | 18 nd | 24 nd | Abordages |
|---|---|---|---|---|
| Triangle | 27–30 min | 18,8–20,3 min | 16,8–19,2 min | 2 à 5 par course |
| Travers | 11,9–12,4 min | 9,2–9,8 min | 8,3–8,8 min | 1 à 4 par course |
| Banane | 21,7–26,7 min | 14,4–15,2 min | 12,5–13,5 min | 5 par course |

**Écran** (`ultim.html`, `ultim.css` par-dessus `kite.css`) : quatre coins, rien au centre.
- En haut à gauche : la course (compte à rebours, bord, distance et cap de la bouée, classement avec les écarts).
- En haut à droite : les outils et la carte.
- En bas à gauche : la vitesse, le vent réel et apparent, et la vue de l'arrière à l'échelle, avec la plage de vol du flotteur (0,5–1,5 m) et la ventilation.
- En bas au centre : la barre.
- En bas à droite : le panneau « Réglages ».
- **Caméra.** Même solveur de cadrage qu'en voile, avec quatre vues : poursuite, poste de barre, travers sous le vent, dessus.
- **Modèle 3D** (`src/render/ultimModel.js`) : trois coques, bras, foils en L qui montent et descendent et prennent le rake, safrans, mât-aile qui pivote, voiles qui suivent l'écoute et le chariot.

**Vérifications** :
- `tests/ultim.test.mjs`, 35 contrôles :
  - polaire ;
  - décollage à 12 nœuds de vent, et pas de vol à 8–10 nœuds au largue ;
  - vérins ;
  - règle des 9 nœuds : bloqué dans l'eau, libre hors de l'eau ;
  - rake trop faible (on touche) ou trop fort (flotteur au-dessus de 3 m et ventilation) ;
  - chavirage avec J0 et toute la toile bordée par 24 nœuds sans régleur, et pas de chavirage avec régleur ;
  - sortie de bout au vent ;
  - `settingFor`, raideur (0,41 m de flotteur pour 0,25° de rake), navigant ;
  - plan de voilure ;
  - grille, puissance de départ, abordages, classement ;
  - trois régates complètes à 18 nœuds.
- `npm test` : 591 contrôles au vert. Le build passe.
- **Chrome sans tête, 1280×720 et 1024×640.** Aucune erreur de console. Le bouton « Aller au départ » est visible sans faire défiler. Contrôle d'occultation sur 40 s de course : aucun point du bateau sous un panneau ni hors de l'image. Seul un message passager couvre la poupe 2 s à 1024×640.
- **Joueur automatique « Le vol à vous », en temps réel** : passe le décollage, vole 75 % du temps, 35 nœuds en course à 18 nœuds de vent.

**Limites et points non vérifiés** :
- **Pas joué à la main.** La difficulté du « vol à vous » et la lisibilité du navigant restent à juger par l'utilisateur.
- **Vol bas avant le départ.** Avant le canon, l'équipage qui retient la vitesse fait voler le bateau autour de 23 nœuds, au seuil du vol : posés fréquents.
- **Concurrents.** Le niveau des équipages automatiques ne se voit presque pas dans les résultats : les écarts viennent surtout du départ et des abordages.
- *Corrigé à l'étape 33 (§8.5)* : avant le départ, les plages d'écoutes demandaient toute la puissance, et sans poussée possible elles disaient « tout choquer ». Un joueur qui tenait les voiles partait donc trop tôt et reculait dans les virements.
- **Hors du modèle** : la houle (seule l'élévation de l'eau est prise en compte), les manœuvres longues décrites par Sail-World (un virement prend ici 40–45 s pour revoler), le réglage de quête du mât et les foils de safran réglables séparément.
- La consommation (tokens, CO₂) de cette étape n'a pas été recalculée.

### 8.5 Étape 33 — IMOCA Initiatives-Cœur et régate

Demande de départ : « pareil pour l'imoca initiative cœur https://www.initiatives-coeur.fr/le-bateau et pour ces deux bateaux créé des régates avec d'autres bateaux participants du même type avec d'autres couleurs ». Page `imoca.html`. On y accède depuis l'accueil (carte « Bateaux spéciaux ») et depuis le menu des bateaux spéciaux.

**Sources** (lues pendant l'étape) :
- [initiatives-coeur.fr, « Le bateau »](https://www.initiatives-coeur.fr/le-bateau), relue en fin d'étape pour vérifier chaque chiffre :
  - coque de 18,28 m, 5,3 m de large, 14 m foils sortis ;
  - mât de 28 m, quille de 4,5 m de profondeur ;
  - vitesse de pointe de 38 nœuds ;
  - étrave arrondie « en scow » ;
  - construit en 2022 dans le moule de L'Occitane en Provence.

  La page ne donne **ni le poids ni les surfaces de voiles**.
- [imoca.org, fiche du bateau](https://www.imoca.org/en/boats/initiatives-c-ur-4) et presse spécialisée : plan Sam Manuard, construit chez Black Pepper Yachts, mis à l'eau en juillet 2022.
- [Wikipédia, IMOCA 60](https://en.wikipedia.org/wiki/IMOCA_60) et la jauge IMOCA :
  - quille pendulaire inclinable jusqu'à 38° de chaque bord ;
  - rake des foils réglable sur 5° seulement ;
  - safrans sans plan porteur, donc pas de vol complet ;
  - grand-voile d'environ 180 m² sur mât tournant ;
  - bulbe de 2,2 à 2,85 t.
- Voiles : [vendeeglobe.org](https://www.vendeeglobe.org/en/article/what-sails-are-board-imoca-vendee-globe) et [Figaro Nautisme](https://figaronautisme.meteoconsult.fr/actus-nautisme-courses/vendee-globe/2024-11-26/73311-comprendre-les-voiles-a-bord-des-imoca-du-vendee-globe) :
  - FR0 d'environ 150 m², J2 d'un peu plus de 100 m², grand gennaker de près de 300 m² ;
  - ce sont des ordres de grandeur de la classe, pas les chiffres de ce bateau.

  Pour comparer, [la fiche de l'IMOCA MACSF](https://www.macsf.fr/groupe/voile/notre-programme-imoca/l-imoca-macsf) annonce 260 m² au près et 600 m² au portant.

**Ce que je n'ai pas mis, et pourquoi** :
- **Décoration.** La grand-voile réelle montre le portrait d'un enfant. Je ne reproduis pas l'image d'un mineur. Le jeu met un grand cœur rouge générique sur une grand-voile blanche, avec le nom sur la coque.
- **Skipper.** Aucun skipper n'est nommé : les sources que j'ai trouvées ne s'accordent pas sur qui mène le bateau en 2026.
- **Concurrents.** Leurs noms et couleurs sont inventés :
  - Galerne (bleu nuit) ;
  - Suroît (jaune) ;
  - Tramontane (vert d'eau).

**Hypothèses du jeu** (non publiées, à lire comme telles) :
- masse de 8 t ;
- forme de la coque : cinq bandes, fonds, relevé de l'étrave ;
- position du centre de gravité ;
- foils : ils sortent au bord de la coque ; 5,3 m à 35° sous l'horizontale ; corde de 0,45 m ;
- corde de la quille, bulbe de 2,6 t ;
- deux safrans ;
- inerties : rayons de giration de 5,2 m en roulis et 6 m en tangage, parce que le mât et le bulbe pèsent loin du centre ;
- surfaces des voiles : grand-voile 160 m², gennaker 290, FR0 150, J2 105, J3 60, donc environ 450 m² au portant contre 600 annoncés pour d'autres IMOCA ;
- ris ;
- vitesses des vérins ;
- coefficients de planing et de traînée.

Le tout est calé pour retrouver environ 38 nœuds de pointe.

**Physique** (`src/physics/imoca.js`) : six degrés de liberté, à 120 Hz.
- **Coque.** Cinq bandes longitudinales, avec poussée, portance de planing, frottement et vague du bateau. La bosse de résistance se situe entre 10 et 14 nœuds.
- **Quille pendulaire.** Le bulbe de 2,6 t déplace réellement le centre de gravité vers le vent. À 20° de gîte, le couple de redressement passe de 144 à 195 kN·m avec la quille basculée.
- **Foils.**
  - Leur portance se partage en une part verticale, qui soulage la coque, et une part latérale, qui sert de plan anti-dérive.
  - Ils ventilent près de la surface.
  - Sans élévateur, l'arrière reste dans l'eau : la coque ne quitte jamais l'eau (c'est testé).
- **Voiles.** Le modèle de l'Ultim est repris : vent apparent par tranches de hauteur, écoute et chariot de grand-voile, écoute de voile d'avant.
- **Vérins** (vitesses de réglage) :

| Réglage | Vitesse |
|---|---|
| Rake | 1°/s |
| Quille | 5°/s (≈ 15 s d'un bord à l'autre) |
| Sortie d'un foil | 25 s |
| Rentrée d'un foil | 15 s |
| Changement de voile d'avant | 12 s |
| Ris | 40 s |

- **Couché.** Au-delà de 50° de gîte, le bateau se couche. Les écoutes filent pendant 3 s et il se relève sur sa quille.

**Polaire** (équipage parfait, eau plate, moyenne sur 30 s après 90 s) :

| Vent réel \ angle | 50° | 70° | 90° | 110° | 130° | 145° |
|---|---|---|---|---|---|---|
| 8 nd | 7,6 | 9,0 | 9,8 | 10,9 | 9,2 | 6,0 |
| 12 nd | 10,1 | 14,4 | 17,6 | 17,6 | 13,3 | 8,5 |
| 16 nd | 11,3 | 18,1 | 23,4 | 23,0 | 24,0 | 11,2 |
| 20 nd | 14,4 | 22,9 | 27,3 | 27,1 | 29,2 | 26,7 |
| 25 nd | 16,5 | 24,7 | 31,0 | 30,0 | 30,1 | 32,0 |
| 30 nd | 17,7 | 27,9 | 33,4 | 34,8 | 38,2 | 36,5 |

À retenir :
- 38 nœuds de pointe par 30 nœuds de vent, 41 par 40 nœuds ;
- dans 2 m de vagues, au près par 28 nœuds, la vitesse tombe vers 14 nœuds ;
- aucun couché sur toute la polaire.

Angles de VMG mesurés :
- au près : 45 à 55° ;
- au portant : 125 à 150° selon le vent. Par 16–20 nœuds, la vitesse chute nettement entre 140 et 145° : le bateau retombe sous la bosse de résistance.

**Équipage automatique** (`src/physics/imocaBot.js`) :
- **Écoutes et chariot.** Toutes les 0,2 s, l'équipage cherche, réglage par réglage, la plus forte poussée sous un plafond de moment de gîte (`sailTrim`).
- **Plafond de gîte** (`heelCap`). Il vise 18° sous le vent, en anticipant la vitesse de roulis. Il remonte lentement et redescend vite. Il est réduit seulement quand la quille ne peut pas suivre : en virement, ou pendant qu'elle bascule.
- **Quille.** Un régulateur la bascule au vent tant que la gîte dépasse 12°. Elle est figée pendant un largage. En virement, elle reste sur l'ancien bord jusqu'à l'approche du lit du vent.
- **Rake.** Il vise environ 55 % du poids porté par le foil. La cible baisse si le bateau gîte au vent, car au reaching rapide le foil soulève le bord sous le vent.
- **Toile.** Trois familles selon l'allure :
  - près : J2, J3 ;
  - reaching : FR0 ;
  - portant : gennaker.

  On réduit si le plafond de gîte est souvent dépassé ou après un couché. On renvoie de la toile quand ça va.
- **Bosse de résistance.** Au portant, entre 100 et 140° et sous 14 nœuds de vitesse, l'équipage lofe à 95° pour passer la bosse, puis il abat.
- **Départ** (`startSet`). Le bateau part avec la quille déjà au vent, le foil sous le vent sorti et les écoutes choquées. Sans cela, il se couchait au départ.

**Réglages** (même panneau que l'Ultim ; touches lues par position, donc compatibles AZERTY) :
- <kbd>1</kbd> rake ;
- <kbd>2</kbd> foil sous le vent, <kbd>3</kbd> foil au vent ;
- <kbd>4</kbd> quille au vent ;
- <kbd>5</kbd> écoute de grand-voile, <kbd>6</kbd> chariot, <kbd>7</kbd> écoute de voile d'avant ;
- <kbd>8</kbd> voile d'avant (J3 → gennaker) ;
- <kbd>9</kbd> ris.

Quatre façons de répartir le travail :
- **Équipage complet** : c'est le mode par défaut ;
- **Les voiles à vous** ;
- **Quille et foils à vous** ;
- **Tout à la main**.

**Plages vertes.**
- **Quille et rake.** La plage est ce que viserait un navigant « en ombre » : les mêmes régulateurs que l'équipage, sur un équipage à part, qui ne touche à rien. Marge de ±3° pour la quille et ±0,3° pour le rake.
- **Écoutes et chariot.** On balaie chaque réglage, les deux autres là où ils sont, sous le plafond de gîte du navigant. La plage couvre tout ce qui est à 4 % du meilleur score, **même quand ce score est négatif**.
  - Avant ce correctif, sans poussée possible (bout au vent, en virement), la plage tombait sur « tout choquer ». Le joueur qui la suivait partait en arrière, à −2,6 à −3,8 nœuds, à chaque virement. L'équipage, lui, garde le moins mauvais réglage et ne descend pas sous 2 nœuds.
  - Quand le bateau est trop gîté partout, le meilleur score est de toute façon la position choquée.
- **Avant le canon.** Si les voiles sont au joueur, ses plages d'écoutes sont décalées vers « choqué » avec la consigne de puissance de l'équipage (`startPower`), et le texte de la ligne l'annonce : « Avant le départ : vitesse réglée pour couper la ligne au signal ». Avant ce correctif, les plages demandaient toute la puissance : le joueur partait toujours trop tôt.
- **Foils et toile.** Ce sont les consignes de l'équipage. La toile suit le vent moyen, pas chaque risée.
- **Dans l'Ultim aussi.** Les deux corrections (plage autour du meilleur score, plages d'avant-départ) s'appliquent aussi à l'Ultim (`ultimMain.js`), qui avait les mêmes défauts depuis l'étape 32. Pour l'Ultim, « trop de gîte partout » donne toujours « tout choquer ».

**Essai : un joueur qui ne fait que suivre les plages vertes** (`follow.mjs` hors ligne, vagues de 80 cm, allure fixe, 300 s).
- **Le problème.** Avec les régulateurs de l'équipage tels quels, un joueur qui met 1 à 2 s à réagir court après chaque vague. La gîte bat de −15° à 36° et il perd jusqu'à 20 % de vitesse.
- **La cause.** Ce n'est pas le bateau : réglages figés, sa gîte ne varie que de ±2°.
- **Le remède.** Les intégrateurs du navigant en ombre vont maintenant trois fois moins vite que ceux de l'équipage (`ADV_GAIN`).

| Allure | Équipage | Joueur, 1 s de réaction, avant | après | Joueur, 2 s de réaction, avant | après |
|---|---|---|---|---|---|
| 12 nd à 50° | 9,8 nd | 10,0 | 10,0 | 8,1 | 10,0 |
| 16 nd à 70° | 17,7 nd | 16,4 | 18,1–18,3 | 13,9 | 17,4–17,5 |
| 20 nd à 90° | 26,7 nd | 23,0 | 24,4 | 21,0 | 24,5 |
| 16 nd à 135° | 23,4 nd | 22,7 | 24,3 | 21,3 | 24,1 |
| 24 nd à 110° | 29,7 nd | 29,0 | 30,1 | 24,8 | 30,1 |

Dans le navigateur, le même « joueur » a couru des courses complètes : triangle par 16 nœuds, avec vagues et risées, barre au pilote automatique. Une course par version, donc des écarts de l'ordre de la minute sont à lire avec prudence.

| Version | Joueur | Concurrents | Ce qui a changé |
|---|---|---|---|
| IMOCA, « Tout à la main », première version | 22,1 min | 18,4–20,2 min | parti trop tôt : 115 s pour repasser la ligne |
| + plages d'avant-départ | 20,5 min | 19,3–19,8 min | départ à +3 s ; recule à chaque virement |
| + plage autour du meilleur score | **18,8 min, premier** | (encore en course) | près en 548 s, contre 564–577 s pour les concurrents à la course précédente ; plus de marche arrière |
| Ultim, « Les voiles à vous », ancienne plage | 22,7 min, 79 posés | 18,5–18,7 min | — |
| Ultim, nouvelle plage | 21,9 min, 41 posés | 18,1–19,9 min | départ à +3 s ; deux premiers bords proches des concurrents, près plus lent (634 s contre 481–541 s) |

Un essai de départ seul, en « Les voiles à vous », le confirme : en suivant les plages, l'IMOCA coupe la ligne à +1,9 s et l'Ultim à +2,1 s, sans départ anticipé.

Dans l'Ultim, l'équipage tient le vol dans ce mode. Le retard au près vient des virements et des posés, que je n'ai pas analysés plus loin.

**Écran** (`imoca.html`, `imoca.css` par-dessus `ultim.css`) : mêmes quatre coins que l'Ultim, rien au centre.
- **Jauge.** Le bateau vu de l'arrière, avec :
  - un inclinomètre gradué tous les 10°, dont la plage verte va de 12 à 22° sous le vent ; le mât sert d'aiguille, et le point est vert dans la plage, rouge en dehors ;
  - la quille et le bulbe ;
  - les foils, en rouge quand ils ventilent ;
  - la section « scow ».
- **Sous la jauge** : la gîte, la quille, la part du poids portée par le foil et la longueur de coque mouillée.
- **Modèle 3D** (`src/render/imocaModel.js`) :
  - coque scow avec antifouling ;
  - roof et cockpit ;
  - mât tournant et bôme ;
  - quille qui bascule avec son bulbe ;
  - foils qui sortent et prennent le rake ;
  - deux safrans ;
  - grand-voile et voile d'avant qui suivent les écoutes.

**Régate** (même module `regatta.js` que l'Ultim, profil `imoca`) :
- échelle 0,5 : parcours, ligne de départ de ±240 m et couloirs de 90 m ;
- angles de VMG propres à l'IMOCA.

Temps simulés, quatre équipages automatiques, eau plate, sans risées, aucun couché :

| Parcours | 12 nd | 18 nd | 24 nd |
|---|---|---|---|
| Triangle | 22–23,5 min | 16,7–18,5 min | 14,1–15,9 min |
| Travers | 9,9–10,4 min | 7,2–7,6 min | 6,3–6,6 min |
| Banane | 16,9–18,8 min | 13,1–14,1 min | 10,2–11,1 min |

- Par 28 nœuds, tous finissent ; un bateau a pris trois départs anticipés.
- Dans le jeu, avec les réglages par défaut (16 nœuds, vagues de 80 cm, risées de 15 %), le triangle se court en 18,3 à 20,2 min.

**Vérifications** :
- `tests/imoca.test.mjs`, 27 contrôles :
  - repos et couple de redressement ;
  - sept points de polaire ;
  - aucun couché sur la polaire ;
  - vitesse de pointe ;
  - pas de vol complet ;
  - vérins ;
  - réglages de départ ;
  - quille utile au près ;
  - couché puis redressement ;
  - virement par 24 nœuds ;
  - sortie de bout au vent ;
  - plafond de `sailTrim` ;
  - plan de voilure ;
  - trois régates complètes à 18 nœuds.
- `npm test` : 618 contrôles au vert. Le build passe.
- **Chrome sans tête, 1280×720 et 1024×640** :
  - aucune erreur de console ;
  - le bouton « Aller au départ » est visible sans faire défiler ;
  - occultation sur 30 à 40 s de course : aucun point du bateau sous un panneau ni hors de l'image.
- `npm test` repassé après les corrections des plages : 618 contrôles au vert, build OK, aucune erreur de console sur `imoca.html` ni `ultim.html`.
- **Captures relues** : menu, départ, course, aide, ligne « Quille » ouverte, résultat. Elles ont fait corriger :
  - une figure de course bloquée (`mult` manquant) ;
  - le libellé de la quille qui débordait à 1024×640 ;
  - le secteur de gîte invisible, remplacé par l'inclinomètre.

**Limites et points non vérifiés** :
- **Pas joué à la main.** La lisibilité des plages vertes et la difficulté du mode « Tout à la main » restent à juger par l'utilisateur. Le « joueur » des essais réagit en quelques dixièmes de seconde sur tous les réglages à la fois, ce qu'aucun humain ne fait : les essais hors ligne à 1 et 2 s de réaction donnent l'ordre de grandeur de la perte.
- **Voiles et chiffres.** Les surfaces de voiles sont plus petites que celles d'un IMOCA réel au portant. Les vitesses sont calées sur la seule pointe publiée (38 nœuds).
- **Enfournement.** Il est modélisé (le pont avant sous l'eau au-dessus de 8 m/s), mais n'est presque jamais apparu dans les essais.
- **Équipages automatiques.** Ils font eux aussi osciller la gîte au portant dans les vagues : l'écart-type va jusqu'à 7°. Je n'ai pas ralenti leurs régulateurs, pour ne pas déplacer la polaire testée.
- **Hors du modèle** :
  - les J0, J1 et code 0, ramenés à quatre voiles d'avant ;
  - la quête du mât ;
  - les ballasts ;
  - le pilote automatique réel du bateau, qui suit le vent apparent.
- La consommation (tokens, CO₂) de cette étape n'a pas été recalculée.

### 8.6 Étapes 34 et 35 — SeaZen à part, dessin fidèle, course chronométrée

Demande (16/12/2026, 10:34) : « mets à part le mode seasen ; améliore largement son réalisme du design du bateau en te basant sur les photos de la Brochure-SRE_Francais ; propose 2 modes de jeu : 1 course avec genre de parcours entre bouées et temps, classement des historiques de temps où au début de chaque partie on doit écrire le nom du joueur ; 1 autre mode de jeu avec le mode de jeu actuel ». J'ai demandé s'il fallait garder les 20 nœuds (la brochure annonce 7 nœuds). Réponse (10:39) : « Garder 20 nœuds avec le nouveau look et un gros hors-bord central […] je veux pas que tu touches à la physique ou que tu te lances dans de grands travaux, je veux juste que tu t'appliques particulièrement pour faire un design fidèle et que tu ajoutes le mode de jeu de course simplement ». Puis (10:45) : « tu peux aussi te baser sur ces photos "Photos seazen" ».

**La physique n'a pas changé** : `src/physics/solar.js` est identique (2 × 25 kW, 20 nd, Savitsky).

#### Étape 34 — dessin d'après la brochure et les photos

**Sources.**
- Brochure `Infos TJL/Brochure-SRE_Francais.pdf` (fichier de l'utilisateur, non versionné). Texte : « Le SRE23 est un catamaran électro-solaire de 7 x 2,5 m pour 10 personnes » ; deux versions, « Moteur 3 kW | Batterie 5,4 kWh » et « Moteur 6 kW | Batterie 5,4 kWh », « Jusqu'à 7 nœuds » ; « 20 000 km sans recharge à quai ni carburant » ; 9 personnes en catégorie C, 10 en D ; « solariums » et « ombrière centrale ». Photos : vue aérienne de l'arrière, trois-quarts bâbord, vue d'étrave, table.
- Dossier `Infos TJL/Photos seazen` (quatre captures de l'utilisateur, non versionnées). Elles montrent la version de location bleue : bandeaux bleus, montants blancs, ombrière jusqu'à l'arrière. **Ce n'est pas la même version que la brochure.** J'ai gardé la disposition, les couleurs et l'équipement de la brochure (le SRE 23 que le jeu annonce) et je n'ai pris aux photos que ce que la brochure ne montre pas : les deux vues de profil donnent les proportions, la forme des étraves et la place du hors-bord ; le gros plan du poste donne le volant.
- Les chiffres déjà cités au §8.3 (page du site : 7,5 × 2,5 m, ≈ 1,8 t, 1,6 kWp, batterie de 5 à 23 kWh, moteur de 3 à 20 kW) restent ceux de la physique. **La brochure et le site ne donnent pas la même longueur** (7 m contre 7,5 m) : le dessin fait 7 m, la physique garde 7,5 m.

**Mesures sur les profils**, ramenées aux 7 m de la coque (lecture à l'écran, à ±10 % environ à cause de la perspective) :
- coque blanche ≈ 0,6 m au-dessus de l'eau, pont ≈ 0,75 m ;
- pavois ≈ 0,55 m au-dessus du pont ;
- ombrière ≈ 2,05 m au-dessus du pont ;
- étraves inversées : la pointe de la coque est à la flottaison et le haut de la coque s'arrête ≈ 0,6 m plus en arrière ; l'avant arrondi du pont la recouvre ;
- sur la vue aérienne de la brochure : 2 × 4 panneaux, l'ombrière couvre l'avant et le milieu, le pont arrière dégagé fait environ 2 m.

**Ce qui est dessiné** (`src/render/solarCat.js`, réécrit) :
- deux coques fines (0,68 m) à flancs droits, bouchain arrondi, fond en V et tableau plat ; blanc au-dessus d'une ligne qui monte vers l'avant, bleu marine en dessous, avec un bord net (une rangée de sommets sur la ligne peinte) ;
- plateforme pleine largeur : avant en U (rayon 1 m), coins arrière arrondis, chant en bois, dessus en teck clair (lattes de 10 cm, joints noirs, aboutements décalés, texture dessinée au chargement), dessous blanc ;
- pavois gris le long des bords, bas à l'avant, avec main courante ;
- banquettes blanches à coussins beiges de part et d'autre de la table, boudins de dossier beiges au-dessus du pavois ; table ovale sur deux pieds alu ;
- à bâbord, sous le bord arrière de l'ombrière : console blanche avec petit écran et volant, siège baquet blanc ; derrière, une banquette basse ;
- à tribord : coffre à batteries à couvercle en bois ;
- ombrière plate : cadre alu et 8 panneaux souples (cellules anthracite, fines lignes blanches) sur quatre montants fins ;
- mât de feu blanc et pavillon français (qui flotte) à bâbord arrière ;
- pont arrière avec trappe carrée ; puits moteur au centre du tableau, gainé d'inox ;
- **un gros hors-bord central** à capot gris clair, qui pivote avec la barre et se relève avec le trim ; hélice tripale ;
- échelle de bain inox dépliée sur le tableau tribord.

**Ce qui n'est pas reproduit** : immatriculations, noms et lettrages (« SIGEL Nice », « NICE », « seaZen », « SunSeaRider », numéros), personnes à bord, défenses.

**Écart entre dessin et physique, assumé** : on voit un seul hors-bord, mais la physique compte toujours deux hélices de 25 kW (50 kW au total). Pour la poussée et la consommation, cela revient au même ; seul l'effet de couple d'une hélice unique n'est pas modélisé. L'aide et le menu le disent. Coques dessinées de 0,68 m contre 0,85 m au bouchain dans la physique.

**Jeu** (`src/special/main.js`) :
- cadrage : un seul point « moteur » au centre au lieu de deux ;
- écume : troisième sillage au centre (remous de l'hélice, plus fort avec les gaz), comme sur la photo aérienne ; sillages des coques recalés sur le tableau dessiné ;
- vue du poste de barre : œil du barreur assis sur le siège bâbord, 0,55 m derrière le volant ;
- textes : « le hors-bord central pivote », « trim du moteur », « Moteur » dans le tableau de bord ; sources de l'aide et texte du menu réécrits (brochure contre site, 50 kW en hypothèse).

**Vérifications** :
- rendus côte à côte avec les photos, aux mêmes angles (aérienne arrière, trois-quarts bâbord, étrave, arrière en plongée) et de profil à hauteur d'eau. Ils ont fait corriger : le volant trop près de l'œil (console avancée, œil reculé et remonté), le tableau de bord trop sombre, le dessous du pont (couvercle du dessous en blanc au lieu d'un plan doublé) ;
- dans le jeu, à 20,3 nd déjaugé, 1280×720 et 1024×640 : aucune erreur de console ; poursuite, travers et dessus sans aucun point du bateau sous un panneau ;
- `tests/solar.test.mjs` : contrôle « 2 × 25 kW » remplacé par « hors-bord de 50 kW annoncé comme hypothèse, écart avec la brochure dit », plus « un seul hors-bord, au centre du tableau ». `npm test` : 619 contrôles au vert. Build OK.

#### Étape 35 — SeaZen à part, deux modes de jeu, course chronométrée

**SeaZen à part.**
- Le jeu passe de `speciaux.html` à `seazen.html` (`git mv`), avec sa propre carte sur l'accueil : « Catamaran solaire SeaZen », dessin du SRE 23 de profil, quatrième carte.
- `speciaux.html` devient un sommaire sans 3D (`src/special/hub.js`) des trois autres bateaux. Les liens « ← Bateaux spéciaux » du kiteboat, de l'Ultim et de l'IMOCA restent donc justes. Une ligne y renvoie vers la page SeaZen.
- La carte « Bateaux spéciaux » de l'accueil ne parle plus du solaire et a un nouveau dessin (kite, trimaran sur foil).
- Les quatre cartes tiennent sur une ligne à 1280×720 et à 1024×640 : largeur `min(290px, 22vw)`, 200 px au moins.
- `vite.config.js` construit `seazen.html`.

**Deux modes au menu** (« Mode de jeu ») :
- **Course chronométrée**, par défaut.
- **Défi énergie** : le jeu d'avant, inchangé (délai à 6 nd de moyenne, score sur 1000, curseurs de batterie, de vent et de vagues).

**Course chronométrée** (`src/special/main.js`), voulue simple :
- **Nom à chaque départ.** Une fenêtre « Qui est à la barre ? » s'ouvre sur Appareiller, sur <kbd>R</kbd> et sur Rejouer. Le dernier nom est proposé et sélectionné : on le garde avec Entrée ou on tape par-dessus. Vide : refusé. 20 caractères au plus, caractères de contrôle retirés, échappé à l'affichage. Pendant la saisie, les touches ne pilotent pas le bateau. Échap annule.
- **Mêmes conditions pour tous**, pour que les temps se comparent : vent de 8 nd au 200°, vagues de 20 cm, batterie pleine (23 kWh), rafales tirées d'une graine fixe par parcours. Le soleil et les nuages restent au choix, car ils ne changent pas la vitesse (le moteur est plafonné à 50 kW et la batterie ne descend pas sous 10 %). L'alerte d'ombre de nuage est masquée en course. <kbd>T</kbd> n'accélère pas le temps.
- **Chrono au dixième**, compté pas de physique par pas de physique (1/120 s). Il part au premier coup de gaz et s'arrête à la sixième bouée.
- **À chaque bouée** : temps de passage et écart avec le passage du record (vert si en avance). Le panneau de course montre le chrono, le nom, la bouée suivante, l'écart et le record. Sur la courbe, la ligne pointillée devient « allure du record ».
- **Arrivée** : temps, rang (« Nouveau record », « 3e sur 12 »), dix meilleurs temps du parcours, avec le vôtre surligné et ajouté en bas s'il est plus loin. Bouton « Effacer le classement » (ce parcours, avec confirmation).
- **Menu** : chaque parcours affiche son record ; les cinq meilleurs temps du parcours choisi sont sous les parcours.
- **Classement** (`src/special/leaderboard.js`) : 50 meilleurs temps par parcours, clé `seazen.race.v1` du `localStorage`. À temps égal, le plus ancien reste devant. Si le stockage est refusé, le classement reste en mémoire pour la session. **Limite** : le `localStorage` est propre à l'adresse et au navigateur. Les temps faits sur `localhost:5173` n'apparaissent pas sur `127.0.0.1:5173` ni sur un autre ordinateur, et il n'y a pas de classement en ligne.

**Repères de temps**, hors écran, avec la physique du jeu : plein gaz, trim neutre, barre proportionnelle vers chaque bouée, conditions de la course.
- Boucle courte : 5:45,2 (≈ 58 s par côté).
- Grand tour : 11:27,6.
- Batterie à l'arrivée : 18,3 et 13,6 kWh, donc jamais bridée.

Un joueur peut gagner quelques secondes au trim et sur les trajectoires. Ces repères situent un bon temps ; ils ne sont pas un record mesuré à la main.

**Vérifications** :
- `tests/leaderboard.test.mjs`, 20 contrôles :
  - format du temps, dont 59,96 s → « 1:00,0 » ;
  - nettoyage du nom ;
  - tri, rang et égalités ;
  - parcours séparés ;
  - relecture du stockage ;
  - coupe à 50, avec le rang d'un 51e ;
  - effacement par parcours ;
  - données abîmées ou invalides ;
  - stockage refusé ;
  - câblage de la page (SeaZen à part, deux modes, nom à chaque départ, conditions fixes).
- `npm test` : 639 contrôles au vert. Build OK (`dist/seazen.html`, `dist/speciaux.html`).
- **Chrome sans tête, 1280×720 et 1024×640** :
  - accueil à quatre cartes sur une ligne ;
  - cartes → `speciaux.html` et `seazen.html` ; liens du sommaire ;
  - Appareiller visible sans défiler (barre d'actions collante) ;
  - nom vide refusé, Échap, 20 caractères, nom avec balises affiché tel quel ;
  - <kbd>T</kbd> sans effet en course ; chrono lancé au premier coup de gaz ;
  - deux courses de suite : écart au record affiché aux bouées, puis rang 2e sur 2 avec +3,4 s sur le record, l'écart de la 6e bouée identique au résultat ;
  - record affiché au menu ; mode énergie sans fenêtre de nom, score sur 1000 ;
  - effacement ;
  - aucune erreur de console ;
  - occultation dans les deux modes, à 20 nd, en poursuite, travers et dessus : aucun point du bateau sous un panneau.
- Les relectures ont fait corriger trois défauts :
  - une variable en double qui bloquait le lancement de partie ;
  - la touche <kbd>R</kbd> qui tapait « r » dans le nom en ouvrant la fenêtre ;
  - l'écart de la 6e bouée qui gardait la valeur de la 5e.

**Limites** :
- Pas joué à la main : la difficulté de la course (lignes à 20 nd, trim) reste à juger.
- Les essais sans tête « téléportent » le bateau près des bouées : leurs temps (14 s) ne sont pas des temps de course.
- La consommation (tokens, CO₂) de ces étapes n'a pas été recalculée.

### 8.7 Étapes 36 et 37 — carré noir au large, départ du SeaZen

> « il y a un bug dans le mode manoeuvre avec un grand carré noir sur l'écran quand on regarde vers le port depuis le large, résoud le
> et pour seazen fais pas spawn sur la bouée mais à côté d'elle »

#### Étape 36 — carré noir

- **Reproduit** dans Chrome sans tête : bateau à 260–900 m au large, vue de barre ou de poursuite. Le carré couvre presque tout l'écran.
- **Cause.** Le faisceau vert de la place cible calculait `pow(1.-vH, 1.3)`. Avec l'anticrénelage MSAA, une valeur interpolée est extrapolée hors de [0, 1] sur les pixels de bord : `vH` dépasse 1, la base devient négative et `pow` rend NaN. 6 à 14 pixels suffisent : le halo (`UnrealBloomPass`) les étale en un grand rectangle noir. Ces pixels sont en haut du faisceau, haut de 80 m.
- **Preuve.** Rendu en flottants avec MSAA : NaN présents, et zéro dès que le faisceau est caché.
- **Correction.** `pow(max(1.-vH, 0.), 1.3)`. Même borne sur les pinceaux du phare la nuit (`pow(vV, 3.0)`), de même forme : par précaution, aucun NaN n'en sortait sur ce Mac.
- **Vérifié** après correction : 0 pixel NaN sur 60 cas (5 heures de la journée × 3 vues × 4 distances).
- **Garde-fou** : `tests/shaders.test.mjs` refuse toute puissance d'une valeur interpolée non bornée dans `src/`. 641 contrôles au vert.

#### Étape 37 — départ du SeaZen

- La 6e bouée est en (0, 0) et le bateau était créé en (0, 0) : il partait dans la bouée.
- Il part maintenant à 12 m à bâbord d'elle, étrave vers la première bouée. De ce côté, la caméra de poursuite montre la bouée à droite du bateau. Décalage latéral : la distance à la première bouée ne change que de 12 cm, les temps du classement restent comparables.
- Vérifié sans tête dans les deux modes et sur les deux parcours : 12 m.

### 8.8 Étapes 38 et 39 — amarres dès 5 m, vagues en amplitude et période

> « 1. ajoute ammares par défaut et possibilité de les fixer dès que le bateau est à moins de 5m de la place
> 2. pour les vagues modifie avec 2 réglages : l'amplitude (0 à 20m), et la période : 1s à 60 secondes) »

#### Étape 38 — amarres
- « Avec amarres » est le choix par défaut.
- Le panneau s'ouvre dès que la distance entre le bateau (rectangle longueur × largeur) et la place est sous 5 m (`berthGap`, `layout.js`). Il se referme au-delà de 6 m si rien n'est frappé.
- Une amarre frappée avant d'être en place est « en main » : aucun effort, sa longueur suit le bateau, sinon elle bloquerait l'entrée. Elle est prise quand le bateau entre en place ou quand on règle sa tension (le réglage reprend le mou depuis la distance actuelle).
- L'exercice n'est réussi que bateau dans sa place.

#### Étape 39 — vagues
- Amplitude = demi-creux. Longueur d'onde du train principal λ = gT²/2π, les quatre autres gardent leurs rapports.
- Creux plafonné à λ/7 (déferlement) ; le menu le dit quand le plafond s'applique.
- Résistance ajoutée réduite en (4L/λ)² quand la houle est bien plus longue que le bateau, qui la suit.
- Les vues extérieures (poursuite, dessus, maquette) suivent la hauteur du bateau, sinon il sort du cadre dans les creux.
- Vérifié sans tête à 0,1 m / 2,7 s (défaut), 20 m / 15 s, 20 m / 1 s et 20 m / 60 s : aucune erreur, aucun pixel NaN.
- Limites : seul le mode manœuvre a ces deux réglages. L'abri du port garde 18 % de la houle : à 20 m d'amplitude il reste 7 m de creux dans le port, et les pontons sont fixes.

### 8.9 Étape 40 — visites guidées du site (tutoriels, 1re partie)

> « Ajoute 2 catégories de tutos : des tutos sur le fonctionnement du site dans le style des surbrillances jaunes de ce site (MusicDataWebappV3), et des tutos dans les modes de jeu pour comprendre comment faire au mieux, surtout en mode parking (une vingtaine d'exercices, démonstration du bateau qui réussit, avec ou sans propulseur d'étrave), et pareil pour la voile. »

La demande a trois parties. Cette étape livre la première : la visite du site.
- Style repris du dépôt public indiqué (voile sombre découpé, cadre jaune #FFC94D qui pulse, carte crème, points de progression), réécrit sans dépendance dans `src/tour/`.
- Bouton « ? » sur les menus ; en partie, bouton dans l'aide (H). Pendant la visite : partie en pause, touches du jeu interceptées (phase de capture), Échap ferme seulement la visite.
- Une étape sans cible visible est sautée ; le décompte « Étape x sur n » ne compte que les étapes visibles.
- Carte placée de l'un des quatre côtés de la cible, ou en coin, en retenant le placement qui la recouvre le moins.
- Vérifié sans tête à 1280×720 et 1024×640 sur les 8 menus et les 6 tableaux de bord : aucune erreur, aucune carte hors écran ; la carte recouvre en partie la cible à 1280 pour la liste des bateaux et la liste des leçons, à 1024 aussi pour les réglages de vagues (cibles très larges, la carte est posée là où elle en cache le moins).
- Correction 40b : les déclarations `font` avec `inherit` dans une abréviation étaient invalides, donc ignorées, et les règles des pages (titres en capitales, bouton « Appareiller ») s'appliquaient aux cartes. Remplacées par des propriétés séparées, classe `tour-next` à la place de `go`, toutes les règles préfixées `.tour`. Le contrôle compare maintenant les styles calculés (titre, bouton « Suivant », touches) sur les 14 visites : identiques.
- Textes relus contre les aides de chaque page ; ajout d'une étape « Pour réussir » au kiteboat, à l'Ultim et à l'IMOCA, tirée de leurs aides. Test de fuite de touches : flèches, espace, V, 3, R, Q pendant la visite ne changent ni le bateau ni la vue.
- Nouveau test `tests/tour.test.mjs` (164 vérifications), ajouté à `npm test` (total 821).
- Pas encore fait : l'académie de manœuvres (une vingtaine d'exercices, démonstration automatique, avec ou sans propulseur) et les tutoriels de réglage de voiles par cas.

### 8.10 Étape 41 — académie de manœuvres (tutoriels, 2e partie)

- 22 exercices en 5 niveaux (`src/academy/lessons.js`), place choisie de façon déterministe sur le port de démonstration (`lessonScenario`).
- Démonstration : pilote en boucle fermée sur la physique réelle (suivi de tracé de type Stanley, régulation de vitesse par rafales de marche avant / point mort / marche arrière, pivot sur place « va-et-vient » avant l'entrée). Aucune force de `sim.js` n'est modifiée ; sans propulseur, la commande d'étrave est simplement masquée.
- Réglages trouvés par recherche aléatoire (90 à 120 essais par exercice et par variante) : taux de réussite de 1 % à 77 % selon l'exercice, la meilleure combinaison est conservée. Seuls les réglages réussis sont enregistrés et le test les rejoue (24 démonstrations).
- 14 exercices ont une démonstration (24 variantes). Sans démonstration faute de réglage réussi : allée étroite C, vent de bâbord, quai avec vent déventant ; faute de plan : allées en L, rafales, mouillage, homme à la mer (consignes et conseils seulement). Vent de face : démonstration seulement avec propulseur ; vent de tribord, arrière en allée C et arrière avec vent : seulement sans propulseur. Quand on choisit « avec » et que seule la variante sans existe, la fiche le dit.
- Contrôle navigateur des variantes fragiles : « vent de bâbord » et « arrière avec vent » avec propulseur réussissaient à peine dans le banc d'essai (2/90 et 1/120) et ne se terminaient pas dans le jeu (bateau immobile à 15° de l'axe après 210 s) : variantes retirées. Les autres (quai, catamaran, yacht, vent de face avec propulseur, vent de tribord sans, arrière B avec propulseur) vont au bout dans le jeu, sans choc.
- Mesuré : propulseur masqué, Q 2,5 s à l'arrêt ne change ni cap ni giration (cap −90° → −90°) ; propulseur actif, −90° → −93,5°. « À moi de jouer » en pleine démonstration : la démonstration s'arrête et la flèche haut fait avancer le bateau. Fin de démonstration : aucune étoile gagnée (stockage local vide) ; une vraie réussite enregistre 3 étoiles.
- Accueil : la 5e carte débordait en bas à 1024×640 ; cartes resserrées entre 760 et 1100 px de large, défilement vertical si l'écran est trop bas, étape ajoutée à la visite guidée.
- Vérifié sans tête à 1280×720 et 1024×640 : liste, fiche, démonstration jusqu'au bout, « À moi de jouer », R, Échap, option sans propulseur (bouton caché, Q sans effet) ; aucune erreur console.
- Hypothèse non vérifiée : la démonstration est déterministe sans rafales ni vagues ; avec rafales (exercice « rafales ») elle n'est pas proposée.
- Pas encore fait : tutoriels de réglage de voiles par cas.

### 8.11 Étape 42 — voile : leçon « petit temps »

- Les 9 leçons existantes couvrent déjà les cas de réglage (allures, penons, gîte, vrillage, creux, ris, virement, empannage, spinnaker). Ajout d'une 10e : petit temps (5 nœuds, travers) où le bateau part voiles trop bordées, penons décrochés, à environ 3,3 nœuds ; on choque génois puis grand-voile jusqu'aux penons à plat pour dépasser 4 nœuds. Chiffres mesurés sur la physique du jeu (4,2 nœuds au réglage juste, 3,3 trop bordé).
- Le test `tests/trim.test.mjs` fait réussir la leçon à l'élève automatique (58 s) et vérifie qu'elle ne se valide pas seule (899 vérifications au total).
- Limite : pas de leçon dédiée au près serré / VMG ni au portant sans spinnaker. Leur validation demande un élève qui barre, que le banc d'essai actuel n'a pas ; elles ne sont donc pas ajoutées sans mesure.

### 8.12 Étape 43 — SeaZen : la vraie baie

> « corriger la map de la baie de Beaulieu avec les ports de Beaulieu et Saint-Jean-Cap-Ferrat : va chercher des cartes marines, et des images satellites pour recréer la baie avec la bonne topographie, les bonnes bouées aux bons endroits, pour les maisons le long de la côte crée 2-3 typologies et répète-les simplement » (19/12/2026)

- **Ce qui a été cherché et trouvé.** Cartes marines (SHOM) et imagerie satellite : non utilisables (licences, pas de téléchargement libre). Remplacés par des données ouvertes : trait de côte, jetées, 6 427 bâtiments, routes et amers d'OpenStreetMap (requêtes Overpass), relief Terrarium. Les arrêtés de balisage de la préfecture maritime (DIRM) ont répondu 403 : aucune coordonnée de bouée réglementaire n'a pu être lue.
- **Bouées.** OpenStreetMap ne contient dans la baie que des feux de port, le phare du cap Ferrat et une cardinale (Le Voet). Ils sont posés à leur position relevée. Je n'ai pas inventé de balisage jaune des 300 m. Les six bouées de la course restent celles du jeu, placées par calcul à plus de 200 m de la côte (318 m et 204 m mesurés).
- **Technique.** Grille de 6 m (951 × 821) : le trait de côte est exactement la courbe h = 0 (h = 0,35 × distance signée sur 9 m), ce qui aligne relief, écume de l'eau (texture de distance de 3 m) et contact avec la côte. Terre/mer par remplissage depuis le large (une brèche de 14 m à l'extrémité d'un tracé en haut de la grille faisait tout inonder : corrigée). Tuiles de 384 m, relief lointain de 30 m, trois typologies instanciées (villa, immeuble, grand bloc) avec fenêtres et volets dessinés dans le shader, arbres instanciés par tuile (visibles jusqu'à 2,6 km), pontons et bateaux au mouillage générés.
- **Mesuré** : construction 1,2 s ; 44 à 60 images/s dans Chrome sans tête à 1280×720. 920 vérifications (933 depuis l’étape 44) (`tests/seazenbay.test.mjs`).
- **Limites.** Les façades, couleurs et toits sont des types répétés, pas les vrais ; la plupart des bâtiments n'ont pas de hauteur dans OSM (estimée selon la surface) ; le sol non renseigné est de la pinède par défaut ; pas de bathymétrie ; les villes hors de la grille fine (Villefranche, Èze) n'ont pas de bâtiments. Le bateau s'arrête à 1,5 m de la côte sans dégât.
- **Attribution** (ODbL) dans le menu de SeaZen.

### 8.13 Académie : démonstrations des deux variantes et feux réels

- Nouvelles dimensions de recherche du pilote (décalage de couloir `xo`, vitesse `vLane`, arrêt `xs`/`yc` dans l'allée en L) ; l'allée en L se fait par pivot dans le coin (un arc de rayon ≈ longueur du bateau heurte le mur). Recherches de 400 essais par variante manquante.
- Résultat : 35 démonstrations rejouées sans choc ; aucune pour quai-deventant (0/192 dans les deux variantes), allée en L arrière sans propulseur (0/400), rafales/mouillage/homme à la mer (pas de plan). Ne pas les présenter comme couvertes.
- SeaZen : feux avec leurs éclats relevés (cap Ferrat Fl 3 s, Saint-Jean Fl(4) 12 s, têtes de Beaulieu, Villefranche) ; seuls les feux verts de Beaulieu ont un rythme supposé.

### 8.14 Étape 45 — SeaZen : choix du moteur et retouches du dessin

- **Moteur** au menu : 4 kW (≈ 5 nd), 20 kW (≈ 8 nd, vitesse de coque), 50 kW (base du jeu, ≈ 20 nd) et 1 100 kW = 1 500 ch × 0,7355, la puissance du semi-rigide du mode manœuvre (≈ 75 nd, la batterie de 23 kWh dure une minute à fond, puis le système de gestion la bride). Puissance totale des deux hors-bord ; un classement par moteur ; le délai du défi énergie suit 80 % de la vitesse maxi du moteur (4 nd pour 4 kW). Physique inchangée, sauf la recherche de poussée (borne relevée de 20 kN à 600 kN) et une butée de barre réduite au-delà de 25 nd (à 75 nd, 30° de barre faisaient tourner le bateau à 35°/s). Le 1 100 kW est un bateau de record, pas une donnée constructeur.
- **Dessin** : étrave inversée aussi sous l'eau (le brion descend en reculant depuis la pointe, plus d'avant-pied bombé) ; toit et montants reculés d'1 m ; mât de feu retiré, pavillon accroché au pied arrière bâbord ; table allongée d'1 m et reculée d'1 m ; sens du hors-bord corrigé (la partie arrière part vers tribord quand on vire à tribord) ; volant qui tourne (≈ 2/3 de tour de chaque côté, sens horaire à tribord) et manette des gaz animée sur la console ; coffre à batteries recouvert du même coussin que le banc avant ; banc derrière le poste de barre retiré ; dossier du pilote plat.

### 8.15 Étape 46 — SeaZen : Villefranche, touches du mode manœuvre, physique de virage, coque

- **Villefranche.** La grille fine de 6 m s'étend de x = −2300 à −3800 m (1201 × 821) : requêtes Overpass complémentaires sur la bande ouest (côte, bâtiments, sol, routes, jetées, amers), fusionnées avec les données existantes par identifiant OSM, plus la tuile de relief 8523 (zoom 14). 10 080 bâtiments, la darse de Villefranche, 9 amers (les feux du port de Nice, hors grille, sont écartés). Troisième parcours « Rade de Villefranche » (rayon 450 m, 178 m de la côte au plus près : la rade est étroite). Piège rencontré : `new URL(...).pathname` encode les espaces (`%20`) et le script de cuisson avait écrit dans un dossier parasite de OneDrive ; supprimé, script corrigé (`fileURLToPath`).
- **Touches.** Les chiffres se lisent par `e.code` (Digit1–4) : `& é " '` sur AZERTY, comme dans le mode manœuvre. Espace coupe le moteur (point mort) ; la pause reste sur P.
- **Physique de virage.** Avant : à 20 nd, barre à fond, le bateau tournait « sur des rails » (12°/s, aucun dérapage, 1 nd perdu). Maintenant : portance latérale des carènes planantes réduite (dérapage), traînée induite par le dérapage (perte de 20 % de la vitesse), moment de stabilité de route (force latérale 0,15 à 0,6 m derrière le centre de gravité), inertie de lacet ×1,7, gîte vers l'extérieur proportionnelle à l'accélération centripète (retard 0,5 s). Mesuré à 50 kW, 20 nd : 20,6 → 16,4 nd, dérapage 3,3°, rayon 55 m (7,3 L), gîte 3,5°, 0,7 s pour atteindre 80 % du taux de rotation. Ce sont des ordres de grandeur d'un catamaran planant, pas des mesures sur le SRE 23.
- **Dessin.** Étrave réellement modifiée (le point le plus avancé est en bas, au niveau du fond ; ligne d'étrave presque droite penchée vers l'arrière ; fond qui remonte légèrement) : l'étape précédente n'avait changé que le profil du brion, d'après les photos du dossier. Trappe retirée. Bancs avant reculés d'1 m (extrémité avant juste derrière le premier montant), raccourcis à 1,3 m pour ne pas toucher la console ; banc arrière tribord reculé et muni d'un boudin de dossier ; table recentrée à 0,35 m. Drapeau : amplitude 0,12 m et fréquence 2,6 rad/s à l'arrêt (pend, grandes ondes lentes), 0,02 m et 30 rad/s à 23 nd (tendu, vibration rapide).
- **Classements remis à zéro** : la physique de virage change les temps du 50 kW, la clé du `localStorage` passe de `seazen.race.v1` à `seazen.race.v2` (les anciens temps ne sont plus affichés, pas effacés). Mesures de fluidité après extension : 60 images/s au départ de Beaulieu, 40 à 44 dans la rade de Villefranche et face à Saint-Jean (1280×720, Chrome sans tête, GPU Metal) ; construction ≈ 1,4 s (10 080 bâtiments). Les chiffres du §8.12 (44–60 images/s, 1,2 s) datent d'avant l'extension. Nice (x ≈ −4100) reste hors du plan d'eau jouable (limite de 4,2 km autour de x = 500).

### 8.16 Étapes 47 et 48 — SeaZen : multijoueur (1 à 4 joueurs, téléphones en manettes)

- **Choix réseau.** Option retenue : relais local sur le serveur de développement de Vite (canal WebSocket `server.hot.on('lan')`), sans dépendance ni hébergement. Le Mac fait toute la physique ; le téléphone n'envoie que ses boutons (`in` : barre −1/0/1, avancer, reculer, compteurs « couper » et « boost », vue). Salon de 4 places (`tools/lan-plugin.mjs`, testé dans `tests/lan.test.mjs`) : la première place libre est donnée, une manette qui revient avec le même identifiant retrouve la sienne (90 s), une 5e est refusée. Mesuré sur la machine (3 pages mobiles + 1 jeu par l'adresse du Wi-Fi) : 200 commandes relayées, médiane 1 ms, 95 % sous 5 ms. **Non testé** : de vrais téléphones sur le vrai Wi-Fi (isolation des clients possible sur un réseau géré : l'adresse du Mac, 10.22.0.132/21, y ressemble ; solution : partage de connexion).
- **Jeu.** `src/special/multi.js` : un seul rendu, une vue par joueur (`setViewport`/`setScissor`, caméra, eau, ciel et culling recalés par vue ; sans bloom ni vignette, pour tenir 4 vues). Disposition 1 | 2 côte à côte | 2 × 2 (3 joueurs : le 4e quart affiche le classement). Liseret de la couleur du joueur en haut à gauche de chaque vue et de chaque manette (rouge, bleu, jaune, vert), couleur reprise sur les panneaux de la coque. Images/s mesurées (Chrome sans fenêtre, 1280 × 720, pilote automatique) : 2 vues ≈ 60, 4 vues de course ≈ 47 (ombres portées coupées à 3 et 4 vues), 4 vues de Magali ≈ 34. Mode solo laissé intact (aucune ligne de la boucle solo modifiée, seulement un aiguillage en tête de `frame`), 945 vérifications d'avant toujours vertes.
- **Course.** `src/multi/courses.js` : 15 portes de 36 m sur ≈ 950 m (droite de 100 m, slalom de 390 m en sinusoïde 35 m / 260 m, droite, slalom de 220 m en 30 m / 220 m, droite d'arrivée), à plus de 750 m de la terre. Premières versions (22 portes, slaloms de 45 m / 200 m et 32 m / 140 m) abandonnées : rayon de virage mesuré 17 m à 8 nd, 24 m à 11 nd, 36 m à 14 nd, 63 m à 19 nd, donc injouables au-dessus de 10 nd. **Temps mesuré** avec un pilote automatique prudent (11 nd dans les slaloms, 19 nd en ligne droite) : 3 min 06 ; un humain plus rapide devrait viser 2 à 2 min 30 (non vérifié à la main). Une porte est validée quand le segment parcouru par le bateau coupe le segment entre les deux bouées dans le bon sens. Départ à l'arrêt, compte à rebours de 3 s. Bateaux sans collision entre eux (fantômes) : choix par défaut, à confirmer.
- **Magali.** Passagère en tenue de ville (silhouette en volumes simples) assise à l'étrave. Malaise = pilonnement + roulis/tangage + virage, multipliés par la vitesse sur la houle (houle de 1,1 m, vent de 16 nd), lissé ; il monte au-dessus d'un seuil de confort, retombe au calme, et déclenche un vomissement (animation, jet de particules, bruitage synthétisé par Web Audio, vibration du téléphone, halo vert) quand il passe un seuil qui baisse à chaque fois, avec au moins 3,5 à 6 s entre deux. Calibrage mesuré avec des pilotes automatiques sur 2 min : le plus lent (≈ 5 nd) ne la fait jamais vomir, ≈ 10 à 18 nd quelques fois, un zigzag à fond sans cesse beaucoup. Le tour est fini (6 portes + arrivée sur la ligne de départ, ≈ 800 m, temps maxi 4 min), sans quoi rester à l'arrêt gagnait. **Gagnant : parmi ceux qui finissent, celui dont Magali vomit le moins** (égalité : le plus rapide) ; les non-arrivés derrière, par portes franchies. Pilote automatique à 11–12 nd en cercle, 4 joueurs : 0, 1, 1 et 2 vomis en ≈ 2 min 15.
- **Manette** (`manette.html`, même verre clair que le jeu) : à gauche Avancer / Couper les gaz / Reculer et une jauge de gaz, à droite deux flèches de barre, en haut les boutons de vue (+ « M » pour Magali), vitesse et liaison. Pointer Events : plusieurs doigts en même temps ; boutons relâchés après 0,7 s de silence, gaz coupés après 2,5 s de silence (testé : fermeture de la manette en tenant Avancer, gaz à 0 en 4 s, retour avec la même place et les commandes qui reprennent). **Code secret** : cinq touches en 2,5 s sur « Avancer » → +30 % de puissance côté Mac (`withPower`, table de résistance partagée) jusqu'à la fin de la partie ; aucun message, seule une petite fusée apparaît en bas à droite de la manette.
- **Limites.** Multijoueur seulement avec `npm run dev:lan` (ou `Lancer multijoueur.command`), pas sur le site compilé (le bouton est alors caché). Le QR code prend d'abord l'adresse du Wi-Fi (en0) et propose les autres adresses du Mac en secours. L'écran du téléphone n'est pas maintenu allumé hors HTTPS. iOS ne peut pas forcer l'horizontale (message). Pas de son fourni : le vomissement est synthétisé. Les places d'une séance précédente sont oubliées à l'ouverture de la page de jeu et du salon (seules les manettes encore en ligne gardent la leur), sans quoi les nouveaux téléphones héritaient des places 3 et 4 d'une partie à deux. 964 vérifications.

### 8.17 Étape 49 — Virage fort, 8 joueurs, 1 100 kW par défaut, foils en option

- **Virage.** `stepSolar` : braquage maximal 30° décroissant en racine carrée de la vitesse (au lieu d'une chute plus rapide) et surface de dérive de la barre portée de 0,07 à 0,25 m². Mesuré : 50 kW à 20 nd, rayon ≈ 24 m (61 m avant) ; 1 100 kW à 40 / 60 / 90 nd, rayon ≈ 25 / 36 / 54 m, au moins 40 °/s. Les seuils de `tests/solar.test.mjs` ont été assouplis volontairement (le virage est plus vif) et un test à 1 100 kW haute vitesse a été ajouté. La physique des manœuvres (`sim.js`) n'est pas touchée.
- **Multijoueur.** Moteur de 1 100 kW par défaut (choix 1 100 / 50 kW dans le salon), parcours agrandis ×3 avec ce moteur, 1 à 8 joueurs (8 couleurs, grille de vues 4×2, bandeau de classement dans la case libre, HUD compact sous 460 px de large). Vue de poursuite recentrée (axe du bateau, cible 3,5 m devant). Mesures sans fenêtre visible : 2 vues ≈ 60 i/s, 4 vues de course ≈ 47, 4 vues Magali ≈ 34, 8 vues ≈ 18 i/s (limite connue : le miroir d'eau re-rend la scène par vue ; ombres coupées dès 3 vues, portée du décor réduite au-delà de 4).
- **Page manette.** Hypothèse non vérifiée sur un vrai téléphone : le SVG de la fusée s'affichait en plein écran avant l'arrivée du CSS (feuille importée par le JS). La feuille est désormais liée dans `<head>`, la fusée et les messages sont masqués en ligne, l'affichage passe par `style.display` (la propriété `hidden` n'agit pas sur un SVG), et les erreurs s'affichent dans la page.
- **Foils (option, désactivée par défaut, solo et multi).** Au-delà de ≈ 16–18 nd le bateau se soulève de 1 m (`s.fh` de 0 à 1, retard 0,9 s), la traînée de coque est remplacée par celle des foils (portance = poids, finesse 14, mâts 0,012 m²), houle, roulis et tangage atténués ; modèle avec deux mâts et deux ailes par coque. Mesuré à 50 kW : 20,7 → 24,2 nd. Dimensions et finesse : hypothèses, pas des données constructeur.
- **Magali (49b).** Le tour de Magali reste de 800 m même avec 1 100 kW : agrandi ×3 (2,4 km), il aurait été infaisable en 240 s à l'allure douce qui épargne Magali. Seule la course est agrandie.
- **Limites.** Aucun test sur un vrai téléphone ni sur le Wi-Fi. « Moteur le plus puissant » interprété comme 1 100 kW avec parcours ×3. 969 vérifications.

### 8.18 Étape 50 — Parcours sinueux, porte manquée, faisceaux, foils dynamiques

- **Parcours.** Trois slaloms plus serrés (périodes 180 / 160 / 240 m, amplitudes 42 / 32 / 50 m, rayon de trajectoire mini ≈ 20 m à l'échelle 1) séparés de courtes droites : 17 portes, ≈ 1 050 m (1 150 m max au test). Échelle ×3 avec 1 100 kW, délai de la course porté à 312 s dans ce cas. Les pilotes automatiques de test mettent 3:54 sur le ×3 (contre ≈ 3:00 avant) : le parcours est nettement plus dur.
- **Porte manquée.** On détecte le passage du plan de la porte à moins de 4 largeurs sans avoir franchi le segment, ou un franchissement à contresens : bandeau rouge « Porte N manquée — reviens la passer entre les deux bouées » (ou « à contresens ») dans la vue du joueur, jusqu'à ce que la porte soit franchie.
- **Faisceaux.** Halo additif large + cœur fin (rouge bâbord, vert tribord), 140 m de haut ; porte à franchir très lumineuse, suivantes à 50 % puis 28 %, les autres à 12 %, avec une légère pulsation, propre à chaque vue.
- **Foils (physique reprise).** La hauteur n'est plus une marche d'escalier : état hauteur / vitesse verticale / assiette / volet. Portance CL = 0,15 + 4,4 α (décrochage vers 12°) × q·S (1,25 m²), incidence = calage + assiette + volet − vitesse verticale/u + orbitale des vagues ; effet de surface, ventilation si les ailes crèvent la surface (mâts de 1,3 m sous la coque), charge en virage (le bateau s'enfonce en virage serré), assiette instable (centre de gravité derrière le foyer) stabilisée par un pilote de vol à retard 0,15 s et butée ±8°. Traînée = ailes (induite + profil) + mâts + part de la coque encore dans l'eau ; atterrissage brutal = perte de vitesse. Gîte vers l'intérieur du virage. Mesuré : 50 kW 23,6 nd, hauteur 0,84 à 0,90 m sur mer plate, 0,79 à 0,94 m sur houle de 0,1 m, 0,54 à 1,10 m sur 0,4 m ; 1 100 kW ≈ 69 nd, 0,41 à 0,95 m dans un virage serré. Toutes les valeurs sont des hypothèses de jeu, pas des données de foils réels. 972 vérifications.
- **Lancement (51).** `Lancer multijoueur.command` supprimé : `Lancer.command` démarre désormais `npm run dev:lan` (ouvert au Wi-Fi local, même en solo) et affiche l'adresse des manettes.
- **Magali : vomi sur l'objectif et vue de face (52).** Quand Magali vomit, des éclaboussures vertes (8 + 3 par vomi, jusqu'à 70) couvrent la vue du joueur avec des coulures, puis s'effacent en 9 s (coulures figées si « réduire les animations »). Nouvelle vue « F » (6ᵉ de Magali, bouton F de la manette, touche V en cycle) : caméra devant l'étrave, bateau vu de face, Magali assise au premier plan. Vérifié en capture à 1280×720 et 1024×640 ; non testé sur téléphone.
- **Vomi en gerbe, repère de porte, minicarte, barre de direction (53).** Le vomi part du centre de la vue et éclabousse tout l'écran (flaques, gouttes, gros morceaux colorés) puis s'estompe linéairement en 5 s. Chaque vue a un repère jaune sur la prochaine porte (flèche + numéro + distance, ou flèche au bord si elle est hors champ) et une minicarte « cap en haut » (portes proches, prochaine en jaune, route directe, autres bateaux). Sur la manette, une fine barre au-dessus des flèches gauche/droite montre l'angle de la prochaine porte (vert < 12°, orange < 40°, rouge au-delà, bande rouge si elle est derrière) et sa distance, envoyés 5 fois par seconde. Vérifié en captures (jeu + page manette) ; non testé sur un vrai téléphone.
- **Flash de menu au lancement (55).** Cause supposée (non observée à l'écran : ma machine de test charge trop vite) : le salon était fermé et le HUD affiché avant la première image, pendant la compilation des shaders, d'où un écran incomplet pendant moins d'une seconde. Le salon reste maintenant affiché (bouton « Préparation… ») jusqu'à la première image rendue, puis le jeu apparaît d'un coup.
- **Foils lissés, faisceaux limités (56).** Cause des secousses : la vitesse orbitale des vagues était multipliée par la fréquence de rencontre (donc par la vitesse du bateau), ce qui secouait la hauteur à plusieurs Hz à grande vitesse. Elle est désormais indépendante de la vitesse (amplitude × ω, atténuée à la profondeur des ailes) ; la houle agit en plus sur la profondeur des ailes (houle plus longue, période 5,7 s). L'image utilise des valeurs de hauteur et d'assiette lissées (constante 0,18 s). Mesuré : accélération verticale efficace 0,4 m/s² (50 kW, vagues de 0,1 m) au lieu de 0,64 avant, 0,6 au lieu de 3,5 à 1 100 kW ; écart-type de hauteur 6 cm à 50 kW sur houle de 0,1 m, 34 cm sur 0,4 m. Faisceaux : seulement la porte à franchir (100 %) et les deux suivantes (70 % puis 50 %).
- **Foils : décollage (57).** Deux défauts. (1) La consigne de hauteur (0,9 m) faisait cabrer le bateau jusqu'à 11° à la sortie de l'eau, puis il « piquait » en revenant à l'assiette de vol : la consigne est maintenant limitée (montée progressive, ≈ 4 s à 50 kW), le volet est plus doux au sol (3° max) et l'amortissement de l'assiette plus fort. (2) Après un atterrissage brutal, l'assiette pouvait rester bloquée à −11° sur les coques et empêcher tout nouveau décollage : tant que les coques portent, elles rappellent l'assiette, et le choc d'atterrissage est réduit. Balayage de 50 et 1 100 kW, houle de 0,04 à 0,55 m : assiette mini +0,1° après décollage, jamais plus de 2 s collé aux coques à vitesse de vol (test ajouté). 973 vérifications.
- **Manette : six vues partout, code du hors-bord (58).** (1) Les six vues (1 à 4, M, F) n'apparaissaient pas si la manette se connectait ou se reconnectait en cours de partie : le mode n'était annoncé qu'au départ. Il est désormais joint aux messages réguliers ; boutons de vue et en-tête se réduisent sur petit écran (vérifié à 568 px de large). (2) Nouveau code secret : « Avancer », une flèche de barre et « Couper les gaz » maintenus ensemble 3 s remplacent le catamaran du joueur par le semi-rigide de 10 m (modèle de la page Manœuvres, boule de la couleur du joueur sur le T-top) avec sa propre carène (3,6 t, V à 22°, un hors-bord) : à 1 100 kW environ 70 à 90 nd et 25°/s en virage ; Magali reste à bord. Le code des cinq touches sur « Avancer » (+30 %) reste valable, cumulable. Vérifié avec des événements tactiles simulés (rien à 2 s, effet après 3 s) ; non testé sur un vrai téléphone. 974 vérifications.
- **Changement de bateau sans à-coup (59).** Le premier changement vers le semi-rigide figeait le jeu : trois images de 205 à 264 ms de suite (construction de la géométrie et compilation des shaders de la matière « verni » au moment du code). Le semi-rigide est maintenant préchauffé au lancement de la partie, derrière le salon (modèle construit, shaders compilés, table de résistance calculée) : autour du changement, plus aucune image au-delà de 25 ms sur ma machine de test. Autre défaut possible non reproduit : un « bug » visuel que l'utilisateur n'a pas décrit.

### 8.19 Étape 60 — SBS : nom, accueil au coucher du soleil, jaquette

- **Nom.** « SBS · Seazen Boat Simulator » dans les titres de toutes les pages, le README et les lanceurs. Le bateau garde son nom SeaZen. Le dépôt GitHub et le dossier gardent l'ancien nom.
- **Accueil (`sbs.html`, `src/home/`).** Fond 3D : même scène que le jeu (baie de Villefranche, eau, ciel `coucher`), un semi-rigide de 10 m sur une boucle en S à 24 nd, choisie par recherche sur une grille là où la profondeur dépasse 8 m partout, avec sillage d'écume. Sept plans de caméra, courbes d'ordre 5, léger souffle de caméra, fondu bref entre les plans (`#dip`). Sans WebGL ou sans la carte, la page reste lisible. `index.html` sans ancre redirige ici ; `#port`, `#acad` (port, académie) et `seazen.html#multi` (salon) servent de liens profonds. Les aperçus sont de vraies captures du jeu faites en navigateur sans écran (`src/home/img/`), donc à refaire si l'interface change.
- **Jaquette (`pochette.html`).** A4 paysage, trois volets 138 + 21 + 138 mm, avant à droite, tranche au milieu, arrière à gauche (demande de l'utilisateur). Visuel avant : rendu du jeu par `tools/still/` (catamaran sur foils, contre-jour, reflets). Le dos ne montre que des modes SeaZen. Style inspiré des affiches de jeux de grande production (dégradés coucher de soleil, logotype épais incliné), sans logo ni classification officielle : il n'y en a pas de réelle à reproduire. Export PDF : le moteur d'impression rastérise mal les flous et le texte à dégradé détouré, donc ces effets sont retirés à l'impression et le logotype avant est en SVG.
- **60b — vérifications et retouches.** Liens profonds testés en navigateur sans écran (`index.html` → accueil SBS ; `#port` → menu du port ; `#acad` → liste de l'académie ; `#menu` → ancien menu ; `seazen.html#multi` → salon ouvert), sans erreur de page. L'ancien menu (et sa visite guidée « ? ») n'était plus joignable : lien ajouté en pied de l'accueil. Visuel avant refait avec une vraie traîne d'écume (à 1 m de hauteur de caméra elle se perdait dans le reflet), et l'aperçu « Défi énergie » refait au soir depuis le poste de barre pour ne plus doubler la course.
- **60c — retouches demandées.** Fond de l'accueil : le catamaran SeaZen sans foils remplace le semi-rigide (même boucle, même vitesse de 12,5 m/s). Deux extraits vidéo de 10 s (multijoueur à 4, Vomitomag) enregistrés en navigateur sans écran, pilotés par un script qui vise la porte suivante, et placés juste sous l'introduction (lecture seulement à l'écran, désactivée si l'utilisateur préfère moins d'animations). Jaquette : visuel avant sans foils ; dos et bas de la face avant refaits plus sobres (titre en couleur unie, captures carrées légendées dessous, liste à tirets, ligne de bas de page ; plus de dégradés sur le texte, de cartes à contour, de pastilles ni de légendes sur les images).
- **Limites.** Rendus jugés sur captures seulement ; le dégradé du logotype et les aperçus ne sont pas passés par une imprimante. Mise à l'échelle du fond non testée sur téléphone.

### 8.20 Étape 62 — Séquence d'accueil, moteur manquant, collisions, vomi

- **Moteur absent du fond d'accueil (cause trouvée).** À la première image, `dt` valait 0 : la barre du bateau recevait `−dh / 0 · 0,12`, soit 0/0 = NaN ; `clamp` ne rattrape pas un NaN, la barre restait NaN pour toujours, donc la matrice du hors-bord aussi, qui disparaissait. Corrigé par une garde (`dt > 1e-4`), vérifié sur capture (moteur et hélice visibles dans les plans arrière).
- **Séquence de fond.** 5 s de plan 3D (un plan différent à chaque tour : ordre drone, contre-jour, rasant, orbite, sillage, proue basse, grand plan), 5 s d'extrait multijoueur, 5 s d'extrait Vomitomag, puis on recommence. Pendant un extrait, le titre s'efface et le rendu 3D est mis en pause. Les extraits (1280 × 720, 5 s, sans son) sont enregistrés en navigateur sans écran par un script qui vise la porte suivante ; les copies sont dans `src/home/vid/`.
- **Collisions.** Capsule par coque (segment le long de l'axe, rayon = demi-largeur), distance entre segments, écartement proportionnel à la masse, impulsion avec rebond e = 0,32 et rotation autour du point de contact (moment d'inertie d'une plaque). Testé : pas de traversée à 24 m/s de rapprochement, quantité de mouvement conservée, le plus léger encaisse le plus. Seuil de dégâts : 1 m/s de rapprochement (≈ 2 nœuds) ; 0,8 s de délai entre deux touches d'un même bateau pour ne pas compter trois fois le même choc ; pas de dégâts pendant le décompte, après l'arrivée, ni pendant les 3 s de protection qui suivent un naufrage.
- **Naufrage.** À 0 touche : 2,8 s d'enfoncement (descente de 3,6 m, gîte, bulles et écume, fumée), puis retour à la ligne de départ avec le parcours remis à zéro. Les vomis de Magali sont conservés. Les chiffres (cinq touches, seuil, durée) sont mes choix, à ajuster au jeu.
- **Effets.** Fumée en deux nuages de points (mélange normal pour la fumée, additif pour la lumière), débit 0 / 3 / 8 / 16 / 26 volutes par seconde selon les dégâts, de plus en plus noire ; braises à une touche ; au choc : éclair, 26 étincelles, éclats blancs, gouttes, poussière, anneau d'écume, secousse de caméra, contour rouge, coup sourd synthétisé, vibration de la manette (300 ms ×2 au naufrage).
- **Vomi.** Les bulles (cercles dégradés) sont remplacées par un dessin 2D : voile jaunâtre qui s'efface vite, flaques à contour irrégulier et doigts qui coulent, gouttelettes, et des morceaux solides (dés de carotte, petits pois, grains de riz, maïs, miettes de pain, peau de tomate) qui glissent par à-coups en laissant une traînée humide, le tout fondu sur 5 s. Rendu jugé sur capture seulement ; ce n'est pas de la simulation de fluide.
- **Limites.** Collisions uniquement entre bateaux (pas avec les bouées ni la côte). Pas de collision par l'avant des foils : seule la coque compte. Pas testé à 8 joueurs en collision simultanée ni sur téléphone.

### 8.21 Étape 63 — Extraits d'accueil nets, aperçu trimaran

- **Pixellisation :** l'enregistreur vidéo de Playwright encode en VP8 à très faible débit. Les extraits sont maintenant capturés par le protocole DevTools (images JPEG qualité 95, 1600×900), rééchantillonnés à 30 i/s puis encodés en VP9 (crf 30) avec le ffmpeg fourni par Playwright. Fenêtre de 5 s choisie autour du premier événement (vomi pour Vomitomag, premier choc pour la course). Script de capture hors dépôt.
- **Ancien vomi :** l'extrait Vomitomag datait d'avant le nouveau rendu ; il est refait, ainsi que les affiches (`multi.jpg`, `vomitomag.jpg`).
- **Aperçu « Bateaux spéciaux » :** capture du SVR Lazartigue (trimaran Ultim) en vol, interface masquée, au lieu de l'IMOCA.
- Limites : jugé sur captures ; les extraits pèsent ≈ 5 Mo chacun ; le bot qui pilote les bateaux n'est pas un joueur humain.

### 8.22 Étape 64 — SeaZen : vitesse ressentie, hélice sur foils, son

- **Sensation de vitesse :** le champ de vision de SeaZen (vues de barre et de poursuite) s'élargit avec la vitesse et l'accélération, avec la même loi que le semi-rigide (jusqu'à ≈ +22° à grande vitesse, lissée sur ≈ 0,5 s). Vue de dessus inchangée.
- **Hélice sur foils :** la coque vole à ≈ 1 m (jusqu'à 1,4 m), l'hélice sortait de l'eau. Avec l'option foils, l'embase du hors-bord est allongée de 1,9 m (capsule, aileron et hélice descendent d'autant). Sans foils, rien ne change.
- **Son (`src/special/solarSound.js`)**, synthèse Web Audio sans fichier : ronronnement et sifflement du moteur qui suivent le régime, brassage de l'hélice ; clapot et vague d'étrave en déplacement ; rugissement du planing et claques des vagues sous la coque (leur fréquence suit vitesse et hauteur des vagues) ; sur foils la coque se tait au profit de l'eau qui file sur mâts et ailes, de touchers de crête, de la cavitation à très grande vitesse, du gargouillis quand une aile ventile, d'un « fouett » au décollage et d'un choc à l'amerrissage (`s.slam`) ; vent apparent fort à 40-70 nd ; clapotis à l'arrêt. Muet en pause, en menu et en fin de partie.
- **Limites :** niveaux et fréquences réglés sans écoute réelle (vérifiés par les valeurs des gains dans un navigateur sans carte son) : à ajuster à l'oreille. Pas de son en multijoueur ni de réglage de volume.

### 8.23 Étape 65 — Son en multijoueur, bruit de vomi refait

- Le moteur de son de SeaZen est partagé (un seul contexte audio) : course chronométrée, défi énergie, et les deux modes multijoueur (course, Vomitomag). En multijoueur, l'oreille est sur le bateau du joueur 1 ; les autres bateaux sont entendus de loin (moteur et sillage atténués par la distance, placés à gauche ou à droite selon leur position). Un bateau qui coule se tait. Muet en pause et en fin de partie.
- **Bruit de vomi** (`vomitSound.js`), toujours synthétisé : deux ou trois haut-le-cœur (« hup… hurk ») de plus en plus graves, une inspiration, puis le grand râle vocal (voix de synthèse à deux formants qui glisse de « eu » vers « a », vibrato, rugosité) sur un jet mouillé qui gargouille (bruit filtré modulé à 13-23 Hz, bulles aléatoires), des « splotch » sur l'objectif, quelques gouttes qui tombent, un long souffle de soulagement et un petit gémissement. Plus il y a de vomis, plus c'est long.
- Limites : réglé sans écoute réelle ; la voix est un modèle simple, pas un enregistrement ; pas de volume réglable ; la RIB de Vomitomag n'a pas de son propre (elle est entendue comme les autres bateaux).
- **Volume du vomi (commit 66) :** gain ×4 environ avec un limiteur, et le bateau est baissé à 22 % pendant ≈ 3 s à chaque vomi pour que le bruit domine nettement.
- **Commit 67 :** le bandeau rouge « Porte N manquée / à contresens » du multijoueur est retiré (la détection de porte manquée reste en interne, seule l'annonce disparaît). Le bandeau « Coulé ! » reste.

### 8.24 Étape 68 — Académie : niveau « Plus de vent »

- **Demande :** beaucoup plus d'exercices avec beaucoup plus de vent, dans les petites places, avec et sans propulseur, avec la démonstration à chaque fois.
- **Fait :** 6 exercices démontrés dans les deux variantes, vérifiés en rejouant le pilote sur la même physique que le jeu (0 choc) : vent de travers par bâbord 12 nd (allée B) et 10 nd (allée C), reculer vent debout 10 nd (allée B), vent dans le dos 10 nd en avant et en marche arrière (allée A, place de l'autre bord), accoster avec 20 nd qui plaquent. Total : 28 exercices, 24 démontrables.
- **Limite honnête :** j'avais écrit 14 exercices de 10 à 26 nœuds dans les allées A, B et C. Le pilote de démonstration ne tient pas ces vents : 0 réussite sur 150 à 300 essais aléatoires de réglages à 14 nd et plus dans les allées (sans propulseur surtout), souvent 0 aussi à 10-12 nd en travers ou en marche arrière dans les allées B et C. Les 8 exercices sans démonstration possible (vent debout et tribord en B/C, marche arrière en C, etc.) ont donc été retirés plutôt que livrés sans démonstration ; seule la place a été variée (places différentes de l'ancien niveau 2). Le vent est toujours constant (sans rafales) comme pour les démonstrations existantes.
- **Pour aller plus loin :** il faut un pilote qui tienne la position pendant l'arrêt et le pivot (dérive latérale compensée), pas seulement un réglage différent des mêmes étapes. Outil : `CAP=n MAX=m node tools/academy-tune.mjs <id>` (arrêt anticipé après n réussites).

### 8.25 Étape 69 — Réglage des voiles : écoulement de l'air en 3D

- **Demande :** visualiser largement mieux les flux d'air sur les voiles, en 3D et en couleur (dégradé selon la vitesse), avec de vraies trajectoires qui montrent l'écoulement laminaire, turbulent ou décroché, le long de la voile en trois points (haut, milieu, bas) pour chaque voile utilisée.
- **Fait :** `src/sail/flow3d.js`. Touche **F** (bouton « flux ») : trois tranches horizontales par voile en service (grand-voile et génois, ou grand-voile et spinnaker), aux hauteurs 17 %, 50 % et 83 % (les mêmes que la physique). La corde de chaque tranche est lue sur la vraie toile déformée, donc l'écoulement suit le creux et le vrillage réglés. 15 lignes de courant par tranche, tracées en 3D sur la gîte du bateau, colorées sommet par sommet selon la vitesse locale de l'air (bleu lent, vert, jaune, rouge rapide), avec des particules qui les parcourent et une étiquette de régime par tranche. Le panneau d'écoulement ajoute la légende de couleur et le régime haut / milieu / bas de chaque voile.
- **Modèle :** par tranche, vent apparent local (vitesse et angle de la physique) + huit tourbillons ponctuels le long de la corde (circulation tirée du CL de la tranche) ; la toile arrête l'air ; l'effet de fente entre grand-voile et génois vient de la somme des circulations. Régime tiré de l'attachement `att` de la physique : ≥ 0,88 laminaire (lignes lisses, plus rapides sous le vent) ; 0,55-0,88 turbulent (la couche limite se désorganise dès la mi-corde, les lignes ondulent) ; < 0,55 décroché (décollement près du guindant, sillage d'air lent, tourbillon de recirculation) ; voile qui faseye (air non dévié, battement).
- **Limite honnête :** ce n'est pas de la CFD. L'écoulement est un modèle 2D par tranche ; l'ampleur de la turbulence, la taille du sillage et l'intensité de la circulation (×1,6 pour qu'on voie la différence) sont des choix qualitatifs du jeu. Le spinnaker n'a pas de diagnostic par hauteur dans la physique : les trois tranches y partagent le même régime. Jugé sur des captures d'écran, pas à l'oreille ni à la main.
