# Does MOST/LEAST contain unused signal? (training data only)

**Date:** 2026-09-30.

**Status:** analysis only. No production file, split or label was changed.

**Data boundary:**
- `train.csv` doesn't contain LEAST, so it was read from the raw export (after checking its SHA-256).
- Only rows whose `raw_row` appears in `train.csv` were kept. Other rows were skipped at parse time, and no value from them was stored or used.
- For every kept row, MOST matched `train.csv`.
- `validation.csv` was not opened.

## 1. What MOST and LEAST contain

- **Structure:** both are single-choice questions over the same six options.
  - MOST is the current target.
  - LEAST is the option the respondent likes least.
- **Distributions in training:**

| | Floral | Woody | Amber | Fresh/Citrus | Aquatic | Gourmand |
|---|---|---|---|---|---|---|
| MOST | 16 | 12 | 18 | 14 | 15 | 8 |
| LEAST | 22 | 23 | 11 | 11 | 6 | 10 |

- **Same option picked for both:** 3 training respondents (raw rows 11, 42, 71).
- **LEAST adds nothing about MOST beyond "not the same family":**
  - A quasi-independence model assumes MOST and LEAST are unrelated except that they can't be the same. It fits the table: G² = 19.2, and a parametric bootstrap under that model gives p = 0.65.
  - Mutual information between MOST and LEAST is +0.053 nats above chance, p = 0.125.
- **The 12 answers can't predict LEAST.** α = 64 scores log-loss 1.817 predicting LEAST, worse than always guessing LEAST's most common value (1.752).

## 2. Methods

- **Nested CV,** as in the final optimisation report: outer leave-one-out, and an inner 10-fold loop that selects every weight and hyperparameter by log-loss.
- **Robustness:** inner seeds 0, 1 and 2, five repeated 10-fold outer CVs, and 10,000 paired bootstrap resamples against α = 64.
- **Robustness rule:** the same one written down in advance for the final optimisation study.

## 3. Results

**LEAST as a predictor.** These models need LEAST at prediction time. The app doesn't have it, because the quiz is the fixed 12 questions.

| Model | Top-1 | Top-2 | Log-loss | Δ log-loss vs α = 64 [95%] | Repeated outer CV log-loss |
|---|---|---|---|---|---|
| α = 64 (baseline) | 0.277 | 0.470 | 1.705 | — | 1.711 ± 0.022 |
| + exclude the LEAST family (ε chosen in the inner loop, mostly 0.3) | 0.301 | **0.554** | 1.675 | −0.031 [−0.112, +0.076] | 1.704 ± **0.064** |
| + LEAST as a 13th feature | 0.253 | 0.446 | 1.717 | +0.011 [−0.013, +0.042] | — |
| + LEAST × one question (pair chosen in the inner loop) | 0.265 | 0.470 | 1.735 | +0.030 [+0.006, +0.053] | — |
| LR ordinal + LEAST one-hot | 0.277 | 0.470 | 1.701 | −0.004 [−0.047, +0.038] | — |
| LEAST only, no quiz answers | 0.253 | 0.373 | 1.828 | +0.123 [+0.031, +0.214] | — |

**LEAST as an auxiliary training signal only.** These models are deployable: the app would still need only the 12 answers.

| Model | Top-1 (seeds 0/1/2) | Top-2 | Log-loss (seeds 0/1/2) | Δ log-loss vs α = 64 [95%] | Repeated outer CV log-loss |
|---|---|---|---|---|---|
| Best-worst (MaxDiff) LR, ordinal: trained on the MOST and LEAST pair | 0.301 / 0.301 / 0.301 | 0.518 | 1.695 / 1.710 / 1.712 | −0.011 [−0.095, +0.072] | 1.735 ± 0.027 (**worse**) |
| α = 64 minus answer-based LEAST evidence (γ chosen in the inner loop) | 0.241 / 0.253 / 0.253 | 0.494 | 1.699 / 1.692 / 1.705 | −0.007 [−0.035, +0.022] | 1.708 ± 0.023 |
| α = 64 trained on a soft target (MOST plus ε spread over families other than LEAST) | 0.265 | 0.458 | 1.708 / 1.710 / 1.710 | +0.003 [−0.011, +0.016] | 1.718 ± 0.017 |
| Best-worst LR, one-hot | 0.265 | 0.434 | 1.781 | +0.076 | — |

**The key isolation test.** The best-worst model versus the same ordinal LR trained on MOST alone:
- log-loss −0.002 [−0.071, +0.067]
- top-1 0.000
- top-2 +0.024

Adding LEAST to training changes nothing measurable.

## 4. Interpretation

- **The only material gain is mechanical.** Excluding the family a respondent named as LEAST raises top-2 significantly (+8.4 points, 95% interval [+0.024, +0.145]). It works because MOST and LEAST are almost never the same by survey design, which is a constraint, not a preference signal.
  - It is also fragile: in one repeat, log-loss reached 1.826 when respondents who picked the same option for both landed in a test fold.
  - It can't be used: it needs a question the app doesn't ask, and that question is the target question's mirror image.
- **As a training-only signal, LEAST adds nothing.**
  - No deployable model meets any criterion of the pre-registered rule.
  - The answers carry no information about LEAST.
  - LEAST carries no information about MOST beyond exclusion.
  - So there's nothing extra for the 12 answers to learn from it.
- **A MOST+LEAST target isn't supported by this data.**
  - The best-worst (MaxDiff) framework is the principled way to use both. It treats each response as a partial ranking with one family on top and one at the bottom.
  - In this data it adds no predictive power, and the independence test shows the bottom choice is unrelated to the top choice beyond exclusion.
  - A richer target could only help if people answered a quiz whose questions actually carried information about the families they dislike.

## 5. Conclusion

**No robust improvement. Model optimisation should stop.**

The limit is the dataset's information content:
- one question (q03) carries most of the signal;
- several family pairs aren't separated by any question;
- LEAST isn't predictable from the answers and isn't informative beyond exclusion;
- the learning curve is still rising at 82 responses.

Every combination of model, representation, shrinkage, interaction, ensemble, calibration and auxiliary target tested lands within noise of α = 64.
