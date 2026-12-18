# Recette web · Commandes, arsenal et terriers

## Cratères de grenade · Protocole 2.2

Les [tests d’arsenal](../e2e/arsenal.spec.ts) comparent les lignes modifiées sur les trois écrans du joueur, de son adversaire et du spectateur. Le [même lancer avant et après la détonation](recette/physique/cratere-grenade.png) montre les 100 PV du tireur pendant la mèche puis ses 68 PV et le sol creusé au tour suivant.

Le test de reprise recharge un navigateur pendant la mèche et coupe les animations sur l’autre. Après un lancer vertical vers le bas, les deux retrouvent le même terrain et la même position au fond du cratère. Les 32 tests unitaires vérifient notamment que les copeaux proviennent des cellules que le serveur a retirées.

## Physique du protocole 2.1

Les [tests d’arsenal](../e2e/arsenal.spec.ts) utilisent la pile réelle. Joueur, adversaire et spectateur reçoivent une seule trajectoire et deux rapports pour la grenade. Aucun dégât n’est visible avant la détonation. Un rechargement pendant la mèche et un deuxième écran sans animation donnent les mêmes positions et les mêmes PV à la fin du tour. Le [duel](../e2e/duel.spec.ts) mesure le recul de trois cellules après la première balle, puis le déplacement volontaire à partir de cette nouvelle position.

Les 30 tests unitaires passent. Les 25 parcours Playwright couvrent notamment le duel, la victoire devant un spectateur après les 60 secondes réelles, l’égalité, la manche à six hamsters et la partie à quatre joueurs. Les joueurs s’éloignent du trou avant de subir le recul des balles. Les deux tests de reprise passent après redémarrage de la passerelle, coupure de Redis et redémarrage du moteur. La diffusion a été contrôlée pour deux groupes successifs de 64 puis 32 spectateurs.

| Capture | Observation |
|---|---|
| [Compte à rebours](recette/physique/grenade-minuterie.png) | Le décompte reste à côté du projectile, du côté libre. Le bandeau remplace temporairement l’horloge du tour. |
| [Souffle de la roquette](recette/physique/onde-roquette.png) | L’anneau de 9 cellules de rayon atteint le tireur dans le terrier. Il recule puis tombe dans le cratère. |

## Parcours en images

| Écran | Comportement observé |
|---|---|
| [Charge dans le terrier](recette/arsenal/charge-terrier.png) | La jauge accompagne le hamster actif, à côté du personnage et à distance du viseur. |
| [Puissance maximale](recette/arsenal/charge.png) | À 100 %, le tir attend toujours le relâchement. Le joueur peut encore l’annuler. |
| [Départ dans un terrier](recette/arsenal/terrier.png) | Le toit est fermé. Le lance-roquettes est sélectionné. Les roquettes et grenades sont illimitées et le pistolet possède dix balles. |
| [Après le tir](recette/arsenal/terrier-ouvert.png) | Depuis le fond du terrier, un tir à 90° à pleine puissance ouvre le toit. Les deux écrans affichent les mêmes cellules modifiées et les 100 PV du hamster. |
| [Saut de sortie](recette/arsenal/terrier-sortie.png) | Le hamster retrouve la surface avec 100 PV. Il peut encore jouer. Le tour et son échéance sont inchangés par le saut. |
| [Terrier au bord de la carte](recette/arsenal/terrier-bord.png) | Le joueur n’a qu’un rebord accessible. L’aide conseille de sauter vers la droite. |
| [Impact contre la paroi](recette/arsenal/terrier-paroi.png) | Dans un second duel, le souffle de sa propre roquette retire 47 PV au tireur. Les deux écrans affichent 53 PV. |
| [Grenade sur téléphone](recette/arsenal/grenade-portrait.png) | Le doigt reste posé sur **Tirer**. La jauge est agrandie et l’utilisateur peut glisser hors du bouton pour annuler. |
| [Pistolet vide](recette/arsenal/pistolet-vide.png) | Les trois hamsters ont partagé les dix balles. L’objet est désactivé au clavier et à la souris. Les deux autres restent disponibles. |

## Contrôler le tir

Les tests de [charge](../e2e/charge.spec.ts) enregistrent les requêtes d’action, y compris les tentatives en double. Pour un contrôle reproductible à la milliseconde près, le test des trois puissances règle temporairement l’horloge de mesure du geste dans un seul navigateur. Le serveur et le second joueur continuent normalement. Les autres parcours utilisent le temps réel.

| Geste | Résultat attendu avec le catalogue par défaut |
|---|---|
| Appuyer et relâcher immédiatement | Une seule roquette, puissance 10 |
| Tenir le bouton de la souris pendant 750 ms | Une seule grenade, puissance 55 |
| Maintenir Espace 1 500 ms, répéter la touche, attendre encore 500 ms | La jauge reste à 100 et le serveur ne reçoit rien avant le relâchement |
| Appuyer sur Espace avec le pistolet | Tir immédiat sans puissance, une seule balle consommée |
| Annuler avec Échap, changer de fenêtre ou interrompre le pointeur | La jauge disparaît et aucune action ne part |
| Écrire dans le chat | Les espaces et les flèches servent à la saisie |
| Maintenir Espace au-delà de l’échéance du tour | Le tour suivant commence sans tir. Après retour au même joueur, il faut un nouvel appui. |

Pour rejouer les contrôles de durée, du chat et des gestes tactiles, lancer `npm run test:e2e -- charge.spec.ts display.spec.ts`. L’expiration complète a été vérifiée séparément en maintenant la touche pendant un vrai tour de 60 s, animations désactivées. Le second joueur a passé son tour et seul un nouvel appui du premier joueur a déclenché un tir.

## Reproduire les essais

1. Dans le dépôt du serveur compatible avec le protocole 2, démarrer une pile réservée aux tests avec `GAME_SEED=5 docker compose up --build -d --wait`. Conserver la fréquence par défaut de 30 %.
2. Dans un clone propre du client, lancer `npm ci` et `npm start`. Attendre la passerelle, puis utiliser un autre terminal pour les tests.
3. Exécuter `npm test` puis `RH_EXPECT_BURROW=1 CAPTURES=/tmp/retro-hamsters npm run test:e2e`. Avec la graine 5, le joueur 1 se trouve dans le terrier en duel sur petite carte. Le scénario vérifie la montée à droite.
4. Pour inverser les rôles, redémarrer la pile serveur avec `GAME_SEED=2 BURROW_CHANCE=100 docker compose up -d --wait`. Dans le client, exécuter `npm run test:e2e -- arsenal -g 'Sortie du terrier'` sans imposer le joueur 1. Le joueur 2 doit remonter à gauche.
5. Pour vérifier le bord gauche, choisir la graine 3 et une fréquence de 100 %, puis créer une petite carte à deux équipes de quatre hamsters. Le premier hamster ouvre le toit. Passer les sept tours suivants. L’aide indique de sauter à droite. Après le saut, les deux écrans doivent afficher ce hamster en surface avec ses 100 PV.
6. Suivre la [procédure des interruptions](../README.md#recette-des-interruptions) uniquement sur une pile isolée.

## Historique du protocole 2.0 avec les terriers agrandis

Les tests ont utilisé le client compilé dans Chromium, la passerelle, le moteur, PostgreSQL et Redis. Un second projet Compose démarré depuis un clone propre a servi aux essais de coupure et aux variantes de carte. L’installation et la compilation du client ont été répétées dans un clone propre avec `npm ci` et `npm run build`.

- **25 tests unitaires réussis** avec `npm test`. Ils couvrent notamment les bornes de puissance, le placement de la jauge sur un terrain dense ou un petit écran, le conseil de saut au bord de la carte, le cadrage d’un saut et le filtrage des versions.
- **24 scénarios Playwright réussis** avec `npm run test:e2e`. Deux processus Chromium indépendants ont vu Léa remporter le duel avec 20 PV, contre 0 pour Hugo. Les essais incluent la rotation de trois hamsters par camp sur 17 tours, une égalité et une victoire à quatre joueurs.
- **Trois variantes de carte vérifiées**. Le second joueur est sorti du terrier à gauche avec la graine 2 et une fréquence de 100 %. Sur la graine 3, le premier hamster des huit est sorti du bord gauche en sautant à droite. Le duel sur une carte sans terrier s’est également terminé par la même victoire sur les deux écrans.
- **Deux essais de reprise réussis** avec `npm run test:recovery`. Une interruption de Redis a annulé la charge en cours. Un nouvel appui a permis de tirer par HTTP. La reprise du flux a synchronisé les deux terrains. La suite couvre aussi le redémarrage de la passerelle et celui du serveur.
- **Un test de diffusion réussi** avec `npm run test:audience`, pour deux groupes successifs de 64 puis 32 spectateurs.

Les essais tactiles utilisent les gestes émulés de Chromium en 390 × 844. Ils couvrent l’annulation par glissement et le relâchement sur le bouton. Aucun appareil physique n’a été utilisé.

---

# Archive de la recette initiale · Protocole 1

Les captures, stocks et résultats ci-dessous documentent l’ancienne interface.

Essais du 16 décembre 2026 sous Linux, Chromium 156.0.8078.79 et Playwright 1.66.0. La passerelle et le client ont été installés ensemble dans un clone propre avec Node.js 24.22.3 et npm 11.19.1. L’API, Redis et PostgreSQL tournaient dans un projet Compose dédié. Les tests navigateur ont utilisé les formulaires, les boutons, le clavier et le terrain interactif. Les contrôles HTTP ont lu les états produits par le jeu.

## Parcours en images

| Étape | Observation |
|---|---|
| [Accueil](recette/accueil.png) | Menu interactif, navigation clavier et slogan de la V1. |
| [Lobby](recette/lobby.png) | Deux joueurs prêts, choix des couleurs et code masqué. |
| [Duel](recette/jeu.png) | Déplacement, viseur, vent, minuteur et inventaire par équipe. |
| [Partie par défaut](recette/jeu-standard.png) | Trois hamsters par camp sur la carte moyenne. |
| [Vue centrée en vol](recette/vol.png) | Vue d’ensemble, cadrage et trajectoire pendant la résolution. |
| [Seize hamsters](recette/seize.png) | Quatre équipes sur la petite carte. |
| [Dernier duel à quatre](recette/finale-quatre.png) et [victoire de Milo](recette/victoire-quatre.png) | Les équipes 1 et 4 éliminées, seuls Milo et Nina continuent de jouer. |
| [Spectateur](recette/spectateur-zoom.png) | Repérage par équipe sur la carte géante. |
| [Écran tactile](recette/jeu-portrait.png) | Commandes sur plusieurs lignes en 390 × 844. |
| [Pause](recette/pause.png), [offre](recette/remplacement.png) et [reprise](recette/reprise.png) | Horloges gelées et confirmation du nom historique. |
| [Flux interrompu](recette/flux-interrompu.png) | Partie suivie par HTTP pendant l’arrêt de Redis. |
| [Résultat de Léa](recette/victoire.png) et [résultat de Hugo](recette/victoire-adversaire.png) | Les deux navigateurs annoncent le même vainqueur. |
| [Égalité](recette/egalite.png) | Dernières équipes éliminées simultanément. |

Les images proviennent de captures Playwright, sans retouche. Les codes privés restent masqués. Les identifiants visibles sont ceux de parties de test éphémères. Les captures n’incluent ni les formulaires remplis ni une console réseau.

## Reproduire les contrôles

Dans un premier terminal du dépôt web, avec l’API déjà disponible, lancer `npm ci` puis `npm start`. Dans un second, vérifier `curl -fsS http://127.0.0.1:5173/health` et lancer les commandes suivantes.

```sh
npm run typecheck
npm test
CAPTURES=/tmp/retro-hamsters npm run test:e2e
npm run test:audience
```

Le test d’audience utilise 96 des 120 admissions spectateur disponibles par adresse et par minute. Réserver les essais de coupure à un projet Compose jetable. Ils arrêtent et redémarrent des services, ce qui efface toutes les parties en mémoire de ce projet.

```sh
RH_TEST_STACK=/chemin/absolu/vers/le/clone-serveur-de-test \
  CAPTURES=/tmp/retro-hamsters npm run test:recovery
```

Pour une vérification manuelle, suivre le [parcours à deux postes](../README.md#première-partie). Seul l’hôte lance la passerelle. Le second poste ouvre l’adresse IPv4 de l’hôte sur le port 5173. Pour la recette courte, chaque joueur effectue un déplacement vers le centre puis tire horizontalement à tour de rôle. Les commandes se figent à la fin et chacun peut revenir à l’accueil.

## Résultats

Le typage, la compilation Vite et celle de la passerelle ont réussi. L’audit npm n’a signalé aucune vulnérabilité connue à la date du contrôle.

| Suite | Résultat et périmètre |
|---|---|
| `npm test` | 14 tests réussis. Répliques, trous, doublons, tampon borné, cadrage, conversion des clics, étiquettes, erreurs filtrées, contrôle des droits et lecteur lent simulé. |
| `npm run test:e2e` | 17 scénarios réussis. Navigateurs Chromium isolés, pile réelle. |
| `npm run test:audience` | 1 test réussi. Dans deux salles successives, 64 puis 32 observateurs réels par WebSocket. Tous ont reçu le changement du joueur. Aucun n’a reçu sa conversation ni le nouvel état privé. |
| `npm run test:recovery` | 2 scénarios réussis en environ 41 s. Deux passerelles, interruption Redis et redémarrage de l’API. |

### Parties terminées

- [Duel de livraison](../e2e/duel.spec.ts). Deux processus Chromium indépendants, création, invitation, confirmation et petite carte avec un hamster par équipe. Léa puis Hugo ont chacun avancé vers le centre. Cinq tirs ordinaires ont abouti à « Victoire de Léa ! », 20 PV contre 0. Les deux écrans ont reçu sept actions résolues, une seule fin et la même révision. Retour à l’accueil vérifié.
- [Manche standard](../e2e/results.spec.ts). Sur la carte moyenne avec trois hamsters par équipe, visée à la souris, tours passés, rotation et éliminations. Après 17 tours, les deux navigateurs ont vu Léa gagner avec 60, 20 et 20 PV face aux trois personnages éliminés.
- [Partie à quatre](../e2e/results.spec.ts). Quatre contextes, un hamster par équipe sur la petite carte. Au tour 12, Milo a gagné avec 20 PV. Les quatre clients ont affiché le même résultat, y compris ceux des équipes déjà éliminées.
- Même suite, deux autres fins. Une minute réelle sans action a donné la main à Noé. Les deux joueurs et le spectateur ont vu sa victoire au tour 6. Une autre manche s’est conclue par une égalité après déplacement à courte distance et élimination simultanée. Aucun état de victoire ni score n’a été injecté.

### Présence et cloisonnement

- [Lobby](../e2e/lobby.spec.ts). Nouveau code commençant par zéro, refus du précédent, cinquième demande refusée, transfert du créateur, nettoyage du lobby vide, mode public puis privé et rejet des commandes spectateur côté serveur.
- [Sessions](../e2e/presence.spec.ts). Après une interruption réseau, l’adversaire voit la place attendue et le temps gelé. Hugo confirme la reprise sous le nom de Léa, garde le tour, les personnages, l’inventaire et le terrain. L’ancienne session revient à l’accueil. Les tests couvrent aussi le retour du titulaire, le rechargement et la perte délibérée de la première réponse HTTP après rotation effective du jeton.
- [Parties parallèles](../e2e/isolation.spec.ts). Quatre contextes dans deux parties actives, contrôle des événements logiques, messages et réactions. Aucun secret d’adaptateur dans les trames observées.
- [Pannes](../checks/recovery.spec.ts). Redis a été arrêté pendant un tour. Les deux joueurs sont restés présents au-delà de 15 s par HTTP. La modification du terrain, le passage du tour et le stock de deux roquettes ont été retrouvés sans doublon. Le flux a repris. Le redémarrage de l’API a ramené les clients à l’accueil avec explication et une nouvelle création a réussi. Le [redémarrage d’une passerelle](../checks/gateway.spec.ts) a préservé le tour et le déplacement antérieur.

### Revue visuelle

Les [tests d’affichage](../e2e/display.spec.ts) et [de cartes](../e2e/maps.spec.ts) couvrent les formulaires, les options, la vue spectateur, les quatre tailles, les couleurs à contraste renforcé et les commandes disponibles sans animation. Les captures ont servi à revoir le tapis de l’accueil, le choix des chiffres, les repères des seize personnages, le cadrage d’un tir à grande distance, les messages de flux et la disposition des commandes en portrait. Formats vérifiés dans Chromium, 1 280 × 720, 1 920 × 1 080 et 390 × 844 avec entrée tactile émulée.

### Du deuxième navigateur à la deuxième adresse

Le duel a aussi été rejoué après un arrêt complet et une relance Compose avec `--pull never --no-build`. Le premier processus Chromium s’exécutait sur l’hôte. Le second s’exécutait dans un conteneur temporaire avec une adresse distincte sur le réseau virtuel et ouvrait `http://<IPv4-de-l’hôte>:5173`. La liaison de commande Playwright restait locale. L’accès à l’application utilisait réellement son port LAN.

Les tests tactiles utilisent l’émulation Chromium. Le deuxième poste physique, les terminaux historiques et les autres moteurs de navigateur restent à vérifier sur place. Les groupes d’observateurs sont des lecteurs réseau Node, sans rendu graphique. Ces essais ne mesurent pas la capacité maximale d’un réseau de salle.
