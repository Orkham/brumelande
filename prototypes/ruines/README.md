# Brumelande : maquette des Ruines (jalon V0.28)

Maquette en ligne : https://orkham.github.io/brumelande/prototypes/ruines/. Version de présentation V0.27 : inchangée. Ce prototype autonome ne lit ni n’écrit les sauvegardes. Il ne contient pas le chapitre complet. Pas d’intégration de statistiques, compétences, économie ou changement permanent de combat.

## Itinéraire

- Seuil éclairé → arche franchie à pied → Galerie de la Mosaïque.
- À l’est : route directe vers la Sentinelle. Au nord : la Citerne des Lueurs, boucle qui rejoint cette même salle avec un bassin comme repère.
- Une fois la sentinelle vaincue, la grille se lève et l’on peut atteindre le Belvédère des Piliers puis revenir à pied.
- Le Plan affiche ces repères, la position du héros et le décor de référence V0.27. Le plan et les collisions utilisent les mêmes limites de salles, exprimées en tuiles dans `ruins.js`.

## Commandes

Paysage mobile : zone de joystick à gauche ; attaque et esquive à droite. Clavier : flèches, ZQSD ou WASD ; Espace ; Maj. L’attaque automatique ne part que si la jauge est pleine et qu’un ennemi est à portée sans obstacle. Maintenir le bouton permet de réserver un coup chargé. Aucun combat en dehors de la sentinelle.

## Sources et vérification

- `art.js` peint le terrain original, le relief, les repères et les effets ; atlas du héros et des ennemis, ainsi que l’image comparative, repris du jeu V0.27.
- `node --test tests/*.test.cjs` (depuis la racine du dépôt) vérifie les parcours, les collisions et les entrées de combat. Aucune dépendance externe.
- La maquette doit être validée avant de la reprendre dans le jeu principal ou d’étendre le plan aux autres donjons.
