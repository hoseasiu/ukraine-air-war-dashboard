# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
"""Check the launch-area table against the raw data (issue #93).

Run from anywhere:  uv run pipeline/audit/launch_areas.py

Reads data/raw/ and data/reference/, writes nothing, and exits nonzero if

* a `launch_place` token (after splitting on " and ") has no row in
  launch_areas.csv, or more than one;
* a row's token isn't in the daily file; or
* a token placed as a point, whose rows fill in `carrier`, has origin_use
  `reported` and a note that doesn't mention the carrier (aircraft bases,
  launch_areas.md).

It prints rows and carriers by precision, so the notes in launch_areas.md
can be rechecked. The pipeline makes the same unmapped-token check.
"""

import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"
REFERENCE = ROOT / "data" / "reference"


def read(path):
    if not path.exists():
        sys.exit(f"Missing {path}. See data/README.md.")
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def tokens_of(text):
    # Same rule as pipeline/launch_areas.py.
    return [t.strip() for t in text.split(" and ") if t.strip()]


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    table = read(REFERENCE / "launch_areas.csv")
    listed = Counter(r["token"] for r in table)
    by_token = {r["token"]: r for r in table}

    uses = Counter()
    carriers = defaultdict(Counter)
    with_place = 0
    for row in read(RAW / "missile_attacks_daily.csv"):
        found = tokens_of(row["launch_place"])
        with_place += bool(found)
        for token in found:
            uses[token] += 1
            if row["carrier"].strip():
                carriers[token][row["carrier"].strip()] += 1

    problems = []
    for token in sorted(uses):
        if listed[token] != 1:
            problems.append(f"{token!r} ({uses[token]} rows) has {listed[token]} rows in the table")
    for token in sorted(set(listed) - set(uses)):
        problems.append(f"{token!r} is in the table but not in the daily file")
    for token, row in by_token.items():
        if row["precision"] == "point" and row["origin_use"] == "reported" and carriers[token]:
            if "carrier" not in row["note"].lower():
                problems.append(f"{token!r} names carriers {dict(carriers[token])} "
                                "but its note doesn't say why it's a reported origin")

    print(f"rows with a launch_place: {with_place:,}; distinct tokens: {len(uses)}")
    for precision in ("point", "region", "unplaced"):
        names = [t for t, r in by_token.items() if r["precision"] == precision]
        print(f"{precision}: {len(names)} tokens, {sum(uses[t] for t in names):,} token uses")
    origin = Counter(r["origin_use"] for r in table)
    print("origin_use:", dict(sorted(origin.items())))
    print("unknown origins and their carriers:")
    for token, row in sorted(by_token.items()):
        if row["origin_use"] == "unknown":
            print(f"  {token}: {uses[token]} rows, carriers {dict(carriers[token])}")

    if problems:
        print("\nFAILED:")
        for problem in problems:
            print("  " + problem)
        sys.exit(1)
    print("OK")


if __name__ == "__main__":
    main()
