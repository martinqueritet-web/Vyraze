# Sources

Higher resolution textures can be found from the original source

Birch - https://www.texturecan.com/details/221/
Pine - https://www.texturecan.com/details/588/
Oak - https://polyhaven.com/a/bark_brown_02
Willow - https://polyhaven.com/a/bark_willow_02

# Modifications pour Asphalte
- `lib/tree.js` : ajout d'un attribut `aLevel` (niveau de branche par sommet) pour construire des niveaux de détail ; index 32 bits.
- `lib/textures.js` est remplacé à la construction par un module vide : le jeu fournit ses propres matériaux et textures (réduites à 512 px).
- Licences : code EZ-Tree sous MIT (voir LICENSE) ; écorces Poly Haven (CC0) et TextureCan (CC0) ; feuilles fournies avec EZ-Tree (MIT).
