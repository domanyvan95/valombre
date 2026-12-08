# Valombre — Survivants en ligne

Jeu de survie en pixel art (fantasy médiévale), en solo ou en coopération en ligne jusqu'à 4 joueurs.

## Contenu du dossier

- `server.js` : le serveur de jeu (salons à code, simulation de la partie)
- `package.json` : la fiche du projet pour Node.js
- `index.html` : le jeu affiché dans le navigateur
- `core.js` : les règles du jeu, partagées par le serveur et le mode solo

## Mise en ligne sur Render (gratuit)

1. Crée un compte sur github.com, puis un nouveau dépôt nommé `valombre`.
2. Dans le dépôt, clique sur « uploading an existing file » et dépose **le contenu** du dossier (server.js, package.json, package-lock.json, README.md, index.html, core.js). Valide avec « Commit changes ».
3. Crée un compte sur render.com en te connectant avec GitHub.
4. Sur Render : **New +** → **Web Service** → choisis le dépôt `valombre`.
5. Réglages :
   - Language : **Node**
   - Build Command : `npm install`
   - Start Command : `npm start`
   - Instance Type : **Free**
6. Clique sur **Create Web Service** et attends la fin du déploiement (2 à 5 minutes).
7. Ton jeu est en ligne à l'adresse affichée en haut de la page Render (du type `https://valombre-xxxx.onrender.com`).

À savoir : avec l'offre gratuite, le serveur s'endort après 15 minutes sans joueur. La première ouverture prend alors 30 à 60 secondes.

## Jouer à plusieurs

1. Un joueur ouvre le site, choisit son pseudo et son héros, puis clique sur **Créer une partie en ligne**.
2. Il donne le **code à 4 lettres** affiché aux autres.
3. Les autres ouvrent le même site, tapent le code et cliquent sur **Rejoindre**.
4. L'hôte clique sur **Lancer la partie**.

Un lien direct marche aussi : `https://ton-site.onrender.com/?code=ABCD` remplit le code automatiquement.

Règles en coopération : l'XP de chaque monstre tué est donnée à tous les joueurs. Un joueur à terre se relève si un allié reste 2,5 secondes à côté de lui. La partie s'arrête quand toute l'équipe est à terre. Seul l'hôte peut changer la vitesse ou mettre la partie en pause.

## Tester sur ton ordinateur (facultatif)

Avec Node.js installé : `npm install` puis `npm start`, et ouvre http://localhost:3000
