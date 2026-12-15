---
version: 1
slug: "frontend-src-home-jsx"
primary_target: "frontend/src/Home.jsx"
related_targets: ["frontend/src/three/homeWorld.js","frontend/src/styles/home.css","frontend/public/images"]
---

# Homepage

> **Status (2026-11-09): rebuilt.** The previous briefs (Smoke and paper, the Atelier, Nocturne still lifes) are retired. `DESIGN.md` is the visual authority; this brief keeps the homepage's strategy and its direction contract.

## Scope and mode

The first surface of ScentMatch and the film the consultation starts from. Mode: **Persuade**. A visitor should feel the product's identity in one viewport, understand that twelve everyday questions map their taste across six fragrance families, and start the quiz.

## Audience and job

16–25, curious about fragrance, little vocabulary, usually on a phone, quick to spot generic AI-made sites and marketing. Success: they watch the bottle, travel the six families without feeling lost, and press "Begin the quiz", or jump to the catalogue.

## Proof and constraints

- The only figures: 12 questions, 6 families, 48 fragrances, 86 training and 20 held-out responses. No testimonials, users, partnerships or accuracy claims.
- Family words come from `families.js`; the survey wording from METHODOLOGY.md §2. Worlds and the bottle are 3D illustrations, labelled on museum labels with every source and licence.
- No pinning that traps the scroll; every state is a function of scroll position; works without WebGL and under reduced motion.

## Memorable moment

The camera diving into the bottle's liquid and surfacing in the first family's light, then one unbroken shot through six worlds, each carried into the next by a bridge element.

## Open decisions

None for this surface. Match tiers stay out (PRODUCT.md).

## Direction contract

THESIS: A fragrance house's collection seen after hours: one bottle, then six raw-material worlds in their own light, travelled through in one continuous shot. It refuses the category's bottle-on-black-with-gold-serif hero and the product grid, and the playful pastel quiz app.

OWN-WORLD: Nocturne grounds (espresso, night, chocolate), ivory type in one face, General Sans: 300 for statements at heroic size, 400/500 to inform. Family colour exists only as light: dappled sun, caustics, light through petals, raking beams in dust, glow inside resin, warm viscous folds. Museum labels in small caps state what each object is and where it comes from. Plates numbered 01–06 like figures. Ivory pill buttons, bronze underlines, champagne for the current state only.

STORY: The bottle is presented, turned, examined up close; the visitor learns the quiz is twelve everyday questions with no perfume words; the camera dives into the liquid; six worlds pass in fixed order, each holding long enough to read; How it works shows the honest method; the collection proves the fragrances are real; they begin the quiz.

FIRST VIEWPORT: The capped bottle at heroic scale slightly right of centre, bleeding toward the frame's foot, lit by two strip lights on dark honed stone. "The scent of what you already love." in `hero` set across the left, its last word in the second tone; the lead below in two short lines; "Begin the quiz" (ivory pill) beside "Explore the six families" (text link); the museum label at the foot. Phones: the bottle in the upper half, the statement and action below, all in the first screen.

FORM: Code-led (no image generation). Assigned direction 5 of 7 in my ordered list: a natural-history specimen collection of raw materials under vitrine light, translated into the brief-pinned Nocturne world. Raises: one idea per chapter, the image is the label (from the declined cut-paper poster); every value against a visible scale (oscilloscope); one continuous ground line across all six worlds (synth horizon); plates numbered like figures (curved-crease shell); rack focus and type always on the nearest plane (multiplane dawn, competitive). Seed key 949d8d9e. Signature interaction: the scroll-directed bottle sequence and the dive into the families. Motion grammar: filmed camera moves and travelling light, scrubbed with smoothing, holds on every chapter.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
