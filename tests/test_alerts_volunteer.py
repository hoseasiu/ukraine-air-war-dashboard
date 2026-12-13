"""Tests for the volunteer alert table (#130).

The first group uses made-up alerts. The last checks the committed file.
"""

import json
from datetime import date

import pandas as pd
import pytest

from pipeline.alerts_volunteer import FIRST_DAY, LAST_DAY, build_volunteer_table
from pipeline.errors import PipelineError
from pipeline.gazetteer import Area, Gazetteer, load_gazetteer
from pipeline.sources import PROCESSED_DIR, REFERENCE_DIR

OBLAST, BROKEN, OUT = "UA-05", "UA-12", "UA-09"

GAZETTEER = Gazetteer(
    areas={
        OBLAST: Area(OBLAST, "Testova oblast", "oblast", True, ""),
        BROKEN: Area(BROKEN, "Broken oblast", "oblast", True, ""),
        OUT: Area(OUT, "Excluded oblast", "oblast", False, "Not listed."),
    },
    aliases={"Testova": OBLAST, "Broken": BROKEN, "Excluded": OUT},
    raions={},
)
MARCH = (date(2024, 3, 1), date(2024, 3, 31))


def row(start, end, oblast="Testova", naive="False"):
    return {
        "oblast": oblast, "naive": naive, "alert_level": "yellow",
        "started_at": f"{start}+00:00", "finished_at": f"{end}+00:00",
    }


def build(rows):
    ends = [row(f"2024-0{m}-15 10:00:00", f"2024-0{m}-15 11:00:00") for m in (2, 4)]
    frame = pd.DataFrame([*rows, *ends])
    return build_volunteer_table(frame, GAZETTEER, {}, *MARCH, unusable={BROKEN: "Stuck."})


def test_hours_are_the_union_of_the_areas_rows_split_in_kyiv_time():
    table = build([
        row("2024-03-05 10:00:00", "2024-03-05 12:00:00"),
        row("2024-03-05 11:00:00", "2024-03-05 13:00:00"),
        # 23:00 to 01:00 Kyiv time on the last night: one hour falls in April.
        row("2024-03-31 20:00:00", "2024-03-31 22:00:00"),
    ])
    assert table["rows"] == [{
        "oblast": OBLAST, "month": "2024-03", "hours": 4.0, "source": "volunteer",
        "alert_end_assumed": False, "alert_regions_excluded": True,
        "alert_volunteer_any_part": True,
    }]


def test_left_out_areas_are_listed_and_have_no_rows():
    table = build([row("2024-03-05 10:00:00", "2024-03-05 11:00:00")])
    assert table["areas"] == [OBLAST]
    assert [(a["oblast"], a["reason"]) for a in table["excluded_areas"]] == [
        (OUT, "Not listed."), (BROKEN, "Stuck."),
    ]


def test_a_naive_row_marks_its_month():
    table = build([row("2024-03-05 10:00:00", "2024-03-05 10:30:00", naive="True")])
    assert table["rows"][0]["alert_end_assumed"] is True


def test_a_very_long_alert_stops_the_build():
    with pytest.raises(PipelineError, match="missed end"):
        build([row("2024-03-01 10:00:00", "2024-03-20 10:00:00")])


def test_a_month_with_no_alerts_stops_the_build():
    with pytest.raises(PipelineError, match="more likely a gap"):
        build([])


def test_the_committed_table_is_complete():
    table = json.loads(
        (PROCESSED_DIR / "alert_volunteer_monthly.json").read_text(encoding="utf-8")
    )
    assert (table["first_day"], table["last_day"]) == (FIRST_DAY.isoformat(), LAST_DAY.isoformat())
    gazetteer = load_gazetteer(REFERENCE_DIR)
    excluded = {a["oblast"] for a in table["excluded_areas"]}
    assert sorted(excluded | set(table["areas"])) == sorted(gazetteer.areas)
    assert {"UA-12", "UA-14"} <= excluded
    months = ["2026-09", "2026-10", "2026-11"]
    assert [(r["oblast"], r["month"]) for r in table["rows"]] == [
        (iso, m) for iso in table["areas"] for m in months
    ]
    for r in table["rows"]:
        assert 0 < r["hours"] <= 31 * 24 + 1
        assert r["source"] == "volunteer" and r["alert_volunteer_any_part"] is True
