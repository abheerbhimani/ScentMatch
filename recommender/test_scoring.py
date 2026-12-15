"""Run from the repo root:  .venv/bin/python -m unittest discover -v"""

import itertools
import json
import math
import random
import unittest
from pathlib import Path

from recommender.scoring import FAMILIES, MODEL_PATH, level, load_model, score

ROOT = Path(__file__).resolve().parent.parent
QUIZ = json.loads((ROOT / "data" / "quiz.json").read_text(encoding="utf-8"))["questions"]
MODEL = load_model()


def answers_from(choice):
    """choice: 12 option indexes (0-3), one per question, using verbatim quiz text."""
    return {q["id"]: q["options"][c] for q, c in zip(QUIZ, choice)}


SAMPLE = [answers_from(c) for c in [(0,) * 12, (1,) * 12, (2,) * 12, (3,) * 12, (0, 1, 2, 3) * 3, (3, 2, 1, 0) * 3]]


class ScoringTest(unittest.TestCase):
    def test_every_quiz_option_is_known_to_the_model(self):
        for q in QUIZ:
            self.assertEqual(set(q["options"]), set(MODEL["log_weights"][q["id"]]), q["id"])

    def test_matches_methodology_formula_from_raw_counts(self):
        # Independent re-derivation of METHODOLOGY.md §3 from the stored counts.
        labels, prior = MODEL["family_order"], MODEL["priors"]
        for ans in SAMPLE:
            s = []
            for t in labels:
                v = math.log(prior[t])
                for q, a in ans.items():
                    c = MODEL["counts"][q][a]
                    v += math.log((c[t] + 64 * prior[t]) / (sum(c.values()) + 64) / prior[t])
                s.append(v)
            z = sum(math.exp(x) for x in s)
            got = [f["share"] for f in score(MODEL, ans)["families"]]
            for a, b in zip(got, (math.exp(x) / z for x in s)):
                self.assertAlmostEqual(a, b, places=12)

    def test_six_families_fixed_order_shares_sum_to_one(self):
        for ans in SAMPLE:
            r = score(MODEL, ans)
            self.assertEqual([f["id"] for f in r["families"]], [fid for fid, _ in FAMILIES])
            self.assertAlmostEqual(sum(f["share"] for f in r["families"]), 1.0, places=12)

    def test_b4_levels(self):
        self.assertEqual([level(x) for x in (0.5, 0.757, 0.7571, 1.136, 1.1361, 3)],
                         ["low", "low", "med", "med", "high", "high"])

    def test_b5_primary_and_b6_eligibility(self):
        for ans in SAMPLE:
            r = score(MODEL, ans)
            shares = {f["id"]: f["share"] for f in r["families"]}
            self.assertEqual(r["primary_family"], max(shares, key=shares.get))
            elig = [fid for fid, label in FAMILIES if shares[fid] / MODEL["priors"][label] > 1]
            self.assertEqual(r["eligible_families"], sorted(elig, key=lambda f: -shares[f]))
            self.assertEqual([f["eligible"] for f in r["families"]], [fid in elig for fid, _ in FAMILIES])

    def test_exact_tie_goes_to_fixed_order_and_no_evidence_means_no_eligible(self):
        flat = {
            "family_order": MODEL["family_order"],
            "priors": {t: 1 / 6 for t in MODEL["family_order"]},
            "log_weights": {q: {a: {t: 0.0 for t in MODEL["family_order"]} for a in opts}
                            for q, opts in MODEL["log_weights"].items()},
        }
        r = score(flat, SAMPLE[0])
        self.assertEqual(r["primary_family"], "fresh_citrus")
        self.assertEqual(r["eligible_families"], [])
        self.assertEqual(r["signals"], [])
        self.assertEqual(r["shape"], "balanced")

    def test_signals_are_the_users_own_strongest_positive_answers(self):
        for ans in SAMPLE:
            r = score(MODEL, ans)
            t = dict(FAMILIES)[r["primary_family"]]
            w = {q: MODEL["log_weights"][q][a][t] for q, a in ans.items()}
            self.assertLessEqual(len(r["signals"]), 3)
            self.assertTrue(all(w[q] > 0 for q in r["signals"]))
            expected = sorted((q for q in w if w[q] > 0), key=lambda q: (-w[q], q))[:3]
            self.assertEqual(r["signals"], expected)

    def test_shape_uses_only_b4_levels(self):
        for choice in itertools.islice(itertools.product(range(4), repeat=12), 0, 4 ** 12, 4 ** 12 // 300):
            r = score(MODEL, answers_from(choice))
            highs = [f["id"] for f in r["families"] if f["level"] == "high"]
            want = ("clear" if highs == [r["primary_family"]]
                    else "split" if len(highs) == 2 and r["primary_family"] in highs else "balanced")
            self.assertEqual(r["shape"], want)


class DataBoundaryTest(unittest.TestCase):
    def test_model_was_fitted_on_training_rows_only(self):
        self.assertEqual(MODEL["fit_file"], "data/survey/train_augmented.csv")
        # The validation rows follow from the documented seed; validation.csv itself is never read.
        validation_rows = set(random.Random(20260929).sample(range(2, 105), 20))
        self.assertEqual(len(MODEL["raw_rows"]), 86)
        self.assertFalse(validation_rows & set(MODEL["raw_rows"]))

    def test_app_code_never_references_the_holdout(self):
        for folder in ("recommender", "backend"):
            for path in (ROOT / folder).glob("*.py"):
                if path.name.startswith("test_"):
                    continue
                text = path.read_text(encoding="utf-8")
                self.assertNotIn("holdout", text, path)
                self.assertNotIn("validation.csv", text, path)
        self.assertTrue(MODEL_PATH.exists())


if __name__ == "__main__":
    unittest.main()
