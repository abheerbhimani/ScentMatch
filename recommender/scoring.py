"""Score 12 quiz answers with the frozen alpha = 64 model (METHODOLOGY.md §3, §5).

Pure Python: no Flask, no HTTP, no database. The model file is the output of
analysis/fit_alpha64.py (86 training responses). Nothing here fits or tunes anything.
"""

import json
import math
from pathlib import Path

MODEL_PATH = Path(__file__).resolve().parent.parent / "analysis" / "alpha64_model_86.json"

# Fixed family order (CLAUDE.md, METHODOLOGY.md §5). Labels must match the model file.
FAMILIES = [
    ("fresh_citrus", "Fresh/Citrus"),
    ("aquatic", "Aquatic"),
    ("floral", "Floral"),
    ("woody", "Woody"),
    ("amber", "Amber"),
    ("gourmand", "Gourmand"),
]
# B4 display-level cut-offs on rho = p / pi (METHODOLOGY.md §5, B4). Descriptive only.
LOW_MAX, MED_MAX = 0.757, 1.136
MAX_SIGNALS = 3


def load_model(path=MODEL_PATH):
    model = json.loads(Path(path).read_text(encoding="utf-8"))
    assert model["alpha"] == 64, "expected the frozen alpha = 64 model"
    assert model["family_order"] == [label for _, label in FAMILIES], "family order mismatch"
    return model


def level(rho):
    return "low" if rho <= LOW_MAX else "med" if rho <= MED_MAX else "high"


def score(model, answers):
    """answers: {question_id: verbatim answer text} for all 12 questions.

    Returns the six-family profile, the primary family (B5), the eligible families
    in p order (B6), a descriptive profile shape derived only from the B4 levels, and
    up to 3 question IDs whose answer most raised the primary family's score.
    """
    weights = model["log_weights"]
    assert set(answers) == set(weights), "need exactly the 12 model questions"
    labels = model["family_order"]
    prior = model["priors"]

    s = [math.log(prior[t]) + sum(weights[q][a][t] for q, a in answers.items()) for t in labels]
    top = max(s)
    e = [math.exp(v - top) for v in s]
    p = [v / sum(e) for v in e]
    rho = [p[i] / prior[t] for i, t in enumerate(labels)]

    # B5: highest p; exact ties go to the earlier family in the fixed order (max keeps the first).
    primary = max(range(6), key=lambda i: p[i])
    # B6: eligible if rho > 1, ordered by p (highest first), exact ties by fixed order.
    eligible = sorted((i for i in range(6) if rho[i] > 1), key=lambda i: (-p[i], i))

    levels = [level(r) for r in rho]
    highs = [i for i in range(6) if levels[i] == "high"]
    if highs == [primary]:
        shape = "clear"
    elif len(highs) == 2 and primary in highs:
        shape = "split"
    else:
        shape = "balanced"

    t = labels[primary]
    contrib = [(weights[q][answers[q]][t], q) for q in sorted(answers)]
    signals = [q for w, q in sorted((c for c in contrib if c[0] > 0), key=lambda c: (-c[0], c[1]))][:MAX_SIGNALS]

    return {
        "primary_family": FAMILIES[primary][0],
        "families": [
            {"id": fid, "label": label, "share": p[i], "level": levels[i], "eligible": rho[i] > 1}
            for i, (fid, label) in enumerate(FAMILIES)
        ],
        "eligible_families": [FAMILIES[i][0] for i in eligible],
        "shape": shape,
        "signals": signals,
    }

