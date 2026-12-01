"""The launch-area flight-time table (#94). Needs no raw data.

The arithmetic is tested on made-up shapes. tests/test_real_data.py checks that
a build reproduces the committed table.
"""

import csv
import json
import math

import pandas as pd
import pytest

from pipeline.flight_times import (
    EARTH_RADIUS_KM,
    NO_SPEED_REPORTED,
    UNKNOWN_ORIGIN,
    UNPLACED,
    Band,
    End,
    Shape,
    build_flight_times,
    class_bands,
    distance_range,
    minutes_range,
    names_a_weapon,
    range_status,
    rounded_range,
)
from pipeline.gazetteer import Area, Gazetteer
from pipeline.launch_areas import LaunchArea
from pipeline.sources import PROCESSED_DIR, REFERENCE_DIR
from pipeline.weapon_classes import WeaponClass, WeaponClasses

KM_PER_DEGREE = EARTH_RADIUS_KM * math.pi / 180


def square(west, south, size=1.0):
    ring = [
        [west, south], [west, south + size], [west + size, south + size],
        [west + size, south], [west, south],
    ]
    return {"type": "Polygon", "coordinates": [ring]}


def table(name):
    with (REFERENCE_DIR / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def committed():
    return json.loads((PROCESSED_DIR / "launch_flight_times.json").read_text(encoding="utf-8"))


def test_point_to_outline_runs_from_nearest_edge_to_farthest_corner():
    # One degree of latitude due south of the square's southern edge. The far
    # corners are two degrees north and half a degree of longitude aside.
    nearest, farthest = distance_range(Shape.point(48.0, 30.5), Shape.outline([square(30, 49)]))
    assert nearest == pytest.approx(KM_PER_DEGREE, abs=0.5)
    assert 2 * KM_PER_DEGREE < farthest < 2.1 * KM_PER_DEGREE


def test_nearest_is_found_between_an_outlines_corners():
    # The nearest point is the middle of a long edge, far from either corner.
    long_edge = Shape.outline([square(30, 49, size=4)])
    nearest, _ = distance_range(Shape.point(48.5, 32.0), long_edge)
    assert nearest == pytest.approx(0.5 * KM_PER_DEGREE, abs=1.5)


@pytest.mark.parametrize("origin", [
    Shape.point(49.5, 30.5),  # inside
    Shape.outline([square(30.5, 49.5)]),  # overlapping
    Shape.outline([square(29, 48, size=3)]),  # holding the target
    Shape.outline([square(30.2, 49.2, size=0.2)]),  # held by it
    Shape.outline([square(31, 49)]),  # sharing an edge
])
def test_touching_or_overlapping_areas_start_at_zero(origin):
    nearest, farthest = distance_range(origin, Shape.outline([square(30, 49)]))
    assert nearest == pytest.approx(0, abs=0.01)
    assert farthest > 0


def test_a_hole_is_outside():
    ring = square(30, 49, size=4)["coordinates"][0]
    hole = square(31, 50, size=2)["coordinates"][0]
    shape = Shape.outline([{"type": "Polygon", "coordinates": [ring, hole]}])
    nearest, _ = distance_range(Shape.point(51.0, 32.0), shape)
    assert nearest > 50


def test_distances_round_outward_to_10_km():
    assert rounded_range(101.0, 289.0) == (100, 290)
    assert rounded_range(100.0, 290.0) == (100, 290)
    # Anything closer than 10 km counts as touching.
    assert rounded_range(9.99, 50.1) == (0, 60)


def test_time_is_distance_over_the_speed_range():
    band = Band(
        End(600, "slow", "a"), End(900, "fast", "b"), End(1000, "far", "c"), frozenset()
    )
    # 100 km at 900 km/h is 6.67 min (rounded down); 300 km at 600 km/h is 30 min.
    assert minutes_range(100, 300, band) == (6.6, 30.0)
    assert minutes_range(0, 5, band) == (0.0, 0.5)


def test_range_status():
    assert range_status(100, 500, 500) == "within"
    assert range_status(500, 700, 500) == "partly_beyond"
    assert range_status(510, 700, 500) == "beyond"


def test_a_report_counts_if_any_weapon_it_names_has_a_speed():
    known = {"Iskander-M", "X-101/X-555", "Kalibr"}
    for model in ("Iskander-M", "Iskander-M/KN-23", "X-101/X-555", "X-59MK2 and Kalibr"):
        assert names_a_weapon(model, known), model
    for model in ("KN-23", "C-300/C-400", "Ballistic Missile", "Kalibr-like"):
        assert not names_a_weapon(model, known), model


def write_rows(path, header, rows):
    with path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(header)
        writer.writerows(rows)


def make_reference(folder):
    members = [
        ("drone", "shahed_drone", "Drone"), ("sam", "antiship_other", "SAM"),
        ("s_300", "antiship_other", "C-300"), ("quiet", "ballistic", "Quiet"),
    ]
    figures = [
        ("drone", "speed", 100, 200, "km/h"), ("drone", "range", 100, 150, "km"),
        ("sam", "speed", 1, 2, "Mach"), ("sam", "range", 500, 500, "km"),
        ("s_300", "speed", 2000, 2000, "m/s"),
        ("quiet", "range", 500, 500, "km"),  # no speed
    ]
    write_rows(folder / "weapon_members.csv", ["member", "class", "model_strings"], members)
    write_rows(
        folder / "weapon_figures.csv",
        ["member", "measure", "low", "high", "unit", "source"],
        [[*row, "src"] for row in figures],
    )
    for name, features in (
        ("ukraine_admin1.geojson", [("UA-05", square(30, 49))]),
        # About 360 km east of the target, so it's past the drone's 150 km range.
        ("launch_regions.geojson", [("RU-FAR", square(36, 49))]),
    ):
        data = {
            "attribution": "made up", "license": "made up",
            "features": [
                {"properties": {"iso_3166_2": iso}, "geometry": g} for iso, g in features
            ],
        }
        (folder / name).write_text(json.dumps(data), encoding="utf-8")


def area(token, precision="region", origin="reported", codes=("RU-FAR",)):
    return LaunchArea(
        token=token, place=token, kind="region", country="RU", area_iso=codes, point=None,
        precision=precision, origin_use=origin, location_source="https://example.invalid",
    )


@pytest.fixture
def built(tmp_path):
    make_reference(tmp_path)
    ids = ("shahed_drone", "antiship_other", "ballistic", "mixed", "other_uav")
    models = {
        "Drone": "shahed_drone", "SAM": "antiship_other", "C-300": "antiship_other",
        "Quiet": "ballistic", "SAM and Drone": "mixed", "Scout": "other_uav",
    }
    classes = WeaponClasses({c: WeaponClass(c, c != "other_uav", True) for c in ids}, models)
    areas = {
        "Far": area("Far"),
        "Base": area("Base", "point", "unknown", ()),
        "Sea": area("Sea", "unplaced", "none", ()),
        "SAM site": area("SAM site"),
    }
    daily = pd.DataFrame({
        "model": ["Drone", "Drone", "SAM", "C-300", "Quiet", "SAM and Drone", "Scout"],
        "launch_place": ["Far and Sea", "Base", "Far", "SAM site", "Far", "Far", "SAM site"],
    })
    gazetteer = Gazetteer({"UA-05": Area("UA-05", "Testova", "oblast", True, "")}, {}, {})
    return build_flight_times(
        daily, classes, areas, gazetteer, tmp_path, {}, "2030-01-01", "2030-02-01"
    )


def test_a_pair_beyond_the_published_range_is_kept_and_marked(built):
    row = next(r for r in built["rows"] if r["class"] == "shahed_drone")
    assert row["range_status"] == "beyond"
    assert row["km_low"] > 150
    assert (row["minutes_low"], row["minutes_high"]) == (None, None)


def test_a_class_with_no_speed_is_left_out_and_named(built):
    assert {r["class"] for r in built["rows"]} == {"shahed_drone", "antiship_other"}
    assert [c["class"] for c in built["classes_left_out"]] == ["ballistic", "mixed"]


def test_only_reported_pairs_and_why_others_are_left_out(built):
    assert {(r["class"], r["launch_area"]) for r in built["rows"]} == {
        ("shahed_drone", "Far"), ("antiship_other", "Far"),
    }
    reasons = {(n["class"], n["launch_area"]): n["reason"] for n in built["not_computed"]}
    assert reasons == {
        ("shahed_drone", "Base"): UNKNOWN_ORIGIN,
        ("shahed_drone", "Sea"): UNPLACED,
        # An S-300 speed is published for air defense, so the band doesn't use it.
        ("antiship_other", "SAM site"): NO_SPEED_REPORTED,
    }


def test_the_air_defense_speed_stays_out_of_the_band(built):
    band = next(c for c in built["classes"] if c["class"] == "antiship_other")
    assert band["fastest"] == {"kmh": 2450, "member": "sam", "source": "src"}


# The committed table.


def test_every_speed_and_range_traces_to_a_cited_figure():
    figures = {(r["member"], r["measure"], r["source"]) for r in table("weapon_figures.csv")}
    sources = {r["source"] for r in table("weapon_sources.csv")}
    for entry in committed()["classes"]:
        for end, measure in (("slowest", "speed"), ("fastest", "speed"), ("longest", "range")):
            assert (entry[end]["member"], measure, entry[end]["source"]) in figures
            assert entry[end]["source"] in sources


def test_every_launch_area_traces_to_the_launch_area_table():
    data = committed()
    listed = {
        (r["place"], r["location_source"])
        for r in table("launch_areas.csv") if r["origin_use"] == "reported"
    }
    used = {(a["launch_area"], a["location_source"]) for a in data["launch_areas"]}
    assert used <= listed
    assert {r["launch_area"] for r in data["rows"]} == {place for place, _ in used}


def test_committed_rows_follow_the_arithmetic():
    data = committed()
    bands = class_bands(REFERENCE_DIR)
    oblasts = {r["iso_3166_2"] for r in table("oblasts.csv")}
    pairs = {}
    keys = set()
    for row in data["rows"]:
        band = bands[row["class"]]
        keys.add((row["class"], row["launch_area"], row["iso_3166_2"]))
        pairs.setdefault((row["class"], row["launch_area"]), set()).add(row["iso_3166_2"])
        assert 0 <= row["km_low"] < row["km_high"]
        assert row["km_low"] % 10 == 0 and row["km_high"] % 10 == 0
        status = range_status(row["km_low"], row["km_high"], band.longest.value)
        assert row["range_status"] == status
        expected = (
            (None, None) if status == "beyond"
            else minutes_range(row["km_low"], row["km_high"], band)
        )
        assert (row["minutes_low"], row["minutes_high"]) == expected
    assert len(keys) == len(data["rows"])
    assert all(targets == oblasts for targets in pairs.values())
    assert [c["class"] for c in data["classes_left_out"]] == ["mixed"]


def test_aircraft_bases_and_seas_have_no_rows():
    used = {r["launch_area"] for r in committed()["rows"]}
    assert not used & {"Black Sea", "Caspian Sea", "Engels-2 air base", "Olenya air base"}
