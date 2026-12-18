# Retro Hamsters · Client web V1

*Different hardware. Same chaos.*

Jouer à deux, trois ou quatre dans une chambre informatique des années 90. Le client contient l’interface React, le plateau Phaser et la passerelle Node.js qui relie les navigateurs au service de jeu. Consulter les [captures et résultats de recette](docs/RECETTE.md).

## Déploiement HTTPS sur Scaleway

Suivre le [guide du serveur](https://github.com/MatthieuWevox/retro-hamsters-server/blob/main/deploy/README.md) fourni avec l’archive de déploiement. Dans les deux dépôts voisins, exécuter `./deploy/scaleway` depuis le serveur. Caddy relaie l’interface, l’API publique et `/stream` vers la passerelle. Elle seule dialogue avec le moteur et Redis pour le compte des navigateurs. La même origine HTTPS sert le jeu et les événements WebSocket sécurisés.

Le [Dockerfile](Dockerfile) compile les ressources avec Node 24, puis installe la passerelle dans une image sans outils de développement. Phaser, React et les polices sont intégrés au client par Vite. Conserver les dépendances de développement pour compiler. La commande `npm run serve` utilise les fichiers déjà construits.

## Lancement

Utiliser le serveur et les adaptateurs compatibles avec le protocole **2.2**. Le format des commandes et des messages V2 reste inchangé. La [minuterie de grenade](https://github.com/MatthieuWevox/retro-hamsters-protocol/blob/main/docs/PROTOCOLE-V2.md#souffle-recul-et-minuterie) produit deux rapports pendant la résolution du tir.

Sur l’hôte, démarrer d’abord le [serveur de jeu](https://github.com/MatthieuWevox/retro-hamsters-server) de la même version avec `docker compose up --build` dans son propre dossier. Attendre la réponse `{"ok":true}` de [sa sonde](http://127.0.0.1:3100/health/ready).

Depuis ce dépôt web avec Node.js 24 et npm, exécuter les deux commandes suivantes. Aucun fichier de configuration n’est nécessaire quand le serveur et la passerelle tournent sur le même hôte.

```sh
npm ci
npm start
```

`npm start` vérifie les types, construit les ressources locales et démarre la passerelle. Lors des lancements suivants, `npm run serve` réutilise la dernière compilation. Après installation et construction, les images, polices et sons restent disponibles hors Internet.

- Sur l’hôte, ouvrir [http://127.0.0.1:5173](http://127.0.0.1:5173).
- Depuis un second poste, ouvrir `http://<IPv4-de-l’hôte>:5173`, par exemple `http://192.168.1.20:5173`. Utiliser l’adresse de la machine où tourne cette passerelle. Autoriser TCP 5173 depuis le réseau local de confiance. Les noms de services Docker restent internes.
- Pour essayer sur un seul ordinateur, ouvrir deux profils de navigateur ou une fenêtre privée indépendante. Le jeton individuel est conservé dans `sessionStorage` pour retrouver la partie au rechargement de cet onglet.

## Première partie

1. **Créer** avec un pseudo. Communiquer l’ID de six chiffres et le code de quatre chiffres en privé. **Afficher** révèle le code au créateur, **Modifier** permet de le remplacer. Les zéros initiaux comptent.
2. Sur le deuxième poste, **Rejoindre** avec son pseudo et les deux valeurs. Pour observer, choisir **Spectateur** et saisir l’ID, ainsi que le code si l’accès est privé. Le spectateur peut entrer en cours de jeu.
3. Choisir la couleur de son équipe. Le créateur règle l’effectif commun (1 à 4), la carte et l’accès spectateur. Toute modification de taille ou d’effectif remet les confirmations à zéro. Tous les joueurs choisissent **Je suis prêt**, puis le créateur **Lancer la partie**.
4. La flèche jaune marque le hamster actif. Chaque étiquette indique le numéro d’équipe puis le numéro de hamster. Un tour dure 60 secondes. Sélectionner l’objet et viser en cliquant sur le terrain ou en réglant l’angle. Pour la roquette ou la grenade, maintenir **Espace** ou le bouton **Tirer**, puis relâcher. Le **lance-roquettes** est sélectionné au début de chaque tour. Les roquettes et grenades sont illimitées. L’équipe partage **10 balles** de pistolet. Un tir au pistolet accepté dépense une balle, même s’il manque sa cible. Un tir accepté clôt le tour. **Passer** le termine sans tir.
5. Pour une première manche courte, choisir **Petite** et **1** hamster. Avancer vers le centre avec les flèches. Le vent dévie les roquettes. Les grenades rebondissent deux fois au maximum. Les roquettes et les grenades creusent le sol en explosant. La dernière équipe vivante gagne.

**Tirer et se protéger**

- La **roquette** explose dès l’impact. Son souffle peut projeter le tireur comme ses adversaires, dans un rayon de 9 cellules par défaut. Les dégâts peuvent porter plus loin.
- La **grenade** rebondit sur le terrain et sur les hamsters, roule et finit par s’immobiliser. Son compteur démarre au lancer, même si elle reste en l’air. Elle explose après 3 secondes sur la carte, avec un souffle de 11 cellules. Elle creuse un cratère de 9 cellules de rayon et peut faire tomber les hamsters qui perdent leur appui. Si elle sort du plateau, elle disparaît. Le bandeau affiche le décompte même quand les animations sont coupées.
- La balle du **pistolet** repousse uniquement sa cible, jusqu’à 3 cellules. Attention au bord des falaises.
- Une chute de **4 hauteurs** de hamster (32 cellules) coûte 5 PV. Chaque demi-hauteur complète en plus coûte encore 5 PV. Seul le dénivelé entre le départ et l’arrivée compte. Le saut à plat reste sans danger.

Les paramètres ci-dessus sont ceux du catalogue initial. La passerelle expose la lecture de `GET /api/v2/physics`. Le serveur décide de chaque position et de chaque perte de PV. Si la trajectoire manque après une reconnexion, le client applique l’état courant et attend la suite du tour.

**Sortir d’un terrier** — Un hamster peut commencer enfermé sous terre. Depuis la position de départ, viser le plafond à 90° et maintenir **Espace** jusqu’à 100 %. Au relâchement, la roquette ouvre le toit sans blesser le hamster et le tour se termine. Lorsque ce hamster rejoue, sauter vers un rebord libre avec **Maj + ←** ou **Maj + →**. Il peut encore jouer après le saut. Attention aux parois proches, le souffle peut blesser le tireur.

| Entrée | Effet |
|---|---|
| ← et → | Avancer à gauche ou à droite. Maintenir un bouton de déplacement pour marcher. |
| Maj + ← ou Maj + → | Sauter à gauche ou à droite sans terminer le tour |
| ↑ et ↓, clic ou toucher du terrain | Régler l’angle. Cliquer sur la cible règle aussi le sens. |
| X | Inverser le sens |
| 1, 2 et 3 | Choisir le lance-roquettes, la grenade ou le pistolet |
| Espace ou bouton Tirer | Charger la roquette ou la grenade en maintenant, puis tirer en relâchant. Le pistolet tire dès l’appui. |
| Échap ou glissement hors du bouton Tirer | Annuler la charge sans terminer le tour |
| F et V | Centrer le hamster actif ou revenir à la vue globale |
| Bouton d’équipe | Repérer les survivants de cette équipe l’un après l’autre |
| Tab, Entrée et Échap | Parcourir, confirmer, fermer une fenêtre |

**Doser un tir** — À côté du hamster, la jauge passe progressivement de 10 à 100 % en 1,5 seconde avec les règles par défaut. À mi-course (0,75 s), elle indique 55 %. Elle reste pleine tant que tu maintiens la commande. Seul le relâchement envoie le tir. Sur écran tactile, garde le doigt sur **Tirer** pour charger et glisse en dehors pour annuler. Si tu as sélectionné un autre hamster avec le bandeau des équipes, la caméra revient sur le tien au début de la charge.

**Clavier** — Dans les commandes de jeu, les flèches et Espace conservent leur rôle après sélection d’un objet ou réglage de l’angle. Utilise Entrée pour activer le bouton ciblé par Tab. Les raccourcis du jeu sont suspendus pendant la saisie d’un message ou dans une boîte de dialogue. La perte du focus, l’ouverture de l’aide, la déconnexion ou la fin du tour annulent la charge.

Le mode rapproché affiche une vue d’ensemble avec le cadre de la caméra. Le menu **Options** et l’aide en jeu permettent de couper les sons et les animations. L’état reste jouable avec les animations désactivées. Le plein écran dépend de l’API du navigateur. Les joueurs peuvent échanger des messages et des réactions éphémères. Les spectateurs n’y ont pas accès.

### Revenir après une coupure

Une perte du flux temps réel déclenche une nouvelle souscription et une lecture HTTP. Les battements de présence continuent toutes les 5 secondes. En cas de perte du réseau du joueur pendant 15 secondes, la manche se fige au tour de la place absente. La reconnexion du même onglet reprend le tour si la place lui appartient encore.

Pour remplacer un absent, choisir **Rejoindre**, saisir les accès de la partie puis confirmer le nom proposé. Le remplaçant garde le pseudo, les personnages, les PV, les réserves et les chronomètres de la place. Un départ explicite libère immédiatement la place et invalide le jeton. En cas de redémarrage du service de jeu ou de reprise par une autre personne, l’écran d’accueil explique pourquoi la session a pris fin.

## Configuration de la passerelle

Copier [.env.example](.env.example) en `.env` uniquement pour changer les adresses. L’environnement du processus prime sur le fichier.

| Variable | Défaut | Usage |
|---|---|---|
| `API_URL` | `http://127.0.0.1:3100` | Origine du serveur HTTP, sans `/api/v2` |
| `REDIS_HOST` | `127.0.0.1` | Adresse du service Redis, côté Node |
| `REDIS_PORT` | `6379` | Port de lecture Redis |
| `WEB_HOST` | `0.0.0.0` | Interfaces d’écoute de `npm start`. Employer `127.0.0.1` pour jouer uniquement sur l’hôte. |
| `WEB_PORT` | `5173` | Port de la passerelle et des fichiers statiques |

Si les services de jeu sont sur un autre ordinateur, configurer `API_URL` et `REDIS_HOST` avec son adresse LAN, publier les ports correspondants sur cette interface côté serveur et les limiter à l’adresse de la passerelle. L’inscription de l’adaptateur est automatique. Aucun jeton ni secret Redis dans `.env`, dans Vite ou dans le navigateur. Les transports locaux sont en clair. Réserver la configuration par défaut à une salle de confiance.

## Développement et tests

```sh
npm run typecheck
npm run build
npm test
npm run dev
```

`npm run dev` lance Vite sur le port 5173 et l’adaptateur de développement sur `127.0.0.1:3200`. Arrêter la version de production avant d’utiliser ce même port. La version compilée se lance avec `npm run serve`. Sa sonde est [http://127.0.0.1:5173/health](http://127.0.0.1:5173/health).

Pour Playwright, laisser l’API, Redis et le client démarrés. Le test utilise `CHROMIUM_PATH` s’il est fourni, puis `/usr/bin/chromium` s’il existe. Sinon installer le navigateur de Playwright avec `npx playwright install chromium`. Les tests utilisent les vrais services. Le duel lance deux processus Chromium isolés et compare le gagnant sur les deux écrans.

```sh
npm run test:e2e
CAPTURES=/tmp/retro-hamsters npm run test:e2e -- duel
CAPTURES=/tmp/retro-hamsters npm run test:e2e -- charge.spec.ts display.spec.ts
```

Pour vérifier le scénario avec terrier, démarrer une pile de recette avec `GAME_SEED=5 docker compose up --build` et la probabilité par défaut de 30 %. Exécuter `RH_EXPECT_BURROW=1 CAPTURES=/tmp/retro-hamsters npm run test:e2e -- arsenal`. Ces tests contrôlent le retour à la surface, le souffle, la minuterie et le cratère de la grenade sur trois écrans, les réserves et la reprise de session pendant la mèche.

`WEB_URL` change l’origine testée. `RH_PEER_WEB_URL` permet au second navigateur du duel de prendre une autre adresse. `RH_PEER_WS` permet de piloter un second Chromium déjà lancé par un serveur Playwright de même version, via une connexion de contrôle privée. En l’absence de ces variables, les deux navigateurs sont lancés localement. Les captures sont facultatives, sans trace ni vidéo des formulaires remplis.

Pour contrôler une arrivée groupée, lancer `npm run test:audience` sur une pile de recette disponible. Ce test Node ouvre de véritables WebSocket sur la passerelle, dans deux salles successives de 64 puis 32 observateurs. Il vérifie la réception du dernier changement, l’absence de messages sociaux côté spectateur et la révocation collective lors du passage en privé. Il effectue 96 admissions sur les 120 autorisées par minute pour une adresse source.

### Recette des interruptions

Sur une pile **réservée aux tests** uniquement, après `npm run build`, fournir le répertoire du projet Compose temporaire. Cette suite arrête Redis, le redémarre, puis redémarre l’API. Toutes les parties de cette pile sont perdues. Elle vérifie aussi la reprise après redémarrage d’une passerelle indépendante.

```sh
RH_TEST_STACK=/chemin/absolu/vers/le/clone-de-recette npm run test:recovery
```

## Découpage

- [gateway](gateway) valide l’origine WebSocket et l’accès par session, mutualise un abonnement par instance, limite la file de chaque lecteur et coupe les sorties trop lentes. Les requêtes de jeu utilisent REST, avec une liste de routes fermée.
- [src/net](src/net) renouvelle la session, compare les révisions et reconstruit une vue cohérente après perte. Un accusé ne réapplique jamais une action.
- [src/components](src/components) porte les écrans et commandes. [src/game](src/game) dessine et anime des transitions entre états confirmés. [shared/contract.ts](shared/contract.ts) est généré depuis le [protocole public](https://github.com/MatthieuWevox/retro-hamsters-protocol). Aucun import d’un autre dépôt au lancement.
- L’accueil utilise [la maquette fournie](docs/accueil-reference.png) avec un tapis et des contrôles interactifs. Le décor de jeu a été créé pour cette V1. Sprites, icônes, terrain et effets sonores sont produits localement. Les [licences](public/licences) accompagnent les bibliothèques et les polices distribuées.
