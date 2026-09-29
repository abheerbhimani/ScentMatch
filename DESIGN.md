---
name: ScentMatch
description: Editorial fragrance publication × modern product interface × precise information design.
colors:
  ivory: "#F6F1E8"
  paper: "#FBF8F2"
  ink: "#231E1A"
  ink-soft: "#5E554C"
  rule: "#D9CFC0"
  rule-strong: "#8C8174"
  fill: "#ECE4D7"
  burgundy: "#7A1F2B"
  burgundy-deep: "#5E1620"
  burgundy-wash: "#F1E3E0"
  error: "#A33A12"
  error-wash: "#F8E6DC"
typography:
  display:
    fontFamily: "Archivo, 'Arial Narrow', sans-serif"
    fontSize: "clamp(2.75rem, 9vw, 5rem)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 72"
  headline:
    fontFamily: "Archivo, 'Arial Narrow', sans-serif"
    fontSize: "clamp(1.75rem, 4.5vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.05
    fontVariation: "'wdth' 75"
  title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.55
  ui:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.08em"
  caption:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  none: "0px"
  sm: "2px"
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
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ivory}"
    typography: "{typography.ui}"
    rounded: "{rounded.sm}"
    padding: "14px 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.burgundy-deep}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.sm}"
    padding: "13px 23px"
    height: "48px"
  quiz-option:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.none}"
    padding: "16px 16px"
  quiz-option-selected:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  family-row-primary:
    backgroundColor: "{colors.burgundy-wash}"
    textColor: "{colors.burgundy}"
  alert-error:
    backgroundColor: "{colors.error-wash}"
    textColor: "{colors.ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.none}"
    padding: "16px"
  panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "24px"
---

# Design System: ScentMatch

This file is the visual authority for the whole application. Every page follows it. If a design need isn't covered here, extend this file first, then build.

**Status:** seed, written before any code exists. Tokens are the intended system. Once the first screens ship, re-derive this file from the real CSS (`/impeccable document`) and record any drift.

## Overview

**Visual target: editorial fragrance publication × modern product interface × precise information design.**

**Signature information architecture: "The Preference Facts Panel."**

The three parts of the target each do a different job:

- **Editorial fragrance publication** sets the tone and pacing. Think of a well-edited fragrance feature in a good magazine: confident headlines, generous margins, prose you want to read, and considered pacing from one idea to the next. This is what the landing page, the quiz and the explanatory copy feel like.
- **Modern product interface** sets the behaviour. Controls are clear and responsive, states are honest, the layout is mobile-first and interactions are fast. This is how everything *works*.
- **Precise information design** sets how data is shown. Values are measured and labelled, scales are discrete, and every claim is traceable to an answer. This is how the profile and the matches are *read*.

The **Preference Facts Panel** is the product's signature structure, not its whole look. The six family rows, the primary verdict and the ingredients-line product entries appear where the user's data appears: the result page and anything that shows their profile. It borrows the *clarity* of a facts panel (stacked labelled rows, rules, discrete values), **not its literal appearance**. The app must never look like a nutrition label, a lab report or a medical form. There is no box-around-everything, no black-bordered label chrome and no clinical density across whole pages. Around the panel, pages are editorial: open, typographic and paced.

The premium feel comes from precision, restraint and typographic quality, not from gloss.

It is deliberately **not** a luxury-perfume site. There are no bottle hero shots, gold foil, soft-focus gradients, or whispered italic serifs. It is also not a SaaS product: there are no dashboards, card grids or glowing accents. The audience is 16–25 and skeptical of marketing. What earns their trust is a page that shows its working.

Density changes with the job. The **landing page and quiz** are editorial and spacious: one question per screen with room to think. The **result** puts the dense, precise panel next to editorial recommendations that read at leisure. The contrast between those two registers is intentional.

**Key characteristics**

- Warm ivory ground, warm charcoal ink, one burgundy accent used sparingly.
- Condensed grotesk (Archivo) for structure and verdicts. A readable serif (Newsreader) for explanation. This pairing is a **hypothesis under review** (see Typography).
- Rules and tone make depth, not shadows or cards. Heavy rules are reserved for the Facts Panel; elsewhere hairlines and whitespace do the work.
- Discrete scales (Low / Med / High), never fake-precise gauges.
- Motion only where it explains a change of state.

**Reference principles (extracted, not copied)**

- *Awesome DESIGN.md library:* take a small number of type roles with unmistakable contrast between them, colour roles named by purpose, and components defined as tokens. No brand identity is borrowed.
- *Emil Kowalski:* motion must be justified. Use ease-out for things entering, keep it under 300 ms for UI, never animate from nothing, give presses a response, and make keyboard actions instant.
- *Impeccable:* hold one direction contract per surface, work within a named visual world, and treat anti-references as binding.
- *21st.dev:* use it as a source of component *structure* and accessibility patterns. Its styling is always replaced with these tokens.

## Colors

The palette is one warm neutral family plus a single burgundy that means "this is about you".

| Token | Hex | Role |
|---|---|---|
| `ivory` | #F6F1E8 | Page ground everywhere. The `body` background. |
| `paper` | #FBF8F2 | Raised surfaces: the profile panel, the selected quiz option, dialogs. One step lighter than the ground. |
| `ink` | #231E1A | All primary text, heavy rules, the primary button fill. Warm charcoal, never pure black. |
| `ink-soft` | #5E554C | Secondary text: captions, brand names, metadata. |
| `rule` | #D9CFC0 | Hairline dividers between rows. Decorative only. |
| `rule-strong` | #8C8174 | Borders that define an interactive control (inputs, secondary buttons, empty scale segments). Meets 3:1 against ivory. |
| `fill` | #ECE4D7 | Filled segments of non-primary affinity scales; skeleton blocks. |
| `burgundy` | #7A1F2B | The accent. Marks the primary family, the top pick, the validated tier stamp and the current step. |
| `burgundy-deep` | #5E1620 | Hover/pressed state of burgundy and ink-filled controls. |
| `burgundy-wash` | #F1E3E0 | Background tint behind the primary family row and matched-row highlights. |
| `error` | #A33A12 | **Semantic error only**: error text, icon and left rule. A rust red, shifted toward orange so it is clearly distinct from the brand burgundy. Never decorative. |
| `error-wash` | #F8E6DC | Background of inline error alerts and invalid-field hints. |

**Rules**

- **One accent, rationed.** At most one or two burgundy elements should be visible in any viewport. If everything is burgundy, nothing is primary.
- **No per-family colours.** The six families are distinguished by name and position, never by hue. This avoids a rainbow and avoids implying that Floral is "pink".
- **Burgundy is the brand accent and never signals an error.** Errors use the separate `error` token.
- **Errors never rely on colour alone.** Each error combines an `error` icon, a 3px `error` left rule, a plain text message that says what happened and what to do, and the correct semantics (`role="alert"` or `aria-live`, and `aria-invalid` plus `aria-describedby` on fields). Body text inside alerts stays `ink` for readability.
- **Contrast:** body text meets WCAG AA (ink on ivory is 14.7:1, ink-soft on ivory 6.5:1). Burgundy on ivory is 9.1:1 and on burgundy-wash 8.2:1. Error on ivory is 5.9:1 and on error-wash 5.5:1. Rule-strong on ivory is 3.4:1. Verify with a tool whenever a token changes.
- **No dark theme for v1.** The ivory ground is part of the identity. Set `color-scheme: light` and give `body` an explicit background.
- **Forbidden:** gradients of any kind, purple/blue, neon, glows, green/yellow "nutrition label" colours, transparency-stacked glass.

## Typography

There are two families, each with a clear job.

**Status: working hypothesis, not final.** Archivo + Newsreader is the initial pairing. It becomes final only after a visual review of rendered screens: landing, quiz question and result at 375px and 1280px, comparing a serif body against an all-Archivo body. The review must judge it on real pages. A serif does not automatically make the product feel premium; if Newsreader reads as dated, bookish or "luxury default", or if all-Archivo reads cleaner, change it. Record the outcome here.

- **Archivo** (Google Fonts, variable: `wght` 100–900, `wdth` 62–125) is the structural voice. At condensed widths (`wdth` 72–75) it sets display verdicts and headlines. At normal width it sets UI, labels and data. Its width axis gives a condensed display face without loading a second sans.
- **Newsreader** (Google Fonts, variable, optical sizes) is the explanatory voice: the profile summary, fragrance descriptions, "why it matches", and the "How matching works" note. It is always upright; italic is only for a single quoted phrase.

Inter, Roboto, system-ui-as-identity, and "whatever the component library ships" are not acceptable choices.

| Role | Use |
|---|---|
| `display` | One per page at most: the primary family on the result page, the landing statement. Uppercase allowed. |
| `headline` | Quiz question text; section heads ("Your top pick"). |
| `title` | Fragrance names, dialog titles. |
| `body` | Explanatory prose. Max measure 65ch. |
| `ui` | Buttons, quiz options, form text, nav. 16px floor, so iOS never zooms inputs. |
| `label` | Uppercase, tracked: row labels ("FLORAL"), field labels ("KEY NOTES"), step counters. |
| `caption` | Brand names, metadata, footnotes. |

**Rules**

- Use `font-variant-numeric: tabular-nums` for step counters ("04 / 12") and any number that changes.
- Load only the weights in use: Archivo 400/600/700/800 and Newsreader 400. Use `font-display: swap` with a metric-matched fallback.
- Hierarchy comes from width, weight and case together, not size alone. A label is small, uppercase and tracked. A verdict is huge and condensed. Nothing sits halfway between.
- Wrap long names; never truncate a fragrance name. Break long note lists onto lines rather than ellipsising them.

## Layout

**Breakpoints (mobile-first):** base under 640px (phone), `md` from 640px (tablet), `lg` from 960px (desktop), `xl` from 1280px.

**Gutters:** 16px phone, 24px tablet, 40px desktop. Content max-width 1200px, centred.

**Spacing:** 4px base. Use the tokens `1 2 3 4 6 8 12 16 24` and nothing in between. Within a component, rows sit on `3`/`4`. Between sections use `12`/`16`. The largest breaks, like the one between the panel and recommendations on mobile, use `16`/`24`.

**Page patterns**

- **Landing:** one column. A short statement in `display`, one sentence of explanation, one primary action ("Start the quiz") and a plain "How it works" block. No hero illustration and no stats row. It should fit on a phone without scrolling to reach the button.
- **Quiz:**
  - One question per screen in a single column, max 640px wide.
  - At the top: step counter and a segmented 12-part progress bar.
  - Below that: question in `headline`, then options as full-width rows.
  - Navigation: Back (secondary) and Next (primary) at the bottom. On phones they sit in a sticky bottom bar respecting `env(safe-area-inset-bottom)`.
- **Loading (quiz → result):** reuses the result layout as a skeleton, so nothing jumps when data arrives.
- **Result:**
  - Mobile is one column in this order: panel → summary → top pick → alternates → footer.
  - At `lg` and up: a 12-column grid, with the profile panel in 5 columns and sticky (`top: 24px`), and recommendations in 7 columns that scroll.
- **Info pages** ("How matching works", errors, 404): single reading column at 65ch.

Whitespace is intentional, not uniform. The quiz breathes, while the panel stays tight so its six rows read as one object.

Never allow horizontal scroll at 320px wide. Touch targets are at least 44×44px.

## Elevation & Depth

The system is **flat, with tonal layering.** Depth comes from three things:

1. **Rules.** A heavy ink rule (6px) opens a panel, a medium rule (2px ink) separates major sections, and hairlines (1px `rule`) separate rows. This is the main way space is structured.
2. **Tone.** `paper` sits one step above `ivory`. That's enough to lift the profile panel and a selected option.
3. **One shadow,** used only for true overlays (dialogs, the mobile sticky bar once content scrolls beneath it): `0 1px 2px rgb(35 30 26 / .06), 0 12px 32px rgb(35 30 26 / .12)`.

There is no card shadow, no glassmorphism, no `backdrop-filter` blur panels and no glow.

**Focus ring:** `outline: 2px solid ink; outline-offset: 2px` (ivory on ink-filled controls). Always visible on `:focus-visible` and never removed.

## Shapes

- Structure is square. Panels, rows, scale segments and the fragrance entries have 0 radius.
- Controls get a 2px radius (`sm`) on buttons and inputs, just enough to soften the edge at small sizes.
- There are no pills, no rounded-square icon badges and no 16px+ card radii.
- Iconography is text-first. Where an icon earns its place (back arrow, check, alert), use one outline set at 1.5px stroke, sized to the text and placed inline, never inside a coloured tile.
- There is no imagery in v1: no stock bottles and no AI-generated images. If the exhibition extension adds photographs of the six physical fragrances, they must be real, credited, and set with a hairline frame.

## Components

**Button**
- *Primary:* ink fill with ivory text. Hover darkens to `burgundy-deep`. Press uses `scale(0.98)`. Disabled has `ink-soft` text on `fill`, and the reason is stated nearby. Use one primary per view.
- *Secondary:* transparent with a 1px `rule-strong` border and ink text. Hover gets a `paper` fill.
- *Text link:* ink, underlined (1px, offset 3px). Hover turns it burgundy.

**Quiz option.** A full-width row separated by hairlines, not a card grid.
- Behaves as a native radio input (or checkbox for multi-select) with a visible indicator glyph.
- *Selected:* `paper` fill, a 4px ink bar on the left edge and a check glyph.
- Selection is instant. The whole row is the hit target. Arrow keys move between options.

**Progress.** A "Question 04 of 12" label plus 12 thin segments. Completed segments are ink, the current one is burgundy, and remaining ones are `rule`. It is announced to screen readers via the label, not the bar.

**Profile panel**
- Opens with a 6px ink rule and a "YOUR SCENT PROFILE" label, then the primary family in `display`.
- Then come six **family rows**, always in fixed order: Fresh/Citrus, Aquatic, Floral, Woody, Amber, Gourmand.
- Each row has a label, a word value (Low / Med / High) and a three-segment scale. Filled segments use `fill`; on the primary row they are burgundy on a `burgundy-wash` row background.
- The value is always written, never only drawn.

**Fragrance entry**, a labelled product rather than a card:
- `title` name
- `caption` brand
- a family label
- a "KEY NOTES" ingredients line
- a `body` description
- a "WHY IT MATCHES" line that names the user's family rows

The *top pick* opens with a 2px burgundy rule and a "YOUR TOP PICK" label. **Up to three alternatives** follow, compact and separated by hairlines, with the same fields. The count comes from the number of valid matches (1 top pick plus 0–3 alternatives). The layout must look complete with any count. Never pad the list with weak, duplicate, irrelevant or invented fragrances.

**Error alert.** An `error-wash` block with a 3px `error` left rule, an inline alert icon in `error`, and an `ink` message stating what happened and what to do, plus a retry action where one applies. Field-level errors put `error` text directly under the field. It is never a toast that disappears on its own.

**Signature interaction.** Hovering, focusing or tapping a fragrance entry tints the family rows it matches in the panel (`burgundy-wash`, 150ms). On mobile, where the panel is off-screen, the "why it matches" line carries the same information in text.

**Tier stamp (conditional).** A bordered uppercase `label` in burgundy, e.g. "STRONG MATCH". It renders **only** once tiers are validated. Until then, nothing renders and no gap is left.

**No fabricated content.** Until real fragrance records exist, the result UI may show structure and empty/loading/error states only. It never displays fabricated fragrance records.

**States.** Every data view defines four states:
- *Loading:* a skeleton in the final layout, using `fill` blocks with a slow linear shimmer, or static under reduced motion.
- *Partial:* fewer than four valid matches. Show only those, with one plain sentence ("We found 2 fragrances that fit your profile"). No placeholders or padding.
- *No match:* zero valid matches. Show an honest empty state: the profile panel still renders, followed by a plain explanation and a retake action. Never substitute fragrances.
- *Error:* uses the Error alert component. It says what happened and what to do, and offers a retry.
- *Long content:* wraps, never truncates.

## Motion

Use the Transitions.dev token scale (`--duration-*`, `--ease-*`) copied once into the global stylesheet.

| Moment | Treatment |
|---|---|
| Quiz question advance | Outgoing fades; incoming fades up `--distance-base` (8px) over `--duration-fast` (250ms), `--ease-smooth-out`. Direction reverses on Back. |
| Option select | Instant fill; check glyph fades in over `--duration-quick` (150ms). No bounce. |
| Result first reveal | Family-row scales fill once, staggered `--duration-stagger` (40ms), 250ms each. Never replays on scroll. |
| Row highlight (signature) | Background colour, 150ms ease-out. |
| Button press | `scale(0.98)`, 100ms. |
| Dialog | Opens with fade + `scale(0.96→1)` over 250ms; closes faster (150ms). |

**Rules**
- Animate only `opacity`, `transform`, and `background-color` for highlights. Never animate layout properties or use `transition: all`.
- Keyboard-triggered changes should feel immediate.
- Under `prefers-reduced-motion: reduce`, remove all translation and scale, keep only short opacity fades, and make the shimmer static.
- Nothing loops except an active loading indicator.
- There are no hover animations on non-interactive elements, no parallax, no scroll-jacking and no tilt.

## Voice in the interface

- Plain words and second person: "You lean toward warm, woody scents."
- It is a *preference profile*, never a personality ("You are a mysterious soul").
- Fragrance terms are glossed when shown.
- Use no "AI-powered", "revolutionary" or "perfect match" language, and never state a number the model hasn't earned.

## Do's and Don'ts

**Do**
- Keep the Facts Panel look to where the user's data appears; let every other surface be editorial.
- Start every page from these tokens. Add a token here before using a new value.
- Let rules and whitespace do the structuring.
- Keep all six families visible and in fixed order wherever the profile appears.
- Write values as words next to any visual scale.
- Design the loading, empty, error and long-content states together with the happy path.
- Test at 375, 768 and 1280+ widths and with keyboard only.

**Don't**
- Purple/blue SaaS gradients, glassmorphism, glows, neon, or any gradient.
- Bento grids, dashboards, rows of stat tiles, or a card for every item.
- Rounded-square icon badges, pill clusters, or large border radii.
- Giant empty heroes, tilted 3D device mockups, bottle glamour shots.
- Fake testimonials, invented logos, user counts, or accuracy figures.
- Per-family colour coding or decorative data visualisation.
- Nutrition-label, lab-report or medical-form styling across whole pages.
- Burgundy used to signal an error, or error red used as decoration.
- Motion that doesn't explain a state change.
- Inter or any font chosen for convenience; copying another brand's identity.
