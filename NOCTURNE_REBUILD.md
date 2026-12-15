# Nocturne rebuild: audit and reference analysis

Written 2026-11-09, before the frontend reconstruction. DESIGN.md stays the visual authority; this file records what was inspected, what the five reference sites contributed, and why each technique was adopted or rejected. The final section is updated at the end of the build with what actually shipped.

## 1. Audit

### What the frontend depends on (preserved unchanged)

| Dependency | Shape the frontend relies on | Source |
|---|---|---|
| `GET /api/quiz` | 12 questions in `number` order; each `{ id, text, selection, options: [{ id, text }] }`; text shown verbatim | API.md §3a, `data/quiz.json` |
| `POST /api/recommendations` | body `{ answers: { q01: ["q01_b"], … } }` (always an array); response `profile` (six families in fixed order with `share`, `level`, `eligible`; `primary_family`, `eligible_families`, `shape`, `signals`), `catalogue_ready`, `top_pick`, `alternatives` | API.md §3b, §5 |
| `GET /api/fragrances` | `verified_on`, `families[{ id, label, count }]`, `fragrances[]` (48 records, 4 men's + 4 women's per family, catalogue order alternating) | API.md §1, §5 |
| Errors | `{ error: { code, message, details? } }`; 422 `invalid_answers` returns to the first bad question; 10 s client timeout; Retry resubmits | API.md §6–7 |
| Images | `image.base` + `-480/-800/-1200` `.avif`/`.jpg`, never wider than `image.width`; credit fields shown with each photograph | API.md §5 |

The frontend never scores. Answers live only in React state. The backend, recommender, SQLite database, quiz definition, catalogue JSON and the training/validation split are not touched by this rebuild (verified before starting: 26 Python tests and 7 frontend tests pass).

### Reused

- `api.js` (the two-function client), `families.js` (family copy, `browse`, `search`, `catalogueHref`, with its tests), `media.js` (the quiz answer photographs and their credits).
- All 48 product photographs, the quiz photographs, the family photographs (now the no-WebGL stills), the Poly Haven lemon and lime scans, the Khronos amber model (geometry only), the studio HDRI, General Sans.

### Replaced

- Every page component and stylesheet, the 3D studio (`stage3d.js`, `bottle3d.js`, `family3d.js`) and the motion system.
- Backup of the previous frontend and documents: `../ScentMatch-backups/frontend-before-nocturne-rebuild-2026-11-09.tar.gz` (outside the repo, because it contains licence-restricted fonts and product photographs that must never be committed).

## 2. Reference analysis

Every site was opened in Playwright (Chrome) at 1440×900 and explored beyond its first screen. What could not be reached is stated.

### A. MotionSites (motionsites.ai)

**Explored:** the gallery, the 3D section and the "Scroll-Driven 3D" detail. Prompts are paywalled, so implementations could not be read; the public preview videos were stepped frame by frame: *Crystal Scroll* (Vaultline), *Car Atelier* (Vantare), *Fin Coin* (Money Talks), *Flower Valley* (Fernhollow) and *Specimen*.

| Technique seen | Where it belongs | Decision |
|---|---|---|
| One persistent hero object travels through every section while the type changes position around it (Crystal Scroll: centred → left → bottom; a glass cube appears around the gem to mark a new chapter) | The bottle across the hero sequence | **Implement.** The bottle is never replaced; each beat moves it, turns it, relights it and recomposes the type around it. |
| Spotlit studio, wet reflective floor, camera push-in on the product, macro detail shot of craftsmanship (Car Atelier: stitching) | Bottle beats 1–2 | **Implement** as the push-in to the atomiser and glass edge. |
| Headline revealed with blur-to-sharp, layered against the product | Hero statements | **Adapt:** a short blur and rise once per beat, no letter-by-letter gimmicks. |
| Object nesting into scroll-revealed text, words filling from grey to white with scroll (Fin Coin) | The manifesto paragraph | **Adapt:** scroll-linked word fill for one paragraph only. |
| Depth of field as a macro lens (Flower Valley) | Bottle macro beat, family close-ups | **Implement** (BokehPass on capable devices). |
| Cursor-reactive glow, firefly particles (Flower Valley) | — | **Reject:** the brief forbids cursor gimmicks and generic particles. |

### B. GetLayers (getlayers.ai)

**Explored:** the homepage, the template library, the 3D-scene and gradient catalogues, and concept descriptions for 35 templates, scenes and gradients. Live demos need an account and were not viewed; static previews of eight templates were examined. A full Taste analysis of the homepage is in `.taste/getlayers.ai/`.

| Finding | Where it belongs | Decision |
|---|---|---|
| Hero object at heroic scale, bleeding off the frame, headline anchored low-left in a light display cut with copy in narrow columns (Laocoön preview) | Hero, family chapters, result reveal | **Implement.** No more small objects inside a vignette pool. |
| "One unbroken shot … sewn together by clouds" (Kumo); a scroll-scrubbed fly-through with statements pinned to corners (House) | The six families | **Implement:** one world, one camera, each transition carried by a bridge element (water, petals, wind, resin, caramel). |
| Gradients defined as physical light phenomena: leaf shadow with sun discs (Komorebi), caustics through a swell (Shoal), fog-dimmed beams (Pharos), a liquid lip (Ichor), brass with warm and cold sides (Tombac), combed flow (Tress) | The six family atmospheres on the homepage and in the catalogue | **Adapt:** each family is lit by its own natural light phenomenon (citrus: dappled sun through leaves; aquatic: caustics; floral: light through petals; woody: raking beams in dust; amber: inner glow through resin; gourmand: slow viscous folds). |
| Taste DNA: weightless statements (General Sans 300, -0.03em), no middle sizes, the work carries the colour, edges lit not lifted | Typography, chrome | **Implement** the first three; lit edges only on the few raised surfaces. |
| Pill-and-panel chrome, mono category tags | — | **Reject** the mono tags (SaaS register). Pills kept for buttons only. |

### C. Lenis (lenis.dev)

**Explored:** the site, its showcase and the full README (setup, the GSAP integration snippet, every setting, nested scroll, anchors, reduced motion, limitations).

**What it does:** about 5 KB, MIT. It intercepts wheel (and optionally touch) input and drives `window.scrollTo` from the main thread with a lerp (default 0.1), so DOM and WebGL move in the same frame. GSAP integration: `lenis.on('scroll', ScrollTrigger.update)`, `gsap.ticker.add(t => lenis.raf(t * 1000))`, `gsap.ticker.lagSmoothing(0)`. It honours reduced motion by default. Documented limits: no CSS scroll-snap, Safari capped at 60 fps (30 in low-power mode), no smoothing over iframes, nested scrollers need `data-lenis-prevent` or `allowNestedScroll`, and touch sync is unstable on iOS before 16.

**Decision: reject.** Its real benefit is keeping 3D glued to scrolling DOM rectangles. This build avoids that dependency: the canvas is fixed and full-bleed, chapter text scrolls in normal flow beside it, and anything that must move with the 3D (the hero type) is driven by the same scrubbed GSAP timeline as the 3D. ScrollTrigger's `scrub` smoothing already turns 100px wheel steps into smooth motion without touching the page's own scroll. Native scrolling keeps the browser's physics on every input, keeps working when WebGL is busy (compositor-thread scrolling), and keeps anchors, find-in-page, keyboard scrolling and the horizontal rails working without configuration. One fewer dependency, one scroll system. Revisit only if 3D ever has to track moving DOM boxes.

### D. ShaderGradient (shadergradient.co)

**Explored:** the site, the live customiser (its URL exposes the whole parameter model: `type` plane/sphere/waterPlane, three colours, noise amplitude, density, frequency, strength and speed, grain, light type and environment preset, reflection, camera polar/azimuth/distance) and the source on GitHub (`@shadergradient/react` 2.4.24, MIT, peer-depends on `@react-three/fiber`).

**How it works:** a subdivided plane or sphere displaced by classic Perlin noise in the vertex shader, coloured by mixing three colours, then run through three.js's physical lighting (environment map plus lights), with a grain pass. The lighting is what makes it read as silk or liquid rather than a flat gradient.

**Decision: adapt the technique, reject the package.** The package needs React Three Fiber (a second rendering model beside our own renderer), ships its own canvas and its custom shaders use chunk names from older three.js. The idea that matters is lit, displaced surfaces: it is rebuilt directly in our r179 renderer as the family backdrops (a slow folded surface lit by each family's key light, so the floral backdrop reads as burgundy silk and the gourmand one as molten chocolate), choreographed by the same timeline as everything else.

### E. Unicorn Studio (unicorn.studio)

**Explored:** the site, the templates gallery (categories: 3D, text, mouse, dither, blur, light, retro, distortion, colour, generative), and the Embed and Performance guides. Copying any template requires an account, so no scene was inspected internally.

**How it works:** scenes are authored in a hosted editor as stacked shader layers and run on a ~50 KB runtime that fetches the published scene by project ID (a JSON export needs the paid plan; the free plan publishes eight scenes with a logo). Each layer is its own shader pass unless flattened.

**Decision: reject the tool, keep its performance lessons.** It would add a second WebGL context, a black box GSAP cannot drive frame-accurately, an account and an external CDN, and a watermark or subscription. Every effect worth having (light rays, grain, soft distortion during transitions) is a few lines of GLSL in our own pipeline. Adopted from its Performance guide: render soft layers (the atmospheres) at reduced resolution, cap ambient-only animation at 30 fps, and keep pixel density at 1–1.5 on phones.

### Skills consulted

- **Three.js skills** (fundamentals, materials, shaders, lighting, postprocessing, performance, loaders, asset pipeline). They target r186; r179 differences that matter here: `RGBELoader` (not `HDRLoader`, which arrives in r180), `PCFSoftShadowMap` still valid, `Timer` available in core. Adopted: HalfFloat composer buffers with MSAA, OutputPass last, `compileAsync` before first frame, shadow updates frozen for static sets, pixel ratio capped.
- **Taste:** existing reports for Lusion, Byredo, Vilhelm and Diptyque, plus the new GetLayers report. "Colour belongs to the object, never to the chrome" reconciles the brief's family environments with the locked palette: family colour lives in light and material; the interface stays one palette.
- **Impeccable:** context and the new-work playbook; code-led build (no image generation available); direction contract in the homepage brief; finish review at the end.

## 3. Typography research

Rendered on the espresso ground at 96px (hero) with a chapter line, navigation, a product name, body text and a button: General Sans 300, Bodoni Moda + General Sans, Instrument Serif + General Sans, Satoshi, Geist, Inter, Helvetica Neue (system). Neue Montreal could not be rendered: Pangram Pangram's licence needs a purchase or sign-up for web use, so it was not downloaded.

- **General Sans** (ITF Free Font License, already self-hosted): the most character among the sans faces (the single-storey-leaning *a*, the open *y*, the warm terminals), calm and light at display sizes, crisp at 12–16px. GetLayers sets its own display headings in it at weight 300.
- Satoshi: close, but rounder and more generic (common on SaaS sites). Geist: reads as developer tooling. Inter: generic UI. Helvetica Neue: lovely, but only installed on Apple devices.
- Bodoni Moda and Instrument Serif: dramatic, but the brief asks to avoid decorative serif overload, and an italic serif accent inside a sans headline is the most common AI-made-site device of the period.

**Decision:** one family, General Sans, art-directed through weight (300 for statements, 400 for reading, 500 for interface), scale (two tiers, no middle sizes), tracking (-0.04em at the largest sizes, +0.14em only on the few uppercase labels) and two-tone ivory.

## 4. What shipped

Recorded 2026-11-09, at the end of the build. Nothing in the backend, the recommender, the quiz data, the catalogue data or the API contract changed; the quiz still submits the same question and option IDs in the same payload.

### Research techniques: implemented, adapted, rejected

| Source | Technique | Outcome |
|---|---|---|
| MotionSites | One persistent hero object recomposed beat by beat | **Implemented.** The bottle carries beats 0–3 and the dive; type is recomposed around it on the same scrubbed timeline. |
| MotionSites | Push-in to a macro detail with depth of field | **Implemented.** Beat 2 pushes in to the atomiser; BokehPass on the high tier only. |
| MotionSites | Wet, reflective studio floor | **Rejected after testing.** A glossy floor caught the rim light as a grey haze over the composition; the floor is honed stone (roughness about 0.9) with a contact shadow. |
| MotionSites | Blur-to-sharp headline reveals | **Adapted:** one short blur-and-rise per beat; no per-letter effects. |
| MotionSites | Scroll-linked word fill for a manifesto paragraph | **Not built.** The rebuilt homepage has no manifesto paragraph; How it works is four short steps. |
| MotionSites | Cursor-reactive glow, firefly particles | **Rejected** (brief: no cursor gimmicks, no generic particles). |
| GetLayers | Object at heroic scale, bleeding off the frame | **Implemented** in the hero, the six chapters and the result reveal. |
| GetLayers | One unbroken shot sewn together by bridge elements | **Implemented:** water rising, petals falling, a gust, a bead of resin, a ribbon of caramel. |
| GetLayers | Gradients as physical light phenomena | **Implemented** as six GLSL atmospheres (dappled sun, caustics, satin folds, raking beams, inner glow, viscous folds), shared by the homepage backdrop, the catalogue rooms, the fragrance page and, as neutral studio light, the quiz and reading pages. |
| GetLayers | Weightless statements, no middle sizes | **Implemented:** General Sans 300 for statements, two tiers. |
| GetLayers | Mono category tags | **Rejected** (SaaS register). Pills kept for buttons only. |
| Lenis | Smooth-scroll library | **Rejected.** Native scrolling plus GSAP ScrollTrigger (`scrub: 1`) as the only scroll coordinator; no pinning, no snapping, no scroll-jacking. |
| ShaderGradient | Lit, displaced surfaces | **Adapted differently than planned:** the folded-silk and molten-chocolate looks are computed procedurally in the atmosphere shader rather than as displaced geometry lit by scene lights. It is cheaper, and one function serves every page. The package itself (React Three Fiber, its own canvas) was not used. |
| Unicorn Studio | The hosted tool | **Rejected** (second WebGL context, account, external runtime). |
| Unicorn Studio | Performance guidance | **Implemented:** atmospheres render at half pixel ratio and 30 fps; phones get the low tier (pixel ratio ≤ 1.25, no bloom or depth of field, half the instances). |

### Built beyond the research, because the build demanded it

- **Contrast made by light, never by scrims.** Every text block was measured against the live, moving backdrop: text hidden, background captured, WCAG ratio of the text colour against the brightest 5% of the background behind it. That covers the six chapter holds at desktop and phone size, all six result reveals, the catalogue rooms, the fragrance page, the quiz, reduced motion and the no-WebGL fallbacks. Four mechanisms bring it to AA: (1) the light falls off toward the side the words sit on, behind the header, and behind the chapter index (finish pass); (2) on portrait screens the room dims while words cross the subject, highlights first; (3) the atmospheres behind reading pages have a luminance ceiling (0.04); (4) over light, secondary text uses ivory-soft through a `--text-mute` token, because ivory-mute only holds 4.5:1 on near-black.
- **The result reveal reuses the homepage's world.** `createHomeWorld({ only })` draws one family's world on the shared stage with no bottle, comes up from the ground in about two seconds, and drifts with scroll.
- **The catalogue's four-then-eight rooms.** Each family opens on two fragrances marketed for men and two for women (first of each in catalogue order), with a drawer to all eight that keeps its own state; search shows every match, and a marketing filter shows each room's four, without drawers. A test asserts the four-then-eight split for every family against the real catalogue.
- **New loading stills** rendered from the live bottle scene (16:10 and 3:5) replace the earlier ivory-design render. Without WebGL, each family's photograph stands on the subject's side and fades toward the words.

### Not done, or known limits

- Per-family stills rendered from the 3D worlds were not produced; the no-WebGL fallback uses the family photographs (credited).
- The rose is procedural; at close range its petals can read as paper rather than tissue.
- On phones, chapter words are taller than the space beneath a subject, so the world dims while they pass; it returns between chapters.
- The Bodoni Moda files remain in `frontend/public/fonts/`, unused; the Khronos "Mosquito in Amber" and "Dead Quiver Branch" models remain in `frontend/public/models/`, unused (and no longer credited, because they no longer appear).

## 5. The 3D reconstruction (2026-11-10)

At the user's direction, all six family worlds were audited in the running site (Playwright, Chrome, real GPU, 1440×900) and rebuilt, together with the way the homepage moves between them. The backend, API, database, recommender, quiz, catalogue data and the bottle act were not changed.

### Audit (before)

| World | What worked | What looked artificial | Decision |
|---|---|---|---|
| Fresh/Citrus | Poly Haven lemon and lime scans; dappled-leaf light | Peel lacquered like plastic; the cut face a flat disc with drawn spokes; leaves barely visible; droplets read as bumps | Scans retained and re-shaded; cut face, leaves, dew replaced |
| Aquatic | Teal light; pebble texture; the shell scan | Stones were glossy black blobs; no sense of water (the surface invisible from above); caustics a floor overlay; the shell a beach object in a river | Rebuilt as an underwater river; stones replaced; shell removed |
| Floral | The idea (a rose on dark water) | Papery, angular, pastel petals cut like card; no thickness, no depth between petals; the "reflection" was a mirrored clone of the rose that showed as a second flower | Rose replaced (new petal generator); true planar reflection |
| Woody | Raking warm light; bark texture | A cartoon disc of wavy concentric rings, overexposed; shavings like paper; orange box "chips"; dust | Replaced: log section with solid (3D) grain, new shavings, resin bead; chips and dust removed |
| Amber | Warm palette | Ellipsoid "eggs" filled with a marble-like noise; read as orange stone or plastic | Replaced: chipped raw amber with physical transmission and sparse inclusions |
| Gourmand | — | Tilted bar with white specular stripes, tubes for pods, a caramel pipe falling from the top of the frame, objects in a row | Replaced entirely |

### Cross-family leakage: root cause and fix

The rose and its petals appeared in Aquatic and Woody for two reasons that compounded:

1. **Neighbouring worlds were drawn whenever the eased family position was not a whole number.** The renderer showed world *i* + 1 for any progress above 0.1% and world *i* for anything below 99.9%, and the position approaches the scroll target exponentially, so after every scroll (and for up to four seconds after a jump or reverse scroll) the next or previous world stayed switched on in its "arriving" or "leaving" pose.
2. **Those off-stage poses put objects into the other world's camera.** All worlds were built around the same origin; Floral's arrival held the rose 1.4 units above its rest and the petals 1.2–2.6 above the water, directly in the Aquatic framing, and its exit "gust" carried them 1.6–2.4 units sideways into the Woody framing. The transitions themselves were also timed so that the next world's objects arrived while the previous chapter's words were still on screen.

**Fix (architecture, in `homeWorld.js`):** exactly one world is drawn per frame, chosen in one place (`t < 0.5` the leaving world, after it the arriving one) and every other world is switched off in the same frame. Each transition is a bridge with its swap at the midpoint, hidden by a full-frame effect in the finishing pass (sinking below the water, surfacing, or a focus pull through a tone of light). Worlds animate only within their own set. Worlds are compiled before they join the scene, so a loading world can never flash. The eased position snaps when within 0.0015 of its target, so a hold is exact.

### What changed in each world

- **Fresh/Citrus.** Peel: waxy rather than lacquered, procedural oil-gland pores in the normal, light glowing through the rind's edges, a hue correction toward lemon under the neutral grade. Cut face: a polar mesh fitted to the scan's actual cross-section (computed from the mesh), domed segments, juice vesicles, membranes, pith and zest, wet and translucent. A twig with three glossy, veined, translucent leaves; dew placed on the peel and leaves; a drop that gathers at a leaf tip, falls and rings the wet slate (reflected). Botanical softbox lighting, dappled key, foliage bokeh behind.
- **Aquatic.** The camera is under the surface. River stones as rounded, slightly boxy pebble shapes with mineral shading (grain, specks, mottling, thin quartz veins); a live caustic texture projected by the sun light (so caustics fall on stones and bed with shadows); soft light shafts; the surface seen from below with Snell's window and total internal reflection; a thread of bubbles; underwater fog on floor and backdrop; a wider lens (42°) so the surface shows.
- **Floral.** A new rose: 34 thick-shell petals (front, back and margin), each cupped across its width, curving over the heart when young, reflexed and rolled at the margin when open, irregular; velvet sheen, faint veins, light through the thin margins, colour deepening to the heart, and an occlusion term baked from each point's depth inside the bloom. Floats on still water with a planar reflection and a faint swell; two fallen petals drift; dew; a ring spreads when the camera surfaces.
- **Woody.** A cedar log section: procedural bark furrows matched exactly to the sawn end, the Poly Haven bark photograph on top; a solid wood texture (one tree: eccentric pith, uneven years, heartwood and sapwood, rays, filtered fibres) so end grain, split face and side grain agree; checks, saw marks, the bark's own cross-section; a split piece; plane shavings that glow when backlit; a bead of resin with its drip. The raking key travels slowly along the grain. Grain is band-limited (filtered by screen derivatives) so it never shimmers.
- **Amber.** Chipped raw amber: a weathered nugget cut by conchoidal fracture planes (with the faint ripples of a chip) into glassy facets, a matte crust where uncut; physically transmissive resin with depth absorption (gold where thin, red-brown where thick); inside, a short march along the refracted ray finds plant filaments, bubbles and disc-shaped sun spangles that flash as the back light swings. Polished black stone mirrors it; the backdrop's glow always sits directly behind the subject.
- **Gourmand.** Distance-field models: a bar snapped in two (moulded squares with sloped shoulders, crystalline matte fracture faces), the broken piece standing behind it, glossy caramel run over the snapped edge into a pool with a drop that forms and falls, coffee beans with their centre cut, oily vanilla pods with a vanillin frost, a cocoa mound and dust. A calmer cocoa backdrop with a caramel glow and soft bokeh.

Shared: per-world softbox environments, per-world grade (neutral; the bottle keeps ACES), planar reflections, a translucency model for thin and soft materials, droplets as sessile caps, a surface-nets mesher for distance fields, a fixed bokeh function (the old one clipped discs into rounded squares, also in the catalogue), and a fix to the floor's far edge (it sampled the backdrop along one row, smearing it into vertical streaks).

### Assets

| Asset | Status |
|---|---|
| Lemon, Lime 01 (Poly Haven, CC0) | Retained, re-shaded |
| Large Pebbles, Chinese Cedar Bark, Black Walnut Veneer 02 textures (Poly Haven, CC0) | Retained |
| Monochrome Studio 02 HDRI (Poly Haven, CC0) | Retained for the bottle only |
| Lambis Shell (Poly Haven, CC0) | Removed from the scene (file left in `public/models/`, unused, uncredited) |
| Rose, stones, cedar round, chips, dust, amber stones, chocolate, caramel ribbon, the shared water | Replaced by new code-built models |

Poly Haven was checked for replacements (models and textures, with thumbnails). There is no rose; its stones and logs are desert or landscape scans that suited neither a river nor a cedar at this scale, so the new models are built in code. No external asset was added.

### Measurements (Apple M6, Chrome, high tier, 1440×900)

| World | At 1× density | At 2× density (pixel ratio 1.75) | Draw calls / frame | Triangles / frame |
|---|---|---|---|---|
| Fresh/Citrus | 60 fps | 60 | 55 | 180k |
| Aquatic | 60 | 60 | 39 | 154k |
| Floral | 60 | 59 | 193 | 489k |
| Woody | 60 | 60 | 35 | 133k |
| Amber | 60 | 41–51 | 30 | 175k |
| Gourmand | 60 | 60 | 32 | 393k |

Phones and four-core machines get the low tier (pixel ratio ≤ 1.25, no reflections, no bloom, 1024 shadows, fewer raymarch steps); the engine steps down further by itself if frames stay slow.

### Tests performed

- A per-frame isolation monitor (every rendered frame checked: at most one world visible, and it is the one the controller reports) through slow forward and reverse wheel scrolling, seven fast flings and every hold in both directions: 3,387 frames on the final code, 0 violations; every hold shows its own world.
- All five bridges captured at 30%, 47% and 70% progress.
- Phone (375×812, 3× density, touch): all six holds, no horizontal scroll. Reduced motion: each chapter shows its world at rest (this exposed and fixed a pre-existing bug: under reduced motion the bottle stayed on screen through all six chapters). No WebGL: the six photographs, no canvas, no errors. Result reveal: only the leading world loads. Catalogue atmospheres render.
- Text contrast measured against the live worlds (text hidden, brightest 5% behind each block) at 1440×900, 1280×800, 768×1024 and 375×812: all 66 chapter blocks pass WCAG AA (lowest 3.5:1 on large display type, 5.0:1 otherwise).
- `npm run lint`, `npm test`, `npm run build`, the 26 Python tests; no console errors or warnings.

### Known limits

- Amber is the heaviest world (a raymarch inside transmissive resin, drawn again in its reflection): about 41–51 fps at Retina density on the test machine.
- The lemon and lime scans use 1K textures; very close views soften.
- The rose's dew is realistically small and reads as fine glints rather than beads.
- Unused files remain: `public/models/shell.glb`, `amber.glb`, `branch.glb`.

## 6. Woody and Gourmand re-modelled (2026-11-15 to 16)

Both worlds are now built offline and loaded as models: `frontend/scripts/worlds` (`lib.mjs` the toolkit, `gourmand.mjs`, `woody.mjs`, `bake.mjs`; `SOURCES.md` lists every texture) bakes each to a GLB with per-vertex ambient occlusion, and `src/three/worlds/gourmand.js` and `woody.js` only give the parts their materials and light. The other four worlds and the bottle were not changed.

- **Gourmand.** Broken dark chocolate (slab, stacked chunk, a piece leaning behind, a fallen shard; moulded squares, rough broken faces), caramel as a coat on it with real thickness and contact angles: a ribbon over the chunk, a rounded lip and runs down its broken face, a pool on the slab and a puddle with a meniscus on the stone. The caramel is transmissive (the chocolate shows through where it is thin, absorption deepens it to red-brown with depth). Coffee beans, two vanilla pods in the foreground, a heap of cocoa. Tempered sheen marked with ambientCG scratches, scuffs and smudges (CC0). Raked from the left in a narrow cone, rim light through the caramel, a darker backdrop.
- **Woody.** A short cedar log lying on its side with its sawn end turned to the lens. The end is a real log end: ambientCG TreeEnd003's opacity gives the log's outline and its displacement the end's relief, and its photograph, normals and roughness cover it. Poly Haven's Japanese Cedar Bark relief is displaced into the bark, ambientCG Wood063's into a split piece standing behind; curled shavings; a transmissive resin bead with a short slump, on the side turned to the lens (the bridge into Amber still closes on it). The key rakes across the sawn end from behind-left and sweeps slowly while the world holds.
- **Shared, opt-in.** A world may set `lens` for a macro depth of field (the existing high-tier BokehPass; only these two do). Baking repairs zero-length normals: they had become NaN in the shader and bloom smeared them into black blocks across the Gourmand frame. Normals are written as 8-bit (KHR_mesh_quantization) and indices as 16-bit where they fit.

Measured on Apple M6, Chrome, high tier: both worlds hold 60 fps at 1× and at 1.75× density. Models: Gourmand 766k triangles, 15.0 MB (7.9 MB gzipped); Woody 434k triangles, 9.6 MB (4.9 MB gzipped). Every chapter text block passes WCAG AA against both live worlds at 1440, 1280, 768 and 375 wide (lowest 4.76:1, normal text over Gourmand at 1280). Lint, unit tests, build and the 26 Python tests pass; no console errors or warnings.

Known limits: the models are heavy (they load lazily, while the world before them is on screen); the depth of field is a simple gather, so it can leave a faint halo at a sharp silhouette; at macro zoom the caramel's lip over the chunk's edge is still a little sheet-like. The Chinese Cedar Bark (old Woody) and Wood061 textures remain in `public/textures/` but are no longer used.

## 7. Final quality pass and the spray (2026-11-16)

The whole site was used end to end in the browser (desktop 1440×900 and 1280×800, tablet 768×1024, phone 375×812): the bottle film, the six worlds and their bridges, How it works, the collection, the close and footer, the catalogue and a family room, the quiz to a result, About and Credits.

- **The spray (new).** On beat 3, as the camera settles in profile, the atomiser is pressed (it sinks 0.042 into the ferrule and rises again) and a fine mist leaves the nozzle: 9,000 droplets and 240 soft puffs drawn as points (5,000 and 150 on the low tier) (`src/three/mist.js`), every one a function of the spray's clock `rig.spray`, which the hero timeline scrubs from 8.1 to 9.7. A cone about thirty degrees across, braked by the air within centimetres, then spreading, turning in eddies, rising slightly and evaporating; each droplet shows the light behind it (the backdrop and the six family lights), so the mist takes their colours. The dive moved from 9.0 to 9.8 to leave it room, and the hero grew in proportion (460 → 496svh; phones 400 → 431svh) so every other beat keeps its scroll distance. Reduced motion: no press, no mist.
- **Worlds brought to one standard.** Fresh/Citrus: a new cut face (irregular segments, translucent septa, packed teardrop juice sacs that glint, albedo and zest), the lemon scan's dark ochre rind lifted to lemon yellow, a stronger dappled key, a quieter backdrop. Aquatic: the water surface now reaches beyond the haze (its far edge had shown as a hard horizontal band); the stones lost their painted-looking veins (a faint soft vein remains) and gained irregular shapes and a thin algae film. Amber: a darker backdrop (it had flooded the frame), a deeper honey glow so the interior keeps its depth, a wider matte crust against the glassy chips, the second piece faceted rather than round. Citrus, Floral and Amber now share the macro lens Woody and Gourmand have; the river keeps its own water's softness.
- **Family pages.** DESIGN.md specifies each family page's head as the family's world and words, but the page showed only the faint catalogue atmosphere behind a column of text. It now opens on the family's own 3D world (drawn alone, as the result's reveal is), the words on the world's open side as in its chapter (below the subject on portrait screens), the room rising over it on a ground of its own; without WebGL the family photograph takes the subject's side.
- **Words against the chrome.** Chapter words scrolling up ran straight through the transparent header's links, and on phones and tablets the chapter bar at the foot drew its label over the words passing beneath it. Words over a world (the chapters, the result's verdict, a family page's head) now dissolve at the header's lower edge and the bar's upper edge (a CSS mask fed two distances on scroll; opacity only), and the bar stands on the `ground-bar` ground the quiz's bar already uses.
- **Site.** The header and the canvas's "covered" state stopped short of the page's end once the collection loaded (a trigger measured before the page grew, and reaching the very bottom counted as leaving it): the header turned transparent over the closing words and the canvas resumed drawing behind the footer. ScrollTrigger now re-measures when the page's height changes, and the cover triggers are undone only by scrolling back above their start.

Contrast, measured against the live worlds (text hidden, brightest 5% behind each block): the homepage chapters at 1440, 1280, 768 and 375, at the hold and a third of a screen either side; then every family page head at the same sizes. It found five real failures, all fixed: Fresh/Citrus notes at 1280 (3.43 → 5.36:1, the subject moved off the words), Amber's description at 1280 and 1440 (3.71 → 4.86:1, a darker backdrop and the world's fall-off brought in line with the others), and Aquatic on its family page at 1280 (4.03 → 5.39:1, the small pebble under the words moved forward). The remaining flags were words in transit under the header or the bar, which the clip above now removes.

Measured (Apple M6, Chrome, high tier): 60 fps at 1× and 1.75× density on the spray and in every world checked. Spray under a fast fling and a slow reverse scrub: 680 frames sampled, the mist visible only inside its window and never over a family world, the actuator always back home. No WebGL: no canvas, the stills and photographs, no errors. Lint, unit tests and build pass; no console errors or warnings.

## 8. The spray as the film's highlight (2026-11-17)

The first spray was easy to miss: about half a screen of scroll, a small, faint sprinkle that read as dust. It is now the bottle film's highlight (`src/three/mist.js`, DESIGN.md → Motion → The spray).

- **Scroll.** The spray window grew from 1.6 to 5.0 timeline units (about 1.8 screens; mist clearly on screen for about 1.3 of them, against about 0.3 before). The dive and everything after it moved later, and the hero grew in proportion (496 → 617svh; phones 431 → 532svh), so every other beat keeps its scroll distance. The six lights' sweep was stretched to keep crossing behind the mist.
- **Stages.** The press (free travel), the burst, the expansion and the dissipation each have their own stretch of scroll; the clock ramps from slow motion to real time. The camera leans in toward the atomiser and drifts while the cloud hangs (rotY fixed, so the nozzle never turns under its own mist); on portrait screens the bottle also moves right so the cloud stays in frame.
- **Look.** A hollow cone whose later droplets feed a rounded head; the jet's haze (many small splats) hands over to the cloud's (fewer, flatter ones); 60,000 droplets on the high tier (20,000 low) give the grain, with glints and depth-of-field discs. Light is forward scattering of the backdrop and the six family lights, plus a little key and room light so the veil reads over dark backdrop.
- **Header.** While the six lights cross, the light now falls off behind the header, highlights first (a new `uTopSoft` in the finish pass; the worlds keep theirs). The strips had dropped the nav links to 1.8:1 (and the wordmark to 1.6:1 on phones) before this; with the longer beat that would have lasted longer.

Measured (Apple M6, Chrome): 60 fps at 1× and 1.75× density through the spray; worst frame inside it 18–19 ms in every scroll run. Real wheel scrolling, frames logged: mist clearly visible for 2.9 s at 400 px/s, 0.98 s at ~1200 px/s, 0.48 s at 2500 px/s, 0.35 s in a 7000 px/s fling and 0.47 s scrolling back at 2500 px/s; the same scroll traces replayed through a model of GSAP's scrub on the old layout give 0.75, 0.30, 0.20, 0.12 and 0.13 s (2.4–3.8× longer now). Never visible over a family world; the actuator always home at either end. Contrast during the spray at 1440, 1280, 768 and 375: every block AA (nav glyphs 7.4–8.5:1, wordmark ≥ 10.5:1, beat-3 words ≥ 7.3:1); the mist itself moves no ratio by more than 0.17. Reduced motion: no press, no mist. `npm test` covers the press returning home and every droplet gone before the window ends.

Seen but not addressed: a one-off pause (0.27–1.2 s) on the first entry into the families after a page load, at the dive, outside the spray.

## 9. Fragrance collections, and a little more spray (2026-11-17)

- **Collections (user-directed).** A step before the quiz asks "Which fragrances would you like to discover?": Men's (marketed for men, plus unisex), Women's (marketed for women, plus unisex) or Show me everything. It never asks for gender and is never scored. The API scores the profile once and runs the unchanged selection rule over each collection's fragrances, so the result page switches collections with no new request; "Explore your families" and a fragrance page's "More {family}" follow the choice, which is kept for the browser tab (answers are never stored; the homepage's "Nothing is stored" now reads "Your answers aren't stored"). The catalogue has no unisex fragrances, so today each collection is the 24 of its positioning, 4 per family, and neither can run short; a short collection would show what it has, say so and offer "Show me everything", never padded from another (exercised in the browser with a trimmed real response).
- **Engine unchanged.** Before any edit, the original API's outputs were recorded for 4,004 answer sets (4 uniform, 4,000 seeded); afterwards every profile, raw share, "everything" pick and reason was identical, every men's and women's list equal to the original full order filtered, and no list held an excluded positioning. The model, catalogue, quiz, `scoring.py`, `select()` and `why()` are byte-identical to before. `backend/test_api.py` keeps a record of the engine's outputs for one answer set per family and checks the 18 family × collection combinations; `recommender/test_catalogue.py` checks the rule, the filtered order, unisex in both and no padding. 33 Python tests pass.
- **In the browser.** All 18 combinations passed through the real quiz (displayed picks equal to the API's list for the collection, only admitted positionings, profile and verdict unchanged by switching, the browse section following the choice), plus navigation, refreshes, the too-few states, the catalogue's filters and search, keyboard operation, 320–1440 widths and no console errors.
- **Spray.** The window grew from 5.0 to 6.0 timeline units (hero 617 → 653svh, phones 532 → 562svh; other beats keep their scroll distances); the clock now runs to 5.2 s with droplets and haze living to 5.0 s and fading later, so the cloud has longer to spread and stays readable to about s 0.88 (0.86 before), and the jet forms a little sooner. Droplet tiers (60,000 / 20,000), look, light and camera unchanged. Clearly visible mist, measured with real wheel scrolling against the previous version's measured runs: 2.9 → 3.6 s at 400 px/s, 0.98 → 1.20 s at ~1,200 px/s, 0.48 → 0.60 s at 2,500 px/s, 0.35 → 0.50 s in a fling, 0.47 → 0.58 s scrolling back. Never over a family world, the actuator always home, 60 fps at 1.75× density, every text block AA during the spray (the mist moves no ratio by more than 0.19).
