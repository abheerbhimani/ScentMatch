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
- Recommendation dataset: **106 real Google Form responses**: **86 training** and **20 held-out validation**.
  - The original 103 responses were split 83 training / 20 validation with a fixed seed (`data/split_survey.py`).
  - The 3 responses that arrived later were added to training only (`data/survey/train_augmented.csv`, built by `data/augment_train.py`).
  - None may be invented, simulated or synthesised.
- The 20 validation responses (`data/holdout/validation.csv`) **remain completely untouched**: not opened, read or used. The weights are now frozen (α = 64, fitted on the 86 training responses), and validation will be scored exactly once. They must not influence weights, thresholds, question wording, or tuning of any kind. Any UI, analytics or tuning work must keep that split intact.

### Survey data handling

- The **raw Google Form export never goes into Git.** It stays outside the repository, or in the git-ignored `data/raw/`.
- Only an **anonymised, cleaned dataset** may be committed. Cleaning must:
  - remove names, emails and any other directly identifying information;
  - remove timestamps or other fields only where they are unnecessary for the recommendation system *and* potentially identifying;
  - preserve every survey answer the recommendation system needs, exactly as given, with no invented, rewritten or altered answers;
  - preserve the predetermined training / held-out validation split (now 86 / 20). Each response's assignment is fixed before any training, and the two sets are stored separately.
- The anonymisation and cleaning steps are **documented** in the repo (e.g. `data/CLEANING.md` plus the script that performs them), so the process is reproducible from the raw export.
- No synthetic survey responses are created, not even as placeholders.

## Capabilities and Constraints

Core flow: **choose which fragrances to discover → 12-question quiz → recommendation algorithm → personalized scent profile → recommended fragrances from the chosen collection.**

- 12-question preference quiz. The questions already exist outside this repository and will be added **verbatim from the actual source**. They must not be invented, reworded or "improved" by anyone working on the code.
- Recommendation system → match against the fragrance database (SQLite).
- **Fragrance families (fixed set of exactly six):** Fresh/Citrus, Aquatic, Floral, Woody, Amber, Gourmand. These are the only user-facing preference dimensions.

### Fragrance database

- Target: **at least 24 fragrance records, with at least 4 per family.**
- Each record needs, at minimum, what the result page displays: name, brand, fragrance family, key notes, short description, plus whatever fields the algorithm scores against.
- Records must describe real fragrances from sourced information. There is no demo or synthetic fragrance data.
- **Built (2026-11-05), rebuilt 2026-11-07:** 48 real designer fragrances, exactly 4 marketed for men and 4 for women in every family, no unisex ones, in `data/catalogue/fragrances.json` (seeded into SQLite). The list was approved by the user on 2026-11-07; it replaces the 54-record Brief 5 catalogue (27 kept, 3 moved family, 21 added, 27 removed). Each was checked against its maker's official page (read through search-engine copies where the site refuses automated visits; Gucci's couldn't be read at all, and that record says so); each record lists its sources and a classification note. Families follow each fragrance's dominant overall character, judged from the maker's notes and description, with the maker's own family recorded where it differs. No prices are stored, because they couldn't be verified reliably. `data/catalogue/CATALOGUE_AUDIT.md` computes the counts from the data and records every change and judgement call.
  - **Marketed for (2026-11-06):** every record says how its maker positions it (`marketed_for`) with the evidence (`marketed_for_note`). It comes from the brand's own site (where it files or titles the fragrance), never from the family, notes or bottle. Since 2026-11-07 every family has 4 men's and 4 women's fragrances (tested). The quiz doesn't ask about gender, and the scoring and the selection rule never read positioning (tested); it only decides which collections a fragrance belongs to (below).
  - **Collections (2026-11-17, user-directed):** before the quiz the person chooses which fragrances they'd like to discover: **Men's fragrances** (marketed for men, plus unisex), **Women's fragrances** (marketed for women, plus unisex) or **Show me everything** (all three). It never touches the scoring: the profile is computed exactly as before, then the unchanged selection rule ranks only the chosen collection's fragrances, so a collection's picks are the full order filtered to it (METHODOLOGY.md §6, tested against the engine's outputs before this change). The result page can switch collection without retaking the quiz or scoring again; the choice is kept for the browser tab, answers are never stored. A collection that is short of valid matches shows only those it has, says so and offers "Show me everything"; it is never padded from another collection. The catalogue has **no unisex fragrances**, so today Men's is the 24 men's and Women's the 24 women's; each family holds 4 of each, so neither can run short.
  - **Photographs (2026-11-07):** all 48 show a photograph of the exact product: 14 from the maker's own product page and 34 from an established stockist's product page for the exact product (Ulta Beauty, LOOKFANTASTIC, Myer, Lyko), where the maker's site refuses automated visits or its own image was too small or dark. Each remains its owner's copyright: no reuse licence; credited and shown for this non-commercial academic project; kept out of any public repository. Nothing was circumvented. `data/catalogue/IMAGE_AUDIT.md` has every decision.
  - The homepage's 3D bottle is an unbranded illustration, labelled as one. The collection step and quiz questions 7, 9 and 12 show still images rendered from 3D scenes (2026-11-20): their bottles are unbranded illustrations too, labelled as such and never presented as products in the collection; each answer's image shows the answer itself with equal craft (DESIGN.md → Imagery → Rendered stills). The six family worlds (homepage, result reveal) are 3D illustrations of each family's character, labelled as such; they make no claim about any fragrance. Citrus and Aquatic use Poly Haven photoscans (Lemon, Lime 01, Lambis Shell; CC0) and Aquatic and Woody use Poly Haven textures (CC0); everything else, the amber included, is modelled in code. Every source is named on the world's label and on the credits page (2026-11-09, DESIGN.md → Imagery and 3D).
- **Valid match** (METHODOLOGY.md §6): a fragrance whose primary family is one of the user's recommendation-eligible families. Suggestions are presented as curated discoveries by family, never as predictions of liking a particular perfume.
- **Browsing by positioning:** the catalogue and the family pages can be filtered by how each maker markets a fragrance, with the same rule as the collections (men's or women's, each with any unisex). The result's "Explore your families" (a separate, unranked browse of the eligible families' other fragrances; the picks above aren't repeated) and a fragrance page's "More {family}" follow the chosen collection.

### Result page

A personalized fragrance recommendation page with:

1. **Primary fragrance family:** one of the six, e.g. "Your scent profile: Woody".
   All six families are shown as the user's affinity profile (six visible preference dimensions); the highest-scoring one is the primary family. No personality traits or other invented dimensions.
   - The six families stay in the fixed order: Fresh/Citrus, Aquatic, Floral, Woody, Amber, Gourmand.
   - Each shows the model's actual share, labelled as the user's **estimated fragrance-family profile**. It is never described as a probability of liking a fragrance, a confidence or an accuracy.
   - Levels, primary family and eligibility follow METHODOLOGY.md §5 (B4, B5, B6) unchanged.
   - The profile sentence is derived only from the B4 levels: "stands out", "leans toward two families" or "fairly balanced".
2. **Profile explanation:** plain, beginner-friendly language explaining which preferences led to that result. It is a *fragrance preference profile*, **not a personality diagnosis**. The "Why this result?" section lists up to 3 of the user's own answers, verbatim, that the model counts as the strongest positive evidence for the primary family.
3. **Recommended fragrances:** exactly **one top pick plus up to three alternatives** from the SQLite database, from the collection the user chose (switchable on the page). Each shows name, brand, fragrance family, key notes, a short description, and why it matches the user's quiz responses. The counts below apply within the chosen collection.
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
- Survey responses: **106 in the repo**, anonymised: 86 training (`data/survey/train_augmented.csv`) and 20 held-out validation (`data/holdout/validation.csv`, untouched). The raw export stays in git-ignored `data/raw/`.
- Scoring: the **frozen α = 64 model** (METHODOLOGY.md §3), fitted on the 86 training responses (`analysis/alpha64_model_86.json`). It is not to be changed.
- Fragrance database: **built**, 36 verified records (see Fragrance database above).
- Match-tier thresholds: **not yet defined** (they need the held-out validation).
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
- Where-to-buy links, save/share (not requested).
