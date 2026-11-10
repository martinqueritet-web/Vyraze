# Corps humain : origine et licence

Source : projet MakeHuman 1.x (makehumancommunity, dépôt « makehuman », dossier `makehuman/data`).

Fichiers utilisés (uniquement des **assets**, sous **CC0 1.0**, voir `LICENSE-CC0.md`) :
- `3dobjs/base.obj` : maillage de base hm08 (corps, aides cheveux / jupe, yeux, cils) ;
- `rigs/default.mhskel` et `rigs/default_weights.mhw` : squelette et poids de peau ;
- cibles « macro » (genre, âge, masse musculaire, poids, proportions) pour les morphologies.

Le fichier `LICENSE.md` de MakeHuman distingue le **code** (AGPL) des **assets** (CC0). Aucun code MakeHuman n'est inclus ni exécuté : `tools/human/build_human.js` (original) lit ces assets hors ligne et produit `vendor/human_data.js` (géométrie quantifiée, 27 os du jeu, poids, morphes, trois niveaux de détail).
Les vêtements, cheveux, couleurs, visages et animations sont générés par le code du jeu (création originale). Aucune photo de personne réelle n'est utilisée.
meshoptimizer (MIT) sert seulement à la simplification hors ligne et n'est pas embarqué dans le jeu.
