# Retro Hamsters · Client web

*Different hardware. Same chaos.*

Client de référence pour jouer sur le réseau local et regarder une partie. Les commandes passent par l’API REST. L’adaptateur côté serveur web convertit les événements Redis en messages WebSocket pour les navigateurs.

## Référence visuelle

![Deux hamsters devant un Minitel dans une chambre informatique des années 90](docs/accueil-reference.png)

La maquette guide la réalisation de l’écran d’accueil. Utiliser le slogan validé ci-dessus. Les boutons et textes de l’interface devront rester pilotables par le client.

## À lire

- [Instructions de développement](AGENTS.md)
- [Parcours et rendu de la V1](docs/CLIENT-WEB.md)
- [Spécifications de jeu dans le dépôt serveur](https://github.com/MatthieuWevox/retro-hamsters-server/blob/main/docs/Retro-Hamsters-V1.md)
- [Protocole des adaptateurs](https://github.com/MatthieuWevox/retro-hamsters-protocol)

Le client et sa passerelle restent à implémenter. La livraison devra inclure leur démarrage depuis un clone autonome, avec un exemple de connexion depuis un second poste.
