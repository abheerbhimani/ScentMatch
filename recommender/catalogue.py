"""Choose catalogue fragrances for a scored profile (METHODOLOGY.md §5 B6, §6).

Pure Python: no Flask, no HTTP, no database. The model predicts a family profile, not which
perfume someone will like, so this only *selects* real records by family and orders them by a
fixed, documented rule. Nothing here learns from the survey or touches the validation set.

- Valid match: a fragrance whose primary family is eligible (rho > 1, B6).
- Order: the eligible families in p order (B6); within a family, by the user's p for the
  fragrance's secondary family (§6), a fragrance with no secondary family counting as its
  primary; then catalogue order. "Top pick" is simply the first in that order.
- Collection: the person chooses which fragrances they want suggested (PRODUCT.md → Collections).
  in_collection() narrows the candidates *before* select(); select() itself never reads
  `marketed_for`, so the order and the count rule are unchanged and a collection's picks are the
  full order filtered to it.
"""

LIMIT = 4  # 1 top pick + up to 3 alternatives (PRODUCT.md)

# Which catalogue positionings (`marketed_for`) each collection admits. Unisex belongs to both.
COLLECTIONS = {
    "men": ("men", "unisex"),
    "women": ("women", "unisex"),
    "everything": ("men", "women", "unisex"),
}


def in_collection(record, collection):
    return record["marketed_for"] in COLLECTIONS[collection]


def select(result, records, limit=LIMIT):
    """result: scoring.score() output. records: catalogue dicts with id, family,
    secondary_family and position. Returns up to `limit` records, each with `why_it_matches`."""
    share = {f["id"]: f["share"] for f in result["families"]}
    label = {f["id"]: f["label"] for f in result["families"]}
    eligible = result["eligible_families"]
    rank = {fid: i for i, fid in enumerate(eligible)}

    def key(r):
        return (rank[r["family"]], -share[r["secondary_family"] or r["family"]], r["position"])

    chosen = sorted((r for r in records if r["family"] in rank), key=key)[:limit]
    return [{**r, "why_it_matches": why(r, eligible, label)} for r in chosen]


def why(r, eligible, label):
    family, secondary = r["family"], r["secondary_family"]
    lead = (
        f"From {label[family]}, the strongest of the families your answers raised above the survey average."
        if family == eligible[0]
        else f"From {label[family]}, another family your answers raised above the survey average."
    )
    if secondary in eligible:
        return {"families": [family, secondary],
                "text": f"{lead} Its {label[secondary]} side matches a second family your answers raised."}
    return {"families": [family], "text": lead}
