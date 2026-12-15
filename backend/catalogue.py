"""Fragrance catalogue in SQLite (PRODUCT.md, API.md §5).

The source of truth is data/catalogue/fragrances.json, verified against official pages.
build() validates it and writes data/scentmatch.db; load() reads every record back. The
catalogue is small, so the API loads it once at startup. Rebuild with:

    .venv/bin/python -m backend.catalogue
"""

import json
import sqlite3
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
JSON_PATH = DATA / "catalogue" / "fragrances.json"
DB_PATH = DATA / "scentmatch.db"
FAMILY_IDS = ("fresh_citrus", "aquatic", "floral", "woody", "amber", "gourmand")
MARKETED_FOR = ("women", "men", "unisex")  # the brand's own positioning: never scored, only decides collections

SCHEMA = f"""
CREATE TABLE fragrance (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  concentration TEXT NOT NULL,
  family TEXT NOT NULL CHECK (family IN {FAMILY_IDS}),
  secondary_family TEXT CHECK (secondary_family IS NULL OR (secondary_family IN {FAMILY_IDS} AND secondary_family != family)),
  marketed_for TEXT NOT NULL CHECK (marketed_for IN {MARKETED_FOR}),
  marketed_for_note TEXT NOT NULL,
  description TEXT NOT NULL,
  classification TEXT NOT NULL,
  official_url TEXT NOT NULL CHECK (official_url LIKE 'https://%')
);
CREATE TABLE note (
  fragrance_id TEXT NOT NULL REFERENCES fragrance(id),
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (fragrance_id, position)
);
CREATE TABLE source (
  fragrance_id TEXT NOT NULL REFERENCES fragrance(id),
  position INTEGER NOT NULL,
  url TEXT NOT NULL CHECK (url LIKE 'https://%'),
  PRIMARY KEY (fragrance_id, position)
);
-- A photograph of the exact product: the brand's own, or an established stockist's copy where the brand's
-- site refuses automated visits (no reuse licence; credited, never redistributed), or a Creative Commons
-- one from Wikimedia Commons (licence linked).
CREATE TABLE image (
  fragrance_id TEXT PRIMARY KEY REFERENCES fragrance(id),
  base TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  background TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('official', 'retailer', 'commons')),
  credit TEXT NOT NULL,
  license TEXT NOT NULL,
  license_url TEXT CHECK ((kind != 'commons' AND license_url IS NULL) OR license_url LIKE 'https://%'),
  source TEXT NOT NULL CHECK (source LIKE 'https://%'),
  file TEXT NOT NULL CHECK (file LIKE 'https://%'),
  verified TEXT NOT NULL,
  modified TEXT NOT NULL
);
"""
IMAGE_FIELDS = ("base", "width", "height", "background", "kind", "credit", "license", "license_url", "source", "file",
                "verified", "modified")


def build(db_path=DB_PATH, json_path=JSON_PATH):
    records = json.loads(Path(json_path).read_text(encoding="utf-8"))["fragrances"]
    for r in records:
        assert r["key_notes"] and r["sources"], f"{r['id']}: notes and sources are required"
    tmp = Path(db_path).with_suffix(".tmp")
    tmp.unlink(missing_ok=True)
    con = sqlite3.connect(tmp)
    try:
        with con:
            con.execute("PRAGMA foreign_keys = ON")
            con.executescript(SCHEMA)
            for i, r in enumerate(records):
                con.execute(
                    "INSERT INTO fragrance VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (r["id"], i, r["name"], r["brand"], r["concentration"], r["family"], r["secondary_family"],
                     r["marketed_for"], r["marketed_for_note"], r["description"], r["classification"], r["official_url"]),
                )
                con.executemany("INSERT INTO note VALUES (?, ?, ?)", [(r["id"], j, n) for j, n in enumerate(r["key_notes"])])
                con.executemany("INSERT INTO source VALUES (?, ?, ?)", [(r["id"], j, u) for j, u in enumerate(r["sources"])])
                if r.get("image"):
                    con.execute(f"INSERT INTO image VALUES (?{', ?' * len(IMAGE_FIELDS)})",
                                (r["id"], *(r["image"][k] for k in IMAGE_FIELDS)))
    finally:
        con.close()
    tmp.replace(db_path)


def verified_on(json_path=JSON_PATH):
    return json.loads(Path(json_path).read_text(encoding="utf-8"))["verified_on"]


def load(db_path=DB_PATH):
    """Every record in catalogue order, as plain dicts. Builds the database if it is missing."""
    if not Path(db_path).exists():
        build(db_path)
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    try:
        notes, sources = {}, {}
        images = {row["fragrance_id"]: {k: row[k] for k in IMAGE_FIELDS} for row in con.execute("SELECT * FROM image")}
        for row in con.execute("SELECT fragrance_id, name FROM note ORDER BY fragrance_id, position"):
            notes.setdefault(row["fragrance_id"], []).append(row["name"])
        for row in con.execute("SELECT fragrance_id, url FROM source ORDER BY fragrance_id, position"):
            sources.setdefault(row["fragrance_id"], []).append(row["url"])
        return [
            {**dict(row), "key_notes": notes[row["id"]], "sources": sources[row["id"]], "image": images.get(row["id"])}
            for row in con.execute("SELECT * FROM fragrance ORDER BY position")
        ]
    finally:
        con.close()


if __name__ == "__main__":
    build()
    print(f"Built {DB_PATH} with {len(load())} fragrances.")
