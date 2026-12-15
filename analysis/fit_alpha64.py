"""Fit the frozen alpha = 64 model (METHODOLOGY.md §3) on the 86 augmented training rows.

Run from the repo root:  .venv/bin/python analysis/fit_alpha64.py

- Fit data: data/survey/train_augmented.csv only (SHA-256 pinned).
- data/holdout/validation.csv is never opened or referenced by path.
- Fidelity check, training data only: the same code is refitted leave-one-out on the
  original 83-row train.csv and must reproduce the frozen alpha = 64 LOOCV p_true
  values in analysis/loocv_predictions_training.csv. It reproduces; it chooses nothing.
- Writes analysis/alpha64_model_86.json: priors, counts and the per-answer
  log(P~(t|a) / pi(t)) weights needed to score validation answers.
"""

import csv
import hashlib
import json
import math
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TRAIN_AUG = ROOT / "data" / "survey" / "train_augmented.csv"
TRAIN_AUG_SHA256 = "f272e1e89cdcab23de289f4308f13d7218e7fec20641405e261dcf3d883f9bd1"
TRAIN_83 = ROOT / "data" / "survey" / "train.csv"
LOOCV_83 = ROOT / "analysis" / "loocv_predictions_training.csv"
OUT = ROOT / "analysis" / "alpha64_model_86.json"

ALPHA = 64
FAMILIES = ["Fresh/Citrus", "Aquatic", "Floral", "Woody", "Amber", "Gourmand"]  # fixed order (ties)
TARGET = {
    "Flowers, roses or jasmine": "Floral",
    "Wood, moss or forest": "Woody",
    "Vanilla, amber or incense": "Amber",
    "Lemon, orange or grapefruit": "Fresh/Citrus",
    "Sea air, rain or fresh water": "Aquatic",
    "Coffee, chocolate or caramel": "Gourmand",
}
QS = [f"q{i:02d}" for i in range(1, 13)]


def load(path):
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def fit(rows):
    ys = [TARGET[r["most_liked"]] for r in rows]
    prior = {t: Counter(ys)[t] / len(rows) for t in FAMILIES}
    counts = {q: {} for q in QS}
    for r, y in zip(rows, ys):
        for q in QS:
            counts[q].setdefault(r[q], Counter())[y] += 1
    weights = {
        q: {
            a: {t: math.log((c[t] + ALPHA * prior[t]) / (sum(c.values()) + ALPHA) / prior[t]) for t in FAMILIES}
            for a, c in counts[q].items()
        }
        for q in QS
    }
    return prior, counts, weights


def predict(prior, weights, answers):
    # An answer never seen in training has n(a) = 0, so P~ = pi and its weight is 0.
    score = {t: math.log(prior[t]) + sum(weights[q].get(answers[q], {}).get(t, 0.0) for q in QS) for t in FAMILIES}
    m = max(score.values())
    z = sum(math.exp(s - m) for s in score.values())
    return {t: math.exp(score[t] - m) / z for t in FAMILIES}


def fidelity_check():
    rows = load(TRAIN_83)
    frozen = {r["raw_row"]: float(r["NB_alpha=64_(baseline):p_true"]) for r in load(LOOCV_83)}
    worst = 0.0
    for i, r in enumerate(rows):
        prior, _, weights = fit(rows[:i] + rows[i + 1 :])
        p_true = predict(prior, weights, r)[TARGET[r["most_liked"]]]
        worst = max(worst, abs(round(p_true, 4) - frozen[r["raw_row"]]))
    assert len(rows) == len(frozen) == 83 and worst < 1e-9, f"does not reproduce frozen LOOCV (max diff {worst})"
    return worst


def main():
    data = TRAIN_AUG.read_bytes()
    assert hashlib.sha256(data).hexdigest() == TRAIN_AUG_SHA256, "train_augmented.csv changed"
    rows = load(TRAIN_AUG)
    assert len(rows) == 86 and len({r["raw_row"] for r in rows}) == 86

    worst = fidelity_check()
    prior, counts, weights = fit(rows)
    OUT.write_text(json.dumps({
        "method": "METHODOLOGY.md §3, alpha frozen at 64; not re-tuned",
        "alpha": ALPHA,
        "fit_file": "data/survey/train_augmented.csv",
        "fit_file_sha256": TRAIN_AUG_SHA256,
        "n_rows": len(rows),
        "raw_rows": [int(r["raw_row"]) for r in rows],
        "family_order": FAMILIES,
        "target_counts": {t: sum(TARGET[r["most_liked"]] == t for r in rows) for t in FAMILIES},
        "priors": prior,
        "counts": {q: {a: {t: c[t] for t in FAMILIES} for a, c in counts[q].items()} for q in QS},
        "log_weights": weights,
        "score": "score(t) = log pi(t) + sum_q log_weights[q][a_q][t] (0 for unseen answers); p = softmax(score)",
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"fidelity: 83-row LOOCV reproduces frozen p_true, max abs diff {worst:.1e}")
    print(f"fitted on {len(rows)} rows, alpha = {ALPHA}")
    for t in FAMILIES:
        print(f"  pi({t}) = {prior[t]:.6f}")
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
