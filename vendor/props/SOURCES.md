# Objets 3D des intérieurs (version 18)

Tous les modèles de ce dossier sont dans le domaine public (CC0 1.0). Aucun ne demande d'attribution ; les auteurs sont cités par courtoisie.

| Dossier | Pack | Auteur | Licence | Preuve |
|---|---|---|---|---|
| `kaykit-furniture/` | KayKit : Furniture Bits 1.0 | Kay Lousberg (kaylousberg.com) | CC0 1.0 | `kaykit-furniture/LICENSE.txt` |
| `kaykit-restaurant/` | KayKit : Restaurant Bits 1.0 | Kay Lousberg (kaylousberg.com) | CC0 1.0 | `kaykit-restaurant/LICENSE.txt` |
| `kenney-food/` | Food Kit | Kenney (kenney.nl) | CC0 1.0 | fiche `*.info.json` de chaque modèle (`"creator": "kenney"`, licence n° 1 = CC0) ; tous les packs Kenney sont publiés en CC0 |

Les sites des auteurs n'étaient pas joignables depuis l'environnement de construction. Les fichiers viennent d'une copie publique des packs d'origine sur GitHub ; la licence a été vérifiée dans les fichiers livrés avec chaque pack.

## Conversion

`node tools/props/build_props.mjs` (dépendances dans `tools/props/package.json` : @gltf-transform, draco3dgltf, pngjs) lit les fichiers glTF et produit `vendor/props_data.js` :

- une géométrie par modèle, positions quantifiées sur 16 bits ;
- couleurs par sommet (la texture-palette KayKit est échantillonnée aux coordonnées UV, les couleurs de matériau Kenney sont reprises telles quelles) ;
- sommets identiques soudés, normales recalculées au chargement (rendu à facettes, style low-poly).

Dans le jeu, `src/02c_props.js` (PropLib) décode ces données et `src/05b_interiors2.js` les place : les petits objets répétés (articles en rayon, vaisselle, livres) sont instanciés, avec un appel de dessin par modèle ; les meubles sont fusionnés dans un seul maillage par pièce.
