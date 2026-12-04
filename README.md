# Les Chroniques de Brumelande

Petit Action-RPG familial jouable dans un navigateur sur ordinateur et smartphone.

**Jouer :** https://orkham.github.io/brumelande/

## Version actuelle : V0.7.2 (salle des runes)

- Sur le **Chemin principal**, une salle de combat est remplacée par une énigme sans ennemis. Lis la **Fresque des runes** de gauche à droite, puis touche **Lune**, **Soleil** ou **Étoile** dans l’ordre indiqué.
- L’ordre varie selon l’expédition. Si tu te trompes, seule la séquence repart de zéro : pas de chrono, de dégâts ni de dépense.
- Quand les trois runes sont activées, les passages s’ouvrent. La salle reste résolue pendant l’expédition, même en revenant sur tes pas. Le détour facultatif, son coffre et le gardien sont inchangés.

## V0.7.1 : potion de secours

- Une potion gratuite est fournie au village. En donjon, touche **Potion ×1** au-dessus d’**Esquive** ou appuie sur **H** sur ordinateur.
- Elle rend **30 PV maximum**, même pendant un combat. À 100 PV, elle est désactivée et reste disponible.
- La potion ne se renouvelle pas entre les salles, ni si tu choisis **Nouveau** en donjon. Elle est remise à disposition au village après un retour volontaire, une victoire ou une défaite. Elle ne sert pas dans l’arène.

## V0.7 : donjon à embranchements

- Depuis le village ou l’arène, lance un **Donjon** de **7 à 9 salles**. Après avoir nettoyé une salle, choisis un passage grâce aux boutons directionnels en bas de l’écran.
- Le **Chemin principal** mène au gardien. Au carrefour, le **Détour risqué** mène à un combat plus difficile puis à un coffre facultatif. Il n’est pas nécessaire de l’ouvrir pour terminer le donjon.
- Le bouton **Retour** permet de retraverser une salle nettoyée sans faire réapparaître les ennemis. Un coffre ouvert ne peut pas être récupéré une deuxième fois. La vie ne remonte pas entre les salles.
- La **Carte**, repliable, marque la salle actuelle en doré et montre les salles visitées et leurs passages immédiats. Les passages sont verrouillés pendant les combats.
- Après une victoire ou une défaite, retour au village. L’or déjà collecté reste acquis. **Village** permet aussi de quitter volontairement le donjon.

## V0.6.2 : forgeron et marchand du village

- Au village, **Forgeron** améliore l’arme équipée : **+1 pour 20 or**, puis **+2 pour 40 or**. Chaque niveau ajoute 2 dégâts. La recharge, la portée et la rareté ne changent pas. Aucun matériau ni risque d’échec ; si la sauvegarde échoue, ni l’or ni l’arme ne changent.
- Le niveau de l’arme et ses dégâts réels sont visibles dans le sac. En revendant une arme non équipée, on perd son amélioration sans bonus de revente.
- L’or d’un coffre entre immédiatement dans la bourse sauvegardée sur cet appareil. Il reste acquis en cas de défaite. Le boss ne crédite pas cet or une seconde fois.
- Au village, **Marchand** ouvre le comptoir. L’épée de recrue coûte 30 or et la hache de recrue 40 or. Les armes non équipées peuvent être revendues à un prix fixe inférieur au prix du neuf ; le meilleur équipement reste le butin des donjons.
- La sauvegarde des anciennes versions est conservée. L’or commence à zéro si la sauvegarde n’en contient pas. L’arme équipée n’est pas vendable et la transaction est annulée si elle ne peut pas être sauvegardée.
- Le village, l’arène d’entraînement, le donjon et le sac restent accessibles comme avant.

## Tester

Ouvrir `index.html` dans un navigateur ou utiliser GitHub Pages.

Sur mobile : joystick à gauche (le toucher peut démarrer jusqu’à 36 px autour du cercle visible), attaque et esquive à droite. Le bouton **Sac** ouvre l’inventaire hors combat. Sur ordinateur : flèches directionnelles, Espace pour attaquer, Maj pour esquiver.


## Tests automatiques

![Tests Brumelande](https://github.com/Orkham/brumelande/actions/workflows/tests.yml/badge.svg)

Les tests du prototype sont écrits avec le module `node:test` inclus dans Node.js. Ils ne nécessitent aucune bibliothèque externe.

Pour lancer les tests localement (Node.js 22) :

```bash
node --test tests/*.test.cjs
```

GitHub Actions les lance automatiquement à chaque mise à jour de la branche `main`, à chaque pull request visant `main` et manuellement depuis l'onglet Actions.

Périmètre : vérification HTML, démarrage JavaScript avec Canvas simulé, combat, dégâts, armes, charge, progression, victoire, défaite, pause, commandes et génération de donjons (500 graines contrôlées), portes, coffre et boss, inventaire et sauvegarde, orientations du héros, transitions d’animation et rendu en arène et en donjon. **Ces tests ne remplacent pas un test graphique réel dans Safari sur iPhone.**

## Prochaines étapes

- Vérifier la lisibilité et la fluidité du nouveau héros dans Safari sur iPhone en paysage.
- Ajouter des sauvegardes et une installation PWA.

## Développement

Le prototype reste volontairement autonome : HTML, CSS et JavaScript sans dépendances. Le héros, les monstres et le décor sont issus de ressources originales intégrées à la page.

## Notification des nouvelles versions

Le workflow [Notifier les nouvelles versions jouables](.github/workflows/notify-release.yml) se déclenche lorsque les tests automatiques de `main` se terminent avec succès.

Avant de signaler la version, il :
1. Compare les octets de `index.html` dans `main` avec ceux reçus sur https://orkham.github.io/brumelande/ (sans se contenter du statut du déploiement).
2. Attend le succès des [tests automatiques](.github/workflows/tests.yml) correspondant au dernier commit `main`.
3. Vérifie que cette version du jeu n'a pas déjà été annoncée.
4. Crée une **issue GitHub** avec un lien de jeu et une mention `@Orkham`.

Pour recevoir les annonces sur iPhone, activer les notifications GitHub pour les **mentions**, et les notifications push ou e-mail dans les paramètres GitHub (ou dans l'application GitHub). Sur GitHub, le paramètre `Watch → Custom → Issues` peut aussi être utile, mais il abonne à toutes les issues du dépôt.

La tâche ChatGPT horaire a été désactivée. Le contrôle GitHub est événementiel, pas un sondage toutes les minutes. Le workflow peut être lancé manuellement depuis l'onglet Actions avec `Run workflow`.

