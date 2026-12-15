# The stills studio

Rendered still images for four quiz screens (the collection step and questions 7, 9 and 12), made with the site's
own three.js renderer and finishing pass. Development only: nothing in this folder ships to the browser except the
encoded images in `public/images/collection/` and `public/images/chapters/`.

| Scene | Screen | What it renders | States |
|---|---|---|---|
| `scenes/collection.js` | Collection step | Men's: a smoked, chamfered flacon on stacked basalt, a blade of tobacco light across walnut battens. Women's: a fluted crystal flacon of blush liquid on a black mirror, a rose and petals, a rose-champagne halo. Everything: both flacons with the house bottle on two levels of basalt, the two lights meeting. Portrait plates and wide bands (phones). | `rest` (low light), `lit` (key light up: what choosing does) |
| `scenes/room.js` | Q7 | One plaster room seen from inside; the light through its doorway. | `rest` (door shut), `a` crisp neutral, `b` soft warm, `c` through a lattice, `d` door ajar |
| `scenes/reach.js` | Q9 | The homepage film's own bottle and mist (`src/three/homeWorld.js`), in profile; the family lights stay off. | `rest` (before the press), `a`–`d` the mist carrying further |
| `scenes/line.js` | Q12 | One basalt ledge as four frames joined edge to edge (`setViewOffset`); a row of the same flacon, the front one departing further. | per frame: `rest`, `lit` |

Every bottle is an unbranded illustration modelled for ScentMatch (not a product in the collection). Each answer's
frame is the same set and light with only what the question asks about changed, so no picture is the "better" answer.

## Sources

| Asset | Source | Licence | Used for |
|---|---|---|---|
| Painted Plaster Wall (2K: diffuse, normal, roughness), `sources/` | Poly Haven, <https://polyhaven.com/a/painted_plaster_wall> | CC0 | Q7: the room's walls and floor |
| Black Walnut Veneer 02 | Poly Haven (already in `public/textures/`) | CC0 | Collection, Men's: the batten wall |
| The rose and petals | `src/three/worlds/floral.js` (modelled in code) | ScentMatch | Collection, Women's and Everything |
| The house bottle and its mist | `src/three/bottle.js`, `src/three/mist.js` (modelled in code) | ScentMatch | Collection (Everything), Q9 |
| Studio HDRI "Monochrome Studio 02" | Poly Haven (already in `public/env/`) | CC0 | Q9 (the homepage world's lighting) |

Everything else (flacons, basalt, the room, door, lattice, lamps and haze, softbox studios) is modelled in code here.

## Rebuild

With the Vite dev server running (`cd frontend && npm run dev`):

1. Open `http://localhost:5173/scripts/stills/?scene=<collection|room|reach|line>`; the page title becomes `ready:<scene>`.
2. `window.studio.shoot(shot, width, height, 2)` returns a PNG data URL of a frame rendered at twice that size;
   `window.studio.shots` lists the shots. `shoot.js` drives the full list from Playwright and saves into `out/`
   (`playwright-cli run-code --filename=frontend/scripts/stills/shoot.js`, from the repository root).
3. `.venv/bin/python -I frontend/scripts/stills/encode.py` downsamples (Lanczos) and writes AVIF and JPEG into
   `public/images/`.
