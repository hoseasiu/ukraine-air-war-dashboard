"""Checks the launch-area table (#93). Needs no raw data.

tests/test_real_data.py and pipeline/audit/launch_areas.py check it against
the raw file.
"""

import csv

import pandas as pd
import pytest

from pipeline.errors import PipelineError
from pipeline.launch_areas import (
    COLUMNS,
    check_launch_places,
    load_launch_areas,
    tokens_of,
)
from pipeline.sources import REFERENCE_DIR


def read():
    with (REFERENCE_DIR / "launch_areas.csv").open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


@pytest.fixture(scope="module")
def rows():
    return read()


def test_columns_and_one_row_per_token(rows):
    assert tuple(rows[0]) == COLUMNS
    tokens = [r["token"] for r in rows]
    assert len(tokens) == len(set(tokens)) == 71
    assert tokens == sorted(tokens, key=str.casefold)


def test_the_committed_table_loads():
    assert len(load_launch_areas(REFERENCE_DIR)) == 71


def test_every_location_has_a_source(rows):
    for r in rows:
        placed = r["precision"] != "unplaced"
        assert bool(r["location_source"]) == placed, r["token"]
        if r["precision"] == "point":
            assert r["location_source"].startswith("https://www.wikidata.org/wiki/Q"), r["token"]
            # Rounded to 0.01 degrees: about a kilometer, no finer than the place itself.
            assert all(len(r[c].split(".")[1]) == 2 for c in ("lat", "lon")), r["token"]
        if r["precision"] == "region":
            assert r["location_source"].startswith("https://www.iso.org/obp/"), r["token"]


def test_seas_coasts_and_directions_are_unplaced(rows):
    # Owner, #93: leave both seas and directions unplaced.
    for r in rows:
        if r["kind"] in {"sea", "sea_coast", "direction", "two_areas", "ambiguous"}:
            assert r["precision"] == "unplaced", r["token"]
        if r["precision"] == "unplaced":
            assert r["origin_use"] == "none" and r["note"], r["token"]
    seas = {r["token"] for r in rows if r["kind"] == "sea"}
    assert {"Black Sea", "Caspian Sea", "Sea of Azov"} <= seas


def test_aircraft_bases_have_unknown_origins(rows):
    # Owner, #93: an aircraft base's origin is unknown by default.
    for r in rows:
        if r["kind"] == "air_base" and r["token"] != "Belbek, Crimea":
            assert r["origin_use"] == "unknown", r["token"]
        if r["origin_use"] == "unknown":
            assert "owner, #93" in r["note"], r["token"]
    unknown = {r["token"] for r in rows if r["origin_use"] == "unknown"}
    assert {"Engels-2", "Olenya", "Olenegorsk"} <= unknown


def test_tokens_split_on_and_and_strip():
    assert tokens_of(" Kursk oblast and  Black Sea ") == ["Kursk oblast", "Black Sea"]
    assert tokens_of("") == []


def write(folder, rows):
    with (folder / "launch_areas.csv").open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=COLUMNS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


GOOD = {
    "token": "Testova", "place": "Testova", "kind": "settlement", "country": "UA",
    "lat": "48.00", "lon": "35.00", "precision": "point", "origin_use": "reported",
    "location_source": "https://www.wikidata.org/wiki/Q1",
}


@pytest.mark.parametrize("change, message", [
    ({"kind": "lake"}, "kind 'lake'"),
    ({"location_source": ""}, "needs a location_source"),
    ({"lat": "10.00"}, "outside the region"),
    ({"kind": "sea"}, "a sea can't have precision point"),
    ({"precision": "unplaced", "origin_use": "none", "note": "x"}, "unplaced .* has a location"),
    ({"origin_use": "unknown"}, "say why"),
    ({"precision": "region", "kind": "region", "lat": "", "lon": "", "area_iso": "UA-5"},
     "bad area_iso"),
    ({"token": "Testova "}, "spaces at an end"),
])
def test_bad_rows_fail(tmp_path, change, message):
    write(tmp_path, [{**GOOD, **change}])
    with pytest.raises(PipelineError, match=message):
        load_launch_areas(tmp_path)


def test_repeated_token_fails(tmp_path):
    write(tmp_path, [GOOD, GOOD])
    with pytest.raises(PipelineError, match="listed twice"):
        load_launch_areas(tmp_path)


def test_new_token_fails(tmp_path):
    write(tmp_path, [GOOD])
    areas = load_launch_areas(tmp_path)
    check_launch_places(pd.DataFrame({"launch_place": ["Testova", ""]}), areas)
    daily = pd.DataFrame({"launch_place": ["Testova and Elsewhere"]})
    with pytest.raises(PipelineError, match=r"\['Elsewhere'\]"):
        check_launch_places(daily, areas)
