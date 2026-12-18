# Client web V1 — Du lobby au résultat

## Direction artistique

La [maquette d’accueil](accueil-reference.png) est la référence de style. Chambre informatique des années 90, moniteur cathodique, Minitel, disquettes et tunnels de hamster. Reprendre les deux mascottes, leurs joues gonflées et les bandeaux contrastés. Palette violet profond, menthe, jaune et orange. Employer un pixel art aux contours nets. Le titre reste **Retro Hamsters** et le slogan **Different hardware. Same chaos.**

La maquette sert de guide. Dessiner des boutons actifs, conserver un focus visible au clavier et éviter de superposer des textes à des libellés déjà incrustés. Ne conserver « Options » que si cette entrée fonctionne. Prévoir un écran large pour vidéoprojecteur et vérifier un portable de 1 280 × 720.

## Écrans

| Écran | Comportement observable |
|---|---|
| Accueil | Créer, rejoindre ou regarder. Conserver les zéros initiaux dans le code à quatre chiffres et l’ID à six chiffres. |
| Création | Le créateur entre son pseudo. Afficher l’ID et le code reçu de façon privée avec un contrôle pour modifier ce dernier. |
| Lobby | Deux à quatre places. Couleurs attribuées par le serveur avec numéros pour le monochrome. Afficher les joueurs prêts et le successeur du créateur. Tailles petite, moyenne, grande, géante. Trois hamsters par défaut. |
| Partie | Délimiter le terrain jouable. Montrer le hamster actif, son équipe, le compte à rebours serveur de 60 s, le vent, les PV et le stock commun. Permettre une vue globale et un retour au personnage sur terrain géant. |
| Attente | Montrer la place attendue et le temps gelé. Une reprise confirmée conserve le pseudo historique de la place et son état. Si l’ancien titulaire revient trop tard, expliquer que la place est occupée. |
| Spectateur | Accès public par ID ou privé par ID et code. Vue plein écran. Aucun ordre de jeu, vote, chat ni réaction. Masquer le code de la partie. |
| Fin | Afficher un résultat visible, identique pour tous, et un retour fonctionnel à l’accueil. |

## Inventaire et déplacements

Sélectionner le lance-roquettes au début du tour. Afficher les roquettes et les grenades illimitées et les dix balles de pistolet partagées par l’équipe. Désactiver le pistolet quand son stock est épuisé. Montrer la puissance pour les roquettes et les grenades et distinguer leurs trajectoires.

Les flèches ← et → déplacent le hamster. Maj avec l’une de ces flèches le fait sauter. Les flèches ↑ et ↓ règlent l’angle. Ces commandes restent utilisables après un clic sur l’inventaire ou sur le réglage de l’angle.

Pour un objet doté de `minPower` et `maxPower`, maintenir Espace ou le bouton Tirer augmente la puissance de façon linéaire en 1,5 seconde. La jauge colorée à côté du hamster actif reste au maximum jusqu’au relâchement. Le client calcule l’entier à envoyer à partir du temps écoulé, indépendamment du nombre d’images rendues. Le serveur reçoit une seule action au relâchement, au format du protocole 2. Le pistolet envoie son action immédiatement, sans champ `power`.

Le joueur peut annuler la charge avec Échap ou en glissant hors du bouton. La charge est locale à son écran et à son tour. Une interruption, un changement de fenêtre ou la fin du tour l’annulent. Les raccourcis laissent la saisie du chat et les dialogues fonctionner normalement.

Le hamster marche ou saute à gauche ou à droite. Dans un terrier intact, indiquer comment ouvrir le plafond sans perdre de PV depuis la position de départ (90°, puissance 100 %). Une fois le plafond détruit, proposer le saut de sortie au prochain tour de ce hamster. Afficher aussi les dégâts du tireur en cas d’impact trop proche. Le client suit les positions et les changements de terrain envoyés par le serveur, y compris si une animation manque.

## Physique et synchronisation

Lire les réglages de `GET /api/v2/physics` pour animer la propagation du souffle autour du point d’impact. Pour la roquette, dimensionner aussi le flash et les étincelles en fonction du rayon du souffle (9 cellules par défaut), indépendamment des dégâts. Afficher l’impulsion du hamster en partant de sa position précédente, puis sa chute depuis `falls[].from` le cas échéant. Une balle fait reculer la cible sans effet de zone. La roquette explose dès le contact. Les dégâts de chute commencent à quatre hauteurs de hamster.

Pour une grenade qui reste sur la carte, le premier rapport décrit le lancer. La trajectoire contient les rebonds et le roulage jusqu’au repos. Afficher le compte à rebours près du projectile et dans le bandeau. Une nouvelle révision signale la détonation sans rejouer le son du lancer. Les PV et le sol restent inchangés pendant la mèche. À la détonation, afficher le terrain reçu et animer les chutes. Les copeaux proviennent uniquement des cellules retirées sur les lignes de `changedRows`. Attendre la décision du serveur pour autoriser le tour suivant. Si un effet manque ou si l’utilisateur a désactivé les animations, appliquer chaque état reçu.

## Adaptateur et tests

Un adaptateur gère plusieurs machines et plusieurs parties. Utiliser une session par joueur, un abonnement mutualisé par partie autorisée et une distribution contrôlée par navigateur. Purger les abonnements inutilisés. Limiter les files d’affichage, ignorer les images dépassées et demander un instantané à la reconnexion. Vérifier en test qu’un navigateur inscrit à A ne reçoit pas les événements privés de B.

Le démarrage local doit relier le client et sa passerelle avec une commande documentée après installation. Indiquer comment fournir l’URL de l’API et l’accès à Redis côté passerelle en utilisant une configuration d’exemple sans secret. Publier les commandes de test dans le README. Les captures de recette ne doivent exposer aucun accès réel.
