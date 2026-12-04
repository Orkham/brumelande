# Les Chroniques de Brumelande

Petit Action-RPG familial jouable dans un navigateur sur ordinateur et smartphone.

**Jouer :** https://orkham.github.io/brumelande/

## Version actuelle : V0.5.3 (monstres et gardien)

- Nouveau slime bleu, squelette et gardien des ruines en pixel art avec poses de déplacement, de préparation et de frappe.
- Le signal au sol annonce les attaques pendant leur préparation ; le cercle d’impact apparaît au moment de la frappe. Ces signaux sont visuels : dégâts, délais, comportements, collisions et butin restent inchangés.
- Ruines végétalisées, pierres moussues, lianes, cascades et sources de lumière animées, avec teintes par type de salle.
- Héros de la V0.5.1 : repos, marche en huit directions, esquive et mouvements distincts pour l’épée et la hache.
- Joystick tactile élargi, inventaire et sauvegarde locale inchangés.
- Les images du décor, du héros et des monstres sont intégrées à la page sans ressource distante. L’ancien rendu sert de secours si une image ne peut pas être décodée.

## Donjon procédural V0.3

- Depuis l'arène, appuyer sur **Donjon** pour démarrer une exploration.
- Parcourir **7 à 9 salles** assemblées aléatoirement, dont une entrée, plusieurs combats, une salle au trésor et un boss final.
- Les portes sont accessibles une fois les ennemis éliminés ; le bouton **Salle suivante** apparaît.
- Ouvrir le coffre pour récupérer de l'or, puis continuer.
- Battre le gardien pour terminer le donjon et retourner au village (retour matérialisé par l'arène provisoire).
- En cas de défaite, le retour au village se fait sans pénalité.
- Un bouton **Village** permet aussi de quitter volontairement le donjon.

Il s'agit d'une première exploration linéaire procédurale : les salles changent d'agencement et de composition d'une partie à l'autre. Le véritable plan multidirectionnel, les embranchements et le village graphique viendront ensuite.

## Tester

Ouvrir `index.html` dans un navigateur ou utiliser GitHub Pages.

Sur mobile : joystick à gauche (le toucher peut démarrer jusqu’à 36 px autour du cercle visible), attaque et esquive à droite. Le bouton **Sac** ouvre l’inventaire hors combat. Sur ordinateur : flèches directionnelles, Espace pour attaquer, Maj pour esquiver.


## Tests automatiques

![Tests Brumelande](https://github.com/Orkham/brumelande/actions/workflows/tests.yml/badge.svg)

Les **22 tests** du prototype sont écrits avec le module `node:test` inclus dans Node.js. Ils ne nécessitent aucune bibliothèque externe.

Pour lancer les tests localement (Node.js 22) :

```bash
node --test tests/*.test.cjs
```

GitHub Actions les lance automatiquement à chaque mise à jour de la branche `main`, à chaque pull request visant `main` et manuellement depuis l'onglet Actions.

Périmètre : vérification HTML, démarrage JavaScript avec Canvas simulé, combat, dégâts, armes, charge, progression, victoire, défaite, pause, commandes et génération de donjons (500 graines contrôlées), portes, coffre et boss, inventaire et sauvegarde, orientations du héros, transitions d’animation et rendu en arène et en donjon. **Ces tests ne remplacent pas un test graphique réel dans Safari sur iPhone.**

## Prochaines étapes

- Vérifier la lisibilité et la fluidité du nouveau héros dans Safari sur iPhone en paysage.
- V0.5.4 : interface et inventaire.
- Enrichir les donjons avec embranchements, plan visible et vrais changements de salles.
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

