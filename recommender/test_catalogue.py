"""Catalogue data integrity and the fragrance selection rule (METHODOLOGY.md §5 B6, §6)."""

import json
import random
import unittest

from backend.catalogue import FAMILY_IDS, JSON_PATH, MARKETED_FOR
from recommender.catalogue import COLLECTIONS, in_collection, select
from recommender.scoring import load_model, score

RECORDS = json.loads(JSON_PATH.read_text(encoding="utf-8"))["fragrances"]
for i, r in enumerate(RECORDS):
    r["position"] = i


class CatalogueDataTest(unittest.TestCase):
    def test_every_record_is_complete_sourced_and_classified(self):
        self.assertEqual(len({r["id"] for r in RECORDS}), len(RECORDS))
        for r in RECORDS:
            self.assertIn(r["family"], FAMILY_IDS, r["id"])
            self.assertIn(r["secondary_family"], (None, *FAMILY_IDS), r["id"])
            self.assertNotEqual(r["secondary_family"], r["family"], r["id"])
            self.assertTrue(r["name"] and r["brand"] and r["concentration"] and r["description"], r["id"])
            self.assertTrue(r["key_notes"] and r["classification"], r["id"])
            self.assertTrue(r["official_url"].startswith("https://"), r["id"])
            self.assertTrue(r["sources"] and all(u.startswith("https://") for u in r["sources"]), r["id"])

    def test_product_photographs_are_sourced_credited_and_honest_about_rights(self):
        for r in RECORDS:
            img = r.get("image")
            if img is None:
                continue
            self.assertTrue(img["base"].endswith(r["id"]) and img["credit"] and img["verified"], r["id"])
            self.assertTrue(img["source"].startswith("https://") and img["file"].startswith("https://"), r["id"])
            if img["kind"] == "commons":
                self.assertTrue(img["source"].startswith("https://commons.wikimedia.org/"), r["id"])
                self.assertTrue(img["license"].startswith("CC") and img["license_url"].startswith("https://"), r["id"])
            else:  # a brand's or stockist's photograph: never described as licensed
                self.assertIn(img["kind"], ("official", "retailer"), r["id"])
                self.assertIsNone(img["license_url"], r["id"])
                self.assertIn("No reuse licence", img["license"], r["id"])

    def test_every_fragrance_is_photographed_and_no_product_is_listed_twice(self):
        self.assertEqual([r["id"] for r in RECORDS if not r.get("image")], [])
        products = [(r["brand"], r["name"].casefold(), r["concentration"]) for r in RECORDS]
        self.assertEqual(len(set(products)), len(products))

    def test_four_mens_and_four_womens_fragrances_per_family(self):
        self.assertEqual(len(RECORDS), 48)
        for fid in FAMILY_IDS:
            for mf in ("men", "women"):
                self.assertEqual(sum(r["family"] == fid and r["marketed_for"] == mf for r in RECORDS), 4, f"{fid} {mf}")

    def test_marketed_for_is_the_brands_positioning_with_evidence(self):
        for r in RECORDS:
            self.assertIn(r["marketed_for"], MARKETED_FOR, r["id"])
            self.assertTrue(r["marketed_for_note"].strip(), r["id"])


class SelectTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        model = load_model()
        rng = random.Random(3)
        opts = {q: list(model["log_weights"][q]) for q in model["log_weights"]}
        cls.results = [score(model, {q: rng.choice(o) for q, o in opts.items()}) for _ in range(300)]

    def test_only_eligible_families_no_duplicates_at_most_four(self):
        for res in self.results:
            picks = select(res, RECORDS)
            self.assertLessEqual(len(picks), 4)
            self.assertEqual(len({p["id"] for p in picks}), len(picks))
            self.assertTrue(all(p["family"] in res["eligible_families"] for p in picks))
            if res["eligible_families"]:
                self.assertEqual(picks[0]["family"], res["eligible_families"][0])

    def test_order_within_family_follows_secondary_family_share(self):
        for res in self.results:
            share = {f["id"]: f["share"] for f in res["families"]}
            picks = [p for p in select(res, RECORDS) if p["family"] == res["eligible_families"][0]]
            keys = [share[p["secondary_family"] or p["family"]] for p in picks]
            self.assertEqual(keys, sorted(keys, reverse=True))

    def test_no_eligible_family_means_no_match(self):
        res = dict(self.results[0], eligible_families=[])
        self.assertEqual(select(res, RECORDS), [])

    def test_marketed_for_never_changes_the_selection(self):
        flipped = [{**r, "marketed_for": "women" if r["marketed_for"] == "men" else "men"} for r in RECORDS]
        stripped = [{k: v for k, v in r.items() if not k.startswith("marketed_for")} for r in RECORDS]
        for res in self.results:
            ids = [p["id"] for p in select(res, RECORDS)]
            self.assertEqual([p["id"] for p in select(res, flipped)], ids)
            self.assertEqual([p["id"] for p in select(res, stripped)], ids)


class CollectionTest(unittest.TestCase):
    """The collection the person chooses only narrows the candidates: same profile, same order, never padded."""

    @classmethod
    def setUpClass(cls):
        model = load_model()
        rng = random.Random(5)
        opts = {q: list(model["log_weights"][q]) for q in model["log_weights"]}
        cls.results = [score(model, {q: rng.choice(o) for q, o in opts.items()}) for _ in range(300)]

    def pick(self, res, records, collection):
        return select(res, [r for r in records if in_collection(r, collection)])

    def test_each_collection_admits_exactly_the_agreed_positionings(self):
        admitted = {c: {m for m in MARKETED_FOR if in_collection({"marketed_for": m}, c)} for c in COLLECTIONS}
        self.assertEqual(admitted, {"men": {"men", "unisex"}, "women": {"women", "unisex"},
                                    "everything": {"men", "women", "unisex"}})

    def test_a_collections_picks_are_the_full_order_filtered_to_it(self):
        for res in self.results:
            full = select(res, RECORDS, limit=len(RECORDS))
            for c in COLLECTIONS:
                want = [r["id"] for r in full if in_collection(r, c)][:4]
                self.assertEqual([p["id"] for p in self.pick(res, RECORDS, c)], want, c)

    def test_mens_never_offers_womens_and_womens_never_offers_mens(self):
        for res in self.results:
            self.assertNotIn("women", {p["marketed_for"] for p in self.pick(res, RECORDS, "men")})
            self.assertNotIn("men", {p["marketed_for"] for p in self.pick(res, RECORDS, "women")})

    def test_a_unisex_fragrance_is_offered_in_both_collections(self):
        # The catalogue has none; a hypothetical one (a copy of the top pick, relabelled, test-only) must lead every list.
        for res in self.results[:50]:
            top = select(res, RECORDS)[0]
            unisex = {**top, "id": "test-unisex", "marketed_for": "unisex", "position": -1}
            for c in COLLECTIONS:
                self.assertEqual(self.pick(res, RECORDS + [unisex], c)[0]["id"], "test-unisex", c)

    def test_too_few_in_a_collection_is_shown_as_is_never_padded(self):
        for res in self.results:
            eligible = set(res["eligible_families"])
            keep = {r["id"] for r in RECORDS if r["family"] in eligible and r["marketed_for"] == "men"}
            keep = set(sorted(keep)[:2])  # only two men's fragrances left in the families the answers raised
            reduced = [r for r in RECORDS if r["family"] not in eligible or r["marketed_for"] != "men" or r["id"] in keep]
            self.assertEqual({p["id"] for p in self.pick(res, reduced, "men")}, keep)


if __name__ == "__main__":
    unittest.main()
