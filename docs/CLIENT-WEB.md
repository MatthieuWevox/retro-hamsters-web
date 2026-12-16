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

Le hamster marche ou saute à gauche ou à droite. Afficher les terriers fermés, le plafond détruit par la roquette et le saut de sortie au tour suivant du hamster. Le client suit les positions et les changements de terrain envoyés par le serveur, y compris si une animation manque.

## Adaptateur et tests

Un adaptateur gère plusieurs machines et plusieurs parties. Utiliser une session par joueur, un abonnement mutualisé par partie autorisée et une distribution contrôlée par navigateur. Purger les abonnements inutilisés. Limiter les files d’affichage, ignorer les images dépassées et demander un instantané à la reconnexion. Vérifier en test qu’un navigateur inscrit à A ne reçoit pas les événements privés de B.

Le démarrage local doit relier le client et sa passerelle avec une commande documentée après installation. Indiquer comment fournir l’URL de l’API et l’accès à Redis côté passerelle en utilisant une configuration d’exemple sans secret. Publier les commandes de test dans le README. Les captures de recette ne doivent exposer aucun accès réel.
