"""Moonlight and weather per night (#131), on made-up weather."""

import json
from datetime import UTC, date, datetime, timedelta
from urllib.parse import parse_qs, urlparse

import pytest

from pipeline.conditions import (
    KYIV,
    VARIABLES,
    build_conditions,
    fetch_weather,
    load_weather_points,
    moon_illumination,
    window_hours,
)
from pipeline.errors import PipelineError
from pipeline.sources import REFERENCE_DIR

POINT = {"id": "here", "name": "Here", "role": "capital", "lat": 50.0, "lon": 30.0}


def fake_weather(url, destination, change=lambda hourly: None):
    """An Open-Meteo response for the dates in the URL: the same values every hour."""
    query = parse_qs(urlparse(url).query)
    start = datetime.fromisoformat(query["start_date"][0]).replace(tzinfo=UTC)
    end = datetime.fromisoformat(query["end_date"][0]).replace(tzinfo=UTC) + timedelta(days=1)
    stamps = list(range(int(start.timestamp()), int(end.timestamp()), 3600))
    hourly = {"time": stamps}
    for name, value in zip(VARIABLES, (4.0, 50, -5.0, 95), strict=True):
        hourly[name] = [value] * len(stamps)
    change(hourly)
    destination.write_text(json.dumps({
        "generationtime_ms": datetime.now(UTC).timestamp(),
        "hourly_units": {"time": "unixtime", **VARIABLES},
        "hourly": hourly,
    }), encoding="utf-8")


def fetch(folder, downloader=fake_weather):
    return fetch_weather(folder, [POINT], "2030-03-01", "2030-03-04", downloader)


@pytest.mark.parametrize(
    "moment, fraction",
    [
        # Published times of the Moon's phases, UTC.
        (datetime(2024, 1, 11, 11, 57, tzinfo=UTC), 0.0),
        (datetime(2024, 1, 18, 3, 53, tzinfo=UTC), 0.5),
        (datetime(2024, 1, 25, 17, 54, tzinfo=UTC), 1.0),
        (datetime(2026, 3, 3, 11, 38, tzinfo=UTC), 1.0),
    ],
)
def test_moon_illumination_matches_published_phases(moment, fraction):
    assert moon_illumination(moment) == pytest.approx(fraction, abs=0.01)


def test_window_runs_from_the_evening_before_to_the_morning():
    hours = window_hours(date(2030, 1, 10))
    local = [datetime.fromtimestamp(stamp, KYIV) for stamp in (hours[0], hours[-1])]
    assert [t.strftime("%d %H") for t in local] == ["09 18", "10 08"]
    assert len(hours) == 15
    # The clocks go forward on the last Sunday of March and back in October.
    assert len(window_hours(date(2030, 3, 31))) == 14
    assert len(window_hours(date(2030, 10, 27))) == 16


def test_series_have_one_value_per_date(tmp_path):
    table = build_conditions([POINT], fetch(tmp_path), "2030-03-02", "2030-03-04")
    series = table["series"]
    assert len(series["moon_illuminated"]) == 3
    assert series["wind_100m_ms"] == {"here": [4.0, 4.0, 4.0]}
    assert series["cloud_cover_pct"] == {"here": [50, 50, 50]}
    assert series["icing_hours"] == {"here": [15, 15, 15]}


@pytest.mark.parametrize("name, value", [("temperature_2m", 0.1), ("relative_humidity_2m", 89)])
def test_an_hour_outside_the_icing_rule_is_not_counted(tmp_path, name, value):
    def change(hourly):
        hourly[name] = [value] * len(hourly["time"])

    paths = fetch(tmp_path, lambda url, out: fake_weather(url, out, change))
    table = build_conditions([POINT], paths, "2030-03-02", "2030-03-02")
    assert table["series"]["icing_hours"]["here"] == [0]


def test_a_missing_hour_fails_rather_than_averaging_the_rest(tmp_path):
    def change(hourly):
        hourly["cloud_cover"][30] = None

    paths = fetch(tmp_path, lambda url, out: fake_weather(url, out, change))
    with pytest.raises(PipelineError, match="no complete values"):
        build_conditions([POINT], paths, "2030-03-02", "2030-03-04")


def test_a_downloaded_file_is_reused_and_has_no_timing_figure(tmp_path):
    path = fetch(tmp_path)["here"]
    before = path.read_bytes()
    assert b"generationtime_ms" not in before

    def no_network(url, destination):
        raise AssertionError(f"unexpected download of {url}")

    fetch(tmp_path, no_network)
    assert path.read_bytes() == before


def test_wrong_units_fail_and_leave_no_file(tmp_path):
    def wrong(url, destination):
        fake_weather(url, destination)
        response = json.loads(destination.read_text(encoding="utf-8"))
        response["hourly_units"]["wind_speed_100m"] = "km/h"
        destination.write_text(json.dumps(response), encoding="utf-8")

    with pytest.raises(PipelineError, match="wind_speed_100m is in 'km/h'"):
        fetch(tmp_path, wrong)
    assert list(tmp_path.iterdir()) == []


def test_the_real_points_are_a_capital_and_two_launch_areas():
    points = load_weather_points(REFERENCE_DIR)
    assert [p["role"] for p in points] == ["capital", "launch_area", "launch_area"]
    assert all(p["location_source"].startswith("https://www.wikidata.org/") for p in points)
