"""The launch-area table in data/reference/ (rules: data/reference/launch_areas.md, #93).

It says what and where each reported `launch_place` token is. It doesn't
divide launch counts among places, and nothing here makes a distance.
"""

import re
from dataclasses import dataclass

from pipeline.errors import PipelineError
from pipeline.reference_files import read_rows

FILE = "launch_areas.csv"
COLUMNS = (
    "token", "place", "kind", "country", "area_iso", "lat", "lon", "precision",
    "origin_use", "location_source", "note",
)
KINDS = {
    "settlement", "air_base", "cape", "test_range", "region", "country",
    "sea", "sea_coast", "direction", "two_areas", "ambiguous",
}
PLACED_KINDS = {
    "point": {"settlement", "air_base", "cape", "test_range"},
    "region": {"region", "country"},
}
PRECISIONS = {"point", "region", "unplaced"}
ORIGIN_USES = {"reported", "unknown", "none"}
COUNTRIES = {"UA", "RU", "BY", ""}
ISO_AREA = re.compile(r"^(UA-\d\d|RU-[A-Z]{2,3}|BY)$")


@dataclass(frozen=True)
class LaunchArea:
    token: str
    place: str
    kind: str
    country: str
    area_iso: tuple  # ISO 3166 codes; empty unless precision is region
    point: tuple | None  # (lat, lon) in degrees; only when precision is point
    precision: str
    origin_use: str
    location_source: str


def tokens_of(text):
    """The tokens in one raw `launch_place` cell: split on " and ", each stripped.

    The split is a heuristic (data audit, A3). Blank cells have no tokens.
    """
    return [t.strip() for t in str(text).split(" and ") if t.strip()]


def _point(row):
    try:
        lat, lon = float(row["lat"]), float(row["lon"])
    except ValueError as error:
        raise PipelineError(f"{FILE}: bad lat or lon for {row['token']!r}.") from error
    # The places are in Ukraine and western Russia, Murmansk oblast included.
    if not (40 <= lat <= 70 and 25 <= lon <= 50):
        raise PipelineError(f"{FILE}: {row['token']!r} is placed outside the region.")
    return lat, lon


def _check(row):
    token = row["token"]
    for column, allowed in (
        ("kind", KINDS), ("precision", PRECISIONS),
        ("origin_use", ORIGIN_USES), ("country", COUNTRIES),
    ):
        if row[column] not in allowed:
            raise PipelineError(
                f"{FILE}: {column} {row[column]!r} for {token!r} isn't one of {sorted(allowed)}."
            )
    precision = row["precision"]
    if precision == "unplaced":
        if row["lat"] or row["lon"] or row["area_iso"] or row["location_source"]:
            raise PipelineError(f"{FILE}: unplaced {token!r} has a location.")
        if row["origin_use"] != "none" or not row["note"]:
            raise PipelineError(f"{FILE}: unplaced {token!r} needs origin_use none and a reason.")
        return None, ()
    if row["kind"] not in PLACED_KINDS[precision]:
        raise PipelineError(
            f"{FILE}: a {row['kind']} can't have precision {precision} ({token!r})."
        )
    if not row["location_source"].startswith("https://"):
        raise PipelineError(f"{FILE}: {token!r} needs a location_source link.")
    if row["origin_use"] == "none":
        raise PipelineError(f"{FILE}: placed {token!r} needs origin_use reported or unknown.")
    if row["origin_use"] == "unknown" and not row["note"]:
        raise PipelineError(f"{FILE}: say why {token!r} may not be a launch origin.")
    if precision == "point":
        if row["area_iso"]:
            raise PipelineError(f"{FILE}: point {token!r} shouldn't have an area_iso.")
        return _point(row), ()
    if row["lat"] or row["lon"]:
        raise PipelineError(f"{FILE}: region {token!r} shouldn't have a point.")
    codes = tuple(row["area_iso"].split(";"))
    if not all(ISO_AREA.match(c) for c in codes):
        raise PipelineError(f"{FILE}: bad area_iso {row['area_iso']!r} for {token!r}.")
    return None, codes


def load_launch_areas(reference_dir):
    """{raw token: LaunchArea}. Fails on a bad or repeated row."""
    rows = read_rows(reference_dir / FILE)
    if rows and tuple(rows[0]) != COLUMNS:
        raise PipelineError(f"{FILE}: columns should be {', '.join(COLUMNS)}.")
    areas = {}
    for row in rows:
        token = row["token"]
        if token in areas:
            raise PipelineError(f"{FILE}: {token!r} is listed twice.")
        if not token or token != token.strip():
            raise PipelineError(f"{FILE}: token {token!r} is blank or has spaces at an end.")
        point, codes = _check(row)
        areas[token] = LaunchArea(
            token=token, place=row["place"], kind=row["kind"], country=row["country"],
            area_iso=codes, point=point, precision=row["precision"],
            origin_use=row["origin_use"], location_source=row["location_source"],
        )
    return areas


def check_launch_places(daily, areas):
    """Fail on a raw `launch_place` token that has no row in launch_areas.csv."""
    found = {t for cell in daily["launch_place"] for t in tokens_of(cell)}
    unmapped = sorted(found - set(areas))
    if unmapped:
        raise PipelineError(
            f"{FILE}: no row for launch_place token(s) {unmapped}. Add each one by hand "
            "(data/reference/launch_areas.md), then run pipeline/audit/launch_areas.py."
        )
