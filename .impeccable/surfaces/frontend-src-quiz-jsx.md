---
version: 1
slug: "frontend-src-quiz-jsx"
primary_target: "frontend/src/Quiz.jsx"
related_targets: ["frontend/src/styles/quiz.css","frontend/scripts/stills"]
---

# The quiz: collection choice and three art-directed questions

> **Status (2026-11-20): built and reviewed.** Collection plates, Q7 room, Q9 reach and Q12 line shipped as rendered stills (frontend/scripts/stills, README there). Impeccable finish review returned *rebuild* on Q12's renders plus four fixes (check discs replaced by the hairline and "Chosen" tag, Q12 copy, Q9 frame shown uncropped beside a vertical gauge from 960px, all three collection names in the first phone screen); all applied and confirmed in the browser at 1440, 1280, 768 and 375. DESIGN.md → Layout → Quiz and Imagery → Rendered stills record the built system.

## Scope and mode

The quiz route (`#/quiz`). Mode: **Operate**, staged as a consultation. This brief covers four screens the user asked to art-direct (2026-11-20): the collection step before the twelve questions, and questions 7, 9 and 12. Every other question keeps the standard pictured tiles. DESIGN.md → Layout → Quiz is the global authority.

## Audience, job, constraints

16–25, mostly on a phone, no fragrance vocabulary. Job: choose quickly and confidently. Wording, option IDs, payloads, progression, scoring and collection filtering are unchanged. Each answer's visual must show the answer itself with equal craft across the four options (same scene and light; only the variable the question asks about changes), so no picture is the "prettier" answer. The 3D bottles are unbranded illustrations and are labelled as such.

## Direction contract

THESIS: choosing changes the light. Each screen is one lit set, and an answer is a lighting change on it, never a frame and checkmark on a card. This refuses the category default of uniform answer cards with a selected outline.

OWN-WORLD: Nocturne unchanged (espresso chrome, ivory type, General Sans, champagne accent, gold as jewellery). New: rendered still lifes from ScentMatch's own engine. Men's: smoked faceted glass, gunmetal, black stone, walnut, tobacco raking light. Women's: fluted clear crystal, blush liquid, rose petals, champagne-rose light. Everything: both flacons with the house bottle, two lights meeting. Light colour lives only in the images.

STORY: the visitor sees three collections as campaign plates, picks one (its key light comes up, the others fall into shadow), then meets three question "chapters": a room relit by its doorway (Q7), the house bottle's mist reaching further (Q9), a line of flacons where the front one departs further (Q12).

FIRST VIEWPORT: collection, desktop: question in display weight 300 in a left column with one short lead; three tall plates bleed from the column to the right edge, Everything wider; names set over each plate's dark floor. Mobile: question, then three full-bleed bands. The primary action stays in the sticky bar.

FORM: user-pinned concepts (approved 2026-11-20); no concept seed. Signature interaction: crossfade from rest light to key light on selection, with a slow push-in.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
