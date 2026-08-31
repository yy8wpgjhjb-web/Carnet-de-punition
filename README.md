# Carnet de punitions — installation sur iPhone (nouvelle installation)

Application 100% autonome (React inclus, rien n'est chargé depuis un site
externe) : une fois déposée en ligne et installée, elle fonctionne sans
connexion internet, et tes données restent uniquement sur l'appareil.

## Étape 1 — Créer un nouveau dépôt GitHub (depuis ton Mac)

1. Va sur **github.com** → connecte-toi (ou crée un compte gratuit).
2. Clique sur le **+** en haut à droite → **New repository**.
3. Donne-lui un nom, par ex. `carnet-punitions` → reste en **Public** → ne
   coche aucune case (pas de README, pas de .gitignore) → **Create
   repository**.

## Étape 2 — Déposer les fichiers

1. Sur la page du dépôt vide, clique le lien bleu **« uploading an existing
   file »** au milieu de la page.
2. Glisse-dépose **tout le contenu** de ce dossier — `index.html`,
   `app.compiled.js`, `manifest.json`, `service-worker.js`, le dossier
   `vendor`, le dossier `icons` — pas le dossier lui-même, son contenu.
3. En bas de page, clique **Commit changes**.

## Étape 3 — Activer GitHub Pages

1. Dans le dépôt, va dans l'onglet **Settings** (en haut).
2. Dans le menu de gauche, clique **Pages**.
3. Sous « Build and deployment » → Source : choisis **Deploy from a
   branch**.
4. Branch : choisis **main**, dossier **/ (root)** → **Save**.
5. Attends 1 à 2 minutes, rafraîchis la page : une bannière verte indique
   l'adresse, du type `https://ton-pseudo.github.io/carnet-punitions/`.

## Étape 4 — Installer sur l'iPhone

1. Ouvre cette adresse **dans Safari** (uniquement Safari, pas Chrome).
2. Vérifie que l'app s'affiche bien, en plein écran de ton iPhone.
3. Appuie sur le bouton **Partager** (carré avec une flèche vers le haut).
4. Choisis **« Sur l'écran d'accueil »** → **Ajouter**.

Tu as alors une icône « Punitions » sur ton écran d'accueil, qui ouvre l'app
en plein écran, fonctionne **sans connexion internet**, et garde tes données
directement sur le téléphone.

## En cas de souci

Si l'app reste bloquée sur « Chargement du carnet… », vérifie que tous les
fichiers (y compris les dossiers `vendor` et `icons` avec leur contenu) ont
bien été déposés ensemble, à la racine du dépôt. Au bout de 4 secondes, un
message d'erreur explicite s'affiche si quelque chose manque.

## Pour les mises à jour futures

Si je te transmets une nouvelle version, pas besoin de recréer un dépôt :
dépose simplement les nouveaux fichiers sur le même dépôt (Add file → Upload
files, en remplaçant les fichiers existants), puis rouvre l'app une fois
sur l'iPhone avec le wifi activé — elle récupère la mise à jour
automatiquement, sans toucher à tes données.

⚠️ Ne supprime jamais les données du site dans Safari (Réglages → Safari →
Effacer historique et données de site web) : ça effacerait aussi les
données de l'app. Pense à exporter une sauvegarde de temps en temps depuis
Réglages → Sauvegarde des données.
