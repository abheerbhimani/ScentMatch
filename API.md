# ScentMatch API contract

**Status:** fully implemented in `backend/app.py` (2026-11-05). The fragrance catalogue lives in SQLite (`data/scentmatch.db`, built from `data/catalogue/fragrances.json` by `backend/catalogue.py`); recommendations follow METHODOLOGY.md §5 B6 and §6 (`recommender/catalogue.py`). Items still open are listed in §8. Every `<…>` is a placeholder for a *shape*, not a value.

```
React (Vite)  ──HTTP/JSON──▶  Flask  ──function call──▶  recommender/  ──(via backend)──▶  SQLite
renders, collects             validates, serialises       pure Python scoring              quiz + fragrances
```

## 1. Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/quiz` | Returns the 12 questions and their option IDs, exactly as stored. |
| `POST` | `/api/recommendations` | Takes 12 answers. Returns the six-family profile and, for each collection (`men`, `women`, `everything`), 1 top pick and 0–3 alternatives. |
| `GET` | `/api/fragrances` | The catalogue: `verified_on`, the six `families` with a `count` each, and every `fragrances` record. Optional `?family=<family id>` filters; an unknown family is a `400 unknown_family`. (Filtering by `marketed_for` happens in the browser, on the catalogue it already has.) |
| `GET` | `/api/fragrances/<id>` | One record as `{ "fragrance": … }`; an unknown id is a `404 unknown_fragrance`. |

That's the whole API. The backend owns the quiz definition so there's **one source of truth** for question text and option IDs. The frontend displays what `/api/quiz` returns, and Flask validates against the same definition. The frontend never hard-codes questions.

Skipped for now: a health endpoint, sessions, saving results, share links. PRODUCT.md doesn't request any of them.

## 2. Methods and headers

- `GET /api/quiz`: no body. Safe to cache for the length of a page session.
- `POST /api/recommendations`: `Content-Type: application/json` is required. Anything else gets `415`. The body can be at most 16 KB (Flask `MAX_CONTENT_LENGTH`); anything larger gets `413`.
- `POST` is used because the request carries a body. It has **no side effects**: nothing is stored, so a retry is always safe.
- Every response, including errors, is `application/json` with UTF-8 encoding.

## 3. Shapes

### 3a. `GET /api/quiz` → 200

```json
{
  "questions": [
    {
      "id": "q01",
      "number": 1,
      "text": "<question text, verbatim from source>",
      "selection": { "min": 1, "max": 1 },
      "options": [
        { "id": "q01_a", "text": "<option text, verbatim from source>" },
        { "id": "q01_b", "text": "<option text, verbatim from source>" }
      ]
    }
  ]
}
```

- There are always exactly 12 questions, ordered by `number`.
- `selection.max = 1` means single choice (radio). `max > 1` means multi-select (checkbox). All 12 questions are single choice (B1 resolved).
- The questions and options are stored verbatim in `data/quiz.json` (B2 resolved). Option IDs are assigned in source order at load time.
- Text is returned exactly as stored. The API never rewrites it.

### 3b. `POST /api/recommendations` request

```json
{
  "answers": {
    "q01": ["q01_b"],
    "q02": ["q02_a"],
    "…": ["…"],
    "q12": ["q12_c"]
  }
}
```

The value is always an array, even for single-choice questions. That way there's one shape whether or not multi-select exists.

## 4. Answer and option ID rules

**ID format**
- Question IDs are `q01`–`q12`.
- Option IDs are `<question id>_<letter>` (`q01_a`, `q01_b`, …), assigned in source order when the real questions are added.
- IDs are opaque and stable. They never encode meaning (no `q03_woody`), so changing the display text can't break stored data, and the frontend can't infer scoring from them.

**Checks at the Flask boundary**

The request is valid only if every rule below holds. The server reports **all** failures at once, not just the first.

| # | Rule | Error `code` in `details` |
|---|---|---|
| 1 | The body is a JSON object with an `answers` object | (top-level `invalid_request`) |
| 2 | Every question `q01`–`q12` is present | `missing_answer` |
| 3 | No keys other than the 12 question IDs | `unknown_question` |
| 4 | Each value is an array of strings | `invalid_type` |
| 5 | Every option ID exists | `unknown_option` |
| 6 | Every option belongs to the question it was submitted under | `option_not_in_question` |
| 7 | No option appears twice within one answer | `duplicate_option` |
| 8 | `selection.min ≤ count ≤ selection.max` | `too_few_selections` / `too_many_selections` |

Unknown top-level keys other than `answers` are rejected with `invalid_request`, which keeps the contract strict.

## 5. `POST /api/recommendations` → 200

```json
{
  "profile": {
    "primary_family": "woody",
    "families": [
      { "id": "fresh_citrus", "label": "Fresh/Citrus", "share": 0.1834, "level": "med",  "eligible": true },
      { "id": "aquatic",      "label": "Aquatic",      "share": 0.1496, "level": "low",  "eligible": false },
      { "id": "floral",       "label": "Floral",       "share": "<0–1>", "level": "<low|med|high>", "eligible": "<bool>" },
      { "id": "woody",        "label": "Woody",        "share": "<0–1>", "level": "<low|med|high>", "eligible": "<bool>" },
      { "id": "amber",        "label": "Amber",        "share": "<0–1>", "level": "<low|med|high>", "eligible": "<bool>" },
      { "id": "gourmand",     "label": "Gourmand",     "share": "<0–1>", "level": "<low|med|high>", "eligible": "<bool>" }
    ],
    "eligible_families": ["woody", "fresh_citrus"],
    "shape": "<clear|split|balanced>",
    "signals": [
      { "question_id": "q11", "question": "<question text, verbatim>", "answer": "<the user's answer, verbatim>" }
    ]
  },
  "catalogue_ready": true,
  "collections": {
    "men":        { "top_pick": "<fragrance or null>", "alternatives": ["<0–3 fragrances>"] },
    "women":      { "top_pick": "<fragrance or null>", "alternatives": ["<0–3 fragrances>"] },
    "everything": { "top_pick": "<fragrance or null>", "alternatives": ["<0–3 fragrances>"] }
  }
}
```

**Collections (2026-11-17).** The person chooses, before the quiz, which fragrances they want suggested; the result page lets them change it. One profile is scored, then the same selection rule (METHODOLOGY.md §6) runs over each collection's fragrances, so the page switches collections without a new request and nothing is scored twice. A collection admits these `marketed_for` positionings: `men` → men's and unisex; `women` → women's and unisex; `everything` → all three. The catalogue currently has no unisex fragrances.

In each collection, `top_pick` and each of the 0–3 `alternatives` have this shape. Catalogue endpoints return the same record without `why_it_matches`:

```json
{
  "id": "<fragrance id>",
  "name": "<name>",
  "brand": "<brand>",
  "concentration": "<e.g. Eau de Parfum>",
  "family": "<one of the six family ids>",
  "secondary_family": "<a family id or null>",
  "marketed_for": "<women|men|unisex>",
  "marketed_for_note": "<how the maker's own site positions it>",
  "key_notes": ["<note>", "<note>"],
  "description": "<short description, from the maker's own page>",
  "classification": "<why it sits in these families: the maker's description or our judgement>",
  "official_url": "<https URL>",
  "sources": ["<https URL>"],
  "image": null,
  "why_it_matches": {
    "families": ["woody", "amber"],
    "text": "<plain-language reason citing the families the user's answers raised>"
  }
}
```

`marketed_for` is how the fragrance's maker positions it, with the evidence in `marketed_for_note` (2026-11-06). It is never scored and the selection rule never reads it; it only decides which collections a fragrance can be suggested in (above).

`image` is `null` unless an accurate, sharp photograph of that exact product could be sourced (20 of 36 on 2026-11-06). Then it is:

```json
{
  "base": "/images/fragrances/<id>",
  "width": 1200, "height": 1500,
  "background": "<#rrggbb: the frame's background after levelling>",
  "kind": "<official|commons>",
  "credit": "<the maker, or the Commons author>",
  "license": "<official: '© maker. No reuse licence has been granted; …' · commons: e.g. 'CC BY-SA 3.0'>",
  "license_url": "<https URL for commons; null for official>",
  "source": "<https URL of the maker's product page or the Commons file page>",
  "file": "<https URL of the original image file>",
  "verified": "<what the photo itself shows that identifies the product>",
  "modified": "<what we changed: framing, levelling, resize>"
}
```

Every image is a 4:5 frame prepared by `data/catalogue/prepare_images.py`; the frontend serves `{base}-480`, `-800` and `-1200` as AVIF and JPEG, those no wider than `width`. No prices are returned: they couldn't be verified reliably. `why_it_matches.text` is built from a template in `recommender/catalogue.py` (wording pending approval, B7).

**Field meanings** (all computed by `recommender/scoring.py` from the frozen α = 64 model, `analysis/alpha64_model_86.json`):

| Field | Meaning | Source |
|---|---|---|
| `share` | p(t), the softmax output of METHODOLOGY.md §3, rounded to 4 decimals. The six sum to 1 (±0.001 from rounding). Shown as the user's *estimated family profile*, never as a probability of liking a fragrance, confidence or accuracy | §3 |
| `level` | Low / Med / High display level from ρ(t) = p(t)/π(t) | §5 B4 |
| `primary_family` | Highest p(t); exact ties go to the fixed family order | §5 B5 |
| `eligible`, `eligible_families` | ρ(t) > 1; the list is ordered by p(t), highest first, exact ties by fixed order | §5 B6 |
| `shape` | A description of the six B4 levels, adding no threshold: `clear` if the primary family is the only High; `split` if exactly two families are High and the primary is one of them; otherwise `balanced` | derived from B4 |
| `signals` | Up to 3 of the user's own answers, verbatim, with the largest positive log(P̃(t\|a)/π(t)) for the primary family (ties by question order). Empty if no answer is positive. The weights themselves are not returned | §3 |
| `catalogue_ready` | `true` when the catalogue loaded. If it ever fails to load it is `false`, every collection's `top_pick` is `null` and `alternatives` is `[]`, and the frontend shows a development notice rather than the no-match state | PRODUCT.md |

**Invariants the backend guarantees** (these are covered by tests in `backend/test_api.py` and `recommender/test_scoring.py`):

- **Families**
  - `families` always has exactly 6 entries, in the fixed order Fresh/Citrus, Aquatic, Floral, Woody, Amber, Gourmand.
  - `primary_family` is one of the six IDs.
- **Result count** (once `catalogue_ready` is `true`), per collection, counting only that collection's valid matches
  - With 4 or more valid matches: `top_pick` plus 3 `alternatives`.
  - With 1–3 valid matches: `top_pick` plus 0–2 `alternatives`. The partial count is `1 + alternatives.length`.
  - With 0 valid matches: `top_pick` is `null` and `alternatives` is `[]`. The response is still **200** with the full `profile`, because no match is an honest result, not an error.
  - There are no duplicate fragrance IDs across `top_pick` and `alternatives`.
  - The backend never pads the list, and never from another collection: `men` never holds a women's fragrance and `women` never a men's. Only records that pass the documented "valid match" rule are returned.
- **Collections**
  - There is one `profile`; the collection never changes it.
  - Each collection's picks are the first four of the selection rule's full order over every fragrance, filtered to that collection. `everything` is exactly what the rule returned before collections existed (`backend/test_api.py` holds a record of it).
- **Fragrance entries**
  - `why_it_matches.families` holds family IDs only. It drives the signature row highlight.
- **Not in the response**
  - No raw weights, counts, ρ values or priors. `share` is the only number, and it is a direct model output.
  - No `summary` string yet. The result copy is pending B7, so the frontend composes its sentences from the fields above.
  - No `tier` field. It is added (as an additive, non-breaking change) only once tiers are validated on the held-out set. Until then the frontend has nothing to render and leaves no gap.

## 6. Errors

Every error uses the same shape:

```json
{
  "error": {
    "code": "invalid_answers",
    "message": "Some answers are missing or not recognised.",
    "details": [
      { "question_id": "q04", "code": "missing_answer" },
      { "question_id": "q07", "option_id": "q02_c", "code": "option_not_in_question" }
    ]
  }
}
```

`details` appears only for `invalid_answers`. `message` is safe to show the user. Responses never include stack traces, SQL or file paths.

| Status | `code` | When | Frontend behaviour |
|---|---|---|---|
| 400 | `invalid_request` | Malformed JSON, not an object, `answers` missing or not an object, or extra top-level keys | Error alert. It shouldn't happen from our UI, so it points to a bug. |
| 404 | `not_found` | Unknown `/api/*` path | Error alert |
| 405 | `method_not_allowed` | Wrong method | Error alert |
| 413 | `payload_too_large` | Body over 16 KB | Error alert |
| 415 | `unsupported_media_type` | Not `application/json` | Error alert |
| 422 | `invalid_answers` | Body is well-formed but fails any rule in §4 | Return to the first offending question, with a field-level error |
| 500 | `internal_error` | Unexpected failure (logged server-side) | Error alert with **Retry** |
| 503 | `quiz_unavailable` | Quiz definition not loaded (the real questions aren't in the repo yet) | Error alert, no quiz shown |
| 503 | `recommender_unavailable` | Weights not frozen, or the fragrance DB is missing or empty | Error alert. Nothing fake is shown. |

The `503`s make the current reality explicit. Until the real questions, weights and fragrance records exist, the API says so instead of returning stand-in data.

## 7. How frontend and backend communicate

- **Same origin, no CORS.**
  - In dev, Vite proxies `/api` to Flask at `127.0.0.1:5001` (`server.proxy` in `vite.config.js`). Port 5001 because macOS ControlCenter (AirPlay Receiver) holds 5000. There's no `flask-cors` dependency.
  - In production, Flask serves the built `frontend/dist` and `/api` from one origin (deployment target is B9).
- **Client:** plain `fetch` in one small `api.js` module (two functions). There's no client library and no state library.
- **Flow:**
  1. The landing page loads, then the quiz page calls `GET /api/quiz`. The loading state is the skeleton; on failure the error alert offers **Retry**.
  2. Before the first question, the person chooses a collection (men's, women's or everything). It is kept in React state and in `sessionStorage` for the tab, so it survives navigation and a refresh; it is never sent to the API.
  3. Answers live in React state only. Nothing is scored client-side.
  4. After Q12, the frontend calls `POST /api/recommendations`. The loading state is the result-layout skeleton.
  5. It renders the chosen collection's picks from the response; changing the collection on the result page shows another of the three lists, with no new request. If that collection's `top_pick` is `null`, it says so and offers a wider collection when one has matches, otherwise the no-match state, with the profile still shown and a retake option.
  5. Network failure, 5xx or a timeout (`AbortController`, 10 s) shows the error alert, and **Retry** resubmits the same answers, which is safe because the request has no side effects.
- **Privacy and the data split:**
  - The API is **stateless**. Answers from app users aren't stored or logged (only the error code is logged), and they never enter the training or validation data.
  - The survey CSVs are read only by offline training code, never by an API route. The validation file is never opened by the API or by training.
- **Backend layering:** route → validate (§4) → `recommender.recommend(answers)` → serialise. The recommender receives already-validated option IDs, and the route handler has no scoring logic.

## 8. Decisions blocked on missing information

These are needed from you or the real sources before implementation. None of them should be guessed.

**Status (2026-10-03):**
- **Resolved:**
  - B1: all 12 questions are single choice.
  - B2: the quiz lives in `data/quiz.json`.
  - B3: the survey columns are q01–q12 and the target is `most_liked` (METHODOLOGY.md §1–2).
  - B4, B5, and B6's family-eligibility rule (METHODOLOGY.md §5).
- **Still open:**
  - B6's fragrance-level "valid match" and B10 (resolved 2026-11-05): a fragrance is a valid match when its primary family is eligible; records carry a sourced primary and optional secondary family (METHODOLOGY.md §6).
  - B7: approval of the result copy in `frontend/src/Result.jsx` and of the `why_it_matches` template in `recommender/catalogue.py`.
  - B8, B9.

| # | Decision | Why it blocks | What's needed |
|---|---|---|---|
| B1 | **Question format.** Is every question single-choice? Are any multi-select, scale, ranking or free text? | Determines `selection` and validation rules 4 and 8. The contract assumes choice-based questions; a slider, ranking or free-text question would change the request shape. | The 12 real questions, verbatim, with their answer types |
| B2 | **Where the quiz definition lives** (proposed: a JSON file in `data/`, loaded by Flask at startup) | Needed for `/api/quiz` and validation | Your approval |
| B3 | **Survey-to-option mapping.** How each Google Form answer maps to a quiz option ID, and what the training label is (what a respondent's "true" family or fragrance is) | Training needs it; it also confirms the survey questions match the 12 quiz questions exactly | The form's structure (column headers, not responses) |
| B4 | **Low/Med/High cut-offs** for `level` | Without them, `level` can't be computed. PRODUCT.md lists this as open | A rule set from training data only |
| B5 | **Primary family tie-break** (near-tie and flat-profile cases) | `primary_family` must be a single value | A documented rule. One option is the fixed family order, but that is a choice you'd need to approve, not a default |
| B6 | **"Valid match" definition** | Decides between 0, 1–3 and 4+ results | A rule from training data only, documented with the algorithm |
| B7 | **Summary and "why it matches" copy.** The proposal is that the backend builds these from templates plus the recommender's contributing answers | The templates are user-facing copy and need your wording approval | Approval of approach plus template wording |
| B8 | **Key-note glosses** | If approved, `key_notes` becomes `[{ "name": "vetiver", "gloss": "earthy, grassy" }]` instead of strings | Yes or no |
| B9 | **Deployment target** (local only, school server, hosted) | Same-origin serving works everywhere, but the production setup differs | Where it will run |
| B10 | **Fragrance record fields used for scoring** | These are internal and never in the API, but the DB schema needs them | Decided together with the algorithm |

Not blocked but deliberately excluded (add only if asked): match tiers (added after validation), where-to-buy links, save/share, persisted results, analytics.
