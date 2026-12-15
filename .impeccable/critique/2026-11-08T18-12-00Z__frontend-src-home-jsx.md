---
target: ScentMatch homepage and supporting pages before the dark-luxury redesign
total_score: 20
max_score: 32
na_heuristics: 7,10
p0_count: 0
p1_count: 3
target_identity: "file:/Users/abheerbhimani/Documents/ScentMatch/frontend/src/Home.jsx"
target_fingerprint: "sha256:72c7ef71dfca6b992924e2adf1509ab46ee24ab37c13686206f1203839acb927"
target_path: /Users/abheerbhimani/Documents/ScentMatch/frontend/src/Home.jsx
timestamp: 2026-11-08T18-12-00Z
slug: frontend-src-home-jsx
---
Method: dual-agent (A: design review · B: detector + browser evidence)

## Design Health Score
| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of status | 2 | Text and 3D fall out of sync on fast scroll; header keeps "How it works" highlighted through the end of the page |
| 2 | Match with the real world | 3 | Plain language, but opens with "notes, accords, sillage" |
| 3 | User control | 2 | ~16.7 screens of pinned scrolling; the vessel chapter can't be skipped |
| 4 | Consistency | 2 | Ivory header over the espresso close; six sculptures differ in fidelity and grounding; CG bottle beside real photos |
| 5 | Error prevention | 3 | Quiz validates with inline icon + text |
| 6 | Recognition over recall | 3 | Phone family index shows bare numbers 01–06 |
| 7 | Flexibility | n/a | Persuade surface |
| 8 | Aesthetic and minimalist | 2 | Centrepieces amateur in craft; four sentences take 2,520px of scroll |
| 9 | Error recovery | 3 | Inline quiz error with retry |
| 10 | Help | n/a | Persuade surface |
| **Total** | | **20/32** | Acceptable |

## Design Specificity Verdict
LLM: category-interchangeable on first impression: unbranded rectangular bottle, thin serif, black button; the family stage is one feature-slide template six times. Only How it works (honesty captions, one answer drawn to six families, the photographic rose) is specific to this product.
Detector: `impeccable detect` on frontend/src: 0 findings (styling lives in CSS). Browser overlay: italic-serif-display (intentional), tight-leading on 31–65px display lines (false positive), cream-palette (locked decision at the time), tiny-text on `.photo-credit` (real: 11px at 3.52:1, fails AA), line-length on the catalogue caption (~92ch, real, minor). 0 console errors/warnings, no overflow, one h1 per page at 1440 and 390.

## Priority Issues
1. [P1] Hero bottle doesn't read as glass (VesselScene.jsx): milky, opaque, a mirrored second label on the side face, flat khaki cap.
2. [P1] The six sculptures look like toys (FamilyScene.jsx): jelly-bean amber, toy citrus slice, grey cartoon water drop, broom-like vanilla, muddy floral centre; inconsistent grounding (citrus and flower float 100–200px above their shadows).
3. [P1] Scroll speed decides whether a family is seen (Home.jsx Journey): 4,500px for six families; one 3,000px wheel jumps from Citrus to Woody; in a 650ms fling Aquatic shows 150ms, Floral 117ms; text switches instantly while the 3D trails its 0.35s damping.
4. [P2] Typography without hierarchy: ~22 statements at 60–124px on one page; italic-word formula and tracked micro-labels everywhere; Switzer 500 nav reads like SaaS.
5. [P2] Pacing: homepage 15,021px desktop / 14,085px phone; phone first screen captions a bottle that isn't in view.

## Persona Red Flags
Jordan (first-timer): jargon up front; "Saturday evening" close is a puzzle. Riley (stress tester): mismatched text/index/3D on a fling; wrong header highlight; refreshing mid-quiz loses answers. Casey (mobile): missing bottle on first screen, unlabeled index numbers, family descriptions hidden on phones.

## Minor Observations
Closing "Saturday" bronze on espresso at 2.93:1; family-page canvas lacks grain and reads as a patch; Dior Homme Cologne photo soft at hero size; catalogue 20,550px tall; mass-market catalogue names widen the gap with a luxury look.

## Questions
Why an invented bottle when real photographs look more luxurious? What is "luxury" for a discovery tool: the objects or the honesty? Could users choose families by touch instead of scroll speed deciding?
