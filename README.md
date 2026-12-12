# Les Chroniques de Brumelande

## V0.28.1 · Ivoire & Brume

Le premier chapitre conserve ses cartes, combats et sauvegardes. Le village
illustré est affiché avec un échantillonnage plus doux ; la Lisière, le Sous-bois
et la Clairière reçoivent de nouveaux feuillages et sentiers. L’Arène, les Ruines,
la Grotte des racines et le Sanctuaire des eaux ont chacun leur décor peint,
avec des silhouettes distinctes, des repères doux et des passages visibles.
Les sprites de personnages restent volontairement rétro.

- [Démo du premier chapitre](https://orkham.github.io/brumelande/?presentation=1&v=ivoire-brume).
- [Même démo avec les anciens décors](https://orkham.github.io/brumelande/?presentation=1&rendu=classique).
- [Maquette séparée des Ruines, cinq zones peintes](https://orkham.github.io/brumelande/prototypes/galerie-peinte/?v=ivoire-brume).
- Rendu limité à 1280 × 720 pour l’écran du jeu. Les décors sont calculés à leur
  premier affichage, mis en cache et restent intégrés à la page hors ligne.
- Le joystick du jeu principal ignore la sélection de texte et s’arrête au
  relâchement ou à l’annulation du doigt, même hors de la zone tactile.



Petit Action-RPG familial jouable dans un navigateur sur ordinateur et smartphone.

**Jouer :** https://orkham.github.io/brumelande/

## V0.27 : version de présentation du premier chapitre

- **[Ouvrir la version de présentation](https://orkham.github.io/brumelande/?presentation=1)** : un écran d’accueil reprend le décor approuvé, présente le village et donne un premier objectif. **Jouer** ouvre la même aventure, depuis le village.
- Le lien de présentation utilise trois emplacements et des reprises séparés sur ce navigateur. Il ne lit ni n’écrase les sauvegardes de l’aventure normale. Le lien ordinaire ouvre toujours le village directement.
- Quand la Doyenne reçoit la Pierre de source et que la progression est sauvegardée, une carte marque la fin du chapitre. **Retour au village** permet de continuer à jouer, avec la fontaine restaurée.
- Aucun changement des contrôles, du combat, des récompenses, des cartes ni du format de sauvegarde. Sur téléphone, joue en paysage.

## V0.26 : du village à la forêt sans coupure

- Le village reprend le décor du prototype validé : maisons, fontaine et pont de bois. Suis le sentier qui longe la fontaine et traverse le pont vers la **Lisière**. Tu peux revenir avec le même joystick. La caméra suit le héros jusqu’au Sous-bois : seules les entrées de la Clairière, de l’Arène et des donjons gardent leur transition.
- En exploration, seules les jauges de PV et d’XP, le joystick et le **Sac** restent au premier plan. Près de la Doyenne, **Parler** ouvre ses quêtes. Le menu **⋯** regroupe les autres commandes ; au village, il donne aussi accès au Marchand, au Forgeron et à **Parties → Reprendre**.
- Pour les **Ruines**, suis les flèches dorées vers le passage au sud-est. L’Arène reste au sud-ouest. Le Sanctuaire au nord et le raccourci vers la Clairière restent soumis aux mêmes conditions qu’avant.
- Les règles de combat, les récompenses, les trois parties et les reprises sont inchangées. Le décor est intégré au fichier du jeu et n’empêche pas de jouer hors connexion après l’installation.

## V0.25 : premiers pas, reprise et raccourci des Ruines

- Après avoir accepté la première quête de la **Doyenne**, suis les flèches dorées vers le passage de droite. Le premier combat explique quand l’attaque se déclenche toute seule et confirme le premier coup automatique. Le bouton d’attaque reste utilisable.
- Après une première victoire contre le **Gardien des ruines**, la lanterne près du passage s’allume et reste allumée dans cette partie, même si tu n’avais pas accepté la quête. Les récompenses de quête ne changent pas.
- **Parties → Reprendre** affiche le nom du donjon, l’objectif de l’expédition et la dernière salle sûre. La reprise conserve les mêmes règles : un combat interrompu recommence.
- En revisitant les **Ruines**, vide la salle de la **Mosaïque effacée**, équipe la **Lance du Scarabée** et avance vers le loquet avec la jauge pleine. Traverse ensuite la petite porte éclairée. Le raccourci s’utilise dans les deux sens et reste ouvert si tu reprends cette expédition. Le trajet normal reste ouvert ; le raccourci ne contourne pas le boss et ne donne ni butin ni XP.
- Les anciennes sauvegardes et reprises restent compatibles. Pour conserver l’allumage de la lanterne après un transfert d’une partie ayant vaincu le Gardien sans accepter la quête, utilise la V0.25 ou une version ultérieure à destination.

## V0.24 : XP de quête

- En rendant compte à la **Doyenne** après avoir vaincu le Gardien des ruines : **+8 XP**, en plus des 30 pièces d’or. Pour le Gardien de la forêt : **+12 XP**, en plus des 45 pièces d’or.
- En remettant la **Pierre de source** pour restaurer la fontaine : **+16 XP**. L’expérience des combats et les seuils de niveau n’ont pas changé.
- Chaque bonus ne se verse qu’une fois par partie. Une quête déjà terminée ne paie pas à nouveau ; une récompense encore à réclamer inclut l’XP. La quête reste validable au niveau maximum et les anciennes sauvegardes sont compatibles.

## V0.23 : progression du héros visible en jeu

- L’XP apparaît sous les PV, sans ouvrir le **Sac**. Le Sac donne le nombre de points restant avant le prochain niveau.
- La montée affiche le niveau atteint et le gain de PV max et de dégâts de base. Trois notes l’annoncent si le son est activé.
- Aucun changement aux récompenses d’XP, seuils, règles de soin, dégâts ou sauvegardes. Une partie chargée retrouve sa jauge sans rejouer la montée de niveau.

## V0.22 : la forêt défile

- La Lisière et le Sous-bois forment une carte continue de **960 × 960 pixels**. Le jeu garde sa fenêtre de 640 × 360 pixels : la caméra suit le héros sur les deux axes, les commandes et les jauges restent en place, et il n’y a plus de fondu entre les deux secteurs.
- Depuis le passage sud du village, suis le sentier et les panneaux jusqu’à la Clairière. Les passages vers le village et la Clairière se franchissent toujours à pied ; les combats, la Grotte, la passerelle, les autres cartes et les sauvegardes restent inchangés.

## V0.21 : un premier chapitre plus lisible

- Au village, le guide indique le prochain objectif : la Doyenne pour la première quête, le passage de droite vers les ruines, puis la suite selon la progression. Les quêtes restent facultatives et les passages se traversent à pied.
- La jauge indique **Recharge auto** ou **Auto prête**. Dans l’arène et le Sac, le jeu explique les deux conditions : jauge pleine et ennemi à portée. Le coup manuel, l’esquive et l’équilibrage ne changent pas.
- Si une expédition est en pause, le village le signale. **Parties → Reprendre** est en haut de la fenêtre et ramène à la dernière salle sûre du profil actif. Un combat interrompu recommence. Les sauvegardes existantes restent compatibles.

## V0.20 : La passerelle et les lieux marquants

- Une fois la **Lance du Scarabée** obtenue, équipe-la et marche vers le **loquet**, en bas à droite de la Clairière. Le héros l’atteint avec la lance chargée, sans nouveau bouton. La passerelle relie ensuite la Clairière au sud-est du village dans les deux sens, même avec une autre arme équipée.
- Les **Ruines**, la **Grotte** et le **Sanctuaire** ont chacun une salle reconnaissable sur leur trajet principal : mosaïque effacée, galerie de grandes racines et balcon au-dessus de l’eau. Les directions et le reste du plan varient toujours. Aucun obstacle ou puzzle ajouté.
- Le village change avec la partie : un **établi avec enclume et braises** apparaît dès la première amélioration d’arme ; la fontaine restaurée s’accompagne d’un petit jardin. Pas de taxe ou de gestion supplémentaire.
- **Sac → Carnet d’aventure** rappelle l’objectif et où aller. Au village, **Parties → Mode Doux** réduit les dégâts des ennemis d’environ 30 % et allonge leurs avertissements de 25 %, uniquement dans cette partie. Désactivé par défaut ; mêmes récompenses.
- Si tu fermes le jeu en donjon, **Parties → Reprendre** ramène à la dernière salle sûre de la partie. Le plan, les coffres déjà ouverts et la potion restante sont conservés. Un combat interrompu recommence ; l’XP déjà reçue ne disparaît pas. La reprise reste sur cet appareil, n’est pas incluse dans l’export et est effacée après un retour volontaire au village ou une défaite.
- Ce détour est facultatif. Il ne permet pas de passer un boss, et reste propre à la partie. Les fichiers d’export avec la passerelle, l’établi ou le mode Doux nécessitent la V0.20 ou ultérieure à destination.

## V0.19 : Son et impacts

- Active le son avec **♪** dans la barre du haut. Le jeu reste silencieux par défaut ; le choix est conservé sur cet appareil. Après rechargement, le navigateur peut attendre le premier geste pour autoriser le son.
- Mélodie originale au village et ambiances propres à l’arène, la forêt et chaque donjon ; tout fonctionne hors ligne. Les notes ne s’accumulent pas en arrière-plan.
- Les trois armes ont des sons distincts. Un coup chargé se distingue d’un coup normal et un coup bloqué par la carapace de la Tortue produit un signal visuel et sonore différent. Pas de modification des dégâts, de la charge ni de l’attaque automatique.

## V0.18 : Décors et lisibilité

- Les décors 16 bits existants gagnent en profondeur : fleurs et pierres au village, sous-bois plus fourni, pavages et reliefs en arène et dans les Ruines, strates dans la Grotte, margelles et plantes d’eau au Sanctuaire.
- Des flèches indiquent la direction des passages ouverts, même indépendamment de leur couleur. Le coffre vide se distingue du coffre fermé. Le décor de sol, les passages et le coffre se dessinent derrière les personnages.
- Les détails sont dessinés une seule fois par décor et réutilisés ; aucun mouvement décoratif supplémentaire. Déplacements, combats, loot et sauvegardes inchangés.

## V0.17 : Expérience du héros

- Chaque ennemi vaincu rapporte de l’expérience : **4 XP** en arène, **8 XP** en donjon et **30 XP** pour un boss, y compris le Gardien de la forêt. Les premiers niveaux demandent 24, 36, puis 48 XP supplémentaires ; le maximum est le niveau 10.
- Chaque niveau ajoute **5 PV max et 1 dégât de base** à toutes les armes. Le bonus de forge s’ajoute toujours au dégât de base, avant les effets de charge. Seuls les nouveaux PV sont rendus à la montée de niveau, sans soin complet.
- Ouvre **Sac** pour voir le niveau, la jauge d’XP et les bonus. L’XP est sauvegardée pour la partie active dès qu’un ennemi est vaincu et n’est pas perdue à la défaite. Les anciennes parties démarrent au niveau 1 sans perdre leurs armes, leur or ni leurs quêtes.
- Un export avec XP est au format 3 : ouvre ou actualise le jeu de destination en V0.17 ou ultérieure avant l’import. Les exports V0.15 et V0.16 restent importables.

## V0.16 : La Fontaine des sources

- Après avoir vaincu la **Tortue d’ardoise**, traverse la **sortie éclairée** du Sanctuaire pour emporter la **Pierre de source**. La Doyenne explique l’objectif si tu lui parles avant, mais ce n’est pas obligatoire. Une victoire dans une version antérieure n’accorde pas rétroactivement la pierre.
- Au village, parle à la **Doyenne** puis choisis **Donner la Pierre de source**. L’eau revient dans la fontaine et le premier chapitre se termine. La fontaine reste animée uniquement dans cette partie, même après rechargement. Les donjons restent rejouables.
- La pierre n’occupe pas le sac et ne se récupère qu’une fois. Le butin habituel et les deux autres quêtes restent inchangés. Pour transférer une partie ayant obtenu la pierre, mets également à jour l’app ou le navigateur de destination en V0.16.

## V0.15 : Installation et hors ligne

- Sur iPhone : ouvre [Brumelande](https://orkham.github.io/brumelande/) dans Safari, touche **Partager → Sur l’écran d’accueil**, active **Ouvrir comme app web** si l’option apparaît, puis touche **Ajouter**. Sur un navigateur compatible sur Android ou ordinateur, utilise l’option d’installation du navigateur ou **Parties → Installation et transfert des parties → Installer** lorsqu’elle est proposée.
- Lance une première fois le jeu **depuis l’icône avec Internet**. Au village, **Parties → Installation et transfert des parties** indique quand le hors ligne est prêt. Tu peux ensuite relancer sans réseau tant que le navigateur conserve les fichiers du jeu.
- Pour récupérer tes anciennes parties dans l’app sur iPhone, ouvre **Parties → Installation et transfert des parties → Exporter les parties** dans Safari. Enregistre le fichier dans **Fichiers**, puis ouvre l’icône Brumelande et utilise **Importer un fichier** dans le même menu. Le transfert est local, sans compte ni synchronisation. Un conflit bloque tout l’import, sans remplacer de partie existante.
- Le combat et le format des sauvegardes ne changent pas. En ligne, une nouvelle ouverture du jeu récupère la version publique ; hors ligne, l’app démarre avec la dernière version qu’elle a mise en cache.

## V0.14 : Attaques automatiques

- À **100 %**, le héros se tourne vers l’ennemi le plus proche à portée et lance un coup normal. La portée et la recharge dépendent toujours de l’arme. Hors de portée, la jauge reste pleine.
- Le bouton **Attaque** et la touche **Espace** restent utilisables. Tant que tu maintiens la commande pour préparer un coup chargé, l’automatisme attend. Il attend aussi la fin de l’esquive. Face à la Tortue d’ardoise, il ne dépense pas la charge tant que le héros n’est pas à côté d’un flanc ouvert.
- Les règles de combat, les sauvegardes et les accès des trois parties ne changent pas.

## V0.13 : Trois sauvegardes

- Au village, ouvre **Parties** pour passer entre les trois emplacements. Le numéro affiché indique la partie active ; chaque emplacement garde son or, ses armes et améliorations, ses quêtes et les accès débloqués.
- La sauvegarde des versions précédentes reste en **Partie 1**, sans migration à faire. Les emplacements 2 et 3 commencent au village avec l’épée et la hache de départ. Après un rechargement, le jeu reprend la dernière partie utilisée, au village.
- Les sauvegardes restent dans ce navigateur ou dans l’app installée : pas de synchronisation ni d’effacement depuis le jeu. Depuis la V0.15, tu peux les transférer par fichier.

## V0.12 : Sanctuaire des eaux

- Après la première sortie victorieuse face au Scarabée, la Doyenne indique un nouveau passage au **nord du village**. Les joueurs qui ont déjà la Lance du Scarabée peuvent y aller directement.
- Les galeries de pierre bleue changent de plan à chaque expédition. Il y a un coffre en détour, pas d’énigme et le retour reste ouvert à pied, même pendant un combat.
- Face à la **Tortue d’ardoise**, sors de la ligne qui annonce sa charge. Ses deux flancs se dévoilent juste après : frappe sur le côté. L’épée, la hache et la lance fonctionnent. La sortie éclairée donne le butin et ramène au village.

## V0.11 : Lance du Scarabée

- La première fois que tu bats le Scarabée des racines **et prends la sortie éclairée**, sa lance est ajoutée au sac. Le trophée est unique, ne peut pas être vendu et ne prend pas la place d’une autre arme. Les victoires suivantes donnent le butin habituel.
- Équipe la lance dans le **Sac** ou avec le bouton de changement d’arme. Elle atteint plus loin que l’épée, mais ne touche que droit devant, même en charge. La forge du village peut aussi l’améliorer.

## V0.10 : Grotte des racines

- Bats le gardien de la forêt, puis traverse le nouveau passage à l’est de la **Clairière**. Il s’ouvre dès la victoire, sans attendre la récompense de la Doyenne.
- Chaque nouvelle expédition propose un plan différent : un court trajet principal, un détour facultatif avec coffre, et le **Scarabée des racines** au fond. Les passages ouverts se traversent à pied. La mini-carte indique les salles découvertes.
- Le passage de retour reste ouvert, même pendant un combat. Une salle de combat quittée avant la victoire se réinitialise. Bats le scarabée et prends la sortie éclairée pour récupérer son butin et revenir dans la clairière.
- Quitter la grotte ne rend pas les PV et ne recharge pas la potion. En cas de défaite, tu reviens au village sans perdre tes pièces ni tes objets. Le donjon des ruines et sa quête ne changent pas.

## V0.9.2 : le gardien de la forêt

- Au village, ouvre le dialogue **Doyenne** et accepte **Le gardien de la forêt**, une quête indépendante de celle des ruines.
- Pars au sud, traverse la Lisière et le Sous-bois et rejoins la Clairière. Le gardien n'apparaît qu'après acceptation. Un secteur au sol annonce son balayage, un cercle complet son coup au sol : sors de la zone ou utilise l'esquive au bon moment.
- Le passage ouest vers le Sous-bois ne se ferme jamais. En cas de repli, le gardien retrouve ses points de vie. Une défaite ramène au village sans perte d'or, d'arme ni de progression.
- Après la victoire, la Clairière reste paisible. Reviens parler à la Doyenne pour toucher **45 pièces d'or**, une seule fois. La quête et la récompense sont enregistrées dans la sauvegarde locale.

## V0.9.1 : nouveau visuel de la Doyenne

- La Doyenne a une silhouette redessinée en pixel art dans le village et un portrait dans son dialogue : cheveux argentés, manteau vert et bâton noueux. La quête et sa récompense sont inchangées.

## V0.9 : Forêt des Brumes

- Prends le passage **Forêt** en bas du village. Traverse la **Lisière**, le **Sous-bois** puis la **Clairière** au joystick ou avec les flèches. Les panneaux indiquent la direction des passages.
- Pour rentrer, reviens sur tes pas jusqu’au passage **Village**. Le retour te dépose devant l’entrée de la forêt.
- Ce premier parcours est une exploration sans combat, quête ni gardien. Le donjon des ruines et la quête de la Doyenne restent inchangés.

## V0.8 : première quête

- Au village, parle à la **Doyenne** et accepte **Le gardien des ruines**. Vaincs ensuite le gardien du donjon et reviens lui parler pour recevoir **30 pièces d’or**, une seule fois.
- La quête est facultative : le donjon et son butin restent accessibles sans l’accepter. La progression et le versement sont sauvegardés sur l’appareil avec l’or et l’équipement.

## V0.7.6 : passages plus faciles au joystick

- Les ouvertures sont plus larges au village comme en donjon. Au village, avance sur les dalles éclairées : le changement de lieu se déclenche avant de buter sur le bord de l’écran, même avec une légère diagonale au joystick.
- Les grilles restent verrouillées en combat. Aucun bouton de déplacement n’a été réintroduit.

## V0.7.5 : départ à pied du village

- Depuis la place du village, franchis le passage **Arène** à gauche ou **Donjon** à droite avec le joystick ou les flèches. Ces passages remplacent les deux boutons de départ depuis le village.
- Au retour, le héros réapparaît devant le passage du lieu qu’il vient de quitter. Le marchand, le forgeron et le sac restent accessibles comme avant.

## V0.7.4 : passages dans le décor

- En donjon, avance **dans une ouverture éclairée** avec le joystick ou les flèches du clavier. Le fondu se lance au franchissement, sans bouton pour changer de salle.
- Les grilles restent fermées pendant les combats, dans les deux sens. La mini-carte aide à repérer les directions. Au carrefour, le détour est signalé dans le décor.
- Une fois le gardien vaincu, traverse **Sortie du donjon** pour recevoir son butin et rentrer au village. Le coffre garde son bouton d’ouverture.

## V0.7.3 : transitions entre les écrans

- Un fondu sombre de 220 ms adoucit les changements entre le village, l’arène et le donjon, ainsi que les passages d’une salle à l’autre. Les commandes restent actives et les menus s’ouvrent comme avant.
- Le fondu est désactivé si l’appareil est réglé pour réduire les animations. Cette version repart de la V0.7.1, sans la salle des runes.

## V0.7.1 : potion de secours

- Une potion gratuite est fournie au village. En donjon, touche **Potion ×1** au-dessus d’**Esquive** ou appuie sur **H** sur ordinateur.
- Elle rend **30 PV maximum**, même pendant un combat. À 100 PV, elle est désactivée et reste disponible.
- La potion ne se renouvelle pas entre les salles, ni si tu choisis **Nouveau** en donjon. Elle est remise à disposition au village après un retour volontaire, une victoire ou une défaite. Elle ne sert pas dans l’arène.

## V0.7 : donjon à embranchements

- Franchis le passage **Donjon** depuis le village, ou lance un **Donjon** depuis l’arène, pour explorer **7 à 9 salles**. Après avoir nettoyé une salle, choisis un passage dans le décor.
- Le **Chemin principal** mène au gardien. Au carrefour, le **Détour risqué** mène à un combat plus difficile puis à un coffre facultatif. Il n’est pas nécessaire de l’ouvrir pour terminer le donjon.
- Le passage **Retour** permet de retraverser une salle nettoyée sans faire réapparaître les ennemis. Un coffre ouvert ne peut pas être récupéré une deuxième fois. La vie ne remonte pas entre les salles.
- La **Carte**, repliable, marque la salle actuelle en doré et montre les salles visitées et leurs passages immédiats. Les passages sont verrouillés pendant les combats.
- Après une victoire, franchis la sortie pour rentrer au village. En cas de défaite, le retour au village est automatique. L’or déjà collecté reste acquis. **Village** permet aussi de quitter volontairement le donjon.

## V0.6.2 : forgeron et marchand du village

- Au village, **Forgeron** améliore l’arme équipée : **+1 pour 20 or**, puis **+2 pour 40 or**. Chaque niveau ajoute 2 dégâts. La recharge, la portée et la rareté ne changent pas. Aucun matériau ni risque d’échec ; si la sauvegarde échoue, ni l’or ni l’arme ne changent.
- Le niveau de l’arme et ses dégâts réels sont visibles dans le sac. En revendant une arme non équipée, on perd son amélioration sans bonus de revente.
- L’or d’un coffre entre immédiatement dans la bourse sauvegardée sur cet appareil. Il reste acquis en cas de défaite. Le boss ne crédite pas cet or une seconde fois.
- Au village, **Marchand** ouvre le comptoir. L’épée de recrue coûte 30 or et la hache de recrue 40 or. Les armes non équipées peuvent être revendues à un prix fixe inférieur au prix du neuf ; le meilleur équipement reste le butin des donjons.
- La sauvegarde des anciennes versions est conservée. L’or commence à zéro si la sauvegarde n’en contient pas. L’arme équipée n’est pas vendable et la transaction est annulée si elle ne peut pas être sauvegardée.
- Le village, l’arène d’entraînement, le donjon et le sac restent accessibles comme avant.

## Tester

Ouvrir `index.html` dans un navigateur ou utiliser GitHub Pages.

Sur mobile : joystick à gauche (le toucher peut démarrer jusqu’à 36 px autour du cercle visible), attaque manuelle et esquive à droite ; à 100 %, l’attaque se déclenche aussi automatiquement si un ennemi peut être touché. Le bouton **Sac** ouvre l’inventaire hors combat. Sur ordinateur : flèches directionnelles, Espace pour attaquer, Maj pour esquiver.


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

