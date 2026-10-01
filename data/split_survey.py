"""Freeze the survey at 103 responses and split them 83 training / 20 validation.

Run from the repo root:  .venv/bin/python data/split_survey.py

Method
- Reads the raw Google Form export (data/raw/, git-ignored) read-only, using only
  the standard library. The file's SHA-256 is pinned: if the export changes, the
  script stops instead of silently producing a different split.
- Each response is identified by `raw_row`, its row number in the raw sheet
  (2-104; row 1 is the header).
- random.Random(SEED).sample(raw_rows, 20) picks the validation rows; the other
  83 are training. The seed was fixed before the first run and must never be
  re-rolled to get a "nicer" split.

Anonymisation: only `raw_row`, the 12 preference answers (q01-q12) and the
MOST-liked target are written. Dropped: timestamp, age, fragrance-wear status,
fragrance worn (free text), LEAST-liked, contact opt-in, contact details.
Answers are copied verbatim; nothing is rewritten.

The validation file must never be opened by training or tuning code.
"""

import csv
import hashlib
import random
import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

DATA = Path(__file__).resolve().parent
RAW = DATA / "raw" / "ScentMatch_ Fragrance Preference Survey (Responses).xlsx"
RAW_SHA256 = "dac57d113764a7cdc079aadf302c68786dc3af20a3a5d8e96e9324b97d14abf7"
SEED = 20260929
N_RESPONSES, N_VALIDATION = 103, 20
TRAIN_OUT = DATA / "survey" / "train.csv"
VALIDATION_OUT = DATA / "holdout" / "validation.csv"

# Raw sheet column (0-based) -> output column. Headers checked verbatim below.
COLUMNS = {
    2: ("q01", "It's a free Saturday evening. Where would you rather be?"),
    3: ("q02", "Which dessert would you actually pick?"),
    4: ("q03", "Which of these smells do you like most in everyday life?"),
    5: ("q04", "What weather do you feel best in?"),
    6: ("q05", "Which drink would you order?"),
    7: ("q06", "Which material or texture appeals to you most?"),
    8: ("q07", "When you walk into a room, what would you rather people notice?"),
    9: ("q08", "Do you prefer things that are sweet or things that are dry and sharp?"),
    10: ("q09", "How noticeable would you want a fragrance to be?"),
    11: ("q10", "When are you most active or most yourself?"),
    12: ("q11", "Which colour palette are you drawn to?"),
    13: ("q12", "When choosing something new, are you more likely to pick something familiar or something unusual?"),
    16: ("most_liked", "Which of these do you like MOST?"),
}
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def read_sheet(path):
    """Return {sheet_row: {col_index: text}} for the first worksheet."""
    with zipfile.ZipFile(path) as z:
        shared = [
            "".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t"))
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS)
        ]
        sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rows = {}
    for r in sheet.iter(f"{{{NS['m']}}}row"):
        cells = {}
        for c in r.findall("m:c", NS):
            letters = re.match(r"[A-Z]+", c.get("r")).group()
            col = sum((ord(ch) - 64) * 26**i for i, ch in enumerate(reversed(letters))) - 1
            v = c.find("m:v", NS)
            if c.get("t") == "inlineStr":
                cells[col] = "".join(t.text or "" for t in c.iter(f"{{{NS['m']}}}t"))
            elif v is not None:
                cells[col] = shared[int(v.text)] if c.get("t") == "s" else v.text
        rows[int(r.get("r"))] = cells
    return rows


def main():
    digest = hashlib.sha256(RAW.read_bytes()).hexdigest()
    assert digest == RAW_SHA256, f"raw export changed (sha256 {digest}); the dataset is frozen"

    rows = read_sheet(RAW)
    header = rows.pop(1)
    for col, (_, text) in COLUMNS.items():
        assert header[col] == text, f"unexpected header in column {col}: {header[col]!r}"
    assert sorted(rows) == list(range(2, N_RESPONSES + 2)), "expected exactly 103 responses in rows 2-104"

    records = []
    for raw_row, cells in sorted(rows.items()):
        rec = {"raw_row": raw_row}
        for col, (name, _) in COLUMNS.items():
            value = (cells.get(col) or "").strip()
            assert value, f"row {raw_row} has no answer for {name}"
            rec[name] = value
        records.append(rec)

    validation_rows = set(random.Random(SEED).sample(sorted(rows), N_VALIDATION))
    train = [r for r in records if r["raw_row"] not in validation_rows]
    validation = [r for r in records if r["raw_row"] in validation_rows]
    assert len(train) == N_RESPONSES - N_VALIDATION and len(validation) == N_VALIDATION
    assert not {r["raw_row"] for r in train} & validation_rows

    fields = ["raw_row"] + [name for name, _ in COLUMNS.values()]
    for path, subset in ((TRAIN_OUT, train), (VALIDATION_OUT, validation)):
        path.parent.mkdir(exist_ok=True)
        with path.open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=fields)
            w.writeheader()
            w.writerows(subset)

    print(f"train ({len(train)}): {[r['raw_row'] for r in train]}")
    print(f"validation ({len(validation)}): {sorted(validation_rows)}")


if __name__ == "__main__":
    main()
