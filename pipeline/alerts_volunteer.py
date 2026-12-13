"""The volunteer alert table, `alert_volunteer_monthly`, for September to November 2026 (#130).

The official file has a few days of September, nothing for October and doubtful rows in
November, so these months come from the volunteer (eTryvoga) file at a later commit. It
is a different measure, kept in its own table and never joined to the official one:

1. An area's figure is the time **any part of it** was under alert: the union of its
   rows. The file has no raions, so there is nothing to average over.
2. Yellow and red alerts both count.
3. Luhansk, Crimea and Sevastopol are left out, as in the official tables, and so are
   Donetsk and Dnipropetrovsk, whose rows in these months aren't usable.
4. Split at midnight, Kyiv time, to assign months.

The evidence is in docs/data-audit.md#alerts-after-july-2026.
"""

from datetime import date, timedelta

from pipeline.alerts import (
    TIME_ZONE,
    _epoch_seconds,
    merge,
    midnight,
    seconds_by_day,
)
from pipeline.errors import PipelineError
from pipeline.sources import RECENT_DIR

VOLUNTEER = "volunteer_data_en.csv"
RECENT_VOLUNTEER = f"{RECENT_DIR}/{VOLUNTEER}"

# Both ends included (owner, #130).
FIRST_DAY = date(2026, 9, 1)
LAST_DAY = date(2026, 11, 30)

# Areas the file can't give a figure for in this window. Both were checked by hand.
UNUSABLE = {
    "UA-12": "The volunteer file has one alert here running from Sept 11 to Dec 4, 2026, "
             "which looks like a missed all-clear.",
    "UA-14": "The volunteer file has no alerts here after Sept 8, 2026.",
}

# Longer than any other row in the window (under 4 days), so a longer one needs a look.
LONGEST_SECONDS = 7 * 24 * 3600


def build_volunteer_table(volunteer, gazetteer, source, first_day=FIRST_DAY, last_day=LAST_DAY,
                          unusable=UNUSABLE):
    """Return alert_volunteer_monthly as a JSON-ready dict.

    `volunteer` is the renamed raw frame. Excluded areas are listed and have no rows.
    """
    if first_day.day != 1 or (last_day + timedelta(days=1)).day != 1:
        raise ValueError("The window must be whole months.")
    frame = volunteer.drop_duplicates().copy()
    unknown = sorted(set(frame["oblast"]) - set(gazetteer.aliases))
    if unknown:
        raise PipelineError(f"{RECENT_VOLUNTEER}: no alias in oblast_aliases.csv for {unknown}.")
    frame["iso"] = frame["oblast"].map(gazetteer.aliases)
    values = sorted(set(frame["naive"]) - {"True", "False"})
    if values:
        raise PipelineError(f"{RECENT_VOLUNTEER}: unknown naive value(s) {values}.")
    frame["start"] = _epoch_seconds(frame["started_at"], "started_at")
    frame["end"] = _epoch_seconds(frame["finished_at"], "finished_at")
    if (frame["end"] < frame["start"]).any():
        raise PipelineError(f"{RECENT_VOLUNTEER}: an alert ends before it starts.")

    opens, closes = midnight(first_day), midnight(last_day + timedelta(days=1))
    if frame.empty or frame["start"].min() >= opens or frame["start"].max() < closes:
        raise PipelineError(
            f"{RECENT_VOLUNTEER} doesn't run from before {first_day} to after {last_day}."
        )

    excluded = {
        iso: area.exclusion_reason
        for iso, area in gazetteer.areas.items() if not area.in_alert_totals
    }
    excluded.update({iso: why for iso, why in unusable.items() if iso in gazetteer.areas})
    areas = [iso for iso in sorted(gazetteer.areas) if iso not in excluded]

    days = (last_day - first_day).days + 1
    dates = [first_day + timedelta(days=n) for n in range(days)]
    edges = [midnight(day) for day in dates] + [closes]
    months = sorted({day.isoformat()[:7] for day in dates})

    rows = []
    for iso in areas:
        own = frame[(frame["iso"] == iso) & (frame["end"] > opens) & (frame["start"] < closes)]
        long = own[own["end"] - own["start"] > LONGEST_SECONDS]
        if not long.empty:
            row = long.iloc[0]
            raise PipelineError(
                f"{RECENT_VOLUNTEER}: {row['oblast']} has an alert from {row['started_at']} to "
                f"{row['finished_at']}. Check it, and leave the area out if it's a missed end."
            )
        seconds = dict.fromkeys(months, 0)
        for index, value in seconds_by_day(
            merge(zip(own["start"].tolist(), own["end"].tolist(), strict=True)), edges
        ):
            seconds[dates[index].isoformat()[:7]] += value
        assumed = set()
        naive = own[own["naive"] == "True"]
        for index, _ in seconds_by_day(
            list(zip(naive["start"].tolist(), naive["end"].tolist(), strict=True)), edges
        ):
            assumed.add(dates[index].isoformat()[:7])
        silent = [month for month in months if not seconds[month]]
        if silent:
            raise PipelineError(
                f"{RECENT_VOLUNTEER}: no alerts for {gazetteer.areas[iso].name} in {silent}. "
                "That is more likely a gap than a quiet month."
            )
        rows.extend(
            {
                "oblast": iso,
                "month": month,
                "hours": round(seconds[month] / 3600, 2),
                "source": "volunteer",
                "alert_end_assumed": month in assumed,
                "alert_regions_excluded": True,
                "alert_volunteer_any_part": True,
            }
            for month in months
        )

    return {
        "table": "alert_volunteer_monthly",
        "source": {**source, "file": VOLUNTEER},
        "time_zone": TIME_ZONE,
        "first_day": first_day.isoformat(),
        "last_day": last_day.isoformat(),
        "areas": areas,
        "excluded_areas": [
            {"oblast": iso, "name": gazetteer.areas[iso].name, "reason": excluded[iso]}
            for iso in sorted(excluded)
        ],
        "rows": rows,
    }
