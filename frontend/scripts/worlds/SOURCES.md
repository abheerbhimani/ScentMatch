# Sources for the baked family worlds

Every texture the Woody and Gourmand worlds use is CC0 (public domain). The originals sit in `sources/` exactly as
downloaded. `prepare_textures.py` only resizes and re-encodes them (into `public/textures/` for the browser and
`maps/` for the bake). Nothing is retouched.

| Asset | Source | Licence | Used for |
|---|---|---|---|
| TreeEnd003 (2K: colour, normal, roughness, opacity, displacement) | ambientCG, <https://ambientcg.com/a/TreeEnd003> | CC0 | Woody: the log's sawn ends. The photograph covers them; the opacity gives the log's outline and the displacement its relief. |
| Wood063 (2K: colour, normal, roughness, displacement) | ambientCG, <https://ambientcg.com/a/Wood063> | CC0 | Woody: the split face (its relief is displaced into the model) and the shavings. |
| Wood061 (2K colour) | ambientCG, <https://ambientcg.com/a/Wood061> | CC0 | Prepared but not currently used. |
| Japanese Cedar Bark (2K: diffuse, normal, roughness, displacement) by Charlotte Baglioni | Poly Haven, <https://polyhaven.com/a/japanese_cedar_bark> | CC0 | Woody: the bark. Its displacement is the bark's relief in the model. |
| Scratches003, SurfaceImperfections013, Fingerprints001 (1K colour) | ambientCG, <https://ambientcg.com/a/Scratches003>, <https://ambientcg.com/a/SurfaceImperfections013>, <https://ambientcg.com/a/Fingerprints001> | CC0 | Gourmand: fine scratches, scuffs and smudges in the tempered chocolate's sheen, packed into one texture (R, G, B). |

The stage floor's Black Walnut Veneer 02 (Poly Haven, CC0) is loaded by `src/three/homeWorld.js` and was not
re-processed here.

Rebuild everything from the repository root:

```sh
.venv/bin/python -I frontend/scripts/worlds/prepare_textures.py   # textures and bake maps
cd frontend && node scripts/worlds/bake.mjs                        # both models (add --fast while shaping)
```
