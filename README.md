# Lumière en retard

Un site 3D qui part d'une idée simple : chaque étoile que tu vois est une photo du passé.

- **Ton étoile de naissance** : tu entres ta date de naissance, le site trouve l'étoile visible à l'œil nu dont la lumière est partie l'année où tu es né, t'y emmène en vol, puis génère une carte à partager.
- **Reforme la constellation** : tu es lâché dans l'espace, les étoiles d'une constellation sont vues de travers. Tu voles jusqu'au seul point de vue où elles reprennent leur forme. 9 niveaux, dont 2 « ciels extraterrestres ».
- **Explorer** : vol libre entre les étoiles. Touche une étoile pour savoir quand sa lumière est partie et ce qui se passait alors sur Terre.
- **Lumi** (`/lumi/`) : un petit astronaute entièrement codé, sans aucun modèle 3D, qui vit sur une mini-planète. Il marche, saute au jetpack, suit la souris du regard, réagit quand on le touche, salue, danse et ramasse des éclats d'étoile.

Positions réelles de 17 700 étoiles (catalogue [HYG v4.1](https://github.com/astronexus/HYG-Database), CC BY-SA 4.0) et lignes de constellations de [Stellarium](https://github.com/Stellarium/stellarium) (GPL).

## Lancer en local

```bash
npm install
npm run dev
```

## Déployer sur Vercel

1. Sur [vercel.com/new](https://vercel.com/new), importe ce repo.
2. Vercel détecte Vite tout seul (build : `npm run build`, dossier : `dist`). Clique sur **Deploy**.

Aucune variable d'environnement, aucun backend.

## Commandes (Lumière en retard)

| Action | Clavier | Tactile |
|---|---|---|
| Regarder | glisser à la souris | glisser |
| Avancer / reculer | Z S (W S) ou ↑ ↓, molette | boutons ▲ ▼, pincer |
| Gauche / droite | Q D (A D) ou ← → | |
| Monter / descendre | E / C | |
| Plus vite | Maj | bouton ×5 |
| Indice (jeu) | H | bouton Indice |

## Commandes (Lumi)

| Action | Clavier | Souris / tactile |
|---|---|---|
| Marcher | Z Q S D (W A S D) ou flèches | toucher la planète |
| Courir | Maj | |
| Sauter | Espace | bouton Sauter |
| Saluer / danser | 1 / 2 | boutons Saluer / Danser |
| Tourner la caméra | | glisser |
| Zoomer | molette | pincer |
| Faire réagir Lumi | | toucher Lumi |

En local, ouvre `localhost:5173/lumi/index.html` (le serveur de dev renvoie `/lumi/` vers l'accueil). En production, `/lumi/` fonctionne directement.

## Structure

- `src/engine.js` : rendu Three.js (étoiles, Voie lactée procédurale, bloom, traînées de vitesse, caméra inertielle)
- `src/game.js` : le jeu (score de forme basé sur les angles entre étoiles)
- `src/birth.js` : étoile de naissance et carte à partager
- `src/audio.js` : son génératif en Web Audio
- `public/lumi/index.html` : Lumi, page autonome (Three.js chargé depuis jsDelivr), rig articulé et animations procédurales
- `public/stars/` : catalogue d’étoiles préparé, découpé en morceaux recollés au chargement

Par Sid DEGUENON.
