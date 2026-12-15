# Recommender methodology

**Status:** §3 and §5 (B4–B6 family logic) are implemented in `recommender/scoring.py`; the fragrance-level parts wait for the catalogue. §1–4 are approved. §5 is approved: B4 and B5 in principle, B6 frozen (Design A). §6 is adopted (2026-11-05) and implemented in `recommender/catalogue.py`. Every figure here comes from the 83 training responses only. None of them are validation results, and none are accuracy claims for the product.

## 1. Data

- **The survey has 106 responses: 86 training, 20 held-out validation.**
  - The first 103 were split by `data/split_survey.py` (seed `20260929`) into 83 for training (`data/survey/train.csv`) and 20 for validation (`data/holdout/validation.csv`).
  - The 3 responses collected afterwards (raw rows 105–107) were added to training only. `data/augment_train.py` writes `data/survey/train_augmented.csv`; the 83/20 split itself is unchanged.
  - The frozen α = 64 model is fitted on the 86 training responses (`analysis/fit_alpha64.py` → `analysis/alpha64_model_86.json`).
  - α was not re-tuned. A final nested-CV check on the 86 (`analysis/final_86_training_model_investigation.md`) found nothing that robustly beat it.
  - The training-data figures in §4–5 come from the original 83 responses.
- The validation file is not opened until everything in this document is frozen. It is then scored exactly once.
- The predictors are the 12 preference questions, `q01`–`q12`, each with 4 choices.
- The target is `most_liked`.

## 2. Target-to-family mapping

| `most_liked` option (verbatim) | Family |
|---|---|
| Flowers, roses or jasmine | Floral |
| Wood, moss or forest | Woody |
| Vanilla, amber or incense | Amber |
| Lemon, orange or grapefruit | Fresh/Citrus |
| Sea air, rain or fresh water | Aquatic |
| Coffee, chocolate or caramel | Gourmand |

## 3. Scoring

- π(t) is family t's share of the training responses.
- n(a,t) is the number of training respondents who chose answer a and have target t, and n(a) = Σₜ n(a,t).

```
P̃(t | a) = (n(a,t) + α·π(t)) / (n(a) + α),   α = 64
score(t)  = log π(t) + Σ_{12 answers} log( P̃(t | a_q) / π(t) )
p(t)      = softmax(score)(t)
```

## 4. How α was chosen

- α was chosen by leave-one-out cross-validation (LOOCV) on the training responses, over the grid {0.5, 1, 2, 4, 8, 16, 32, 64, 128, ∞}, minimising log-loss.
- Nested LOOCV chose α = 64 in all 83 outer folds.
- Training-data evidence at α = 64 (not validation):

| Model | LOOCV top-1 | LOOCV log-loss |
|---|---|---|
| α = 64 | 0.277 | 1.705 |
| Majority baseline | 0.217 | 1.826 |

- A permutation test (1,000 shuffles) gives p = 0.001 for log-loss.
- The resulting profiles are flat: the median top-family p is 0.29, and the median gap between the top two families is 0.07.

## 5. Display, primary family and eligibility

This document keeps three concepts separate:

| Concept | Purpose | Basis | Status |
|---|---|---|---|
| **Display level** (Low/Med/High) | Describes the shape of the profile | ρ(t), with thirds from the training data | A descriptive convention. Not validated |
| **Recommendation-eligible family** | Which families may supply fragrances | ρ(t) > 1 | An eligibility rule. No tuned threshold. Not a validated measure of recommendation accuracy |
| **Match tier** (e.g. "Strong match") | How strong a match is | To be defined and validated on the held-out set | Not defined. Not shown |

In this section:
- ρ(t) = p(t) / π(t) is the family's evidence ratio: how far the user's answers moved that family compared with the average respondent.
- The **fixed family order** is Fresh/Citrus, Aquatic, Floral, Woody, Amber, Gourmand, as in CLAUDE.md and API.md.

### B4: Display level (approved in principle)

| Level | Rule |
|---|---|
| Low | ρ ≤ 0.757 |
| Med | 0.757 < ρ ≤ 1.136 |
| High | ρ > 1.136 |

- The cut-offs are the thirds of the 498 values of log ρ from the 83 training respondents × 6 families. Each respondent is scored by the model fitted on the other 82.
- The levels are a **descriptive display convention**. They show how the user's six families compare with one another and with the average respondent.
- They are not validated accuracy categories or match thresholds, and the product must not present them as such.
- Levels are never used to decide recommendation eligibility (§B6).

### B5: Primary family (approved in principle)

- The primary family is the one with the highest p(t).
- An exact numerical tie (identical computed values) goes to whichever family comes first in the fixed family order. The order is arbitrary with respect to preference; it exists only to make the result deterministic. The 83 training respondents had no exact ties.
- There is no near-tie threshold. How clearly the primary family stands out is shown by the six-row Low/Med/High profile.

### B6: Recommendation eligibility (frozen, Design A: strict evidence rule)

- **Recommendation-eligible family:** a family with ρ(t) > 1. That means the user's answers made the family more likely than it is for the average respondent.
  - The cut-off 1 is the point of no evidence either way. It was not tuned.
  - It is an **eligibility rule, not a validated measure of recommendation accuracy**.
- **Order of eligible families:** by p(t), highest first. Exact ties follow the fixed family order.
- **Top pick:** the first fragrance (by within-family order, §6) from the highest-p recommendation-eligible family.
- **Alternatives:** up to 3 more, taken round-robin across the eligible families in p(t) order. The family after the top pick's family is used first, then the sequence cycles back. There are no duplicates.
- **Only one family is eligible:** the top pick and up to 3 alternatives all come from that family.
- **An eligible family has no fragrance left:** skip it in the round-robin.
- **Fewer than 4 results:** show only those found.
- **Zero results:** show the honest no-match state.
- **How often partial and no-match can happen:**
  - At least one family always has ρ > 1 unless p(t) = π(t) for every family, i.e. the answers carry no evidence at all. So in practice, 0 or 1–3 results arise only from gaps in the fragrance database.
  - **No additional threshold is added to manufacture no-match or partial states.**
- **Primary family not eligible** (ρ ≤ 1 for the highest-p family):
  - The primary family is still displayed, but it supplies no fragrances.
  - The top pick comes from the highest-p eligible family.
  - The result page **must explain the distinction**, never silently presenting a different family. For example: the primary family is the most likely overall, partly because it is the most common preference, but the user's answers pointed more toward the top pick's family. The wording is pending, together with the other result copy (B7).
  - In training this affected 3 of 83 respondents (all Amber). Their primary family had ρ between 0.84 and 0.97, and it led the second family by only 0.0007–0.014.

Only family-level outcomes can be checked on the held-out set. It cannot check whether an individual fragrance is eligible or how fragrances are ordered.

## 6. Within-family ordering (adopted 2026-11-05)

- The survey contains no information about individual fragrances. The target is a category of smells, and the free-text "fragrance you wear" column was excluded and isn't a preference label. The survey therefore **cannot learn or validate** which fragrance a user prefers within a family.
- Whatever rule is chosen must not learn from the survey, and must be documented here before the held-out set is scored.
- **Adopted rule** (`recommender/catalogue.py`, tested in `recommender/test_catalogue.py`):
  - **Valid match:** a catalogue fragrance whose primary family is recommendation-eligible (ρ > 1, B6). A secondary family alone never makes a fragrance a match.
  - **Order:** eligible families in p order (B6). Within a family, fragrances are ordered by the user's p(t) for the fragrance's *sourced* secondary family; a fragrance with no secondary family counts as its primary family. Exact ties fall back to catalogue order.
  - **Count:** the first four are the top pick and up to three alternatives. Nothing is padded; zero valid matches gives the honest no-match state.
  - The rule reads only the model's p(t) and fixed catalogue fields. It learns nothing from the survey and has no tuned threshold.
- **Secondary families** come from the catalogue (`data/catalogue/fragrances.json`): the family of the next most prominent official notes, or null when the notes don't point clearly to one. Each record carries a classification note saying whether its families follow the maker's own description or our judgement.
- **Fallback** (if a record has no secondary family): it sorts with its primary family, as above.
- **Copy:** "top pick" means *the first fragrance from your strongest eligible family*. It is not a claim that this fragrance suits you better than others in that family.
- **Rejected:** mapping other answers to fragrance attributes (for example the noticeability question q09 to longevity). That would be a semantic mapping with no training support.
- **Catalogue changes (2026-11-06):** 10 fragrances were added (36 in all) so that every family includes fragrances marketed for women and for men. The scoring (§3), the family rules (§5) and this selection rule are unchanged; a larger catalogue only gives the same rule more records to choose from, so some users now see different fragrances than before (for example a Floral profile can now be offered L'Homme Prada, a men's floral). Each record's `marketed_for` (how its maker positions it) is never read by the recommender; `recommender/test_catalogue.py` checks that flipping or removing it leaves every selection identical.
- **Collections (2026-11-17):** the person chooses which fragrances they want suggested: men's (marketed for men, plus unisex), women's (marketed for women, plus unisex) or everything. The choice narrows the candidate records by `marketed_for` *before* this rule runs; the scoring (§3), the family rules (§5) and this rule are unchanged, and the rule itself still never reads `marketed_for` (flipping or removing it leaves every selection identical). Because the order is a per-record key, a collection's picks are exactly the first four of the full order over every record that belong to the collection; "everything" reproduces the rule as it was. Verified on 4,004 answer sets (4 uniform, 4,000 drawn with a fixed seed) against the outputs recorded before the change: every profile, every "everything" pick and reason identical, every men's and women's list equal to the full order filtered. `backend/test_api.py` keeps a record of the engine's outputs for one answer set per family. A collection short of valid matches returns only those it has and is never padded from another. The catalogue has no unisex fragrances.
- **Catalogue changes (2026-11-07):** the catalogue was rebuilt to 48 fragrances, 4 marketed for men and 4 for women in every family (`data/catalogue/CATALOGUE_AUDIT.md`). Families are now judged by each fragrance's dominant character, with the maker's own family recorded where it differs. The scoring (§3), the family rules (§5) and this selection rule are unchanged; different records mean some users see different fragrances than before. Catalogue order alternates men's and women's fragrances within each family, so the final tiebreak favours neither.
