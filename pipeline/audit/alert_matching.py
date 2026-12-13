"""Can strike reports and flight times be set against the alert data? (issue #95).

Run from the repo root:  uv run pipeline/audit/alert_matching.py

Reads data/raw/, data/reference/ and data/processed/launch_flight_times.json,
prints the figures quoted in the "Strikes against alerts" appendix of
docs/data-audit.md, and writes nothing. The row rules, the roll-up rule and the
flight times are the pipeline's own, so they're imported, not repeated.

The file doesn't state the time zone of report times. This script reads them as
Kyiv time, which is an assumption.
"""

import json
import sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from pipeline.alerts import (  # noqa: E402
    ASSUMED_LENGTH_SECONDS,
    FIRST_DAY,
    KYIV,
    LAST_WHOLE_MONTH_DAY,
    OFFICIAL,
    TIME_ZONE,
    merge,
    midnight,
    prepare,
    units_of,
)
from pipeline.columns import read_raw  # noqa: E402
from pipeline.flight_times import class_bands, names_a_weapon  # noqa: E402
from pipeline.gazetteer import load_gazetteer  # noqa: E402
from pipeline.launch_areas import load_launch_areas, tokens_of  # noqa: E402
from pipeline.sources import KAGGLE_DAILY, REFERENCE_DIR  # noqa: E402
from pipeline.strikes import (  # noqa: E402
    RESTRICTION_FROM,
    build_nights,
    counted_reports,
)
from pipeline.strikes import (  # noqa: E402
    prepare as prepare_strikes,
)
from pipeline.weapon_classes import load_weapon_classes  # noqa: E402

RAW = ROOT / "data" / "raw"
# The comparison stops at the last whole month of alert figures.
LAST_DAY = LAST_WHOLE_MONTH_DAY
FLIGHT_TIMES = ROOT / "data" / "processed" / "launch_flight_times.json"
# Areas whose alert lengths are printed: the three the site compares by default,
# which are the owner's choice (#22), as ISO codes.
SAMPLE = ("UA-63", "UA-30", "UA-46")


def section(title):
    print(f"\n{'=' * 8} {title} {'=' * 8}")


def pct(part, whole):
    return f"{part:,} of {whole:,} ({part / whole:.1%})" if whole else "0 of 0"


def table(frame, digits=1):
    print(frame.round(digits).to_string())


def load_strikes(weapons):
    """Counted national reports, with their raw time, area and place text."""
    daily = read_raw(RAW, KAGGLE_DAILY)
    rows = counted_reports(prepare_strikes(daily, weapons))
    raw = daily.loc[rows.index]
    for side in ("start", "end"):
        text = raw[f"time_{side}"].str.strip()
        rows[f"{side}_timed"] = text.str.len() > 10
        rows[f"{side}_at"] = pd.to_datetime(text, format="mixed").where(text.str.len() > 10)
    for column in ("target", "affected_region", "launch_place"):
        rows[column] = raw[column].str.strip()
    return rows


def utc_seconds(stamp):
    return int(stamp.to_pydatetime().replace(tzinfo=KYIV).timestamp())


# ---- 1. how precise are report times ----

def report_times(nights):
    section("1. Report times (counted national reports, without daytime reports)")
    print(f"Rows: {len(nights):,}")
    print("  with a time of day at both ends:",
          pct(int((nights.start_timed & nights.end_timed).sum()), len(nights)))
    print("  at the start only:",
          pct(int((nights.start_timed & ~nights.end_timed).sum()), len(nights)))
    print("  at the end only:",
          pct(int((~nights.start_timed & nights.end_timed).sum()), len(nights)))
    print("  dates only:",
          pct(int((~nights.start_timed & ~nights.end_timed).sum()), len(nights)))
    print("Rows with both times, by year of the night:")
    both = nights["start_timed"] & nights["end_timed"]
    year = nights["date"].map(lambda day: day.year).rename("year")
    shares = both.groupby(year).agg(["sum", "size"])
    shares["share"] = shares["sum"] / shares["size"]
    table(shares, 3)

    timed = nights[nights.start_timed & nights.end_timed]
    hours = (timed["end_at"] - timed["start_at"]).dt.total_seconds() / 3600
    print(f"\nWindow length, hours: median {hours.median():.1f}, middle half "
          f"{hours.quantile(.25):.1f} to {hours.quantile(.75):.1f}, "
          f"range {hours.min():.1f} to {hours.max():.1f}")
    print("  at least 10 hours:", pct(int((hours >= 10).sum()), len(hours)))
    print("  under 2 hours:", pct(int((hours < 2).sum()), len(hours)))
    for side in ("start", "end"):
        stamps = nights.loc[nights[f"{side}_timed"], f"{side}_at"]
        round_ = stamps.dt.minute.isin([0, 30])
        print(f"{side} times on the hour or half hour:", pct(int(round_.sum()), len(stamps)))
        common = Counter(stamps.dt.strftime("%H:%M")).most_common(5)
        print("  most common:", ", ".join(f"{clock} ({n})" for clock, n in common))

    # Do the classes of one night carry their own times?
    multi = same = 0
    for _, group in timed.groupby("date"):
        if group["class"].nunique() < 2:
            continue
        multi += 1
        same += len(set(zip(group.start_at, group.end_at, strict=True))) == 1
    print("Nights with two or more classes in timed rows, all with one identical window:",
          pct(same, multi))


# ---- 2. nights and areas ----

def night_windows(nights):
    """{date: (start, end) in epoch seconds}: the span of a night's fully timed rows."""
    timed = nights[nights.start_timed & nights.end_timed]
    return {
        day: (utc_seconds(group.start_at.min()), utc_seconds(group.end_at.max()))
        for day, group in timed.groupby("date")
    }


def area_of_reports(nights):
    section("2a. Which reports say where")
    national = nights["target"] == "Ukraine"
    known = nights["known_launched"].fillna(0)
    print("Rows with target 'Ukraine':", pct(int(national.sum()), len(nights)))
    print("  share of launches in them:",
          pct(int(known[national].sum()), int(known.sum())))
    filled = nights["affected_region"] != ""
    print("Rows with `affected region` filled:", pct(int(filled.sum()), len(nights)))
    print("  share of launches in them:",
          pct(int(known[filled].sum()), int(known.sum())))
    dates = nights.loc[filled, "date"]
    print(f"  it runs {dates.min()} to {dates.max()}, on {dates.nunique()} night dates")


def alert_coverage(nights, windows, order):
    section("2b. Nights inside the alert figures")
    # The pipeline's own nights and massive labels, from the same rows.
    table_rows, _ = build_nights(nights, order)
    all_dates = {row["date"] for row in table_rows}
    massive = {row["date"] for row in table_rows if row["is_massive"]}
    last = LAST_DAY.isoformat()
    inside = {d for d in all_dates if FIRST_DAY.isoformat() <= d <= last}
    print("Nights ending by", last + ":", pct(len(inside), len(all_dates)))
    print("Massive nights among them:", pct(len(massive & inside), len(massive)))
    print(f"Restricted nights (from {RESTRICTION_FROM}) among them:",
          sum(d >= RESTRICTION_FROM.isoformat() for d in inside))
    dated = {d.isoformat() for d in windows}
    print("Nights inside with at least one fully timed row:", pct(len(inside & dated), len(inside)))
    complete = {
        day.isoformat()
        for day, group in nights.groupby("date")
        if (group.start_timed & group.end_timed).all()
    }
    print("Nights inside with every row fully timed:", pct(len(inside & complete), len(inside)))

    ordered = sorted((w, day) for day, w in windows.items() if day <= LAST_DAY)
    overlaps = [
        (b_day, a[1] - b[0])
        for (a, _), (b, b_day) in zip(ordered, ordered[1:], strict=False)
        if b[0] < a[1]
    ]
    print("Night windows that overlap the one before:", pct(len(overlaps), len(ordered)))
    if overlaps:
        print(f"  longest overlap, hours: {max(s for _, s in overlaps) / 3600:.1f}")
    crossing = sum(
        pd.Timestamp(w[0], unit="s", tz="UTC").tz_convert(TIME_ZONE).date()
        != pd.Timestamp(w[1], unit="s", tz="UTC").tz_convert(TIME_ZONE).date()
        for w, _ in ordered
    )
    print("Night windows that cross midnight:", pct(crossing, len(ordered)))
    return inside


def alert_units(gazetteer):
    """{ISO code: [one merged interval list per raion]}, by the pipeline's roll-up."""
    frame = prepare(read_raw(RAW, OFFICIAL), gazetteer)
    by_area = dict(tuple(frame.groupby("iso")))
    result = {}
    for iso, area in sorted(gazetteer.areas.items()):
        if not area.in_alert_totals:
            continue
        units = units_of(by_area[iso], gazetteer.raions.get(iso, ()))
        result[iso] = [
            (
                merge(zip(u["start"].tolist(), u["end"].tolist(), strict=True)),
                {
                    (s, e) for s, e in zip(u["start"], u["end"], strict=True)
                    if e - s == ASSUMED_LENGTH_SECONDS
                },
            )
            for u in units
        ]
    return result


def alerts_against_windows(units, windows, first):
    start = midnight(first)
    end = midnight(LAST_DAY + timedelta(days=1))
    spans = merge(
        (max(w[0], start), min(w[1], end)) for d, w in windows.items() if d <= LAST_DAY
    )
    print(f"From {first} to {LAST_DAY}, night windows cover "
          f"{sum(b - a for a, b in spans) / (end - start):.1%} of all hours")

    inside = total = touching = crossing = 0
    for raions in units.values():
        for union, _ in raions:
            clipped = [(max(a, start), min(b, end)) for a, b in union if b > start and a < end]
            total += sum(b - a for a, b in clipped)
            i = 0
            for a, b in clipped:
                while i < len(spans) and spans[i][1] <= a:
                    i += 1
                j, held = i, 0
                while j < len(spans) and spans[j][0] < b:
                    held += min(b, spans[j][1]) - max(a, spans[j][0])
                    j += 1
                inside += held
                if held:
                    touching += 1
                    crossing += held < b - a
    print(f"Share of raion alert time inside a night window: {inside / total:.1%}")
    print("Raion alerts that touch a window and run past one of its edges:",
          pct(crossing, touching))


def class_mix(nights, inside):
    section("2d. Classes named on each night (reports of any area, inside the alert figures)")
    mixes = Counter()
    by_year = Counter()
    for day, group in nights.groupby("date"):
        if day.isoformat() not in inside:
            continue
        mix = tuple(sorted(set(group["class"])))
        mixes[mix] += 1
        by_year[(day.year, "shahed_drone" in mix)] += 1
    total = sum(mixes.values())
    print(f"Distinct class combinations: {len(mixes)}")
    for mix, n in mixes.most_common(8):
        print(f"  {pct(n, total)}  {' + '.join(mix)}")
    print("Nights naming Shahed-type drones, by year:")
    for year in sorted({y for y, _ in by_year}):
        yes, no = by_year[(year, True)], by_year[(year, False)]
        print(f"  {year}: {pct(yes, yes + no)}")


# ---- 3. alert lengths ----

def alert_lengths(units, gazetteer):
    section("3a. Alert length: one raion's merged alert, by the year it started")
    first = midnight(FIRST_DAY)
    last = midnight(LAST_DAY + timedelta(days=1))
    records = []
    for iso, raions in units.items():
        for union, hour_long in raions:
            for a, b in union:
                if first <= a < last:
                    when = pd.Timestamp(a, unit="s", tz="UTC").tz_convert(TIME_ZONE)
                    records.append((iso, when.year, when.strftime("%Y-%m"),
                                    (b - a) / 60, (a, b) in hour_long))
    frame = pd.DataFrame(records, columns=["iso", "year", "month", "minutes", "assumed"])
    summary = frame.groupby("year")["minutes"].agg(
        n="size", mean="mean", median="median",
        p10=lambda s: s.quantile(.1), p90=lambda s: s.quantile(.9),
    )
    print("All 24 areas, raion by raion (an oblast-wide alert counts once per raion), minutes:")
    table(summary)
    print("\nMedian minutes for the sample areas:")
    sample = frame[frame.iso.isin(SAMPLE)]
    medians = sample.pivot_table(index="year", columns="iso", values="minutes", aggfunc="median")
    table(medians.rename(columns={i: gazetteer.areas[i].name for i in SAMPLE}))
    print("Merged alerts exactly one hour long that may have an assumed end:",
          pct(int(frame.assumed.sum()), len(frame)))
    over_day = frame.minutes > 24 * 60
    print("Merged alerts over 24 hours:", pct(int(over_day.sum()), len(frame)),
          f"holding {frame.minutes[over_day].sum() / frame.minutes.sum():.1%} of alert minutes")

    section("3b. Can mean length be read off the published monthly table (hours / n_alerts)?")
    published = json.loads(
        (ROOT / "data" / "processed" / "alert_hours_monthly.json").read_text(encoding="utf-8")
    )["rows"]
    actual = frame.groupby(["iso", "month"])["minutes"].mean()
    gaps = []
    for row in published:
        key = (row["oblast"], row["month"])
        if row["n_alerts"] and key in actual.index:
            gaps.append(abs(row["hours"] * 60 / row["n_alerts"] - actual[key]) / actual[key])
    gaps = pd.Series(gaps)
    print(f"Area-months compared: {len(gaps):,}. Gap from the true mean: median "
          f"{gaps.median():.1%}, 95th percentile {gaps.quantile(.95):.1%}, "
          f"largest {gaps.max():.0%}")


# ---- 3c. nominal times beside a month ----

def monthly_classes(rows, weapons):
    section("3c. Which classes a month's national reports give a computed launch area for")
    flight = json.loads(FLIGHT_TIMES.read_text(encoding="utf-8"))
    pairs = {(r["class"], r["launch_area"]) for r in flight["rows"]}
    areas = load_launch_areas(REFERENCE_DIR)
    bands = class_bands(REFERENCE_DIR)
    shown = rows[rows["month"].between(rows["month"].min(), LAST_DAY.strftime("%Y-%m"))]

    placed = []
    by_month = {}
    for record in shown.to_dict("records"):
        class_id = record["class"]
        found = set()
        if class_id in bands and names_a_weapon(record["model"], bands[class_id].models):
            found = {
                (class_id, areas[t].place)
                for t in tokens_of(record["launch_place"])
                if (class_id, areas[t].place) in pairs
            }
        placed.append(bool(found))
        by_month.setdefault(record["month"], set()).update(found)
    shown = shown.assign(placed=placed)
    print(f"Months: {len(by_month)} ({min(by_month)} to {max(by_month)})")
    print("Reports with at least one computed launch area, by class:")
    share = shown.groupby("class")["placed"].agg(["sum", "size"])
    share["share"] = share["sum"] / share["size"]
    table(share, 3)

    print("\nMonths in which a class has a computed launch area, "
          "of the months that report the class:")
    for class_id in (c for c in weapons.classes if c in bands):
        reported = set(shown.loc[shown["class"] == class_id, "month"])
        having = {m for m, f in by_month.items() if any(c == class_id for c, _ in f)}
        print(f"  {class_id}: {len(having)} of {len(reported)}")
    mixes = Counter(tuple(sorted({c for c, _ in f})) for f in by_month.values())
    print("Most common sets of classes with a computed area:")
    for mix, n in mixes.most_common(4):
        print(f"  {n} months: {' + '.join(mix) or 'none'}")
    return flight


def nominal_spread(flight, gazetteer):
    section("3d. Does the oblast change which classes can be set beside it?")
    frame = pd.DataFrame(flight["rows"])
    areas = {iso for iso, a in gazetteer.areas.items() if a.in_alert_totals}
    frame = frame[frame.iso_3166_2.isin(areas)]
    reach = frame[frame.range_status != "beyond"]
    for class_id, group in reach.groupby("class"):
        print(f"  {class_id}: some listed launch area is in range of "
              f"{group.iso_3166_2.nunique()} of {len(areas)} areas")
    print("\nNominal minutes pooled over a class's launch areas, for the sample areas:")
    for iso in SAMPLE:
        print(f"  {gazetteer.areas[iso].name}:")
        for class_id, group in reach[reach.iso_3166_2 == iso].groupby("class"):
            print(f"    {class_id}: {group.minutes_low.min():.1f} to "
                  f"{group.minutes_high.max():.1f} ({len(group)} launch areas)")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    for path in (RAW / KAGGLE_DAILY, RAW / OFFICIAL, FLIGHT_TIMES):
        if not path.exists():
            sys.exit(f"Missing {path}. See data/README.md.")
    weapons = load_weapon_classes(REFERENCE_DIR)
    gazetteer = load_gazetteer(REFERENCE_DIR)
    rows = load_strikes(weapons)
    nights = rows[~rows["daytime"]].copy()
    windows = night_windows(nights)

    report_times(nights)
    area_of_reports(nights)
    order = {class_id: n for n, class_id in enumerate(weapons.classes)}
    inside = alert_coverage(nights, windows, order)
    units = alert_units(gazetteer)
    section("2c. Alert time inside and across night windows")
    # Before 2025 most rows have no start time, so the later span is shown on its own.
    for first in (min(windows), date(2025, 1, 1)):
        alerts_against_windows(units, windows, first)
    class_mix(nights, inside)
    alert_lengths(units, gazetteer)
    flight = monthly_classes(rows, weapons)
    nominal_spread(flight, gazetteer)


if __name__ == "__main__":
    main()
