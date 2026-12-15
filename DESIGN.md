---
name: ScentMatch
description: Nocturne. A collection of fragrance materials seen after hours: one bottle and six raw-material worlds, each lit by its own natural light, travelled through in one continuous shot.
colors:
  night: "#0D0A08"
  espresso: "#15100C"
  chocolate: "#1D1611"
  walnut: "#2A2019"
  charcoal: "#1A1715"
  rule: "#33281F"
  rule-strong: "#76644F"
  ivory: "#EFE6D8"
  ivory-soft: "#BBAD99"
  ivory-mute: "#8F8170"
  champagne: "#D6BE90"
  gold: "#B4945F"
  bronze: "#8C6B42"
  porcelain: "#E9E2D6"
  porcelain-ink: "#1E1915"
  error: "#E8876A"
  error-wash: "#2E1812"
  atm-citrus-deep: "#0B140E"
  atm-citrus-light: "#FFE9B0"
  atm-aquatic-deep: "#07121A"
  atm-aquatic-light: "#BFE3F0"
  atm-floral-deep: "#1A0A0F"
  atm-floral-light: "#F6D6D4"
  atm-woody-deep: "#140C07"
  atm-woody-light: "#FFC98A"
  atm-amber-deep: "#160A03"
  atm-amber-light: "#FFB25C"
  atm-gourmand-deep: "#120A07"
  atm-gourmand-light: "#F2C79A"
typography:
  mega:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "clamp(4rem, 0.6rem + 10vw, 11rem)"
    fontWeight: 300
    lineHeight: 0.88
    letterSpacing: "-0.04em"
  hero:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "clamp(2.75rem, 1rem + 6vw, 7rem)"
    fontWeight: 300
    lineHeight: 0.94
    letterSpacing: "-0.04em"
  display:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "clamp(2.25rem, 1.3rem + 3.6vw, 4.75rem)"
    fontWeight: 300
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "clamp(1.625rem, 1.15rem + 1.6vw, 2.5rem)"
    fontWeight: 300
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  title:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "clamp(1.125rem, 1.02rem + 0.4vw, 1.375rem)"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.012em"
  lead:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "clamp(1.0625rem, 0.98rem + 0.35vw, 1.3125rem)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  ui:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.2
  label:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.14em"
  caption:
    fontFamily: "'General Sans', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  none: "0px"
  sm: "2px"
  pill: "999px"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  6: "24px"
  8: "32px"
  12: "48px"
  16: "64px"
  24: "96px"
  32: "128px"
components:
  button-primary:
    backgroundColor: "{colors.ivory}"
    textColor: "{colors.espresso}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    height: "52px"
  button-primary-hover:
    backgroundColor: "{colors.champagne}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ivory}"
    border: "1px solid {colors.rule-strong}"
    rounded: "{rounded.pill}"
    height: "52px"
  button-ghost-hover:
    border: "1px solid {colors.champagne}"
  product-well:
    backgroundColor: "{colors.porcelain}"
  alert-error:
    backgroundColor: "{colors.error-wash}"
    textColor: "{colors.ivory}"
    border: "1px solid {colors.error}"
    rounded: "{rounded.none}"
    padding: "16px"
---

# Design System: ScentMatch

This file is the visual authority for the whole application. Every page follows it. If a design need isn't covered here, extend this file first, then build.

**Status (2026-11-09): "Nocturne", rebuilt.** At the user's explicit direction the whole frontend was reconstructed as an immersive, scroll-directed experience. What changed from the 2026-11-08 Nocturne: one typeface (General Sans) instead of Bodoni Moda with General Sans; the homepage is a cinematic sequence (the bottle, then six family worlds in one continuous shot) driven by GSAP ScrollTrigger instead of six static still lifes in document flow; each family now has its own atmosphere of light (never applied to interface chrome); the catalogue reveals four fragrances per family and opens to eight. Unchanged: the interface palette, the product-photograph policy, the honesty rules, the quiz, the result structure and all data. `NOCTURNE_REBUILD.md` records the audit and the reference research behind these decisions.

## Overview

**Direction: a collection after hours.** ScentMatch is presented like a collection of fragrance materials seen at night: one bottle under studio light, then six plates of raw material (peel, water and stone, petals, wood, resin, beans and caramel), each lit by its own natural light, travelled through by one camera in one unbroken shot. Labels are museum labels: what the object is, where the 3D comes from, never a claim about a perfume.

- **The homepage** is the film: the bottle sequence, a dive into its liquid, the six family worlds, how the quiz works, the collection, the close.
- **The quiz** is the consultation: one question at a time, every answer pictured, on a quiet neutral atmosphere that never hints at a family. It opens on three campaign plates (the collections), and three questions (7, 9, 12) are art-directed chapters: one rendered set each, where choosing an answer changes the light.
- **The result** is your specimen card: your leading family's world, your profile drawn and written, the answers that shaped it, real fragrances.
- **The catalogue** is the collection: six family rooms, each in its own light, four fragrances shown and a drawer that opens to eight.

**What makes it recognisable:**
- **Colour belongs to light and material, never to the chrome.** Interface surfaces, type and controls use one palette everywhere. Family colour exists only as light: in the 3D worlds, the catalogue atmospheres and the photographs.
- **One face, two registers.** General Sans at weight 300 speaks in very large statements; General Sans 400/500 informs at reading size. No middle sizes between them except the quiz question and a fragrance's name.
- **Objects at heroic scale.** The bottle and each family's material fill and bleed off the frame; type is composed around them, never beside a small object in a vignette.
- **One world at a time, carried by a bridge.** Nothing fades to a new section, and no world's objects ever appear in another's frame: the lens sinks below the water, rises through it, or pulls focus through the light, and the next world is switched on inside that bridge.

It is luxury through restraint and material: depth from light, glass, liquid and texture; no glows for their own sake, no gold everywhere, no glassmorphism, no generic particles.

## Colors

### Interface palette (one palette for every page)

Tokens live in `frontend/src/styles/tokens.css`; contrast figures are against `espresso`.

| Token | Hex | Role |
|---|---|---|
| `night` | #0D0A08 | The deepest ground: the close, the footer, the quiz's bar. |
| `espresso` | #15100C | The page ground. `color-scheme: dark`; `theme-color` is espresso. |
| `chocolate` | #1D1611 | Alternate ground: How it works, the result's "why". |
| `walnut` | #2A2019 | Surfaces: inputs, the "what these numbers are" box, skeletons. |
| `charcoal` | #1A1715 | The scrolled header and the phone menu. |
| `rule` | #33281F | Hairlines. Decorative only. |
| `rule-strong` | #76644F | Borders that must reach 3:1 (inputs, ghost buttons). |
| `ivory` | #EFE6D8 | Text (15:1), the primary button. |
| `ivory-soft` | #BBAD99 | Secondary text and the second tone of two-tone statements (8.6:1). |
| `ivory-mute` | #8F8170 | Captions and museum labels on espresso, night and chocolate only (5.0:1). |
| `text-mute` (semantic) | ivory-mute or ivory-soft | What secondary text actually uses. It resolves to `ivory-mute` on solid grounds and steps up to `ivory-soft` wherever light shows behind the page (the hero, chapters, chapter index, result reveal, catalogue, fragrance page, quiz, about and credits), because ivory-mute holds 4.5:1 only on near-black. |
| `champagne` | #D6BE90 | The accent: current chapter, selected answer, focus rings, primary-button hover. |
| `gold` | #B4945F | Graphics: rose wedges, progress fills, the check badge. |
| `bronze` | #8C6B42 | Hairline accents: link underlines, rails. Graphics only. |
| `porcelain` / `porcelain-ink` | #E9E2D6 / #1E1915 | The light well every product photograph sits in; text inside it. |
| `error` / `error-wash` | #E8876A / #2E1812 | Semantic errors only (7.3:1). |
| `rule-lit` | ivory at 14% | Hairlines over light (worlds, atmospheres): chapter notes, filters, room separators, the quiz ticks. Decorative only. |
| `ground-header` / `ground-bar` / `ground-facts` / `ground-control` | charcoal 92% / night 94% / espresso 86% / walnut 72% | Translucent grounds: the scrolled header, the quiz's Back/Next bar, the fragrance page's facts over its atmosphere, rail controls over photographs. Solid enough that text on them meets AA; never blurred (no glassmorphism). |
| `shadow-product` / `shadow-floor` | black 70% / dark umber 22% | The porcelain well's drop shadow; the floor shadow under a bottle as it leans in. |

### Family atmospheres (light only)

Each family is lit by its own natural light phenomenon. These colours appear only in WebGL (the homepage worlds, the catalogue atmospheres, the result reveal) and in the no-WebGL fallback backdrops; never as a button, a text colour, a border or a flat section fill.

| Family | Light phenomenon | Deep | Light |
|---|---|---|---|
| Fresh/Citrus | Morning sun broken by leaves (dappled discs) | `atm-citrus-deep` #0B140E | `atm-citrus-light` #FFE9B0 |
| Aquatic | Caustics through moving water | `atm-aquatic-deep` #07121A | `atm-aquatic-light` #BFE3F0 |
| Floral | Light through petals and silk | `atm-floral-deep` #1A0A0F | `atm-floral-light` #F6D6D4 |
| Woody | Low raking beams in dust | `atm-woody-deep` #140C07 | `atm-woody-light` #FFC98A |
| Amber | Glow from inside resin | `atm-amber-deep` #160A03 | `atm-amber-light` #FFB25C |
| Gourmand | Slow viscous folds in warm light | `atm-gourmand-deep` #120A07 | `atm-gourmand-light` #F2C79A |

`frontend/src/families.js` holds the full set each world uses (deep, mid, key light, rim, accent); keep it in step with this table.

**Rules**
- Text on an atmosphere is always ivory on its deep tones; worlds are composed so type sits over dark negative space. No text scrims, no text shadows: the dark is made by the light, and every block is measured at AA against the live backdrop (text hidden, the brightest 5% of what lies behind it). The light does it in four ways:
  1. **Fall-off toward the words** (the finish pass): light falls away toward the side the copy sits on (even chapters left, odd right, below the subject on portrait screens), in a band behind the header, and at the left edge behind the chapter index. The strength is set per world.
  2. **The room dims while words cross a subject** (portrait screens): the page reports how far the copy reaches into the subject's half, and the light comes down by that much, highlights first. It comes back up between chapters.
  3. **A ceiling on the atmospheres behind reading pages** (catalogue, fragrance, quiz, about, credits): highlights roll off toward a relative luminance of 0.04, so ivory-soft keeps 4.5:1 over any part of the light.
  4. **Secondary text steps up a tone over light** (`text-mute`, above).
- Gold is jewellery: a hairline, a wedge, a progress fill, a badge. No gold text blocks, gold buttons, gold gradients or metallic UI.
- No decorative gradients, glows, lens flares, neon or glassmorphism in the interface. Light in the worlds is motivated light.
- Errors combine the `error` colour, an icon, a 1px outline or `error` text, a plain message and the right semantics.
- **Content colours (quiz only).** The four answers to "Which colour palette are you drawn to?" show the colours they name (`--swatch-*`).
- Static film grain over every ground and over the canvas, never moving.
- **Collection light (rendered stills only).** The collection step's plates carry their own light inside the images: Men's in tobacco and walnut (`#d08540` halo, `#ffb874` blade), Women's in rose and champagne (`#f0b49a` halo, `#ffa3b4` rim), Everything with both meeting. Like family light it never reaches the chrome: names, notes, rules and controls stay on the interface palette. The quiz chapters use only the neutral studio's warm white, so nothing in them hints at a family.

## Typography

**General Sans** (Indian Type Foundry, ITF Free Font License) for everything. Chosen 2026-11-09 after rendering General Sans, Satoshi, Geist, Inter, Helvetica Neue, Bodoni Moda and Instrument Serif on the espresso ground (`NOCTURNE_REBUILD.md` §3). Variable WOFF2, self-hosted, unmodified, git-ignored (`frontend/public/fonts/README.md`), preloaded, `font-display: swap`. Never modify or subset it. Bodoni Moda (OFL) stays in `frontend/public/fonts/` unused by the interface.

| Role | Size / weight / leading / tracking | Use |
|---|---|---|
| `mega` | clamp(4rem → 11rem) / 300 / 0.88 / -0.04em | A family's name in its chapter and on the result. One per screen. |
| `hero` | clamp(2.75rem → 7rem) / 300 / 0.94 / -0.04em | The homepage statements, the closing line. |
| `display` | clamp(2.25rem → 4.75rem) / 300 / 0.98 / -0.035em | One section title per section. |
| `headline` | clamp(1.625rem → 2.5rem) / 300 / 1.08 / -0.025em | The quiz question, the top pick's name, sub-heads. |
| `title` | clamp(1.125rem → 1.375rem) / 500 / 1.2 / -0.012em | Fragrance names in cards and lists. |
| `lead` | clamp(1.0625rem → 1.3125rem) / 400 / 1.5 | One introductory paragraph per section (max 44ch), in `ivory-soft`. |
| `body` | 1rem / 400 / 1.6 | Reading text (max 62ch). |
| `ui` | 0.9375rem / 500 / 1.2 | Buttons, navigation, tabs. |
| `label` | 0.6875rem / 500 / 0.14em uppercase | Functional status only: chapter counters, museum labels, filter names. Never an eyebrow above a heading. |
| `caption` | 0.8125rem / 400 / 1.5 | Notes, credits, provenance (max 70ch), in `ivory-mute`. |

- **Two-tone statements.** Emphasis inside a statement is the second tone (`ivory-soft`), never italic, never a second face, never gold.
- Tabular numerals for shares and counters. Curly apostrophes, a real ellipsis, names that wrap rather than truncate.
- **Names never split mid-word.** Family names set large use `FamilyName`: "Fresh/Citrus" may break only after its slash, and is sized to fit its column.

## Layout

**Breakpoints:** base, 360px (two-up product grids), 640px, 760px (two-column compositions), 960px (header nav, desktop worlds), 1200px (chapter index), 1440px. **Gutters:** 16 / 24 / 48px plus safe areas. **Max width:** 1440px. **Header:** fixed, 64px (72px from 960px), transparent over worlds, `charcoal` at 92% with a hairline once over plain grounds. Words over a world dissolve at its lower edge as they scroll under it (and at the chapter bar's upper edge on narrow screens) rather than running through its links: a soft mask, opacity only.

**Page patterns**
- **Homepage:**
  1. **The bottle (one sticky stage, about 5.5 screens of scroll).** Beat 0: the capped bottle at heroic scale, the statement "The scent of what you already love." composed around it, the lead and the two actions. Beat 1: the camera orbits and pushes in while the cap lifts away; "Twelve everyday questions. No perfume vocabulary." Beat 2: macro on the atomiser and the glass edge, the liquid's meniscus, depth of field; "Your answers become a profile across six fragrance families." Beat 3: the bottle turns in profile while six lights cross the glass, the six names listed; then the spray, the film's highlight (about 2.1 screens): the camera leans in toward the atomiser, which is pressed slowly; a fine jet leaves the nozzle in slow motion, and the cloud spreads across the six lights catching their colours, thins and evaporates before the dive (Motion → The spray). Beat 4: the camera dives into the liquid and the frame fills with its light. Phones: the same beats, the bottle in the upper half, type below, about 4.6 screens; while the mist is in the air the bottle moves right so the cloud has room to cross the frame.
  2. **The six families (one continuous world).** Six chapters, each about 1.5 screens: the chapter's words scroll in normal flow on one side (the name in `mega`, its line, description, "Think of" notes, the link to its fragrances, then its museum label carrying the plate number "Plate 01 / 06" beneath, never above the name); the world holds while the words are in view and transforms in the gap between chapters. A chapter index (1200px+: left edge; below: a slim bar at the foot of the screen during the sequence, on the `ground-bar` ground with a hairline, as the quiz's bar) shows where you are and jumps to any family.
  3. **How it works (chocolate).** Title and four steps as an editorial 2×2 (one column on phones), each a visual above its words.
  4. **The collection (espresso).** One fragrance from each family in a rail of porcelain wells, and the link to all 48.
  5. **Close (night).** One statement and the action; the footer continues on `night`.
- **Quiz:** a top bar (wordmark, a 12-segment progress bar with a step counter, Exit); the question in `headline`; four pictured tiles (2×2 on phones and portrait tablets, four across on landscape screens from 760px); a sticky Back/Next bar on `night`. The neutral studio light behind it, rising from below the bottom edge, never a family's.
  - **The collection step** (before the first question; "Before you begin" in the counter, the ticks empty): "Which fragrances would you like to discover?" with three **campaign plates**, each a rendered still life of its collection (Imagery → Rendered stills) set full-bleed with its name over the image's dark floor: the collection's own word in ivory, the rest in the second tone ("Men’s / fragrances", "Show me / everything"), the one-line rule in `caption`, the count small in `label` (it informs; it never leads). Phones (<760px): three full-bleed bands stacked (short enough that all three names show in the first screen), the words centred on the dark left, the subject right. 760px+: three tall plates side by side, Everything 1.22× wider. 1100px+: the question, lead and notes hold a left column; the plates fill the height between the bars and run off the right edge. **Choosing** brings the plate's key light up (a crossfade from its `rest` render to its `lit` render) with a slow push-in to 1.04; a champagne hairline draws above the name, its word turns champagne, "Chosen" appears with a check (the non-colour cue); the other plates fall back into shadow (brightness 0.5). Fine-pointer hover previews half the light. Below or beside: the unisex caption and a museum label ("Illustrative bottles, modelled in 3D for ScentMatch. Not products in the collection."). It never asks for the user's gender.
  - **Chapters** (questions 7, 9 and 12, only while their answers match the verbatim record in `media.js`; otherwise the standard tiles): one rendered set per question, a different composition for each, and every answer the same set and light with only what the question asks about changed.
    - *Q7, the room:* a tall stage of one plaster room (its doorway: shut with light beneath at rest; then crisp neutral, soft warm, through a lattice, ajar) beside a list of the four answers, each row with a sliver of its own light, a letter and the words; the chosen row's words turn champagne, a champagne hairline draws along its foot and "Chosen" appears. 960px+: list left, stage right to the window's edge, the museum label on the room's dark ceiling. Phones: stage above, list below.
    - *Q9, the reach:* a wide stage (2.32:1, never cropped) of the house bottle, its mist carrying further at each answer, with a **gauge**: four stops on a hairline whose gold fill runs to the chosen stop (passed stops small gold dots, the chosen one a champagne dot). Phones: the stage (4:3) above the gauge running down the page. 760–959px: the stage full width, the gauge across beneath it. 960px+: the stage on the left, the gauge running down beside it, the label beneath the gauge.
    - *Q12, the line:* four square frames of one basalt ledge on a charcoal wall, joined edge to edge, a row of the same flacon in each, the front one departing further (the same, twisted, a round flask, a cut crystal). Choosing one brings that frame's own light up (a warm halo on the wall behind it, its glass backlit) and dims the others; "Chosen" appears in its corner and a champagne hairline draws above its words. 2×2 on phones, four across from 760px landscape / 960px; from 1200px the label sits beside the question.
    - The stage shows the answer under a fine pointer, else the chosen answer, else the set at rest; touch and keys choose.
- **Result:** 1. Reveal: the verdict in `mega` over the leading family's world. This is the homepage world itself drawn alone, coming up from the ground once. The words sit on its open side as in its chapter; on portrait screens the subject is above and the words start at 56% of the screen. The museum label names the world. 2. The profile: rose, legend, "what these numbers are / are not". 3. Why (chocolate). 4. Fragrances to discover: a **Collection** filter-tab row (Men's, Women's, Everything) with its caption, then the shared reason once, the top pick as a feature, up to three alternatives, the honesty caption; a collection short of matches says so in a walnut panel with "Show me everything". 5. The close, then **Explore your families** (family and collection toggles, a live count, a grid).
- **Catalogue** (`#/catalogue`): the intro, search, two rows of text tabs (Family, Marketed for; links, so the URL holds both) and a live count; then six family rooms in fixed order. The atmosphere behind the page holds a room's light while that room fills the middle of the screen and blends across each boundary; when a search matches nothing, it rests on the neutral studio. Each room: its name (`display`, sticky on desktop), its line and museum label, then **four fragrances (two marketed for men, two for women, the first of each in catalogue order), two to a row**, and a drawer button "Explore all 8 {Family}" that opens the remaining four (four complete rows of two; "Show fewer" closes it). Every room keeps its own drawer state. With a Marketed-for filter each room shows its four; with a search each room shows every match; neither shows a drawer.
- **Family page** (`#/catalogue/{family}`): the family's world and words as the head (its name is the `h1`), then the same room (four, then the drawer to eight), the filters and search.
- **Fragrance page:** the back link first (above the photograph on phones, atop the facts on desktop); the product photograph large in its porcelain well with its credit; the facts beside it; how it was classified, sources, what the photograph shows; "More {Family}" as a rail. The fragrance's family atmosphere stays behind, dimmed.
- **About and credits:** a single reading column on the neutral atmosphere.

No horizontal scroll at 320px. Touch targets at least 44px.

## Imagery and 3D

- **Subjects:** the bottle (an unbranded illustration), fragrance materials (the six worlds), the literal things in the quiz answers, and the catalogue's fragrances, only by a photograph of that exact product. No faces. No AI-generated images.
- **Product photographs** (policy of 2026-11-06, unchanged): only the exact fragrance; maker's page, then an established stockist's page for the exact product, then Wikimedia Commons under CC BY/BY-SA; credited, never described as licensed (`data/catalogue/IMAGE_AUDIT.md`). Framed 4:5, shown in a porcelain well, square corners.
- **Museum labels.** Every 3D world carries a small label: what it shows, that it is a 3D illustration and not a fragrance, and the source and licence of any scan or texture. The credits page lists every asset.

### Rendered stills (the collection step and the quiz chapters)

Still images rendered offline from 3D scenes with the site's own renderer and finishing pass, in the **stills studio** (`frontend/scripts/stills`, development only; its README lists every scene, state and source). Rendered at twice their largest size, downsampled, shipped as AVIF with a JPEG fallback in `public/images/collection/` and `public/images/chapters/`. Every bottle is an unbranded illustration (the house bottle from the homepage, and flacons modelled for ScentMatch), labelled as such and never presented as a product in the collection. Sets are lit like product photography: strip softboxes for the long highlights along glass edges, a halo behind each bottle so its liquid glows, a key light that raises the set (`lit`) from its low light (`rest`), a planar reflection on polished stone, and a macro lens's depth of field. Textures: Poly Haven "Painted Plaster Wall" and "Black Walnut Veneer 02" (CC0); the rose and petals are the floral world's. Rule of equal craft: within one question every answer's frame shares the set, camera and light, so no picture is the more beautiful answer.

### The renderer

- **One fixed full-screen canvas per page** behind the content (three.js r179, one WebGL context). The page decides what it shows: the homepage world, a family atmosphere, the result reveal. Sections with their own ground cover it; when it is fully covered it stops drawing.
- **Quality tiers.** High: pixel ratio up to 1.75, MSAA composer, bloom, depth of field on macro beats, 2048 shadows. Low (phones, four cores or fewer, or measured slow frames): pixel ratio 1–1.25, no depth of field, no bloom, 1024 shadows, fewer instances. The tier steps down by itself if frames stay slow.
- **Light and post.** The bottle is lit by the studio HDRI (Poly Haven "Monochrome Studio 02", CC0, darkened and warmed) under ACES Filmic. Each family world has its own studio of softboxes, built in code and prefiltered for image-based lighting (a long strip along the chocolate, a warm window behind the amber, the bright surface above the river), and a neutral grade (Khronos PBR Neutral) so a material's colour reaches the screen as chosen. One key spot (with a projected pattern where the light is broken: leaves over the citrus, caustics under the river), one rim and one accent per world; subtle bloom only on true highlights; on the high tier, a macro lens's shallow depth of field on the five still lifes (every world but the river, which its own water already softens); a final pass for vignette, static grain and the bridges. The light falls off at the top of the frame behind the transparent header (in the bottle film while the six lights cross, highlights first), so its words always sit on dark.
- **Reflections.** Water and polished stone show a true planar reflection of what stands on them (high tier only; the low tier falls back to the environment). Refraction through resin, drops and glass is drawn at half resolution.
- **Loading.** three.js and each world load lazily; the next world's assets load while the current one is on screen. The bottle's still, rendered from this scene at beat 0 (16:10 and 3:5), stands in until the first frame and stays for good without WebGL or if anything fails. Without WebGL, a family's photograph takes its world's place: on the subject's side, fading toward the words, never behind them (on phones above the words, faded at both edges).

### The bottle

An unbranded illustration, never presented as a real perfume: a heavy rounded-rectangle flacon in thick clear glass (transmission, IOR 1.5, dispersion, real thickness, a very thick base), slightly green at the edges like real glass; a pale champagne liquid with a meniscus and a visible dip tube; a polished antique-gold collar and atomiser; a heavy black lacquer cap with a gold band; "ScentMatch" frosted into the glass; faint smudges in the glass roughness so it never reads as perfect CG. It stands on dark honed stone with a soft reflection and a contact shadow.

### The six family worlds

| Family | World | Assets |
|---|---|---|
| Fresh/Citrus | A lemon, a lime and a lemon cut in half on wet dark slate under a sprig of glossy citrus leaves, dew on the peel, sun broken by a canopy; now and then a drop gathers at a leaf tip, falls and rings the water on the slate. | Poly Haven "Lemon" and "Lime 01" photoscans (CC0), re-shaded as waxy peel with oil-gland pores and light through the rind; cut face (fitted to the scan's own cross-section: vesicles, membranes, pith), leaves, twig, dew and drip modelled in code. |
| Aquatic | Under the surface of a clear river: river stones (a faint quartz vein, a thin film of algae on the faces that see the light) on a bed of pebbles, the sun's caustics moving over everything, soft shafts of light, the surface above seen from beneath (Snell's window), a thread of bubbles; distance fades into the water's own colour. | Poly Haven "Large Pebbles" texture (CC0); stones, mineral shading, water surface, caustic light, shafts and bubbles modelled in code. |
| Floral | One deep crimson rose floating on still, dark water that mirrors it, two fallen petals, fine dew; light comes through the thin margins. | Modelled in code: 34 thick-shell petals (cupped, reflexed, rolled at the margin, each different) on the golden angle, velvet sheen, translucency and baked occlusion (no licensed rose scan exists at hero quality). |
| Woody | A short length of cedar log lying on walnut, its sawn end turned to the lens (a real log end: rings, checks, saw marks, the bark's ragged edge); a split piece standing behind; curled plane shavings; a bead of resin welling from the bark; low raking light that travels slowly across the grain; a macro lens's shallow depth of field. | ambientCG "TreeEnd003" (the sawn end's photograph, outline and relief) and "Wood063" (split face, shavings); Poly Haven "Japanese Cedar Bark" and "Black Walnut Veneer 02" (all CC0). Models built offline in code (`frontend/scripts/worlds`), the textures' relief displaced into real geometry, ambient occlusion baked; resin modelled in code. |
| Amber | Raw amber chipped to clear conchoidal facets with a cloudy crust where it was not cut, two smaller pieces, backlit on polished black stone that mirrors them; filaments, bubbles and sun spangles held inside. | Modelled in code: chipped geometry, physically transmissive resin with depth absorption, inclusions marched along the refracted ray. |
| Gourmand | Broken dark chocolate (a slab, a chunk stacked on it, a piece leaning behind, a fallen shard) with clear amber caramel poured across the chunk, run over its broken edge onto the slab and into a pool on the stone; roasted coffee beans with their centre cut; two vanilla pods in the foreground; a heap of cocoa; raked from the left, glowing from behind; a macro lens's shallow depth of field. | Modelled in code and baked offline (`frontend/scripts/worlds`): moulded squares, broken faces, caramel as a coat with real contact angles and thickness (it transmits and absorbs by depth), ambient occlusion. Surface marks in the chocolate's sheen: ambientCG "Scratches003", "SurfaceImperfections013" and "Fingerprints001" (CC0). |

**Scene isolation and bridges.** Exactly one family world is drawn at any moment; every other world is switched off by the same frame that draws the visible one, whatever the scroll speed or direction (a per-frame test proves it). Between two chapters the leaving world plays its exit within its own set (the camera leans in), a bridge covers the frame at the transition's midpoint, the arriving world is switched on under it and settles as the bridge clears (the camera arrives from a little higher and wider). All of it is a function of scroll position, so it reverses exactly. citrus → aquatic: the lens tips toward the wet slate and sinks below a rising waterline; aquatic → floral: it rises toward the light and the waterline falls away beside the rose; floral → woody: a focus pull from the heart of the rose through the dark into the wood; woody → amber: the camera closes on the bead of resin until its glow is the frame, and the amber resolves out of it; amber → gourmand: a focus pull as the glow deepens to cocoa. The backdrop's light changes under each bridge's midpoint. Under reduced motion the worlds switch at the middle of the screen with a short dip through the dark, no travel.

## Components

- **Buttons.** Primary (ivory pill, espresso text, champagne on hover), ghost (1px `rule-strong` pill, champagne border on hover), text (ivory with a bronze underline that turns champagne on hover). 52px tall (44px compact). The arrow nudges 4px on hover; press scales to 0.98.
- **Header.** The wordmark, links in `ui` (The families, How it works, Catalogue, About), and a compact primary action. Phones: a 44px menu button (`aria-expanded`) opening a full-height `charcoal` panel; Escape, a tap outside or a link closes it and returns focus.
- **Chapter index.** Six names with their numbers; the current one in ivory with a champagne progress line that fills through the chapter; each a link that scrolls to its chapter (instant under reduced motion).
- **Museum label.** `label` line (the object) over a `caption` line (3D illustration, source, licence).
- **Fragrance card.** The 4:5 photograph in its porcelain well (on hover, fine pointers: the bottle leans in to 1.04 and a soft floor shadow deepens), the maker in `label`, the name in `title`, concentration and how it is marketed in `caption`, key notes on the showcase variant. The whole card is one link.
- **Drawer.** A ghost button "Explore all 8 {Family}" with `aria-expanded` and `aria-controls`; opening animates the room's height and raises the four new cards in sequence; a polite live region says what appeared; "Show fewer" closes it.
- **Campaign plate** (collection step). A radio label holding two stacked renders (`rest`, `lit`), the name, rule and count over the dark floor, and the shared "Chosen" tag. Selected: light up, push-in, hairline, champagne word; the others dim. Focus: a 2px champagne ring inset in the plate.
- **Stage** (Q7, Q9). Five stacked renders (rest and four answers) crossfading; decorative (`aria-hidden`); the museum label sits on its dark side on wide screens.
- **Answer row** (Q7), **gauge** (Q9) and **line frame** (Q12): native radios inside labels, letters `aria-hidden`. The selected cue is the light change plus champagne words with a drawn hairline and the shared "Chosen" tag (`.chosen-tag`, `aria-hidden`; screen readers hear the radio's state); the gauge marks its stop with a champagne dot. No check discs or frames on the art-directed screens.
- **Search, filter tabs, rose, legend, quiz tile, rail, error alert, skeletons:** as before, rebuilt in the new type.

## Motion

One motion language: things are filmed, not animated. The camera moves, light travels, materials settle. Nothing bounces, spins on a loop or floats without a reason.

**Scroll system.** The browser's own scroll, always, with **GSAP ScrollTrigger** (3.15.0, GSAP's free standard licence) as the only scroll-animation coordinator. GSAP was added because the hero choreography is many eased tracks (camera, bottle, cap, light, liquid, type) scrubbed together with labels, responsive variants (`gsap.matchMedia`) and automatic clean-up; without it this would be a hand-written timeline engine. **Lenis was evaluated and rejected** (`NOCTURNE_REBUILD.md` §2C): nothing in this design needs 3D glued to moving DOM boxes, and native scrolling keeps every input's physics.
- **No pinning by GSAP and no scroll-jacking or snapping.** The hero is a tall section with a CSS-sticky stage; family chapters scroll in normal flow over the fixed canvas.
- **Scrub smoothing** (`scrub: 1`) so wheel steps become motion; the type that moves with the 3D is on the same timeline, so they never drift apart.
- **The spray** (beat 3) is on the same timeline: one press of the atomiser and its mist, every droplet a function of the spray's progress (no simulation), so any scroll position shows one state and scrolling back plays it backward, the actuator returning home. It is the film's highlight and has about 2.1 screens of scroll, long enough to read at a quick scroll (about 0.6 s of clearly visible mist at 2,500 px/s), in four stages: the press (the actuator's free travel), the burst (a hollow cone of fine droplets leaving the nozzle while the actuator goes down, its later droplets feeding a rounded head), the expansion (the cloud slows, spreads, turns in the air's eddies) and the dissipation (it thins and evaporates, the finest droplets first). The scroll drives a clock that ramps from slow motion to real time, as a film ramps high-speed footage, so the mist is on screen for nearly all of the window. Three populations drawn as one: the jet's haze (many small splats, the dense cone), the cloud's haze (fewer, larger, flatter ones it hands over to) and about 60,000 droplets on the high tier, 20,000 on the low (the grain and glints, opening into soft discs off the plane of focus). Lit as a mist is: mostly by the light behind each droplet (the backdrop, the warm pool, the six family lights), with a little of the key and of the room. The camera leans in toward the atomiser for it and drifts while it hangs; the bottle never turns under its own mist. Under reduced motion it does not play.
- **Holds.** Each family chapter holds its world for about 60% of its length and transforms in the remaining 40%, so wherever you stop you see a complete composition. A fast fling plays the passing worlds as a quick fast-forward, never a jump; the chapter index always shows where you are.

| Token | Value | Use |
|---|---|---|
| `--duration-quick` / `-fast` / `-slow` | 150 / 250 / 400ms | Feedback / components / reveals |
| `--duration-very-slow` | 600ms | Product-shot lean, selection, drawer |
| `--duration-reveal` | 900ms | Statement reveals |
| `--duration-cinematic` | 1400ms | The bottle's first settle |
| `--ease-smooth-out` / `--ease-out` | (0.22, 1, 0.36, 1) / (0.23, 1, 0.32, 1) | Entering / fading |
| `--ease-cinematic` | (0.16, 1, 0.3, 1) | Long settles |
| `--vt-screen-*` / `--vt-question-*` | 120/100/320ms · 80/60/260ms | Screen and question fade-through |

**Choosing changes the light** (collection plates, the chapters' stages and frames): the chosen render crossfades in over `--duration-very-slow` (`--ease-out`) and, on the plates, pushes in to 1.04 over `--duration-cinematic` (`--ease-cinematic`); the stage crossfades over `--duration-reveal`; the gauge's fill runs over `--duration-very-slow`. The stage and the notes fade through with the question (view-transition names `quiz-stage`, `quiz-notes`).

**Reduced motion.** Scrolling is unchanged. On the quiz the light still changes, as a short crossfade; nothing pushes in or travels. No scrubbed animation: the hero shows its first beat as a still composition; the result's world appears at rest and its words fade in; each family chapter shows its world at rest, switching when the chapter reaches the middle of the screen with a short fade; the catalogue atmosphere changes with a short fade and does not drift; reveals become fades; the drawer opens without travel.

Rules: animate transform, opacity, filter, clip-path and colour only in the DOM; never `transition: all`. Exits faster than entrances. Hover effects only on fine pointers.

## Voice in the interface

- Plain words and second person. It's a preference profile, never a personality.
- Shares are an *estimated fragrance-family profile*, never a probability of liking a perfume, a confidence or an accuracy. Say so next to the numbers.
- Fragrance suggestions are *curated discoveries chosen by family*, never predictions or "perfect matches".
- Family characteristics and worlds are illustrative, never claims about a specific fragrance.

## Do's and Don'ts

**Do**
- Keep the interface on the one palette; let family colour live in light.
- Compose type over dark negative space in every world; test it at AA.
- Use real scanned objects and textures where a licensed one exists; credit every source on the museum label and the credits page.
- Keep one statement per screen.
- Write every drawn value as text beside it.
- Design loading, empty, error and long-content states with the happy path.
- Test at 320, 375, 768, 1024, 1280 and 1440, with the keyboard, under reduced motion and without WebGL.

**Don't**
- Pin sections with scroll-jacking, snap the scroll, smooth it with a library, or make a chapter skippable by speed.
- Put family colour on buttons, text, borders or flat section fills.
- Use glows, lens flares, decorative gradients, glassmorphism, neon, cursor-reactive effects or ambient particle fields.
- Spin, float or loop objects without a motivated reason.
- Use a product photograph of the wrong fragrance, or get one by circumventing bot protection.
- Present the bottle or the worlds as real products or claims about a fragrance; use AI-generated images or unlicensed models.
- Use eyebrow labels, italic serif accent words, decorative quotation marks, note pills, stat tiles or icon-card grids.
- Present model shares as odds of liking a perfume, or fragrance picks as predictions.
- Modify or subset the ITF font.
