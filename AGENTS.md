# Retro Hamsters — Client web et adaptateur

## Priorité

Livrer un duel réellement jouable à deux navigateurs, puis vérifier spectateurs, reprise et parties simultanées. Lire `docs/CLIENT-WEB.md` et regarder `docs/accueil-reference.png`. Dans un environnement multi-dépôts, lire aussi le cahier V1 et la consigne de lancement du serveur, puis le contrat public. Les commandes de développement restent propres à ce dépôt.

## Conventions

- Utiliser TypeScript, React et Vite pour les écrans, Phaser pour la scène. Isoler transport, état répliqué et animation. Prévoir des textes français et des commandes clavier accessibles.
- Les interactions du navigateur utilisent l’API REST. La passerelle web s’abonne à Redis et pousse les événements via WebSocket après contrôle du droit de lecture. Garder tous les accès Redis côté passerelle. Ne jamais placer un secret dans une variable Vite publique, une URL, une capture ou un journal.
- Respecter l’état autoritaire du serveur. L’animation peut interpoler entre deux états connus. Se recaler sur l’état reçu, même si une animation est ignorée. Distinguer une perte de flux, la révocation d’une session et une partie terminée.
- Conserver les dépendances, scripts et fichier de verrouillage dans ce dépôt. Aucun import à partir d’un répertoire frère à l’exécution. Documenter les adresses depuis un deuxième poste du réseau.
- Utiliser des visuels et sons originaux ou fournis pour le projet. Ne pas importer de ressources propriétaires de tiers. Conserver la référence privée dans ce dépôt.
- Mettre à jour le README avec les commandes réellement testées. Ne pas ajouter de compte permanent, d’administration, de campagne ni de tournoi.

## Vérification

Exécuter le typage, la compilation et les tests. Automatiser le duel avec deux contextes Playwright indépendants et les vrais services. Vérifier visuellement accueil, lobby, partie, pause et fin. Fournir le bilan des vérifications et des limites, dont toute dépendance non disponible dans l’environnement.

## Livraison coordonnée

Pour chaque évolution de Retro Hamsters, mettre à jour ensemble le serveur, le protocole et le client web. Vérifier la concordance des schémas et des types, exécuter les tests des trois dépôts et jouer un duel réel jusqu’au résultat. Après validation, fusionner les branches de travail sur `main` via des demandes de fusion dans les trois dépôts.
