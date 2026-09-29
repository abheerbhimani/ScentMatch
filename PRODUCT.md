# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React frontend → Python/Flask backend → recommendation system → SQLite database.

- **Frontend:** Vite + React.
- **Backend:** Python with a project virtual environment, and Flask.
- **Recommendation engine:** plain Python, logically separate from Flask route handling and testable on its own. Flask only exposes the API.
- **Database:** SQLite.

Each layer stays separate: the frontend never scores answers, the recommendation system never renders UI or handles HTTP, and only the backend talks to SQLite.

## Users

People roughly 16–25 who are interested in fragrance but have little fragrance vocabulary or experience. They want to discover a fragrance that fits their preferences without having to understand perfume terminology (notes, accords, families, concentrations).

## Product Purpose

ScentMatch turns everyday preferences into a fragrance recommendation. The user answers a 12-question preference quiz, a recommendation system processes the answers, and the result is matched against a fragrance database. Success means a newcomer gets a match they trust, and the matching approach holds up when checked against held-out validation data.

This is a school / academic project. The rigor of the validation method matters as much as the app itself.

## Positioning

The user needs no fragrance knowledge. The quiz asks about preferences in plain language, and the system maps those answers to fragrances. Weights are learned from real survey responses, not hand-tuned rules, and they are checked against a held-out validation set.

## Operating Context

- Responsive web app, used in both desktop and mobile browsers (mobile first: most users arrive on a phone).
- Recommendation dataset: approximately **70 Google Form responses**, split into **50 training** and **20 held-out validation** responses. The responses will be added from the actual Google Form export when available. None may be invented, simulated or synthesised.
- The 20 validation responses **must remain untouched until the weights are frozen**. They must not influence weights, thresholds, question wording, or tuning of any kind. Any UI, analytics or tuning work must keep that split intact.

### Survey data handling

- The **raw Google Form export never goes into Git.** It stays outside the repository, or in the git-ignored `data/raw/`.
- Only an **anonymised, cleaned dataset** may be committed. Cleaning must:
  - remove names, emails and any other directly identifying information;
  - remove timestamps or other fields only where they are unnecessary for the recommendation system *and* potentially identifying;
  - preserve every survey answer the recommendation system needs, exactly as given, with no invented, rewritten or altered answers;
  - preserve the predetermined 50 training / 20 held-out validation split. Each response's assignment is fixed before any training, and the two sets are stored separately.
- The anonymisation and cleaning steps are **documented** in the repo (e.g. `data/CLEANING.md` plus the script that performs them), so the process is reproducible from the raw export.
- No synthetic survey responses are created, not even as placeholders.

## Capabilities and Constraints

Core flow: **12-question quiz → recommendation algorithm → personalized scent profile → recommended fragrances.**

- 12-question preference quiz. The questions already exist outside this repository and will be added **verbatim from the actual source**. They must not be invented, reworded or "improved" by anyone working on the code.
- Recommendation system → match against the fragrance database (SQLite).
- **Fragrance families (fixed set of exactly six):** Fresh/Citrus, Aquatic, Floral, Woody, Amber, Gourmand. These are the only user-facing preference dimensions.

### Fragrance database

- Target: **at least 24 fragrance records, with at least 4 per family.**
- Each record needs, at minimum, what the result page displays: name, brand, fragrance family, key notes, short description, plus whatever fields the algorithm scores against.
- Records must describe real fragrances from sourced information. There is no demo or synthetic fragrance data. Until real fragrance records exist, the result UI may show structure and empty/loading/error states only. It never displays fabricated fragrance records.

### Result page

A personalized fragrance recommendation page with:

1. **Primary fragrance family:** one of the six, e.g. "Your scent profile: Woody".
   All six families are shown as the user's affinity profile (six visible preference dimensions); the highest-scoring one is the primary family. No personality traits or other invented dimensions.
2. **Profile explanation:** plain, beginner-friendly language explaining which preferences led to that result. It is a *fragrance preference profile*, **not a personality diagnosis**.
3. **Recommended fragrances:** exactly **one top pick plus up to three alternatives** from the SQLite database. Each shows name, brand, fragrance family, key notes, a short description, and why it matches the user's quiz responses.
   - **4 or more valid matches:** show 1 top pick + 3 alternatives.
   - **1–3 valid matches:** show only the valid matches (1 top pick + the rest as alternatives).
   - **0 valid matches:** show an honest no-match state. The profile is still shown, with a plain explanation and a retake option.
   - Never pad the result with weak, fabricated, duplicate or irrelevant fragrances, and never invent fragrance data to fill the UI.
   - What counts as a "valid match" is defined by the recommendation algorithm and must be documented with it.
4. **Match indicator (conditional):** e.g. "Strong match" or a percentage. Show it **only if** the score's calculation can be defined and justified from the algorithm; otherwise leave it out. Planned form: named tiers (e.g. "Strong match"). Thresholds are not defined yet and must not be invented; tiers appear only after they are defensibly established through validation on the 20 held-out responses.

- **Undecided / not requested:** where-to-buy or sample links, save/share. Don't add these unless asked.

### Exhibition extension (not core)

Six physical fragrances may accompany the project at an exhibition. This is an **extension**, not part of the core digital product: the app must work fully without it, and no core feature may depend on it.

## Evidence on Hand

- 12 quiz questions: written, held outside the repo; to be added verbatim from source.
- Survey responses (~70: 50 training + 20 validation): **not yet in the repo**; to be added from the real Google Form export.
- Fragrance database: **not yet built**.
- Scoring rules, weights and match-tier thresholds: **not yet defined**.
- No testimonials, accuracy figures, user counts or brand partnerships exist. Future work must not fabricate survey results, users, testimonials, partnerships, scientific claims, fragrance data, match-accuracy claims or validation results before they actually exist.

## Product Principles

1. **No vocabulary required.** Every question and result must make sense to someone who has never heard the words "top note" or "chypre". Fragrance terms, where they appear, are translated, not assumed.
2. **Honest about the model.** Only claim what the validation actually shows. Keep the training/validation split sacred.
3. **Discovery, not a sales funnel.** The job is helping a newcomer find their scent with confidence, not pushing products.
4. **Built for 16–25.** Speak their language and respect their intelligence: approachable without being childish.
5. **Nothing faked.** A missing feature is left out or marked as unfinished; it is never simulated.

## Open Decisions

- Match-tier names and thresholds (pending validation).
- Whether key notes get plain-English glosses, e.g. "vetiver (earthy, grassy)".
- Mapping from quiz answers to family scores, and the Low/Med/High cut-offs for the affinity display.
- The definition of a "valid match" (a minimum score or rule), set from training data only.
- Where-to-buy links, save/share (not requested).
