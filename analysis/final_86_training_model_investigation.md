# Final model investigation on the 86 training responses

**Date:** 2026-10-01.

**Status:** analysis only.
- No methodology, API or production code was changed.
- The 20-response validation set was not opened, loaded or referenced.

**Reproduce:** `.venv/bin/python analysis/final_86_investigation.py` (about 15 s, deterministic).

**Outputs:**
- `final_86_results.json`: every metric, interval, robustness check and the setting chosen in each fold.
- `final_86_predictions_training.csv`: outer-LOOCV predictions for each respondent and candidate (top-1, top-2, p(true) and all six probabilities).

## 1. Data boundary and protocol

- **Data read:**
  - `data/survey/train_augmented.csv`: 86 rows, SHA-256 `f272e1e8…`, pinned in the script.
  - For a fidelity check only: `data/survey/train.csv` and `analysis/loocv_predictions_training.csv`.
- **The fidelity check passed.** The script's α = 64 implementation, run as LOOCV on the original 83 rows, reproduces the frozen per-respondent p(true) exactly: 0.277 / 0.470 / 1.705.
- **Outer loop:** leave-one-out over the 86 respondents.
- **Inner loop:** stratified 10-fold cross-validation on the 85 outer-training rows, inner seed 0. Tuned candidates are re-run with inner seeds 1 and 2.
  - Every resample, merge, interaction, prior exponent and ensemble weight is chosen inside the inner loop.
  - No outer test respondent is ever used to choose anything.
- **Repeated outer CV:** 5 × stratified 10-fold (outer seeds 100–104, inner seed 0).
- **Inner selection criterion:** inner log-loss.
  - The exception is G2, which uses inner top-1 so that prior adjustment gets a fair test on the top-1 objective.
  - The "no change" setting is always listed first, so ties keep α = 64 behaviour.
- **Uncertainty:** paired bootstrap of the difference from α = 64, 10,000 resamples of respondents.
- **Scale:** with n = 86, one respondent is 1.16 accuracy points.
- **The baseline is slightly favoured:** α = 64 was chosen on the 83 original rows, which overlap these 86, and it is not re-tuned in each fold.

**Pre-registered rule.** It was fixed in the script's docstring before the first run. A candidate *robustly* beats α = 64 only if **all** of these hold:

| | Requirement |
|---|---|
| R1 | Outer LOOCV: Δ top-1 > 0, Δ top-2 ≥ 0 and Δ log-loss ≤ +0.010 |
| R2 | Δ top-1 > 0 in at least 90% of bootstrap resamples |
| R3 | Δ top-1 still > 0 after removing the 3 respondents most favourable to the candidate |
| R4 | (tuned candidates only) Δ top-1 > 0 under inner seeds 1 and 2 |
| R5 | Top-1 above α = 64 in 5 of 5 repeated 10-fold outer CVs, with mean log-loss not worse by more than 0.010 |

Top-2 and log-loss gains alone never decide.

## 2. Candidates tested, and why only these

One or two defensible versions of each idea, with no broad search:

| ID | Idea | Exact version | Tuned in the inner loop |
|---|---|---|---|
| C1 | Class rebalancing | Each response weighted 1/n(family), so the effective prior is uniform | No |
| C2 | Balanced resampling | 50 bags. Each bag undersamples every family to the smallest family's count, using real responses drawn without replacement; the bag predictions are averaged | No |
| D1 | NB ensemble (bagging) | 50 bootstrap resamples of real responses, α = 64, averaged | No |
| D2 | NB ensemble (stacked out-of-fold predictions) | w·NB(4 levels) + (1−w)·NB(7 questions collapsed to their wording-defined binary form), with w ∈ {1, .75, .5, .25, 0} chosen on inner out-of-fold predictions | w |
| E1 | Encoding: category merging | One greedy pass over the 7 binary-capable questions, collapsing a question only if inner log-loss falls. This re-runs the strongest earlier candidate on 86 rows | merge set |
| E2 | Encoding: ordinal structure | Neighbour smoothing for the ordinal questions only: n′(a,t) = n(a,t) + h·(n(a−1,t) + n(a+1,t)), h ∈ {0, .25, .5, 1} | h |
| F1 | ≤ 1 interaction | Rank the questions by mutual information with the target on the training rows and take the top 4 (6 pairs). Replace the two main effects with their 16-level joint answer. Keep the pair only if it beats "no pair" in the inner loop | pair or none |
| G1 | Class-prior adjustment | score = β·log π + Σ log(P̃/π), β ∈ {1, 0, .25, .5, .75, 1.25, 1.5, 2}, chosen by inner log-loss | β |
| G2 | Class-prior adjustment | The same, chosen by inner top-1 (log-loss breaks ties) | β |

**Deliberately not tested:**

| Approach | Reason |
|---|---|
| SMOTE or any synthetic responses | Interpolating categorical survey answers creates respondents who don't exist |
| Random oversampling | It duplicates real responses, which is equivalent in expectation to C1's weighting |
| Calibration | It cannot change the ranking of families, so it cannot change top-1. Temperature scaling was already shown to worsen log-loss on the 83 |
| Weak models (RF, boosting, LR variants) inside an ensemble | They lost to α = 64 in the earlier report, so adding them would only make the ensemble bigger |
| Any interaction search beyond 6 pairs per fold | Not allowed by the brief |

## 3. Encoding audit

Ordinal treatment is used only where the answer wording itself states an order.

| Question | Options | Treatment |
|---|---|---|
| q08 | Definitely sweet → Slightly sweet → Fairly dry → Definitely dry and sharp | **Ordinal**; binary sweet / dry |
| q09 | Barely there → Noticeable but subtle → Clearly noticeable → Something people comment on | **Ordinal**; binary faint / strong |
| q10 | Early morning → Afternoon → Evening → Late at night | **Ordinal** (time of day); binary day / evening-night |
| q12 | Familiar that I know works → Familiar with a twist → New but not extreme → Most unusual | **Ordinal**; binary familiar / novel |
| q04 | Cold and grey, Cool and crisp, Warm and humid, Hot and sunny | **Not ordinal.** The options mix temperature with humidity and sun, so they don't form one scale. Binary cool / warm only. Note that 70 of 86 respondents chose "Cool and crisp" |
| q01 | Indoors ×2, outdoors ×2 | Nominal; binary indoors / outdoors |
| q06 | Cotton, glass ↔ velvety, wool/wood | Nominal; binary cool-crisp / warm-soft |
| q02, q03, q05, q07, q11 | No order and no clean binary split | **Nominal only** |

- No numerical scores were assigned anywhere.
- E2 assumes only that adjacent options on a stated scale behave alike.
- E1 and D2 use only the binary splits above, which were fixed from the wording in the earlier report.

## 4. Results (outer LOOCV, inner seed 0)

Δ is candidate minus α = 64, with a 95% paired bootstrap interval. Repeated CV is the mean of 5 × 10-fold.

| Model | Top-1 | Top-2 | Log-loss | Δ top-1 [95%] | Δ top-2 [95%] | Δ log-loss [95%] | Top-1 gained / lost |
|---|---|---|---|---|---|---|---|
| **α = 64** | **0.279** | **0.453** | **1.702** | — | — | — | — |
| C1 class-weighted | 0.256 | 0.558 | 1.673 | −0.023 [−0.105, +0.058] | +0.105 [+0.012, +0.198] | −0.029 [−0.086, +0.027] | 5 / 7 |
| C2 balanced undersampling | 0.291 | 0.547 | 1.693 | +0.012 [−0.070, +0.105] | +0.093 [+0.012, +0.186] | −0.009 [−0.075, +0.057] | 8 / 7 |
| D1 bagged NB | 0.279 | 0.430 | 1.698 | 0.000 [0, 0] | −0.023 [−0.070, +0.023] | −0.004 [−0.015, +0.008] | 0 / 0 |
| D2 stacked 4-level + binary NB | 0.291 | 0.547 | 1.676 | +0.012 [−0.035, +0.058] | +0.093 [+0.023, +0.174] | −0.026 [−0.067, +0.016] | 3 / 2 |
| E1 category merging | 0.267 | 0.500 | 1.681 | −0.012 [−0.070, +0.047] | +0.047 [−0.023, +0.116] | −0.021 [−0.053, +0.015] | 3 / 4 |
| E2 ordinal smoothing | 0.267 | 0.453 | 1.700 | −0.012 [−0.047, +0.023] | 0.000 [−0.070, +0.058] | −0.001 [−0.037, +0.036] | 1 / 2 |
| F1 ≤ 1 interaction | 0.279 | 0.465 | 1.684 | 0.000 [0, 0] | +0.012 [0.000, +0.035] | −0.018 [−0.034, −0.003] | 0 / 0 |
| G1 prior β, log-loss | 0.244 | 0.442 | 1.692 | −0.035 [−0.081, 0.000] | −0.012 [−0.035, 0.000] | −0.010 [−0.024, +0.003] | 0 / 3 |
| G2 prior β, top-1 | 0.291 | 0.442 | 1.782 | +0.012 [−0.035, +0.070] | −0.012 [−0.058, +0.035] | +0.080 [+0.025, +0.139] | 3 / 2 |
| Majority (reference) | see note | | 1.820 | | | | |

**Majority baseline:**
- Under LOOCV on 86 rows it scores top-1 0.000. This is a known artefact of leave-one-out.
  - Amber leads Aquatic and Floral by just 1 response (18 vs 17).
  - Removing an Amber respondent creates a tie, which the fixed family order resolves to Aquatic.
  - Removing anyone else leaves Amber on top.
- Its honest reference is repeated 10-fold: top-1 0.163, top-2 0.372, log-loss 1.770.

## 5. Stability

| Model | Bootstrap share with Δ top-1 > 0 | Δ top-1 without the 3 most favourable | Top-1 at inner seeds 1 / 2 | Repeated 10-fold top-1 (5 repeats) | Repeats better than α = 64 | Repeated Δ log-loss | What the inner loop chose |
|---|---|---|---|---|---|---|---|
| α = 64 | — | — | — | 0.279 0.302 0.314 0.279 0.291 (mean 0.293) | — | — | — |
| C1 | 0.23 | −0.060 | — | mean 0.267 | 1 / 5 | +0.020 | — |
| C2 | 0.54 | −0.024 | — | mean 0.267 | 1 / 5 | +0.043 | — |
| D1 | 0.00 | 0.000 | — | mean 0.295 | 2 / 5 | +0.005 | — |
| D2 | 0.58 | −0.024 | 0.291 / 0.291 | 0.326 0.326 0.314 0.314 0.302 (mean 0.316) | 4 / 5 (1 tie) | −0.023 | w = 0 in 83 of 86 folds |
| E1 | 0.28 | −0.048 | 0.267 / 0.314 | mean 0.314 | 3 / 5 | −0.015 | q01+q09+q10+q12 (45), plus q08 (36) |
| E2 | 0.19 | −0.024 | 0.267 / 0.267 | mean 0.300 | 3 / 5 | 0.000 | h = 1 (79) |
| F1 | 0.00 | 0.000 | 0.279 / 0.279 | mean 0.295 | 1 / 5 | −0.004 | none (46); q08×q11 (16); q06×q11 (14); others (10) |
| G1 | 0.00 | −0.036 | 0.244 / 0.244 | mean 0.274 | 0 / 5 | +0.001 | β = 0.75 (84) |
| G2 | 0.59 | −0.024 | 0.279 / 0.291 | mean 0.295 | 1 / 5 | +0.025 | β = 2 (67), 1.5 (17) |

**Pre-registered rule:**

| | R1 | R2 | R3 | R4 | R5 | Robust? |
|---|---|---|---|---|---|---|
| C1 | ✗ | ✗ | ✗ | — | ✗ | No |
| C2 | ✓ | ✗ | ✗ | — | ✗ | No |
| D1 | ✗ | ✗ | ✗ | — | ✗ | No |
| D2 | ✓ | ✗ | ✗ | ✓ | ✗ | No |
| E1 | ✗ | ✗ | ✗ | ✗ | ✗ | No |
| E2 | ✗ | ✗ | ✗ | ✗ | ✗ | No |
| F1 | ✗ | ✗ | ✗ | ✗ | ✗ | No |
| G1 | ✗ | ✗ | ✗ | ✗ | ✗ | No |
| G2 | ✗ | ✗ | ✗ | ✗ | ✗ | No |

## 6. Reading each idea

- **Balancing (C1, C2): reject.**
  - Both raise top-2 by about 10 points (interval above 0) because they stop favouring Amber. Top-1 does not improve: C1 is lower, and C2's +1 respondent is an 8-gained / 7-lost reshuffle.
  - In repeated CV both are *worse* on top-1 (0.267 vs 0.293) in 4 of 5 repeats.
  - This is the pattern the brief said to reject: a redistribution, not a better top-1.
- **Bagged NB (D1): reject.** It makes the same top-1 prediction for every respondent. Averaging bootstrap NB fits only smooths the probabilities slightly.
- **Stacked ensemble (D2): the closest call. Not robust.**
  - The inner loop puts all the weight on the binary-collapsed NB (w = 0 in 83 of 86 folds). D2 is therefore effectively a single fixed model: α = 64 NB with q01, q04, q06, q08, q09, q10 and q12 collapsed to their binary form. It is not really an ensemble.
  - **In its favour:**
    - log-loss improves by −0.026 in LOOCV and −0.023 in repeated CV;
    - top-2 improves by +0.093, with the interval above 0;
    - repeated-CV top-1 is higher in 4 of 5 repeats (0.316 vs 0.293), with the fifth tied.
  - **Against it:**
    - the LOOCV top-1 gain is 1 net respondent (3 gained, 2 lost);
    - the gain is positive in only 58% of bootstrap resamples;
    - it disappears when the 3 most favourable respondents are removed;
    - it fails R5's 5-of-5 requirement.
  - This is the same small, real-looking but unproven merging effect the 83-row report found, now slightly clearer. It is still not a robust top-1 improvement.
- **Category merging (E1): reject.** It is the greedy, per-fold version of the same idea. The chosen merges vary between folds, top-1 is lower in LOOCV, and top-1 swings with the inner seed (0.267 / 0.267 / 0.314).
- **Ordinal smoothing (E2): reject.** The order in q08/q09/q10/q12 adds nothing beyond the categorical counts. Top-1 is slightly lower, and log-loss is unchanged.
- **One interaction (F1): reject for the objective.**
  - It gives a small log-loss gain with an interval just below 0 (−0.018 [−0.034, −0.003]).
  - Top-1 never changes for any respondent.
  - The chosen pair is unstable: "no pair" in 46 folds, and four different pairs in the rest.
- **Prior adjustment (G1, G2): reject.**
  - Tuned for log-loss, β drops to 0.75, which moves predictions away from Amber and *costs* 3 top-1 hits with no gains.
  - Tuned for top-1, β rises to 1.5–2, which pushes predictions toward the majority. That buys +1 net respondent in LOOCV at a large log-loss cost (+0.080, interval above 0), and is worse than α = 64 in 4 of 5 repeats.
  - This is the "shift toward the majority class" pattern the brief said to reject.

## 7. Interpretability and suitability for the Personal Project methodology

| Model | Interpretability vs α = 64 | Suitable as the final methodology? |
|---|---|---|
| α = 64 | Baseline: every weight is a smoothed count | **Yes**, already documented and frozen |
| C1, C2 | Similar or lower: the uniform prior contradicts the observed preferences; C2 adds random bags | No: it trades top-1 for top-2, and the product shows a top pick |
| D1 | Lower: random bags, no gain | No |
| D2 | Similar if stated as a fixed binary-collapse NB; lower if presented as a stacked ensemble | No for now: not robust on top-1. It's a defensible candidate to re-test if more data is collected |
| E1 | Lower: the merge set changes with the data | No |
| E2 | Slightly lower: adds a smoothing parameter | No: no gain |
| F1 | Lower: an unstable joint feature | No |
| G1, G2 | Lower: a tuned prior distortion | No |

## 8. Conclusion

1. **Did anything robustly beat α = 64?** No. No candidate passed the pre-registered rule. None produced a top-1 gain larger than 1 net respondent in outer LOOCV, and none kept its top-1 gain after removing 3 respondents.
2. **Exact method:** not applicable.
3. **α = 64 remains the final model,** with empirical priors (METHODOLOGY.md §3) fitted on the 86 rows (`analysis/alpha64_model_86.json`).
4. **For the record:**
   - **Binary collapsing (D2/E1)** again shows a small, consistent log-loss and top-2 advantage, now on both 83 and 86 rows. Its top-1 advantage is not robust.
   - **Choosing it now** would mean picking a model for its top-2 and log-loss numbers after the selection rule had been written. That would be selection on a secondary metric, which this protocol forbids.
   - **Re-testing it** would need fresh data, collected without using the 20 held-out responses.
5. **Not done:**
   - the 20-person validation was not run;
   - no methodology, API or production files were changed.
