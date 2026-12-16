# Recette web · Arsenal et terriers

## Parcours en images

| Écran | Comportement observé |
|---|---|
| [Départ dans un terrier](recette/arsenal/terrier.png) | Le toit est fermé. Le lance-roquettes est sélectionné. Les roquettes et grenades sont illimitées et le pistolet possède dix balles. |
| [Après le tir](recette/arsenal/terrier-ouvert.png) | Le toit a disparu. Le hamster est toujours dans le creux. Les deux écrans voient les mêmes cellules modifiées. |
| [Saut de sortie](recette/arsenal/terrier-sortie.png) | Le hamster retrouve la surface avec 60 PV. Il peut encore jouer. Le tour et son échéance sont inchangés par le saut. |
| [Grenade sur téléphone](recette/arsenal/grenade-portrait.png) | Les commandes de saut sont séparées de la marche. La sélection de la grenade permet de régler sa puissance. |
| [Pistolet vide](recette/arsenal/pistolet-vide.png) | Les trois hamsters ont partagé les dix balles. L’objet est désactivé au clavier et à la souris. Les deux autres restent disponibles. |

## Reproduire les essais

1. Dans le dépôt du serveur compatible avec le protocole 2, démarrer une pile réservée aux tests avec `GAME_SEED=5 docker compose up --build -d --wait`. Conserver la fréquence par défaut de 30 %.
2. Dans un clone propre du client, lancer `npm ci` et `npm start`. Attendre la passerelle, puis utiliser un autre terminal pour les tests.
3. Exécuter `npm test` puis `RH_EXPECT_BURROW=1 CAPTURES=/tmp/retro-hamsters npm run test:e2e`. Avec la graine 5, le joueur 1 se trouve dans le terrier en duel sur petite carte. Le scénario vérifie la montée à droite.
4. Pour inverser les rôles, redémarrer la pile serveur avec `GAME_SEED=2 BURROW_CHANCE=100 docker compose up -d --wait`. Dans le client, exécuter `npm run test:e2e -- arsenal -g 'Sortie du terrier'` sans imposer le joueur 1. Le joueur 2 doit remonter à gauche.
5. Suivre la [procédure des interruptions](../README.md#recette-des-interruptions) uniquement sur une pile isolée.

Les tests du client compilé ont utilisé Chromium avec la passerelle, le moteur, PostgreSQL et Redis réels. Les deux directions de sortie ont été contrôlées, y compris les animations et la reconnexion après le saut. Le duel utilise deux processus Chromium indépendants. Le scénario des grenades vérifie les événements reçus sur trois écrans, dont celui d’un spectateur. Les essais mobiles utilisent des fenêtres et des interactions tactiles émulées.

Les 20 scénarios Playwright ont réussi après réinstallation du client depuis un clone propre. Ils incluent un duel jusqu’à la victoire avec départ souterrain, une égalité, une manche à trois hamsters par camp et une victoire à quatre joueurs. Le duel en surface a également été rejoué avec `BURROW_CHANCE=0`. Un second duel enregistré en sept tours a employé les trois objets et le saut. Les deux navigateurs ont vu Léa gagner avec 20 PV, contre 0 pour Hugo.

Les 19 tests unitaires couvrent notamment les collisions du viseur et des étiquettes, le cadrage d’un saut, les contacts de la grenade et le filtrage des versions. La première recette a révélé un refus de la réponse `PrivateCode` lors du transfert d’hôte. Après correction, le nouvel hôte retrouve le code à quatre chiffres avec son zéro initial. Les deux tests de reprise après interruption et le test d’audience (64 puis 32 spectateurs) sont passés.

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
