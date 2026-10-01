# Final model optimisation report (training data only)

**Date:** 2026-09-30.

**Status:** analysis only. No production methodology was changed; `METHODOLOGY.md` and `API.md` are untouched.

Per-respondent predictions for every model are in `final_optimization_predictions_training.csv`. Each row gives the top family, the second family, all six probabilities, whether the top-1 and top-2 were correct, and log p(true family).

## 1. Dataset and data boundary

- **The only data read** was `data/survey/train.csv`: 83 responses, the 12 answers and the `most_liked` target.
- **Never opened, loaded or referenced:** `data/holdout/validation.csv`. The split, the raw survey and the labels are unchanged.
- **Every figure here is cross-validated within the training data.** None of it is a validation result or a product accuracy claim.

## 2. Nested cross-validation method

- **Outer loop:** leave-one-out over the 83 respondents. Each respondent is predicted by a model that never saw them.
- **Inner loop:** 10-fold cross-validation on the other 82, with a fixed seed. All of the following are fitted or selected in the inner loop only:
  - regularisation strength
  - α per question
  - category merges
  - interaction pairs
  - boosting rounds
  - ensemble weights
  - calibration temperature
  - feature standardisation
  - the question ranking used to restrict interactions
- **Selection criterion:** inner log-loss.
- **Fixed in advance:**
  - α = 64 for the baseline (chosen earlier on the full 83, so the baseline is slightly optimistic, which favours it);
  - the base-model settings inside the ensembles: α = 64, ordinal LR λ = 0.1, lexical LR λ = 0.3, boosting depth 1 with 50 rounds.
- **Representations fixed from the wording before any evaluation:**
  - **Ordinal scales:** q08 (sweet → dry), q09 (faint → noticeable), q10 (morning → night), q12 (familiar → unusual).
  - **Binary dimensions:**
    - q01: explicitly outdoors vs not
    - q04: warm vs cool weather
    - q06: warm/soft vs cool/crisp texture
    - q08: sweet vs dry
    - q09: strong vs faint
    - q10: evening/night vs day
    - q12: novel vs familiar
- **Selection rule, written down at 11:04 before any result from phases 3–8 was seen.** Rank by nested log-loss. A candidate is a robust improvement only if all four hold:
  - (a) the 95% bootstrap interval of its log-loss difference lies entirely below 0;
  - (b) its top-1 and top-2 are not below α = 64;
  - (c) its advantage survives removing the 3 respondents most favourable to it;
  - (d) its advantage holds under inner seeds 1 and 2 and in 5 repeated 10-fold outer cross-validations.
  - Top-2 alone never decides.

## 3–6. Full comparison (outer LOOCV, inner seed 0)

Differences are against α = 64, with 95% paired bootstrap intervals from 10,000 resamples of respondents. With n = 83, one respondent is 1.2 points of accuracy.

| Model (phase) | Top-1 | Top-2 | Log-loss | Δ top-1 [95%] | Δ top-2 [95%] | Δ log-loss [95%] |
|---|---|---|---|---|---|---|
| **α = 64 baseline** | **0.277** | **0.470** | **1.705** | — | — | — |
| NB, 4 vs 2 levels per question, chosen in the inner loop (P3) | 0.253 | 0.494 | **1.681** | −0.024 [−0.084, +0.036] | +0.024 [−0.036, +0.084] | **−0.025 [−0.057, +0.008]** |
| LR, ordinal (P3) | 0.301 | 0.494 | 1.697 | +0.024 [−0.024, +0.072] | +0.024 [−0.060, +0.108] | −0.008 [−0.048, +0.031] |
| LR, compact: ordinal + binary (P3) | 0.313 | 0.518 | 1.704 | +0.036 [−0.048, +0.120] | +0.048 [−0.048, +0.145] | −0.001 [−0.062, +0.059] |
| LR, ordinal + temperature (P8) | 0.301 | 0.494 | 1.705 | +0.024 | +0.024 | 0.000 [−0.039, +0.038] |
| NB + pairs among top-4 questions, with a stop rule (P5) | 0.301 | 0.458 | 1.705 | +0.024 [0.000, +0.060] | −0.012 | 0.000 [−0.011, +0.010] |
| NB, class-prior smoothing (P6; chose c = 0 in every fold) | 0.277 | 0.470 | 1.705 | 0 | 0 | 0 |
| NB + best 1 pair (P5) | 0.289 | 0.506 | 1.706 | +0.012 | +0.036 | 0.000 [−0.021, +0.020] |
| Ensemble, equal weights (P7) | 0.277 | 0.446 | 1.711 | 0.000 | −0.024 | +0.006 [−0.024, +0.034] |
| α = 64 + temperature (P8) | 0.277 | 0.470 | 1.712 | 0 | 0 | +0.007 [0.000, +0.014] |
| Ensemble, rank average (P7) | 0.277 | 0.446 | 1.712 | 0.000 | −0.024 | +0.007 |
| LR, ordinal + interactions among top-4 questions (P5) | 0.289 | 0.482 | 1.716 | +0.012 | +0.012 | +0.010 [−0.032, +0.053] |
| LR, one-hot (P3) | 0.289 | 0.470 | 1.716 | +0.012 | 0.000 | +0.011 [−0.014, +0.036] |
| Ensemble, weights tuned in the inner loop (P7) | 0.289 | 0.458 | 1.719 | +0.012 | −0.012 | +0.014 [−0.021, +0.047] |
| Ensemble, tuned weights + temperature (P7/8) | 0.289 | 0.458 | 1.722 | +0.012 | −0.012 | +0.017 |
| NB + best 2 pairs (P5) | 0.265 | 0.482 | 1.733 | −0.012 | +0.012 | +0.028 [−0.006, +0.060] |
| **LR, one-hot + lexical, standardised in-fold (P1–2)** | 0.265 | 0.506 | 1.753 | −0.012 [−0.084, +0.060] | +0.036 [−0.048, +0.133] | +0.047 [−0.013, +0.109] |
| NB + best 3 pairs (P5) | 0.217 | 0.458 | 1.772 | −0.060 | −0.012 | +0.066 [+0.025, +0.107] |
| LR, one-hot + binary (P3) | 0.253 | 0.530 | 1.774 | −0.024 [−0.096, +0.048] | +0.060 [−0.036, +0.157] | +0.069 [+0.019, +0.120] |
| NB, empirical-Bayes α per question (P6) | 0.217 | 0.361 | 1.796 | −0.060 | −0.108 | +0.090 |
| NB, empirical-Bayes global α (P6) | 0.169 | 0.361 | 1.808 | −0.108 | −0.108 | +0.103 |
| LR, ordinal, elastic net (P4) | 0.253 | 0.398 | 1.813 | −0.024 | −0.072 | +0.108 |
| NB, α per question chosen in the inner loop (P6) | 0.193 | 0.434 | 1.819 | −0.084 | −0.036 | +0.114 |
| Majority baseline | 0.217 | 0.410 | 1.826 | −0.060 | −0.060 | +0.121 |
| Gradient boosting, depth 1 (P4) | 0.229 | 0.361 | 1.835 | −0.048 | −0.108 | +0.129 |
| Gradient boosting, depth 2 (P4) | 0.229 | 0.422 | 1.849 | −0.048 | −0.048 | +0.143 |

The earlier random forest (top-1 0.241, top-2 0.398, log-loss 1.767) was run under the same protocol and wasn't repeated. I didn't test neural networks: even a small one has several hundred parameters, far too many for 83 responses.

**What the inner loop chose:**
- **Empirical Bayes:** α hits the top of the grid (1024) for every question except q03 (α ≈ 23–27). Judged one question at a time, only q03's counts favour a real association over none.
- **α per question tuned in the inner loop:** choices vary from fold to fold, and log-loss is 0.114 worse than α = 64. It fits noise.
- **Gradient boosting:** stops at 10 rounds in most folds (64 for depth 1, 83 for depth 2). The model is starved of signal.
- **Pairs:**
  - With one pair allowed, q09 × q11 is chosen in 59 of 83 folds.
  - Each additional pair makes things worse (k = 2: 1.733; k = 3: 1.772).
  - With a stop rule, no pair is kept in 74 of 83 folds.
- **Ensembles:** the inner loop gives weight only to the LR models, and the result is no better than α = 64.
- **Temperature:** it stays near 1, so α = 64 is already roughly calibrated. Temperature scaling made log-loss slightly *worse* out of sample (+0.007).
- **Category merging:** most often q01, q09 and q12 are collapsed to their binary form (33 folds); q10 is added in 30 more.

## 7–8. Robustness (the three best models by log-loss, as the rule requires)

| Check | NB, category merging | LR, ordinal | LR, compact |
|---|---|---|---|
| (a) Log-loss interval entirely below 0 | ✗ [−0.057, +0.008] | ✗ | ✗ |
| (b) Top-1 and top-2 not below α = 64 | ✗ top-1 0.253 < 0.277 | ✓ | ✓ |
| (c) Advantage after removing the 3 most favourable respondents | ✓ −0.012 | ✗ +0.006 | ✗ +0.022 |
| (d) Inner seed 1 / seed 2 log-loss (α = 64: 1.705) | ✓ 1.694 / 1.691 | ✓ 1.697 / 1.697 | ✗ 1.720 / 1.733 |
| (d) 5× repeated 10-fold outer CV (α = 64: 1.711 ± 0.022) | ✓ 1.685 ± 0.028, better in 5 of 5 | ✗ 1.717 ± 0.029 | ✗ 1.746 ± 0.029 |
| Top-1 in repeated outer CV (α = 64: 0.255 ± 0.018) | 0.282 ± 0.020 | 0.289 ± 0.036 | 0.296 ± 0.012 |
| Top-1 across inner seeds 0 / 1 / 2 | **0.253 / 0.313 / 0.277** (unstable) | 0.301 / 0.301 / 0.301 | 0.313 / 0.313 / 0.313 |
| Share of bootstrap resamples where it beats α = 64 on log-loss | 0.94 | 0.66 | 0.51 |
| Log-loss change when any one respondent is removed | −0.032 to −0.019 | −0.013 to −0.003 | −0.009 to +0.008 |
| Respondents improved / worsened | 48 / 35 | 39 / 44 | 43 / 40 |
| Top-1 gained / lost | +3 / −5 | +3 / −1 | +8 / −5 |
| Calibration error (top-1, 5 bins; α = 64: 0.070) | 0.095 (overconfident: mean confidence 0.316 vs accuracy 0.253) | 0.060 | 0.092 |
| **Rating under the rule** | **weak** (fails a and b) | **weak** | **weak** |

**Which model has the lowest log-loss across 5,000 bootstrap resamples:**

| Model | Share of resamples |
|---|---|
| NB, category merging | 0.66 |
| LR, ordinal | 0.18 |
| LR, compact | 0.13 |
| α = 64 | 0.03 |

**Reading this:**
- **Category merging is the only candidate with a consistent log-loss gain** (about −0.02 to −0.03 nats). It survives removing any single respondent, removing the 3 most favourable, other seeds, and repeated outer CV.
- **But the gain is small, and its interval includes zero.** Its top-1 swings by 6 points depending only on how the inner folds are split: the chosen merges change, and the top-1 prediction flips for a handful of respondents. Its predictions are also more overconfident than α = 64's.
- **The two LR candidates' advantages vanish** under repeated outer CV or after removing 1–3 respondents.

## 9. Confusion matrices (outer LOOCV; rows are the true family, columns the predicted top-1)

**α = 64:**

| | Floral | Woody | Amber | Fresh/Citrus | Aquatic | Gourmand |
|---|---|---|---|---|---|---|
| Floral | 7 | 1 | 4 | 2 | 2 | 0 |
| Woody | 4 | 1 | 3 | 0 | 4 | 0 |
| Amber | 4 | 1 | 10 | 2 | 0 | 1 |
| Fresh/Citrus | 2 | 1 | 5 | 2 | 4 | 0 |
| Aquatic | 3 | 2 | 2 | 5 | 3 | 0 |
| Gourmand | 0 | 0 | 6 | 1 | 1 | 0 |

**Category merging:**

| | Floral | Woody | Amber | Fresh/Citrus | Aquatic | Gourmand |
|---|---|---|---|---|---|---|
| Floral | 7 | 1 | 4 | 2 | 2 | 0 |
| Woody | 3 | 2 | 3 | 1 | 3 | 0 |
| Amber | 4 | 1 | 9 | 2 | 0 | 2 |
| Fresh/Citrus | 4 | 1 | 3 | 1 | 5 | 0 |
| Aquatic | 2 | 2 | 3 | 6 | 2 | 0 |
| Gourmand | 1 | 0 | 5 | 2 | 0 | 0 |

## 10. Learning curves

Each respondent is predicted from random subsets of the other 82 (10 repetitions per size). Category merging is re-selected inside every subset.

| Training responses | α = 64 top-1 / top-2 / log-loss | Category merging top-1 / top-2 / log-loss |
|---|---|---|
| 30 | 0.227 / 0.402 / 1.825 | 0.233 / 0.412 / 1.817 |
| 45 | 0.246 / 0.442 / 1.772 | 0.264 / 0.440 / 1.770 |
| 60 | 0.267 / 0.449 / 1.746 | 0.280 / 0.467 / 1.727 |
| 75 | 0.267 / 0.464 / 1.715 | 0.292 / 0.502 / 1.692 |
| 82 | 0.277 / 0.470 / 1.705 | 0.289 / 0.518 / 1.682 |

- **Both curves are still improving at 82**, so the models are limited by data, not capacity.
- **The merging advantage grows with sample size** (0.00 at n = 30, −0.02 at n ≥ 60). That's consistent with a small real effect, but one that 83 responses can't establish.
- **Caveat:** at n = 30–45, some inner folds lacked a family entirely. That can block merge selection at those sizes.

## 11. Error analysis

**Where α = 64's 60 errors fall:**

| Family pair | Errors | Share |
|---|---|---|
| Fresh/Citrus / Aquatic | 9 | 15% |
| Floral / Amber | 8 | 13% |
| Amber / Fresh/Citrus | 7 | 12% |
| Amber / Gourmand | 7 | 12% |
| Woody / Aquatic | 6 | 10% |

- 37% of errors involve Floral.
- Category merging has the same pattern (62 errors; Fresh/Citrus / Aquatic 18%).
- Gourmand is almost never predicted by either model: top-2 recall is 0.00 for α = 64 and 0.12 for merging.

**Is the information simply missing?** For each confused pair, I tested whether any of the 12 questions separates the two families among just their respondents (2,000 label shuffles each):

| Pair | Questions separating them at p < 0.05 | Expected by chance |
|---|---|---|
| Amber vs Gourmand (n = 26) | 1 of 12 (q10, p = 0.022) | about 0.6 |
| Fresh/Citrus vs Aquatic (n = 29) | 0 of 12 | about 0.6 |
| Woody vs Aquatic (n = 27) | 0 of 12 | about 0.6 |
| Floral vs Amber (n = 34) | 4 of 12 (q02, q06, q03 all p ≈ 0.01) | about 0.6 |

- **Three of the four confused pairs lack information.** The survey contains essentially no information separating Amber from Gourmand, Fresh/Citrus from Aquatic, or Woody from Aquatic. No model can recover a distinction the answers don't contain.
- **Floral vs Amber is different.** The information exists, but in a six-family model with flat profiles it's outweighed. That's a sample-size limit, not a missing-question limit.
- **Labels were not modified.**

## 12–13. The 51.8% lexical model, explained

**How it was built** (earlier run, `exp2.py`):
- **Features:** 48 one-hot answer indicators plus 5 "lexical overlap" counts.
- **What the counts are:** for each target family, the number of the respondent's 12 answers that share a content word with that family's `most_liked` option text.
- **Vocabulary:** words from the six verbatim target option texts. They're lowercased, 20 stop-words are removed, and a trailing "s" is stripped from words longer than 3 letters (which turned "moss" into "mos", a harmless quirk). The vocabulary is:

| Family | Words |
|---|---|
| Floral | flower, rose, jasmine |
| Woody | wood, mos, forest |
| Amber | vanilla, amber, incense |
| Fresh/Citrus | lemon, orange, grapefruit |
| Aquatic | sea, air, rain, fresh, water |
| Gourmand | coffee, chocolate, caramel |

- **What was compared:** each of the 48 answer-choice texts against those six word sets. There are 14 matches:
  - q01 "open air" → Aquatic
  - q01 "after rain" → Aquatic
  - q02 "Fresh fruit" → Aquatic
  - q02 "Dark chocolate" → Gourmand
  - q02 "Vanilla or caramel" → Amber and Gourmand
  - q02 "Lemon tart" → Fresh/Citrus
  - q03 "Fresh laundry" → Aquatic
  - q03 "Coffee, baking or vanilla" → Amber and Gourmand
  - q03 "Sea air" → Aquatic
  - q03 "Cut grass, rain or forest" → Woody and Aquatic
  - q05 "Hot coffee" → Gourmand
  - q05 "Sparkling water" → Aquatic
  - q06 "wool or wood" → Woody
  - q11 "ambers" → Amber
- **The discrepancy is resolved.** No answer shares a word with Floral, so the Floral count is 0 for everyone. It was dropped, and the 51.8% model used the other **5** counts: Woody, Amber, Fresh/Citrus, Aquatic, Gourmand. Fresh/Citrus is non-zero for only 11 respondents.
- **Two flaws in that run:**
  - The 5 counts were standardised using the mean and SD of all 83 respondents, outside the folds. That uses no labels, but it breaks the "all preprocessing inside folds" rule.
  - Its top-2 of 51.8% came with top-1 of 26.5% and log-loss of 1.725, both no better than α = 64. The top-2 interval was [−0.036, +0.145].
- **Rebuilt correctly** (standardised inside each fold, λ chosen in the inner loop): top-1 0.265, top-2 0.506, log-loss **1.753**. That's +0.047 worse than α = 64 [−0.013, +0.109].

**Validity:**
- **No leakage.** The features use the *wording* of the target options, not anyone's answer to the target. They are fixed text available to the app at prediction time.
- **They add no information.** The counts are an exact linear function of the one-hot answers (`LX = OH @ M`, verified). In a linear model they can only change how regularisation groups related answers.
- **They are scientifically weak.** Matching is mechanical and includes incidental words ("fresh fruit" → Aquatic, "open air" → Aquatic). Floral is structurally excluded.
- **Verdict: reject.** Valid in the sense of no leakage, but uninformative and not defensible as a scientific feature. The 51.8% was a fluctuation in top-2 that didn't come with better log-loss and doesn't survive a correct rebuild.

## 14–16. Best-performing vs most defensible

- **Best-performing model on the primary metric:** NB with per-question 4-vs-2-level merging chosen in the inner loop.
  - Log-loss 1.681 (seed 0) and 1.685 in repeated outer CV. It's the only model better than α = 64 in every repeat and seed.
  - It fails the pre-registered rule: the log-loss interval includes 0, and top-1 is lower at seed 0 and unstable across seeds.
- **Most defensible model:** α = 64 (METHODOLOGY.md §3).
  - It is never robustly beaten.
  - It needs no tuning in each fold, and it is already roughly calibrated: temperature stays near 1, and its calibration error is 0.070, versus 0.095 for merging and 0.060 for ordinal LR.
  - Every weight traces back to a count.
- **They are not the same model.** The difference in log-loss (about 0.02–0.03 nats) is small, uncertain, and doesn't come with a stable top-1 gain.

**Conclusion:** no model extracts materially more generalisable signal from these 83 responses. The limits are:
- missing information for specific family pairs, and
- a learning curve that is still rising at n = 82.

Model capacity is not the limit. **Retain α = 64.**

- **What would change this:** more responses. At n ≥ 60 the merging advantage appears to grow, so collecting more responses and re-running this protocol, with the current held-out set still unused, would be the principled test.
- **What must not change this:** the 20-response validation set must not be used to choose between α = 64 and merging.
