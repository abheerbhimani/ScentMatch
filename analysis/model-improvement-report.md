# Model improvement analysis (training data only)

**Date:** 2026-09-30.

**Data:**
- Only `data/survey/train.csv` (83 responses) was used. `data/holdout/validation.csv` was never opened.
- No labels, split, survey or methodology file were changed.
- Every figure here is **cross-validated within the training data. None of it is a validation result, and none of it is a product accuracy claim.**
- Per-respondent predictions for every model are in `loocv_predictions_training.csv`.

## How models were compared

- **Outer loop:** leave-one-out (LOOCV). Each respondent is predicted by a model that never saw them.
- **Inner loop:** 10-fold cross-validation on the other 82 respondents. The fold assignments are seeded by the outer respondent's index. The inner loop does all tuning (regularisation strength, interaction and pair selection, component count, tree depth, ensemble weights), always by log-loss.
- **Fixed in advance, not tuned:**
  - The α = 64 baseline. It was chosen earlier on the full 83 by LOOCV, so its figures are slightly optimistic, which favours the baseline.
  - The base models inside the ensemble.
- **Feature mappings defined before any evaluation:**
  - **Ordinal scales**, used only where the answer wording states an order:
    - q08: definitely sweet → definitely dry
    - q09: barely there → people comment
    - q10: early morning → late at night
    - q12: familiar → most unusual
  - **Lexical overlap:** whether an answer shares a content word with a target option, using lowercase words with a trailing "s" stripped. No answer shares a word with the Floral target, so that feature is constant and was dropped.
- **Confidence intervals:** each model's per-respondent difference from α = 64 was resampled over respondents 10,000 times.
- **Resolution limit:** with n = 83, the uncertainty on top-1 accuracy is about ±5 points (one standard error). One respondent is 1.2 points.

## A–I: Results

| Model | Top-1 | Top-2 | Log-loss | Δ top-1 [95% CI] | Δ top-2 [95% CI] | Δ log-loss [95% CI] | Top-1 gained/lost | Complexity |
|---|---|---|---|---|---|---|---|---|
| Majority baseline | 0.217 | 0.410 | 1.826 | −0.060 [−0.169, +0.048] | −0.060 [−0.193, +0.072] | +0.121 [+0.035, +0.205] | +8/−13 | none |
| **α = 64 (baseline)** | **0.277** | **0.470** | **1.705** | — | — | — | — | 48×6 count table |
| LR, one-hot, L2 (reference) | 0.289 | 0.458 | 1.724 | +0.012 [−0.036, +0.060] | −0.012 [−0.060, +0.036] | +0.018 [−0.009, +0.045] | +3/−2 | optimiser, jointly fitted weights |
| Categorical NB, P(a\|t) smoothing | 0.277 | 0.410 | 1.773 | 0.000 [−0.048, +0.048] | −0.060 [−0.133, +0.012] | +0.067 [+0.022, +0.114] | +2/−2 | count table |
| **LR, ordinal q08/q09/q10/q12, L2** | **0.301** | **0.494** | **1.697** | +0.024 [−0.024, +0.072] | +0.024 [−0.060, +0.108] | −0.008 [−0.047, +0.030] | +3/−1 | optimiser, 36 features |
| LR, lexical overlap only (5 features) | 0.253 | 0.446 | 1.741 | −0.024 [−0.133, +0.084] | −0.024 [−0.145, +0.096] | +0.035 [−0.059, +0.126] | +9/−11 | tiny |
| LR, one-hot + lexical | 0.265 | 0.518 | 1.725 | −0.012 [−0.072, +0.048] | +0.048 [−0.036, +0.145] | +0.020 [−0.036, +0.074] | +3/−4 | optimiser |
| Multiple correspondence analysis (MCA) components + LR | 0.229 | 0.337 | 1.826 | −0.048 [−0.133, +0.036] | −0.133 [−0.229, −0.048] | +0.120 [+0.039, +0.212] | +5/−9 | SVD + optimiser, opaque |
| LR, one-hot, L1 (lasso) | 0.181 | 0.361 | 1.856 | −0.096 [−0.193, −0.012] | −0.108 [−0.229, +0.024] | +0.151 [+0.081, +0.219] | +3/−11 | optimiser |
| LR, all 66 pairwise interactions, L2 | 0.265 | 0.458 | 1.732 | −0.012 [−0.072, +0.048] | −0.012 [−0.060, +0.036] | +0.026 [−0.004, +0.056] | +3/−4 | 1,104 features |
| NB + up to 3 greedily chosen answer pairs | 0.289 | 0.506 | 1.745 | +0.012 [−0.060, +0.084] | +0.036 [−0.048, +0.120] | +0.039 [0.000, +0.076] | +5/−4 | 3 × 16-cell tables |
| Random forest (60 trees), depth tuned | 0.241 | 0.398 | 1.767 | −0.036 [−0.120, +0.036] | −0.072 [−0.169, +0.024] | +0.061 [+0.009, +0.113] | +4/−7 | opaque |
| Ensemble of α=64 + LR + forest, weights tuned | 0.277 | 0.458 | 1.709 | 0.000 [0.000, 0.000] | −0.012 [−0.036, 0.000] | +0.004 [−0.005, +0.012] | +0/−0 | 3 models |

What was selected inside the folds:
- **Pairwise interactions:** the strongest interaction penalty (3.0) was chosen in 81 of 83 folds. The data asked for interactions to be shrunk away.
- **Greedy pairs:** the inner loop accepted 3 pairs in every fold. Each addition improved the inner score, but the outer log-loss got worse. That's overfitting to the inner loop.
- **Ensemble:** it put all its weight on α = 64 in 49 of 83 folds. The other models added nothing that survived tuning.
- **Lexical overlap:** it contains less information than the one-hot answers it's derived from.
- **MCA and lasso:** compressing or sparsifying the answers discards what little signal there is.

## Stability check on the only model better on all three metrics (ordinal LR)

- **The top-1 gain is 2 respondents net:** it gains raw rows 26, 46 and 59 and loses 8. Top-2 changes +7/−5.
- **The log-loss advantage depends on two respondents.** Removing the 1 most favourable respondent leaves −0.003; removing 2 leaves +0.002, which is worse than α = 64.
- **It's no more stable.** On training resamples, the model's own top-1 prediction reappears in a median of 58% of refits, versus 57% for α = 64.
- **The regularisation choice is stable:** it picked 0.1 in all folds, with the same result under a second inner seed.
- **The gain is fragile.** Treating time of day (q10) as unordered, which is a debatable ordering, drops the log-loss advantage to +0.004 (top-1 0.301, top-2 0.482).
- **Compared with one-hot LR,** the ordinal version gets log-loss −0.027 [−0.066, +0.012], so ordinal coding helps LR a little. It doesn't carry LR past α = 64 by more than noise.

**Verdict:** not a genuine improvement. It rests on 2–3 respondents, and every interval includes zero.

## Information content (training data only)

- **Target entropy** is 1.763 nats. α = 64 reduces the LOOCV log-loss from 1.826 to 1.705, capturing about 0.12 nats. That's roughly 7% of the target's uncertainty.
- **Excess mutual information per question** (mutual information minus its mean under shuffled labels):

| Question | Excess (nats) | Permutation p |
|---|---|---|
| q03 | +0.126 | 0.003 |
| q06 | +0.072 | 0.042 |
| q08 | +0.053 | 0.083 |
| q01 | +0.052 | 0.093 |
| All others | ≤ 0.036 | ≥ 0.16 |

- **Conditional on q03,** no other question adds a detectable amount (all p ≥ 0.095).
- **Pair synergy:** only 19 of 66 pairs carry more joint information than their two questions separately, and the largest is 0.053 nats. The nested interaction models above found none of it usable.
- **Permutation importance under LOOCV** (log-loss increase when a question is shuffled):
  - q03: +0.049 (sd 0.014)
  - every other question: +0.006 to +0.015 (sd about 0.01), so individually indistinguishable from zero.

## Label quality and class structure (analysis only; labels unchanged)

**Where the true family ranks in α = 64's predictions (1 = top):**

| Rank | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Respondents | 23 | 16 | 15 | 9 | 13 | 7 |
| Under shuffled labels (mean) | 12.9 | 13.4 | 14.0 | 14.6 | 15.3 | 12.8 |

- **No sign of mislabelled respondents.** Fewer respondents than chance have their target ranked last (p = 0.98 against more). The model's lowest probability for a true target is 0.045, so no respondent "strongly contradicts" their target. The model is too flat to identify anyone that way.
- **The three respondents who picked the same option as both MOST and LEAST** (rows 11, 42, 71) are unremarkable (p of target 0.14; ranks 5, 3 and 3).
- **Signal per class** (one-vs-rest AUC with 95% CI; recall is the share of that family's respondents predicted top-1):

| Family | Respondents | AUC [95% CI] | Recall |
|---|---|---|---|
| Amber | 18 | 0.69 [0.54, 0.82] | 0.56 |
| Aquatic | 15 | 0.66 [0.51, 0.79] | 0.20 |
| Woody | 12 | 0.65 [0.47, 0.82] | 0.08 |
| Gourmand | 8 | 0.65 [0.47, 0.82] | 0.00 |
| Floral | 16 | 0.63 [0.46, 0.80] | 0.44 |
| Fresh/Citrus | 14 | **0.45 [0.28, 0.63]** | 0.14 |

  Fresh/Citrus has **no detectable signal**. Gourmand is never predicted.

## J: Confusion matrix (α = 64, LOOCV; rows are the true family, columns the predicted top-1)

| | Floral | Woody | Amber | Fresh/Citrus | Aquatic | Gourmand |
|---|---|---|---|---|---|---|
| Floral | 7 | 1 | 4 | 2 | 2 | 0 |
| Woody | 4 | 1 | 3 | 0 | 4 | 0 |
| Amber | 4 | 1 | 10 | 2 | 0 | 1 |
| Fresh/Citrus | 2 | 1 | 5 | 2 | 4 | 0 |
| Aquatic | 3 | 2 | 2 | 5 | 3 | 0 |
| Gourmand | 0 | 0 | 6 | 1 | 1 | 0 |

The ordinal LR's confusion matrix has the same structure.

**Two-family separability** (α = 64 retrained on just the two families' respondents, LOOCV, compared with always guessing the bigger family):

| Pair | Accuracy | Majority | Difference |
|---|---|---|---|
| Fresh/Citrus vs Aquatic | 0.31 | 0.52 | −0.21 |
| Woody vs Aquatic | 0.37 | 0.56 | −0.19 |
| Amber vs Gourmand | 0.69 | 0.69 | 0.00 |
| Amber vs Aquatic | 0.82 | 0.55 | **+0.27** |
| Floral vs Amber | 0.65 | 0.53 | +0.12 |

Nine of the 15 pairs sit at or below chance.

**Why these confusions are structural:**
- **Amber vs Gourmand.** The answers that point to them are shared: "Coffee, baking or vanilla" (q03), "Vanilla or caramel something" (q02), "Definitely sweet" (q08). The lexical check maps two of them to both families. No question separates vanilla, amber or incense from coffee, chocolate or caramel. 6 of 8 Gourmand respondents are predicted Amber.
- **Fresh/Citrus vs Aquatic.** Both come through "fresh", "clean", "cool" and "sparkling" answers. No question contrasts citrus with water or sea.
- **Woody vs Aquatic.** Both come through outdoor and "after rain" answers (q01, q03 "Cut grass, rain or forest").

## Learning curve (α = 64; each respondent predicted from random subsets of the other 82, 30 repetitions)

| Training responses | 20 | 40 | 60 | 82 |
|---|---|---|---|---|
| Top-1 | 0.208 | 0.235 | 0.256 | 0.277 |
| Log-loss | 1.934 | 1.808 | 1.747 | 1.712 |

The curve is still rising at n = 82. More responses of the same survey would probably help a little. The model is limited by data, not by capacity.

## K: Is any improvement genuine?

No. Every change in modelling capacity has a confidence interval that includes zero or is clearly worse:
- representation
- regularisation
- interactions
- trees
- ensembles

The only model better on all three metrics owes it to 2–3 respondents. Meanwhile the diagnostics point to the data:
- performance still rising with sample size;
- one question (q03) carrying most of the information;
- no signal for Fresh/Citrus;
- family pairs (Amber/Gourmand, Fresh/Citrus/Aquatic) that no question separates.

## Conclusion

**The target/data representation is the main limitation.**

Consequence for the product: α = 64 stays in place. No model tested extracts more signal from these 83 responses. Better performance would require more responses or different questions and target. That lies outside the frozen survey, and this analysis does not change it.
