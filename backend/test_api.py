"""Run from the repo root:  .venv/bin/python -m unittest discover -v"""

import json
import unittest

from backend.app import create_app
from backend.catalogue import load as load_catalogue
from recommender.catalogue import select
from recommender.scoring import load_model, score

VALID = {f"q{i:02d}": [f"q{i:02d}_a"] for i in range(1, 13)}
ADMITS = {"men": {"men", "unisex"}, "women": {"women", "unisex"}, "everything": {"men", "women", "unisex"}}

# Recorded from the engine before collections existed (2026-11-17): one answer set per family in which that family is
# both primary and first eligible (option letters for q01-q12), the six shares as served, and the picks. The shares
# come from the frozen model; the picks change only with an approved catalogue change.
GOLDEN = {
    "aaaaaaaaaaaa": ("fresh_citrus", [0.2721, 0.1991, 0.0979, 0.0905, 0.1865, 0.1539],
                     ["elizabeth-arden-green-tea", "dior-homme-cologne", "versace-pour-homme", "chanel-chance-eau-fraiche"]),
    "cccccccccccc": ("aquatic", [0.0741, 0.3219, 0.1423, 0.2748, 0.1487, 0.0382],
                     ["davidoff-cool-water", "issey-miyake-leau-dissey-pour-homme", "davidoff-cool-water-woman",
                      "issey-miyake-leau-dissey"]),
    "bbbbbbbbbbbb": ("floral", [0.1456, 0.1438, 0.2565, 0.1097, 0.2395, 0.1049],
                     ["gucci-bloom", "dior-jadore", "marc-jacobs-daisy", "jean-paul-gaultier-fleur-du-male"]),
    "dcdddbccaabd": ("woody", [0.0931, 0.1577, 0.1909, 0.2101, 0.1463, 0.2019],
                     ["chloe-nomade", "guerlain-samsara", "chanel-coco-mademoiselle-intense", "chanel-bleu-de-chanel"]),
    "caccdbcaccdd": ("amber", [0.0953, 0.2182, 0.1802, 0.1729, 0.249, 0.0844],
                     ["ysl-opium", "carolina-herrera-good-girl", "mugler-alien", "jean-paul-gaultier-le-male-le-parfum"]),
    "bcdcbdaacabb": ("gourmand", [0.1811, 0.1786, 0.1801, 0.0554, 0.1863, 0.2185],
                     ["armani-stronger-with-you-intensely", "azzaro-the-most-wanted-intense", "mugler-angel", "mugler-a-men"]),
}


def answers_from(letters):
    return {f"q{i:02d}": [f"q{i:02d}_{x}"] for i, x in enumerate(letters, 1)}


def picks_of(body, collection):
    c = body["collections"][collection]
    return [p for p in [c["top_pick"], *c["alternatives"]] if p]


class ApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = create_app().test_client()

    def post(self, answers):
        return self.client.post("/api/recommendations", json={"answers": answers})

    def raw(self, body):
        return self.client.post("/api/recommendations", json=body)

    def test_get_quiz_serves_12_verbatim_questions(self):
        r = self.client.get("/api/quiz")
        self.assertEqual(r.status_code, 200)
        qs = r.get_json()["questions"]
        self.assertEqual([q["id"] for q in qs], [f"q{i:02d}" for i in range(1, 13)])
        self.assertEqual(qs[0]["text"], "It's a free Saturday evening. Where would you rather be?")
        self.assertEqual([o["id"] for o in qs[0]["options"]], ["q01_a", "q01_b", "q01_c", "q01_d"])
        self.assertEqual(qs[0]["options"][0]["text"], "On a rooftop or balcony with open air")
        self.assertTrue(all(len(q["options"]) == 4 and q["selection"] == {"min": 1, "max": 1} for q in qs))

    def test_valid_submission_returns_profile_and_real_fragrances(self):
        r = self.post(VALID)
        self.assertEqual(r.status_code, 200)
        body = r.get_json()
        p = body["profile"]
        self.assertEqual([f["id"] for f in p["families"]],
                         ["fresh_citrus", "aquatic", "floral", "woody", "amber", "gourmand"])
        self.assertAlmostEqual(sum(f["share"] for f in p["families"]), 1.0, delta=0.001)
        self.assertTrue(all(f["level"] in ("low", "med", "high") for f in p["families"]))
        self.assertIn(p["primary_family"], [f["id"] for f in p["families"]])
        self.assertEqual(set(p["eligible_families"]), {f["id"] for f in p["families"] if f["eligible"]})
        self.assertIn(p["shape"], ("clear", "split", "balanced"))
        self.assertNotIn("log_weights", json.dumps(body))
        self.assertTrue(body["catalogue_ready"])
        self.assertEqual(list(body["collections"]), ["men", "women", "everything"])
        for c in body["collections"]:
            picks = picks_of(body, c)
            self.assertEqual(len(picks), 4)  # every family has 4 of each positioning, so 1 top pick + 3 alternatives
            self.assertEqual(len({f["id"] for f in picks}), 4)
            self.assertEqual(picks[0]["family"], p["eligible_families"][0])
            self.assertTrue(all(f["family"] in p["eligible_families"] for f in picks))
            self.assertTrue(all(f["marketed_for"] in ADMITS[c] for f in picks), c)
            self.assertTrue(all(f["why_it_matches"]["families"][0] == f["family"] for f in picks))

    def test_every_family_with_every_collection(self):
        """The 18 core combinations: six families x three collections, from one response each."""
        records = load_catalogue()
        model = load_model()
        quiz = {q["id"]: q for q in self.client.get("/api/quiz").get_json()["questions"]}
        for letters, (family, _, _) in GOLDEN.items():
            answers = answers_from(letters)
            body = self.post(answers).get_json()
            self.assertEqual(body["profile"]["primary_family"], family)
            texts = {q: next(o["text"] for o in quiz[q]["options"] if o["id"] == v[0]) for q, v in answers.items()}
            full = select(score(model, texts), records, limit=len(records))  # the selection rule over everything
            for c, admits in ADMITS.items():
                picks = picks_of(body, c)
                self.assertEqual(len(picks), 4, (family, c))
                self.assertEqual(picks[0]["family"], family, (family, c))
                self.assertTrue(all(f["marketed_for"] in admits for f in picks), (family, c))
                self.assertEqual([f["id"] for f in picks], [r["id"] for r in full if r["marketed_for"] in admits][:4])

    def test_profile_and_picks_match_the_engine_before_collections(self):
        for letters, (family, shares, picks) in GOLDEN.items():
            body = self.post(answers_from(letters)).get_json()
            self.assertEqual([f["share"] for f in body["profile"]["families"]], shares, family)
            self.assertEqual([f["id"] for f in picks_of(body, "everything")], picks, family)

    def test_fragrance_catalogue_endpoints(self):
        r = self.client.get("/api/fragrances")
        self.assertEqual(r.status_code, 200)
        body = r.get_json()
        self.assertEqual([f["id"] for f in body["families"]],
                         ["fresh_citrus", "aquatic", "floral", "woody", "amber", "gourmand"])
        self.assertTrue(all(f["count"] == 8 for f in body["families"]))
        woody = self.client.get("/api/fragrances?family=woody").get_json()["fragrances"]
        self.assertTrue(woody and all(f["family"] == "woody" for f in woody))
        one = self.client.get(f"/api/fragrances/{woody[0]['id']}").get_json()["fragrance"]
        self.assertEqual(one["id"], woody[0]["id"])
        self.assertTrue(one["official_url"].startswith("https://") and one["sources"])
        y = self.client.get("/api/fragrances/ysl-y").get_json()["fragrance"]
        self.assertEqual((y["family"], y["marketed_for"], y["concentration"]), ("woody", "men", "Eau de Parfum"))
        self.assertTrue(y["marketed_for_note"])
        tf = self.client.get("/api/fragrances/tom-ford-noir-extreme").get_json()["fragrance"]
        self.assertEqual((tf["image"]["kind"], tf["image"]["license_url"]), ("official", None))
        self.assertTrue(all(f["image"] for f in body["fragrances"]))
        jadore = self.client.get("/api/fragrances/dior-jadore").get_json()["fragrance"]["image"]
        self.assertEqual((jadore["kind"], jadore["license_url"]), ("retailer", None))
        self.assertIn("No reuse licence", jadore["license"])
        self.assertTrue(all(f["marketed_for"] in ("women", "men") for f in body["fragrances"]))
        self.assertEqual(self.client.get("/api/fragrances/le-labo-santal-33").status_code, 404)  # removed 2026-11-07
        self.assertEqual(self.client.get("/api/fragrances?family=citrus").status_code, 400)
        self.assertEqual(self.client.get("/api/fragrances/not-a-fragrance").status_code, 404)

    def test_profile_matches_recommender_and_signals_are_users_answers(self):
        quiz = {q["id"]: q for q in self.client.get("/api/quiz").get_json()["questions"]}
        answers = {f"q{i:02d}": [f"q{i:02d}_{'abcd'[(i * 7) % 4]}"] for i in range(1, 13)}
        p = self.post(answers).get_json()["profile"]
        texts = {q: next(o["text"] for o in quiz[q]["options"] if o["id"] == v[0]) for q, v in answers.items()}
        want = score(load_model(), texts)
        self.assertEqual(p["primary_family"], want["primary_family"])
        self.assertEqual(p["eligible_families"], want["eligible_families"])
        self.assertEqual([s["question_id"] for s in p["signals"]], want["signals"])
        for s in p["signals"]:
            self.assertEqual(s["answer"], texts[s["question_id"]])
            self.assertEqual(s["question"], quiz[s["question_id"]]["text"])

    def test_invalid_answers_are_all_reported(self):
        bad = dict(VALID)
        del bad["q04"]
        bad["q07"] = ["q02_c"]
        bad["q08"] = ["q08_z"]
        bad["q09"] = ["q09_a", "q09_b"]
        bad["q10"] = "q10_a"
        bad["q13"] = ["q13_a"]
        r = self.post(bad)
        self.assertEqual(r.status_code, 422)
        codes = {(d["question_id"], d["code"]) for d in r.get_json()["error"]["details"]}
        self.assertEqual(codes, {("q04", "missing_answer"), ("q07", "option_not_in_question"),
                                 ("q08", "unknown_option"), ("q09", "too_many_selections"),
                                 ("q10", "invalid_type"), ("q13", "unknown_question")})

    def test_empty_and_duplicate_selections(self):
        r = self.post({**VALID, "q01": [], "q02": ["q02_a", "q02_a"]})
        codes = {(d["question_id"], d["code"]) for d in r.get_json()["error"]["details"]}
        self.assertIn(("q01", "too_few_selections"), codes)
        self.assertIn(("q02", "duplicate_option"), codes)

    def test_request_shape_errors(self):
        self.assertEqual(self.raw([1, 2]).status_code, 400)
        self.assertEqual(self.raw({"answers": VALID, "extra": 1}).status_code, 400)
        self.assertEqual(self.raw({"answers": []}).status_code, 400)
        r = self.client.post("/api/recommendations", data="{not json", content_type="application/json")
        self.assertEqual(r.get_json()["error"]["code"], "invalid_request")
        r = self.client.post("/api/recommendations", data="x", content_type="text/plain")
        self.assertEqual((r.status_code, r.get_json()["error"]["code"]), (415, "unsupported_media_type"))
        r = self.client.post("/api/recommendations", data="x" * 20000, content_type="application/json")
        self.assertEqual(r.status_code, 413)
        self.assertEqual(self.client.get("/api/nope").get_json()["error"]["code"], "not_found")
        self.assertEqual(self.client.get("/api/recommendations").status_code, 405)


if __name__ == "__main__":
    unittest.main()
