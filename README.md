# Simu Parking Bateau

Entraînement aux manœuvres de port d'un voilier sous moteur, dans le navigateur.
La physique de manœuvre est réaliste. Le monde autour est vivant et réagit, dans l'esprit de bruno-simon.com.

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
| **Q / D** | Roue à bâbord / tribord. La roue reste où on la laisse. |
| **C** | Recentrer la roue |
| **↑ / ↓** | Manette avant / arrière. Il faut passer par le point mort pour inverser. |
| **Espace** | Point mort |
| **1 – 9**, **V** | Changer de vue (transition douce) |
| Souris (glisser) / molette | Regarder autour / zoom |
| **B** | Regarder derrière (vues à bord) |
| **T** | Vue du dessus : nord en haut ou cap en haut |
| **N** | Autre place libre |
| **R** | Recommencer, même place |
| **Échap** | Menu |
| **M** | Son |
| **H** | Aide |

Les vues :
1. Poste de barre
2. Arrière tribord, assis
3. Arrière bâbord, assis
4. Étrave
5. Haut de mât
6. Poursuite
7. Dessus
8. Spectateur sur le ponton
9. **Maquette 3/4** : vue par défaut, angle fixe et téléobjectif, comme sur le site de Bruno Simon.

## Menu

- **Voilier** : 30 à 50 ft, dont le Dufour 41.
- **Hélice** : fixe ou repliable.
- **Safrans** : 1 ou 2. L'hélice reste toujours dans l'axe.
- **Vent** : direction, force, rafales, variation de direction.
- **Exercice** : allée A, B, C, ou accostage au ponton visiteur.
- **Heure** : matin, midi, fin d'après-midi, coucher.
- **Graphismes** : Haute ou Économie.

## Ce qui est simulé

### Bateau du joueur (`src/physics/sim.js`)

Le modèle a 3 degrés de liberté (avance, dérive, lacet) et tourne à 120 Hz. Il comprend :
- masses ajoutées et moment de Munk ;
- résistance latérale par tranches (point de pivot réaliste) ;
- safran avec décrochage, alimenté par la vitesse et par le flux d'hélice ;
- effet d'hélice : en marche arrière, l'arrière part à bâbord ;
- différences hélice fixe / repliable ;
- inverseur avec passage obligatoire au point mort ;
- vent : ½ρV²·Cd·A.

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

## Rendu (`src/render/`, `src/world/scene.js`)

- **Eau** : reflets réels distordus par les vagues, Fresnel, reflets du soleil. Écume et rides le long des pontons, calculées à partir d'un champ de distance pré-calculé. Écume d'étrave, sillage, remous d'hélice (vers l'avant en marche arrière).
- **Ciel** : dégradé stylisé. Lumière, brouillard et couleur de l'eau selon l'heure. Nuages qui dérivent avec le vent, sans reflet.
- **Décor** :
  - pontons en bois, quais pavés ;
  - capitainerie, terrasses, village méditerranéen, collines, montagnes ;
  - phares d'entrée au balisage IALA A : rouge à bâbord en entrant ;
  - 70 000 brins d'herbe (22 000 en Économie) et palmiers qui ploient au vent ;
  - arbres en feuillage « billboard » ;
  - manches à air et drapeaux orientés par le vent **local** ;
  - lignes de vent dans l'air, mouettes.
- **Post-traitement** : anticrénelage, halo (bloom), étalonnage chaud, vignette.
- **Performance** : géométries fusionnées et instanciées, soit environ 200 à 550 appels de dessin par image. Résolution adaptative : elle baisse automatiquement si l'image ralentit.

## Tests

`npm test` lance 41 vérifications. Elles portent sur :
- vitesse max des 5 bateaux ;
- effet d'hélice ;
- 1 safran contre 2 ;
- cercle de giration ;
- arrêt d'urgence ;
- garage dans chaque allée et accostage ;
- voisins tenus au vent ;
- voisin poussé qui revient ;
- bouée.

## Fichiers

| Fichier | Rôle |
|---|---|
| `src/physics/boats.js` | 5 voiliers, paramètres (valeurs typiques de la classe, pas constructeur) |
| `src/physics/sim.js` | Bateau du joueur et collisions |
| `src/physics/wind.js` | Vent et rafales |
| `src/physics/wave.js` | Clapot |
| `src/physics/dynamics.js` | Monde dynamique |
| `src/world/layout.js` | Plan du port, places dimensionnées selon le bateau choisi |
| `src/world/scene.js` | Décor |
| `src/render/*.js` | Ciel, eau, coques, écume, flottaison, post-traitement |
| `src/main.js` | Boucle, caméras, HUD, menu |
| `tests/*.mjs` | Tests de la physique |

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
