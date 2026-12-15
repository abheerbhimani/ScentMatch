"""Final controlled model investigation on the 86 augmented training responses.

Run from the repo root:  .venv/bin/python analysis/final_86_investigation.py

Data boundary
- Reads data/survey/train_augmented.csv (86 rows, SHA-256 pinned) and, for a fidelity
  check only, data/survey/train.csv + analysis/loocv_predictions_training.csv.
- data/holdout/validation.csv is never opened or referenced by path.

Protocol (fixed before any result was seen)
- Outer: LOOCV over 86. Inner: stratified 10-fold on the outer-training rows (seed 0;
  tuned candidates are re-run with inner seeds 1 and 2). Every resample, selection,
  prior parameter and ensemble weight is chosen on outer-training rows only.
- Repeated outer CV: 5 x stratified 10-fold (outer seeds 0-4, inner seed 0).
- Inner selection criterion: inner log-loss, except G2 (inner top-1, log-loss tie-break).
  The "no change" setting is listed first, so ties keep alpha = 64 behaviour.
- Baseline: alpha = 64 NB (METHODOLOGY.md §3), alpha fixed, empirical prior.

Candidates (one or two defensible versions per idea, no broad search)
- C1 class-weighted NB: each response weighted 1/n(class); uniform effective prior. Fixed.
- C2 balanced undersampling bag: 50 bags, each with min-class-count responses per class
  drawn without replacement (real responses only, no SMOTE), alpha = 64, averaged. Fixed.
- D1 bagged NB: 50 bootstrap resamples of real responses, alpha = 64, averaged. Fixed.
- D2 out-of-fold stacked NB pair: w * NB(4-level) + (1 - w) * NB(7 binary-dimension
  questions collapsed); w in {1, .75, .5, .25, 0} chosen from inner out-of-fold predictions.
- E1 category merging: one greedy pass over q01 q04 q06 q08 q09 q10 q12, collapsing a
  question to its wording-defined binary form only if inner log-loss falls.
- E2 ordinal neighbour smoothing for q08 q09 q10 q12 only: n'(a,t) = n(a,t) +
  h * (n(a-1,t) + n(a+1,t)), h in {0, .25, .5, 1}. Uses order only, no numeric scores.
- F1 at most one interaction: rank questions by mutual information with the target on
  outer-training rows, take the top 4 (6 pairs), replace the two main effects by their
  16-level joint answer, keep the best pair only if it beats no pair on inner log-loss.
- G1 / G2 prior exponent: score = beta * log pi + sum log(P~/pi),
  beta in {1, 0, .25, .5, .75, 1.25, 1.5, 2}; G1 chosen by inner log-loss, G2 by inner top-1.

Pre-registered rule: a candidate ROBUSTLY beats alpha = 64 only if ALL hold
  R1 LOOCV: delta top-1 > 0, delta top-2 >= 0, delta log-loss <= +0.010
  R2 paired bootstrap (10,000): share of resamples with delta top-1 > 0 >= 0.90
  R3 delta top-1 still > 0 after removing the 3 respondents most favourable to it
  R4 tuned candidates: delta top-1 > 0 under inner seeds 1 and 2 as well
  R5 repeated 10-fold outer CV: top-1 above alpha = 64 in 5 of 5 repeats and mean
     log-loss not worse by more than 0.010
"""

import csv
import hashlib
import json
import math
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
TRAIN_AUG = ROOT / "data" / "survey" / "train_augmented.csv"
TRAIN_AUG_SHA256 = "f272e1e89cdcab23de289f4308f13d7218e7fec20641405e261dcf3d883f9bd1"
TRAIN_83 = ROOT / "data" / "survey" / "train.csv"
LOOCV_83 = ROOT / "analysis" / "loocv_predictions_training.csv"
OUT_JSON = ROOT / "analysis" / "final_86_results.json"
OUT_PRED = ROOT / "analysis" / "final_86_predictions_training.csv"

ALPHA = 64
FAMILIES = ["Fresh/Citrus", "Aquatic", "Floral", "Woody", "Amber", "Gourmand"]  # fixed order; argmax ties go first
TARGET = {
    "Lemon, orange or grapefruit": 0, "Sea air, rain or fresh water": 1, "Flowers, roses or jasmine": 2,
    "Wood, moss or forest": 3, "Vanilla, amber or incense": 4, "Coffee, chocolate or caramel": 5,
}
# Options per question. For the 7 questions in BINARY, codes 0-1 and 2-3 are the two
# wording-defined halves (code // 2). For ORDINAL questions the list is in stated order.
OPTIONS = [
    ["Somewhere warm and dimly lit indoors", "A busy cafe or somewhere with food and people",
     "On a rooftop or balcony with open air", "Walking outside somewhere green after rain"],  # indoors | outdoors
    ["Fresh fruit", "Lemon tart or sorbet", "Vanilla or caramel something", "Dark chocolate"],
    ["Fresh laundry or clean sheets", "Sea air or a swimming pool", "Cut grass, rain or forest", "Coffee, baking or vanilla"],
    ["Cold and grey", "Cool and crisp", "Warm and humid", "Hot and sunny"],  # cool | warm
    ["Hot coffee or chai", "Something spiced", "Iced citrus soda or lemonade", "Sparkling water"],
    ["Crisp cotton or linen", "Smooth cool glass or metal", "Something velvety or rich", "Soft warm wool or wood"],  # cool/crisp | warm/soft
    ["That you seem warm and approachable", "That you seem calm and put together",
     "That you seem interesting or unusual", "Nothing particular, you'd rather not stand out"],
    ["Definitely sweet", "Slightly sweet", "Fairly dry", "Definitely dry and sharp"],  # ordinal; sweet | dry
    ["Barely there, only if someone is close", "Noticeable but subtle", "Clearly noticeable", "Something people comment on"],  # ordinal; faint | strong
    ["Early morning", "Afternoon", "Evening", "Late at night"],  # ordinal; day | evening/night
    ["Pinks and soft pastels", "Whites, blues and pale greys", "Golds, deep reds and ambers", "Greens and browns"],
    ["Something familiar that I know works", "Mostly familiar with a small twist",
     "Something new but not extreme", "The most unusual option available"],  # ordinal; familiar | novel
]
BINARY = (0, 3, 5, 7, 8, 9, 11)
ORDINAL = (7, 8, 9, 11)
QS = [f"q{i:02d}" for i in range(1, 13)]
K_INNER, N_BAGS, N_BOOT = 10, 50, 10_000


def load(path):
    with path.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    X = np.array([[OPTIONS[i].index(r[q]) for i, q in enumerate(QS)] for r in rows])
    y = np.array([TARGET[r["most_liked"]] for r in rows])
    return rows, X, y


# ---------- alpha = 64 NB and its variants ----------

def features(X, merged=(), pair=None):
    out = []
    for q in range(12):
        if pair and q in pair:
            continue
        out.append((X[:, q] // 2, 2, False) if q in merged else (X[:, q], 4, q in ORDINAL))
    if pair:
        out.append((X[:, pair[0]] * 4 + X[:, pair[1]], 16, False))
    return out


def nb_fit(X, y, merged=(), pair=None, h=0.0, w=None):
    w = np.ones(len(y)) if w is None else w
    pi = np.bincount(y, w, 6) / w.sum()
    assert (pi > 0).all(), "a family is missing from a training fold"
    tabs = []
    for codes, levels, ordinal in features(X, merged, pair):
        C = np.zeros((levels, 6))
        np.add.at(C, (codes, y), w)
        if ordinal and h:
            C = C + h * (np.vstack([np.zeros((1, 6)), C[:-1]]) + np.vstack([C[1:], np.zeros((1, 6))]))
        tabs.append(np.log((C + ALPHA * pi) / (C.sum(1, keepdims=True) + ALPHA)) - np.log(pi))
    return pi, tabs, merged, pair


def nb_predict(model, X, beta=1.0):
    pi, tabs, merged, pair = model
    s = beta * np.log(pi) + sum(t[c] for t, (c, _, _) in zip(tabs, features(X, merged, pair)))
    e = np.exp(s - s.max(1, keepdims=True))
    return e / e.sum(1, keepdims=True)


# ---------- metrics and folds ----------

def per_row(P, y):
    order = np.argsort(-P, axis=1, kind="stable")
    return order[:, 0] == y, (order[:, :2] == y[:, None]).any(1), -np.log(P[np.arange(len(y)), y])


def summary(P, y):
    t1, t2, ll = per_row(P, y)
    return {"top1": t1.mean(), "top2": t2.mean(), "logloss": ll.mean()}


def strat_folds(y, k, seed):
    rng = np.random.default_rng(seed)
    fold, off = np.empty(len(y), int), 0
    for t in range(6):
        idx = rng.permutation(np.flatnonzero(y == t))
        fold[idx] = (off + np.arange(len(idx))) % k
        off += len(idx)
    return [np.flatnonzero(fold == f) for f in range(k)]


def oof(X, y, seed, fitpreds):
    """Inner out-of-fold probabilities for each fit-predict function."""
    out = [np.zeros((len(y), 6)) for _ in fitpreds]
    for te in strat_folds(y, K_INNER, seed):
        tr = np.setdiff1d(np.arange(len(y)), te)
        for o, fp in zip(out, fitpreds):
            o[te] = fp(X[tr], y[tr], X[te])
    return out


def choose(Ps, y, by="logloss"):
    scores = [summary(P, y) for P in Ps]
    key = (lambda s: s["logloss"]) if by == "logloss" else (lambda s: (-s["top1"], s["logloss"]))
    return min(range(len(Ps)), key=lambda i: (key(scores[i]), i))


# ---------- candidates: (Xtr, ytr, Xte, inner_seed, rng) -> (P, choice) ----------

def base(Xtr, ytr, Xte, s, rng):
    return nb_predict(nb_fit(Xtr, ytr), Xte), None


def majority(Xtr, ytr, Xte, s, rng):
    return np.tile(np.bincount(ytr, minlength=6) / len(ytr), (len(Xte), 1)), None


def c1_weighted(Xtr, ytr, Xte, s, rng):
    w = (len(ytr) / (6 * np.bincount(ytr, minlength=6)))[ytr]
    return nb_predict(nb_fit(Xtr, ytr, w=w), Xte), None


def c2_undersample(Xtr, ytr, Xte, s, rng):
    m = np.bincount(ytr, minlength=6).min()
    P = 0
    for _ in range(N_BAGS):
        idx = np.concatenate([rng.choice(np.flatnonzero(ytr == t), m, replace=False) for t in range(6)])
        P = P + nb_predict(nb_fit(Xtr[idx], ytr[idx]), Xte)
    return P / N_BAGS, m


def d1_bagged(Xtr, ytr, Xte, s, rng):
    P, b = 0, 0
    while b < N_BAGS:
        idx = rng.integers(len(ytr), size=len(ytr))
        if len(set(ytr[idx])) < 6:
            continue
        P, b = P + nb_predict(nb_fit(Xtr[idx], ytr[idx]), Xte), b + 1
    return P / N_BAGS, None


D2_W = [1.0, 0.75, 0.5, 0.25, 0.0]


def d2_stack(Xtr, ytr, Xte, s, rng):
    p4, p2 = oof(Xtr, ytr, s, [lambda a, b, c: nb_predict(nb_fit(a, b), c),
                                lambda a, b, c: nb_predict(nb_fit(a, b, merged=BINARY), c)])
    w = D2_W[choose([w * p4 + (1 - w) * p2 for w in D2_W], ytr)]
    return w * nb_predict(nb_fit(Xtr, ytr), Xte) + (1 - w) * nb_predict(nb_fit(Xtr, ytr, merged=BINARY), Xte), w


def e1_merge(Xtr, ytr, Xte, s, rng):
    def inner_ll(m):
        return summary(oof(Xtr, ytr, s, [lambda a, b, c: nb_predict(nb_fit(a, b, merged=m), c)])[0], ytr)["logloss"]
    merged, best = (), inner_ll(())
    for q in BINARY:
        trial = inner_ll(merged + (q,))
        if trial < best:
            merged, best = merged + (q,), trial
    return nb_predict(nb_fit(Xtr, ytr, merged=merged), Xte), "+".join(QS[q] for q in merged) or "none"


E2_H = [0.0, 0.25, 0.5, 1.0]


def e2_ordinal(Xtr, ytr, Xte, s, rng):
    Ps = oof(Xtr, ytr, s, [lambda a, b, c, h=h: nb_predict(nb_fit(a, b, h=h), c) for h in E2_H])
    h = E2_H[choose(Ps, ytr)]
    return nb_predict(nb_fit(Xtr, ytr, h=h), Xte), h


def mutual_info(x, y):
    joint = np.zeros((4, 6))
    np.add.at(joint, (x, y), 1)
    joint /= joint.sum()
    outer = joint.sum(1, keepdims=True) * joint.sum(0, keepdims=True)
    nz = joint > 0
    return (joint[nz] * np.log(joint[nz] / outer[nz])).sum()


def f1_pair(Xtr, ytr, Xte, s, rng):
    top4 = sorted(sorted(range(12), key=lambda q: -mutual_info(Xtr[:, q], ytr))[:4])
    pairs = [None] + [(a, b) for i, a in enumerate(top4) for b in top4[i + 1:]]
    Ps = oof(Xtr, ytr, s, [lambda a, b, c, p=p: nb_predict(nb_fit(a, b, pair=p), c) for p in pairs])
    p = pairs[choose(Ps, ytr)]
    return nb_predict(nb_fit(Xtr, ytr, pair=p), Xte), f"{QS[p[0]]}x{QS[p[1]]}" if p else "none"


BETAS = [1.0, 0.0, 0.25, 0.5, 0.75, 1.25, 1.5, 2.0]


def g_prior(by):
    def g(Xtr, ytr, Xte, s, rng):
        fps = [lambda a, b, c, bt=bt: nb_predict(nb_fit(a, b), c, beta=bt) for bt in BETAS]
        beta = BETAS[choose(oof(Xtr, ytr, s, fps), ytr, by=by)]
        return nb_predict(nb_fit(Xtr, ytr), Xte, beta=beta), beta
    return g


CANDIDATES = {
    "alpha64": ("alpha = 64 baseline", base, False),
    "majority": ("Majority baseline (reference)", majority, False),
    "C1": ("C1 class-weighted NB (balanced)", c1_weighted, False),
    "C2": ("C2 balanced undersampling bag (50)", c2_undersample, False),
    "D1": ("D1 bootstrap-bagged NB (50)", d1_bagged, False),
    "D2": ("D2 OOF-stacked 4-level + binary NB", d2_stack, True),
    "E1": ("E1 category merging (greedy, nested)", e1_merge, True),
    "E2": ("E2 ordinal neighbour smoothing", e2_ordinal, True),
    "F1": ("F1 at most one interaction (top-4 MI)", f1_pair, True),
    "G1": ("G1 prior exponent, inner log-loss", g_prior("logloss"), True),
    "G2": ("G2 prior exponent, inner top-1", g_prior("top1"), True),
}


def run_outer(fn, X, y, folds, inner_seed):
    P, choices = np.zeros((len(y), 6)), []
    for f, te in enumerate(folds):
        tr = np.setdiff1d(np.arange(len(y)), te)
        P[te], c = fn(X[tr], y[tr], X[te], inner_seed, np.random.default_rng(1000 + f))
        choices.append(c)
    return P, choices


def fidelity_check():
    _, X, y = load(TRAIN_83)
    frozen = np.array([float(r["NB_alpha=64_(baseline):p_true"]) for r in csv.DictReader(LOOCV_83.open(newline=""))])
    P, _ = run_outer(base, X, y, [np.array([i]) for i in range(len(y))], 0)
    assert np.abs(np.round(P[np.arange(len(y)), y], 4) - frozen).max() < 1e-9
    return {k: round(v, 3) for k, v in summary(P, y).items()}


def main():
    assert hashlib.sha256(TRAIN_AUG.read_bytes()).hexdigest() == TRAIN_AUG_SHA256
    rows, X, y = load(TRAIN_AUG)
    assert len(y) == 86
    fid = fidelity_check()
    print("fidelity (83-row LOOCV of alpha = 64):", fid)

    loo = [np.array([i]) for i in range(len(y))]
    res, preds = {}, {}
    for key, (name, fn, tuned) in CANDIDATES.items():
        P, choices = run_outer(fn, X, y, loo, 0)
        preds[key] = P
        r = {"name": name, "tuned": tuned, "loocv": summary(P, y)}
        if tuned:
            r["choices_seed0"] = dict(Counter(map(str, choices)).most_common())
            r["inner_seeds"] = {s: summary(run_outer(fn, X, y, loo, s)[0], y) for s in (1, 2)}
        r["repeated"] = [summary(run_outer(fn, X, y, strat_folds(y, 10, 100 + s), 0)[0], y) for s in range(5)]
        res[key] = r
        print(f"{key:8s} " + " ".join(f"{k} {v:.3f}" for k, v in r["loocv"].items()))

    b1, b2, bll = per_row(preds["alpha64"], y)
    boot = np.random.default_rng(7).integers(len(y), size=(N_BOOT, len(y)))
    for key, r in res.items():
        if key == "alpha64":
            continue
        c1, c2, cll = per_row(preds[key], y)
        d1, d2, dll = c1.astype(float) - b1, c2.astype(float) - b2, cll - bll
        bd1, bd2, bdll = d1[boot].mean(1), d2[boot].mean(1), dll[boot].mean(1)
        r["delta"] = {"top1": d1.mean(), "top2": d2.mean(), "logloss": dll.mean()}
        r["ci95"] = {k: list(np.percentile(v, [2.5, 97.5])) for k, v in (("top1", bd1), ("top2", bd2), ("logloss", bdll))}
        r["p_boot_top1_gain"] = (bd1 > 0).mean()
        r["top1_gained_lost"] = [int((d1 > 0).sum()), int((d1 < 0).sum())]
        fav = np.lexsort((dll, -d1))[:3]  # most top-1 gains first, then biggest log-loss gain
        keep = np.setdiff1d(np.arange(len(y)), fav)
        r["delta_top1_minus3"] = d1[keep].mean()
        base_rep = res["alpha64"]["repeated"]
        r["repeats_top1_better"] = sum(a["top1"] > b["top1"] for a, b in zip(r["repeated"], base_rep))
        r["repeated_delta_logloss"] = np.mean([a["logloss"] - b["logloss"] for a, b in zip(r["repeated"], base_rep)])
        rule = {
            "R1": bool(d1.mean() > 0 and d2.mean() >= 0 and dll.mean() <= 0.010),
            "R2": bool(r["p_boot_top1_gain"] >= 0.90),
            "R3": bool(r["delta_top1_minus3"] > 0),
            "R4": bool(all(v["top1"] > res["alpha64"]["loocv"]["top1"] for v in r["inner_seeds"].values())) if r["tuned"] else None,
            "R5": bool(r["repeats_top1_better"] == 5 and r["repeated_delta_logloss"] <= 0.010),
        }
        r["rule"], r["robust"] = rule, all(v is not False for v in rule.values())

    with OUT_PRED.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["raw_row", "true_family"] + [f"{k}:{col}" for k in preds for col in ["top1", "top2", "p_true"] + FAMILIES])
        for i, row in enumerate(rows):
            out = [row["raw_row"], FAMILIES[y[i]]]
            for P in preds.values():
                o = np.argsort(-P[i], kind="stable")
                out += [FAMILIES[o[0]], FAMILIES[o[1]], f"{P[i, y[i]]:.4f}"] + [f"{p:.4f}" for p in P[i]]
            w.writerow(out)

    clean = lambda o: {k: clean(v) for k, v in o.items()} if isinstance(o, dict) else [clean(v) for v in o] if isinstance(o, list) else float(o) if isinstance(o, (np.floating, float)) else int(o) if isinstance(o, np.integer) else o
    OUT_JSON.write_text(json.dumps({"fidelity_83": fid, "n": 86, "results": clean(res)}, indent=1) + "\n")
    print("robust:", [k for k, r in res.items() if r.get("robust")])


if __name__ == "__main__":
    main()
