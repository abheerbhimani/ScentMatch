---
version: 1
slug: "frontend-src-pages-resultpage-jsx"
primary_target: "frontend/src/Result.jsx"
related_targets: ["frontend/src/styles/result.css", "frontend/src/ui/Rose.jsx", "frontend/src/styles/rose.css", "frontend/src/three/homeWorld.js"]
---

# Result page

> **Status (2026-11-09): rebuilt with the Nocturne reconstruction.** The reveal is now the leading family's 3D world from the homepage, drawn alone (`createHomeWorld({ only })`), with the verdict in General Sans `mega` on the world's open side and its museum label. The profile sits on espresso, why on chocolate, then the fragrances, the close and Explore your families. Type is General Sans only, and contrast over the world is made by light (DESIGN.md → Family atmospheres). `DESIGN.md` → Layout → Result is the authority. The audience, job, information order, states and methodology rules below still apply; the older visual notes do not.

> **Status (2026-11-08, later): superseded by "Nocturne".** The site is now dark luxury (espresso grounds, ivory type, Bodoni Moda and General Sans), and the homepage reads in normal document flow: the bottle as a studio still life, a manifesto, six full-height family still lifes on the shared 3D stage (`stage3d.js`), How it works, the collection and a night close. `DESIGN.md` is the authority; the audience, job and honesty rules below still apply.

> **Status (2026-11-08): superseded by "The Atelier".** The reveal now pairs the verdict with the leading family's 3D sculpture on ivory (no family colour), the rose is drawn in gold with the primary wedge outlined in ink, and "Explore your families" is a four-across grid. `DESIGN.md` wins wherever the two differ; the methodology rules (B4–B6) and states below still apply.

> **Status (2026-11-07): partly superseded.** This brief predates the Brief 4–5 redesign. Its visual references (smoke grounds, Bodoni) are replaced by the family worlds in Boska and Switzer, and the "In development" catalogue state no longer occurs: the catalogue is built (54 fragrances), so the result shows 1 + up to 3 real fragrances and the "Explore your families" browse. `DESIGN.md` (→ Layout, Result) wins wherever the two differ; the audience, the methodology rules (B4–B6) and the states below still apply.

## Scope and mode

The personalised result shown after the 12-question quiz. Mode: **Read**, staged as a reveal. The visitor must feel they have received a consultation, understand their fragrance-family profile, see which of their own answers shaped it, and know where to start exploring.

## Audience and job

16–25, just finished the quiz, usually on a phone; curious but skeptical. Success: they can say in their own words what they like, why the result says so, and which families to explore first.

## Information architecture

1. **Reveal (smoke):** "Based on your twelve answers, your strongest fragrance family is" → the primary family in `hero` Bodoni over (mobile) or beside (desktop) that family's credited material photograph; the family's plain line; the profile sentence derived only from the B4 levels; "See your full profile".
2. **Profile (paper):** "Your profile, family by family." The *estimated fragrance-family profile* as the scent rose (wedge area proportional to share) beside the legend: six rows in fixed order with share as a whole percentage, the level word, and "Strongest" on the primary row. Caption: a guide, not a guarantee; rounded; how the rose encodes. Disclosure: what High / Medium / Low mean.
3. **Why (espresso):** "Why {family}?" The plain explanation, then up to 3 of the user's own answers, verbatim, as large quotations with their questions; "All 12 answers count toward all six families."
4. **Where to start (paper):** the B6 eligible families in p order as photographic plates (photo, name, line, survey wording, credit); the not-eligible-primary note when it applies; then "Fragrances to explore": the honest "In development" status while `catalogue_ready` is false, or the no-match state when the catalogue returns no top pick.
5. **Close (smoke footer):** about the result, how the profile is calculated, "Retake the quiz" and "Back to the homepage".

When the catalogue exists, fragrance entries (1 top pick + up to 3 alternatives, only valid matches, never padded) join movement 4 in place of the status block.

## Responsive behaviour

Mobile: one column in IA order; the photograph sits behind the reveal under a scrim; the rose shows numerals with the legend below it; plates run two to a row. Desktop (960+): the reveal is a spread with the photograph bleeding off the right half; the rose sits beside the legend; the "why" heading stays in view while the quotations scroll; plates run four to a row.

## Signature interaction

The reveal: photograph settling, the family rising from a mask, the reading following, once. Then the rose blooming as it scrolls into view. Pointing at a legend row or a wedge (fine pointers) picks out that family in both.

## States

Clear / split / balanced profiles (sentence from B4 levels only); primary not eligible (extra note, plates start from the eligible families); zero signals (plain sentence instead of quotations); catalogue not ready ("In development"); catalogue ready with no top pick (honest no-match, profile still shown); loading between quiz and result (skeleton of the reveal, only after 300ms); backend error (plain screen, alert, retry resubmits); reduced motion (fades only).

## Constraints

- Every number and family comes from the API. The only arithmetic is rounding shares for display; the rose's geometry is a fixed, documented encoding of those shares.
- Shares are never called a probability, confidence, match percentage or accuracy.
- Match tiers are conditional on held-out validation; nothing renders until then.
- Until real fragrance records exist, the result shows only structure and status, never fabricated records.

## Typography findings deferred from the homepage stage (resolved 2026-11-05)

1. Eyebrow labels above headings: removed. Headings carry their own weight; labels are functional only ("Strongest", level words, "In development").
2. Type changing between screens: the quiz question and the verdict are now Bodoni, matching the homepage.
3. Family names: Bodoni in the legend, the rose labels and the plates, echoing the homepage index.
4. The old direction contract ("a condensed grotesk carries the panel") is replaced below.
5. Serif body vs all-Archivo: Newsreader stays for prose; Archivo for interface and numbers.
6. "Question 04 of 12" stays as a functional status label.

## Open decisions

- Tier names and thresholds (pending validation).
- Whether key notes get plain-English glosses.

## Direction contract

THESIS: Your result is a consultation, not a form: a reveal of the family your answers lead to, the shape of your whole profile drawn as a rose, and your own words quoted back as the reason. It refuses both the beauty-retail archetype card and the six-grey-bars facts panel.

OWN-WORLD: Smoke and paper alternating: near-black with the family's material photograph and rose accents for the reveal and the "why"; ivory with ink, hairlines and oxblood for the rose, legend and plates. Bodoni for the family, the headings and the quoted answers; Newsreader for the reading; Archivo for numbers and controls. The scent rose (equal sectors, area-true wedges, engraved 10% rings) as the one data graphic.

STORY: The family arrives; the visitor reads its line and the shape sentence; scrolls to see all six as a rose with every value written beside it; reads their own answers as the reason; sees which families to explore first and, honestly, that the catalogue is still in development; retakes or goes home.

FIRST VIEWPORT: Desktop: smoke at left with the lead-in, the family name in `hero` Bodoni, a drawn hairline, the rose-coloured family line, the profile sentence and "See your full profile"; the family's photograph bleeding off the right half. Mobile: the same stack over the photograph under a scrim, the family name sized to fit.

FORM: Code-led redesign (2026-11-05) inside the Smoke & Paper world shared with the homepage. No concept roll: the user directed the build to proceed past the audit. No seed key.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
