"""Audit of the alert files after July 2026 (#130). Reads data/raw/, writes nothing.

uv run pipeline/audit/alerts_recent.py

Needs both pinned sets of alert files: `uv run python -m pipeline fetch` downloads them.
The figures are quoted in docs/data-audit.md#alerts-after-july-2026.
"""

import sys
from datetime import date
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from pipeline.alerts import (  # noqa: E402
    OFFICIAL,
    merge,
    midnight,
    units_of,
)
from pipeline.alerts_volunteer import VOLUNTEER  # noqa: E402
from pipeline.gazetteer import load_gazetteer  # noqa: E402
from pipeline.sources import RAW_DIR, RECENT_DIR, REFERENCE_DIR  # noqa: E402

# The newer official feed names two raions by their names before 2024.
OLD_RAION_NAMES = {
    "Novomoskovskyi raion": "Samarivskyi raion",
    "Novohrad-Volynskyi raion": "Zviahelskyi raion",
}

# Each window is [first day, day after the last).
WINDOWS = {
    "Jul 2026": (date(2026, 7, 1), date(2026, 8, 1)),
    "Aug 1-28": (date(2026, 8, 1), date(2026, 8, 29)),
    "Sept 3-6": (date(2026, 9, 3), date(2026, 9, 7)),
    "Nov 2-30": (date(2026, 11, 2), date(2026, 12, 1)),
    "Dec 5-12": (date(2026, 12, 5), date(2026, 12, 13)),
}

# Official rows at least this long, starting from November, look like missed all-clears.
SUSPECT_SECONDS = 48 * 3600


def load(name):
    frame = pd.read_csv(RAW_DIR / RECENT_DIR / name, dtype=str, keep_default_na=False)
    frame = frame.drop(columns=[c for c in frame if c.startswith("alert_level")])
    frame = frame.drop_duplicates()
    for column, key in (("started_at", "start"), ("finished_at", "end")):
        stamps = pd.to_datetime(frame[column], utc=True, format="ISO8601")
        frame[key] = (stamps - pd.Timestamp(0, tz="UTC")) // pd.Timedelta(seconds=1)
    return frame


def clipped(intervals, first, after):
    return sum(max(0, min(end, after) - max(start, first)) for start, end in intervals) / 3600


def compare(official, volunteer, gazetteer, areas, drop_suspect):
    """One line per window: national mean hours by each measure, and how areas agree."""
    if drop_suspect:
        suspect = (official["start"] >= midnight(date(2026, 11, 1))) & (
            official["end"] - official["start"] > SUSPECT_SECONDS
        )
        official = official[~suspect]
    units, any_part, heard = {}, {}, {}
    for iso in areas:
        rows = official[(official["iso"] == iso) & (official["level"] != "hromada")]
        units[iso] = [
            merge(zip(u["start"], u["end"], strict=True))
            for u in units_of(rows, gazetteer.raions.get(iso, ()))
        ]
        any_part[iso] = merge(zip(rows["start"], rows["end"], strict=True))
        own = volunteer[volunteer["iso"] == iso]
        heard[iso] = merge(zip(own["start"], own["end"], strict=True))

    print(f"{'window':10} {'raion avg':>9} {'any part':>9} {'volunteer':>9}  "
          "areas within 10%: of average, of any part")
    for name, (first_day, after_day) in WINDOWS.items():
        first, after = midnight(first_day), midnight(after_day)
        table = pd.DataFrame({
            "average": [
                sum(clipped(u, first, after) for u in units[i]) / len(units[i]) for i in areas
            ],
            "any_part": [clipped(any_part[i], first, after) for i in areas],
            "volunteer": [clipped(heard[i], first, after) for i in areas],
        }, index=areas)
        close = [
            int(((table["volunteer"] - table[c]).abs() <= 0.1 * table[c].clip(lower=1)).sum())
            for c in ("average", "any_part")
        ]
        means = table.mean()
        print(f"{name:10} {means['average']:9.1f} {means['any_part']:9.1f} "
              f"{means['volunteer']:9.1f}  {close[0]} and {close[1]} of {len(areas)}")


def main():
    gazetteer = load_gazetteer(REFERENCE_DIR)
    areas = sorted(i for i, a in gazetteer.areas.items() if a.in_alert_totals)
    official = load(OFFICIAL)
    official["iso"] = official["oblast"].map(gazetteer.aliases)
    official["raion"] = official["raion"].replace(OLD_RAION_NAMES)
    volunteer = load(VOLUNTEER)
    volunteer["iso"] = volunteer["region"].map(gazetteer.aliases)

    print("Official rows by start month (from July 2026)")
    recent = official[official["started_at"] >= "2026-07"]
    print(recent.groupby(recent["started_at"].str[:7]).size().to_string())
    starts = official[official["started_at"] >= "2026-08"]["start"].sort_values()
    stamp = lambda value: pd.Timestamp(value, unit="s", tz="UTC")  # noqa: E731
    print("\nGaps of over 12 hours between official alert starts, from August 2026")
    for end, gap in starts.diff()[starts.diff() > 12 * 3600].items():
        print(f"  {stamp(starts[end] - gap)} to {stamp(starts[end])}")

    files = (("official", official, "oblast"), ("volunteer", volunteer, "region"))
    for name, frame, place in files:
        rows = frame[(frame["started_at"] >= "2026-09") & (frame["started_at"] < "2026-12")]
        if name == "official":
            rows = rows[rows["level"] != "hromada"]
        long = rows[rows["end"] - rows["start"] > SUSPECT_SECONDS]
        print(f"\n{name} rows over 48 hours starting Sept to Nov 2026: {len(long)}")
        for _, row in long.sort_values("start").iterrows():
            hours = (row["end"] - row["start"]) / 3600
            where = f"{row[place]:24} {row.get('raion', ''):24}"
            print(f"  {where} {row['started_at'][:16]} {hours:7.0f} h")

    donetsk = volunteer[volunteer["iso"] == "UA-14"]
    print(f"\nLast volunteer alert for Donetsk oblast ends: {stamp(donetsk['end'].max())}")

    for drop in (False, True):
        note = ("without official rows over 48 h from November" if drop else "all official rows")
        print(f"\nMean hours per area, {note}")
        compare(official, volunteer, gazetteer, areas, drop)


if __name__ == "__main__":
    main()
