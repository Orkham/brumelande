# Les Chroniques de Brumelande

Petit Action-RPG familial jouable dans un navigateur sur ordinateur et smartphone.

**Jouer :** https://orkham.github.io/brumelande/

## Version actuelle : V0.2 (prototype graphique)

- Combats en temps réel avec épée et hache
- Jauge de puissance et attaques chargées
- Esquive, points de vie et trois vagues
- Commandes tactiles paysage pour smartphone
- Personnage animé, deux ennemis visuellement distincts
- Décor rétro 16 bits dessiné directement dans le navigateur
- Impacts et particules lors des coups réussis

Les dessins sont des **sprites procéduraux provisoires** (Canvas), et non des fichiers d'assets définitifs.

## Tester

Ouvrir `index.html` dans un navigateur ou utiliser GitHub Pages.

Sur mobile : joystick à gauche, attaque et esquive à droite. Sur ordinateur : flèches directionnelles, Espace pour attaquer, Maj pour esquiver.


## Tests automatiques

![Tests Brumelande](https://github.com/Orkham/brumelande/actions/workflows/tests.yml/badge.svg)

Les **11 tests** du prototype sont écrits avec le module `node:test` inclus dans Node.js. Ils ne nécessitent aucune bibliothèque externe.

Pour lancer les tests localement (Node.js 22) :

```bash
node --test tests/*.test.cjs
```

GitHub Actions les lance automatiquement à chaque mise à jour de la branche `main`, à chaque pull request visant `main` et manuellement depuis l'onglet Actions.

Périmètre : vérification HTML, démarrage JavaScript avec Canvas simulé, combat, dégâts, armes, charge, progression, victoire, défaite, pause et commandes. **Ces tests ne remplacent pas un test graphique réel dans Safari sur iPhone.**

## Prochaines étapes

- Vérifier le confort et les performances de la V0.2 sur iPhone.
- Ajouter des frames d'animation plus riches et des effets sonores.
- Préparer la génération des salles et les premiers coffres.
- Ajouter des sauvegardes et une installation PWA.

## Développement

Le prototype reste volontairement autonome : HTML, CSS et JavaScript sans dépendances. Les graphismes proviennent de primitives Canvas originales, créées pour le projet.

## Notification des nouvelles versions

Le workflow [Notifier les nouvelles versions jouables](.github/workflows/notify-release.yml) se déclenche lorsqu'un déploiement GitHub Pages se termine avec succès sur `main`.

Avant de signaler la version, il :
1. Compare les octets de `index.html` dans `main` avec ceux reçus sur https://orkham.github.io/brumelande/ (sans se contenter du statut du déploiement).
2. Attend le succès des [tests automatiques](.github/workflows/tests.yml) correspondant au dernier commit `main`.
3. Vérifie que cette version du jeu n'a pas déjà été annoncée.
4. Crée une **issue GitHub** avec un lien de jeu et une mention `@Orkham`.

Pour recevoir les annonces sur iPhone, activer les notifications GitHub pour les **mentions**, et les notifications push ou e-mail dans les paramètres GitHub (ou dans l'application GitHub). Sur GitHub, le paramètre `Watch → Custom → Issues` peut aussi être utile, mais il abonne à toutes les issues du dépôt.

La tâche ChatGPT horaire a été désactivée. Le contrôle GitHub est événementiel, pas un sondage toutes les minutes. Le workflow peut être lancé manuellement depuis l'onglet Actions avec `Run workflow`.

