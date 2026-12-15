"""Append the 3 responses collected after the 103-response freeze to the training set.

Run from the repo root:  .venv/bin/python data/augment_train.py

Method
- train.csv (83 rows) is copied byte for byte; it and validation.csv are never modified.
  validation.csv is not opened.
- Raw rows 2-104 of the updated 106-response export were verified identical to the
  original export, so the original 83/20 split stands. Only raw rows 105-107, which
  postdate the split, are added. No validation row can be among them (validation
  rows are drawn from 2-104).
- Both inputs are SHA-256 pinned; if either changes, the script stops.
- Same anonymisation and columns as split_survey.py.
"""

import csv
import hashlib
import io

from split_survey import COLUMNS, DATA, read_sheet

RAW = DATA / "raw" / "ScentMatch_ Fragrance Preference Survey (Responses - updated 106).xlsx"
RAW_SHA256 = "460a301c9ea772ac9cf8c1743fcde7715d2d15d934c2ec1144287a6e71f496d6"
TRAIN = DATA / "survey" / "train.csv"
TRAIN_SHA256 = "78c242526c7c27eac993bbdb62d7860fc02cf04112a4b3cd8ffc77b00a20a03e"
NEW_ROWS = [105, 106, 107]
OUT = DATA / "survey" / "train_augmented.csv"


def main():
    raw_bytes, train_bytes = RAW.read_bytes(), TRAIN.read_bytes()
    assert hashlib.sha256(raw_bytes).hexdigest() == RAW_SHA256, "updated raw export changed"
    assert hashlib.sha256(train_bytes).hexdigest() == TRAIN_SHA256, "train.csv changed"

    rows = read_sheet(RAW)
    header = rows.pop(1)
    for col, (_, text) in COLUMNS.items():
        assert header[col] == text, f"unexpected header in column {col}: {header[col]!r}"
    assert sorted(rows) == list(range(2, 108)), "expected exactly 106 responses in rows 2-107"

    fields = ["raw_row"] + [name for name, _ in COLUMNS.values()]
    buf = io.StringIO(newline="")
    w = csv.DictWriter(buf, fieldnames=fields)
    for raw_row in NEW_ROWS:
        rec = {"raw_row": raw_row}
        for col, (name, _) in COLUMNS.items():
            value = (rows[raw_row].get(col) or "").strip()
            assert value, f"row {raw_row} has no answer for {name}"
            rec[name] = value
        w.writerow(rec)

    OUT.write_bytes(train_bytes + buf.getvalue().encode("utf-8"))
    print(f"wrote {OUT.name}: 83 original + {NEW_ROWS}")


if __name__ == "__main__":
    main()
