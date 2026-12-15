---
target: the whole ScentMatch site (Brief 5 final review)
total_score: 28
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 1
target_identity: "file:/Users/abheerbhimani/Documents/ScentMatch/frontend/src/App.jsx"
target_fingerprint: "sha256:87b7bef800bb6c5fde49ada4c8708dfe3419f3f676650cfcb03f92b81ea85c61"
target_path: /Users/abheerbhimani/Documents/ScentMatch/frontend/src/App.jsx
timestamp: 2026-11-07T08-28-14Z
slug: frontend-src-app-jsx
---
Method: dual-agent (A: isolated design-review sub-agent, re-run 2026-11-07 after the first run died · B: detector sub-agent from 2026-11-06, whose CLI and in-page scans completed before it terminated; its report was synthesised from its saved evidence). Caveat: the parent context glimpsed part of B's output while auditing leftover state, before A finished.

Target: the whole ScentMatch site (entry frontend/src/App.jsx): homepage, catalogue, six family pages, fragrance pages, quiz, result, About, Credits.

## Design health score (Assessment A)
| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Every route was titled "ScentMatch" (fixed after the critique) |
| 2 | Match system / real world | 2 | Perfume jargon in the payoff; level words vs shares read as contradictory |
| 3 | User control and freedom | 3 | Exit has no confirm; Begin resets progress |
| 4 | Consistency and standards | 3 | "Official page" vs "The maker's page"; "Browse all 54" on the wrong button (fixed) |
| 5 | Error prevention | 2 | Quiz/result live only in memory: reload on #/result loses them (by design, API.md §7) |
| 6 | Recognition rather than recall | 3 | Mobile rose and worlds index numbered 01–06 only |
| 7 | Flexibility and efficiency | 3 | No phone navigation below 900px; no catalogue search |
| 8 | Aesthetic and minimalist design | 3 | Repeated "why" sentence; result ends on an 18-card grid |
| 9 | Error recovery | 3 | Good: icon + title + Try again |
| 10 | Help and documentation | 3 | Good: "what these numbers are / are not" |
| **Total** | | **28/40** | **Good (bottom of band)** |

## Design specificity
Authored, not templated: six family worlds carried through every surface, Boska with one italic word, oxblood as "you", the area-true rose, honesty captions beside claims. Weaker: stock water-drop Aquatic hero, clip-path world reveals that park mid-transition, a left-hugging About column, small drawn marks on Q7/Q12.

Detector (B): CLI scan of frontend/src and index.html: 0 findings. In-page overlay on 5 pages + mobile: italic-serif-display, cream-palette, tight-leading on display-size vessel lines (deliberate DESIGN.md choices, false positives here); footer caption line length ~100 chars (fixed: 66ch); 11px photo credit (kept); 1.2 line-height on single-line "Official page" links (false positive).

## Priority issues and status
- [P1] Quiz answer captions under the sticky bar at 1280×800 (Q7, Q8, Q12) and 1024×768 (Q12). FIXED: question measure 32ch from 960px; tighter rhythm on short desktop windows; re-measured clean at 5 viewports.
- [P2] Homepage film parks in broken-looking states; vessel mid-turn liquid reads as a flat grey block. PARTLY FIXED: sea-glass stop clearer (#9ed6d0). Mid-turn flatness and world-reveal clipping remain (material/transition work; animations preserved per brief).
- [P2] Result payoff diluted (repeated reason, explore grid repeats picks, close buried). OPEN: needs a DESIGN.md amendment; owner decision.
- [P2] Mobile result peak: wordmark over dark photos. FIXED: photo starts below the header on phones. Verdict size unchanged.
- [P2] Vocabulary and level words. OPEN: legend headers / note glosses are an owner decision (PRODUCT.md open decision).

## Also fixed from the critique
"Browse all 54" btn-light on umber; per-route document titles; 44px footer links, quiz Exit and filter-tab hit areas; one-line family/positioning meta on phones; Story picks from distinct makers (no Do Son + Tam Dao pair); catalogue footnote aligned with the grid; stale surface briefs annotated as superseded by DESIGN.md.

## Persona red flags (open)
Jordan: jargon and level words. Casey: no phone nav; ~18 screens of homepage; result lost on reload. Sam: jump index after the family links in tab order.

## Questions
- Restructure the result ending (shared reason once, explore without the picks or behind a disclosure)?
- Add legend headers ("Share of your profile" / "Compared with the average respondent")?
- Add phone navigation below 900px?
