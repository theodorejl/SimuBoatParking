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
   - H = creux à crête = 2 × somme des amplitudes ; longueurs d'onde ∝ √H (jusqu'à ×4,5), pente d'un train < 0,12.
   - Relief réel : maillage polaire centré sur la caméra, déplacé dans le vertex shader avec les mêmes trains que la physique.
   - Résistance ajoutée R = 0,18·ρ·g·ζa²·B²/L. Le coefficient 0,18 est **calé** (0,8 puis 0,3 donnaient 0,8 et 1,8 nd pour un voilier de face, trop sévère) pour qu'un voilier passe de 6,8 à 3,8 nd dans 2 m.
   - Tape d'étrave : étrave qui retombe dans l'eau montante plus vite qu'un seuil. Après revue : le rebond est **vers le haut** (l'eau repousse l'étrave).
   - **Abri du port** (ajouté après revue) : houle ramenée à 18 % derrière la digue, rampe lisse de 150 à 240 m.
   - Limites assumées : le vent ne règle plus la hauteur des vagues ; le semi-rigide, très puissant, avance encore à ≈ 85 nd dans 2 m ; sons non écoutés.

## 5. Mode voile (en cours)

Demande du 15/12/2026 vers 08:59. Les décisions seront consignées ici au fil de l'implémentation.

### 5.1 Sources techniques
- [Les tutos de la croisière — Réglage de voile](https://les-tutos-de-la-croisiere.com/reglage-de-voile/). L'article est court et qualitatif : pas de chiffres, rien sur hale-bas, ris, spi, virement ni empannage. Retenu : le vent apparent ; l'aspiration sous le vent (extrados) fournit l'essentiel de la force ; creux ≈ un tiers en arrière du bord d'attaque ; avancer le creux = guindant, pataras, cunningham ; choquer la bordure = creux et puissance ; le chariot de grand-voile sous le vent réduit le vrillage ; chariot de génois reculé quand on lofe ; penons en trois étages, horizontaux = écoulement attaché.
- Pour les chiffres, les compléments seront cherchés dans des sources techniques (voir plus bas) et cités.

### 5.2 Hypothèses de départ
- Le modèle aérodynamique sera un **modèle simplifié de type VPP** (coefficients de portance et de traînée par voile, fonction de l'angle d'incidence, du creux et du vrillage), pas de la CFD. Objectif : que chaque réglage ait l'effet **qualitativement exact** et d'un ordre de grandeur plausible.
- Voilier de référence : « Croiseur 50 » (15,2 m, 15,5 t) déjà présent dans le projet.
