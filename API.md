# ScentMatch API contract

**Status:** proposal, not approved. Nothing here is implemented yet. Items marked **BLOCKED** depend on information PRODUCT.md doesn't give yet (see §8). Nothing in this file is real quiz content, real fragrance data or a real result. Every `<…>` is a placeholder for a *shape*, not a value.

```
React (Vite)  ──HTTP/JSON──▶  Flask  ──function call──▶  recommender/  ──(via backend)──▶  SQLite
renders, collects             validates, serialises       pure Python scoring              quiz + fragrances
```

## 1. Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/quiz` | Returns the 12 questions and their option IDs, exactly as stored. |
| `POST` | `/api/recommendations` | Takes 12 answers. Returns the six-family profile, 1 top pick and 0–3 alternatives. |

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
- `selection.max = 1` means single choice (radio). `max > 1` means multi-select (checkbox). Whether any question is multi-select is **BLOCKED** (§8, B1).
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
      { "id": "fresh_citrus", "label": "Fresh/Citrus", "level": "<low|med|high>" },
      { "id": "aquatic",      "label": "Aquatic",      "level": "<low|med|high>" },
      { "id": "floral",       "label": "Floral",       "level": "<low|med|high>" },
      { "id": "woody",        "label": "Woody",        "level": "<low|med|high>" },
      { "id": "amber",        "label": "Amber",        "level": "<low|med|high>" },
      { "id": "gourmand",     "label": "Gourmand",     "level": "<low|med|high>" }
    ],
    "summary": "<plain-language explanation of which preferences led here>"
  },
  "top_pick": {
    "id": "<fragrance id>",
    "name": "<name>",
    "brand": "<brand>",
    "family": "<one of the six family ids>",
    "key_notes": ["<note>", "<note>"],
    "description": "<short description>",
    "why_it_matches": {
      "families": ["woody", "amber"],
      "text": "<plain-language reason citing the user's family rows>"
    }
  },
  "alternatives": [ "<0–3 objects, same shape as top_pick>" ]
}
```

**Invariants the backend guarantees** (these are covered by tests):

- **Families**
  - `families` always has exactly 6 entries, in the fixed order Fresh/Citrus, Aquatic, Floral, Woody, Amber, Gourmand.
  - `primary_family` is one of the six IDs.
- **Result count**
  - With 4 or more valid matches: `top_pick` plus 3 `alternatives`.
  - With 1–3 valid matches: `top_pick` plus 0–2 `alternatives`. The partial count is `1 + alternatives.length`.
  - With 0 valid matches: `top_pick` is `null` and `alternatives` is `[]`. The response is still **200** with the full `profile`, because no match is an honest result, not an error.
  - There are no duplicate fragrance IDs across `top_pick` and `alternatives`.
  - The backend never pads the list. Only records that pass the documented "valid match" rule are returned.
- **Fragrance entries**
  - `why_it_matches.families` holds family IDs only. It drives the signature row highlight.
- **Not in the response**
  - No raw scores, percentages or weights. The frontend never scores and shows no number the model hasn't earned.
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
  - In dev, Vite proxies `/api` to Flask at `127.0.0.1:5000` (`server.proxy` in `vite.config.js`). There's no `flask-cors` dependency.
  - In production, Flask serves the built `frontend/dist` and `/api` from one origin (deployment target is B9).
- **Client:** plain `fetch` in one small `api.js` module (two functions). There's no client library and no state library.
- **Flow:**
  1. The landing page loads, then the quiz page calls `GET /api/quiz`. The loading state is the skeleton; on failure the error alert offers **Retry**.
  2. Answers live in React state only. Nothing is scored client-side.
  3. After Q12, the frontend calls `POST /api/recommendations`. The loading state is the result-layout skeleton.
  4. It renders the result from the response. If `top_pick` is `null`, it shows the no-match state, with the profile still shown and a retake option.
  5. Network failure, 5xx or a timeout (`AbortController`, 10 s) shows the error alert, and **Retry** resubmits the same answers, which is safe because the request has no side effects.
- **Privacy and the data split:**
  - The API is **stateless**. Answers from app users aren't stored or logged (only the error code is logged), and they never enter the training or validation data.
  - The survey CSVs are read only by offline training code, never by an API route. The validation file is never opened by the API or by training.
- **Backend layering:** route → validate (§4) → `recommender.recommend(answers)` → serialise. The recommender receives already-validated option IDs, and the route handler has no scoring logic.

## 8. Decisions blocked on missing information

These are needed from you or the real sources before implementation. None of them should be guessed.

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
