# ScentMatch: agent instructions

ScentMatch is a 12-question fragrance preference quiz. It produces a six-family scent profile and one top pick plus up to three alternatives. The stack is Vite + React → Flask (Python venv) → recommendation engine → SQLite. It is an academic project: methodological honesty matters as much as the UI.

## Source of truth

| File | Authority over |
|---|---|
| `PRODUCT.md` | What the product is, who it's for, requirements, data rules, open decisions |
| `DESIGN.md` | **All visual decisions**: tokens, type, layout, components, motion, do's/don'ts |
| `CLAUDE.md` (this file) | How to work: workflow, tooling, quality gates |
| `.impeccable/surfaces/*.md` | Per-surface design briefs, created **only** where a dedicated brief materially helps (currently: result page). They must agree with DESIGN.md and PRODUCT.md; DESIGN.md wins on global visual rules |

If these conflict, stop and ask. Don't silently pick one.

## Non-negotiable product rules

- Exactly six user-facing families, always in this order: **Fresh/Citrus, Aquatic, Floral, Woody, Amber, Gourmand.** No other dimensions and no personality traits.
- **Training/validation split:** about 70 Google Form responses. 50 are for training and 20 are held out. The 20 validation responses are not read, loaded or used for tuning until the weights are frozen. Keep them in a separate file that training code never opens.
- **Result structure is locked:** 1 top pick plus up to 3 alternatives.
  - With 4 or more valid matches, show 1 + 3.
  - With fewer, show only the valid ones.
  - With zero, show an honest no-match state.
  - Never pad with weak, duplicate, irrelevant or invented fragrances.
- **Quiz questions and survey responses come only from the real sources.** Never invent, reword or simulate the 12 questions or any of the ~70 Google Form responses. If they aren't in the repo yet, the feature waits for them.
- **Match tiers** appear only after thresholds are defensibly established on the held-out set. Never invent thresholds, percentages or tier names.
- **Nothing is fabricated:**
  - no survey results, users, testimonials, partnerships, scientific or accuracy claims
  - no fragrance data presented as real
  - no validation results
  - no demo or placeholder fragrance records; until real records exist the result UI shows only structure and empty/loading/error states
- **Nothing is faked:** no hard-coded "results" pretending to be computed, and no buttons that do nothing. An unbuilt feature is absent or clearly marked.
- The six physical fragrances are an **exhibition extension**. Core features must never depend on them.

## Workflow

1. **Understand the requirement.** Re-read the relevant parts of PRODUCT.md and DESIGN.md. If a requirement is ambiguous or missing (quiz wording, scoring rules, thresholds, dataset fields), ask. Don't guess.
2. **Inspect before changing.** Read the existing code the change touches and trace the flow end to end. Reuse existing components, tokens and helpers before writing new ones.
3. **Plan the smallest correct change.** Say which layer it touches (frontend / backend / recommender / database).
4. **Build** to DESIGN.md. If a new visual value is needed, add it to DESIGN.md first.
5. **Test in a real browser** (see QA below). Writing code is not the same as it working.
6. **Critique and polish** with Impeccable and the guidelines skills.
7. **Report honestly:** what was tested and how, what passed, what failed, what was skipped.

## Architecture boundaries

```
frontend/    Vite + React UI only. Renders data and collects answers; never scores.
backend/     Flask API (Python, project venv). Validates input, calls the recommender, reads SQLite.
             Route handlers stay thin: parse → call recommender → serialise.
recommender/ Pure Python scoring and training. No Flask or HTTP imports. Unit-testable alone.
data/       SQLite DB, schema, seed scripts, anonymised survey CSVs (training and validation kept separate).
            data/raw/ holds the raw Google Form export locally and is git-ignored.
```

(These folders don't exist yet. Create them only when implementation is approved.)

- The API contract (request/response shapes) is written down before either side is built.
- Validate all input at the Flask boundary: 12 answers, known option IDs. Reject anything else with a clear 4xx.
- Use parameterised SQL only. Never commit secrets.
- Prefer simple, maintainable architecture over clever architecture. No state library, ORM, CSS framework or component library unless a concrete need is shown.

## Tooling: when to use which skill

| Need | Use |
|---|---|
| Visual direction, critique, audit, polish, DESIGN.md upkeep | **Impeccable** (`/impeccable`), including its finish review before a surface is called done |
| A component that genuinely benefits from a proven pattern (e.g. accessible dialog, segmented progress) | **21st.dev** (`21st-ui-build`, `21st-cli-use`), used selectively. Take the structure and accessibility; restyle fully to DESIGN.md tokens. Never paste a component as-is |
| Purposeful motion | **Transitions.dev** (`transitions-dev`, `transitions-polish`), within DESIGN.md's Motion section |
| Motion taste and component feel | `emil-design-eng`, `review-animations`, `find-animation-opportunities` (read-only proposals) |
| Real browser behaviour, screenshots, flows | **Playwright CLI** (`playwright-cli`) |
| Accessibility and interface quality | **Vercel Web Interface Guidelines** (`web-design-guidelines`) |
| React engineering and performance | **Vercel React Best Practices** (`vercel-react-best-practices`) |
| Mobile feel (safe areas, input zoom, 100vh, tap highlight) | `mobile-native` |
| Avoiding over-engineering | **Ponytail**: fewest files, no speculative abstractions, no new dependency for what a few lines can do. It **never** overrides functionality, accessibility, security, input validation, data integrity or maintainability |

## Engineering rules

- No unnecessary dependencies. Justify each new package in one line: what it does that the platform or existing code can't.
- No duplicated components. One Button, one FamilyRow, one FragranceEntry, reused everywhere.
- Styling reads only from DESIGN.md tokens (CSS custom properties). No hard-coded colours, sizes or durations in components.
- Keep one visual language across every page: landing, quiz, loading, result, info and error pages.
- Mobile first. No horizontal scroll at 320px wide. Touch targets are at least 44px.
- Recommender logic has at least one runnable test (e.g. `pytest`) covering scoring and the training/validation separation.

## Quality gates: a feature is done only when

- [ ] It works end to end in a real browser (Playwright CLI), not just compiles.
- [ ] Screenshots are checked at **375×812 (mobile), 768×1024 (tablet), 1280×800 and 1440×900 (desktop)**.
- [ ] **Keyboard:** full flow operable with Tab/Shift-Tab/arrows/Enter/Space; focus is visible and in logical order; focus moves to the new question heading on quiz advance.
- [ ] **Screen reader basics:** semantic landmarks, labelled controls, one `h1` per page, progress and results announced.
- [ ] **Reduced motion** (`prefers-reduced-motion: reduce`) is respected.
- [ ] **States** are handled: loading, empty/partial, error with retry, and long content (long names and note lists wrap without breaking layout).
- [ ] Contrast meets WCAG AA.
- [ ] No console errors or warnings.
- [ ] Visual result matches DESIGN.md. Nothing appears from the Don'ts list.
- [ ] Errors use the semantic `error` token plus an icon and text, never burgundy alone.
- [ ] No fabricated data or claims were introduced.

**Before declaring the project or a milestone complete**, run a full browser QA pass of every page at every viewport, then `web-design-guidelines` and an Impeccable audit/finish review. Fix or explicitly list anything left.

## Commands

None yet: no code exists. Add dev, test and build commands here as soon as they exist.

## Open design hypothesis

The typography (Archivo + Newsreader) is provisional. Once the first real screens render, run a visual review before treating it as final (see DESIGN.md → Typography).

## Repository

A Git repository (initialised before any application code). Commit only when asked. Keep secrets, `.venv/`, `node_modules/` and local config out of Git (`.gitignore`). **Never commit the raw Google Form export.** Only the anonymised, cleaned dataset may be committed, following PRODUCT.md → Survey data handling. Before staging any data file, check that it contains no names, emails or other identifying fields. Never create synthetic survey responses.
