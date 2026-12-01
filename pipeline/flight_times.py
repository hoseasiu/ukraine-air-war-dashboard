"""Nominal flight times from reported launch areas to each oblast (#94).

A nominal time is a straight-line (great-circle) distance divided by a published
speed held for the whole of it. It's for retrospective analysis and the design
of future warning systems, never live warning information (AGENTS.md rule 7).
Table notes: data/README.md#launch-area-flight-times.

The owner chose the distance (nearest to farthest, between the two areas) on
Nov 30, 2026. The class speed bands follow the range and speed page
(site/src/flight/flightData.ts); a site test checks that they still agree.
"""

import json
import math
from dataclasses import dataclass

import numpy as np

from pipeline.errors import PipelineError
from pipeline.launch_areas import tokens_of
from pipeline.reference_files import read_rows

EARTH_RADIUS_KM = 6371.0088  # mean radius
# Mach at sea level, and the speeds published for air defense that the bands
# leave out (owner, Nov 29, 2026, #88). Both as in flightData.ts.
MACH_KMH = 1225
AIR_DEFENSE_SPEEDS = ("s_300", "s_400")
KMH_PER_UNIT = {"km/h": 1.0, "m/s": 3.6, "Mach": float(MACH_KMH)}
# Distances are rounded outward to this. A pair of areas that comes closer than
# this gets a lower end of 0, which the site shows only as "up to".
ROUND_KM = 10
# Outline points are filled in to this spacing, in degrees (about 2 km or less).
SPACING_DEG = 0.02

CLASS_SPEEDS_MISSING = "No weapon in this class has a published speed that the band uses."
UNKNOWN_ORIGIN = (
    "An aircraft base, which may be where the carrier took off rather than where it launched."
)
UNPLACED = "Not placed: a sea, a compass direction or a name that doesn't say which place."
NO_SPEED_REPORTED = (
    "Reported only for weapons whose speed the class band doesn't use: none published, "
    "or published for air defense."
)


@dataclass(frozen=True)
class End:
    """One end of a class's band, and the cited figure that sets it."""

    value: float  # km/h for a speed, km for a range
    member: str
    source: str


@dataclass(frozen=True)
class Band:
    slowest: End
    fastest: End
    longest: End
    models: frozenset  # raw model strings of the weapons whose speeds the band uses


def class_bands(reference_dir):
    """{class id: Band} for each class with a published speed and range."""
    members = {r["member"]: r for r in read_rows(reference_dir / "weapon_members.csv")}
    speeds, ranges = {}, {}
    for row in read_rows(reference_dir / "weapon_figures.csv"):
        if row["measure"] not in ("speed", "range") or not row["low"]:
            continue
        member = members.get(row["member"])
        if member is None:
            raise PipelineError(f"weapon_figures.csv: {row['member']!r} is no member.")
        low, high = float(row["low"]), float(row["high"])
        if row["measure"] == "range":
            if row["unit"] != "km":
                raise PipelineError(f"weapon_figures.csv: range unit {row['unit']!r}.")
            ranges.setdefault(member["class"], []).append((high, row))
        elif row["member"] not in AIR_DEFENSE_SPEEDS:
            if row["unit"] not in KMH_PER_UNIT:
                raise PipelineError(f"weapon_figures.csv: speed unit {row['unit']!r}.")
            factor = KMH_PER_UNIT[row["unit"]]
            speeds.setdefault(member["class"], []).append((low * factor, high * factor, row))

    def end(value, row):
        return End(value, row["member"], row["source"])

    bands = {}
    for class_id in sorted(set(speeds) & set(ranges)):
        # min and max keep the first of equals, as the site does.
        slow = min(speeds[class_id], key=lambda s: s[0])
        fast = max(speeds[class_id], key=lambda s: s[1])
        long = max(ranges[class_id], key=lambda r: r[0])
        models = frozenset(
            model
            for _, _, row in speeds[class_id]
            for model in members[row["member"]]["model_strings"].split(";")
        )
        bands[class_id] = Band(
            end(slow[0], slow[2]), end(fast[1], fast[2]), end(long[0], long[1]), models
        )
    return bands


def densify(ring, spacing=SPACING_DEG):
    """A closed ring of [lon, lat] with points no more than `spacing` degrees apart."""
    out = []
    for (x0, y0), (x1, y1) in zip(ring, ring[1:], strict=False):
        steps = max(1, math.ceil(math.hypot(x1 - x0, y1 - y0) / spacing))
        t = np.arange(steps) / steps
        out.append(np.column_stack((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)))
    out.append(np.array([ring[-1]], dtype=float))
    return np.vstack(out)


def unit_vectors(points):
    lon, lat = np.radians(points[:, 0]), np.radians(points[:, 1])
    return np.column_stack(
        (np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat))
    )


@dataclass(frozen=True)
class Shape:
    """A launch area or target: a single point, or one or more outlines."""

    points: np.ndarray  # [lon, lat] along the boundary, or the one point
    vectors: np.ndarray
    rings: tuple  # arrays of [lon, lat]; empty for a point

    @classmethod
    def point(cls, lat, lon):
        points = np.array([[lon, lat]], dtype=float)
        return cls(points, unit_vectors(points), ())

    @classmethod
    def outline(cls, geometries):
        """From GeoJSON Polygon and MultiPolygon geometries, taken together."""
        rings = []
        for geometry in geometries:
            polygons = geometry["coordinates"]
            if geometry["type"] == "Polygon":
                polygons = [polygons]
            elif geometry["type"] != "MultiPolygon":
                raise PipelineError(f"Unexpected geometry type {geometry['type']!r}.")
            rings.extend(densify(ring) for polygon in polygons for ring in polygon)
        points = np.vstack(rings)
        return cls(points, unit_vectors(points), tuple(rings))

    def contains(self, points):
        """True for each point inside the outline (even-odd rule, so holes work)."""
        inside = np.zeros(len(points), dtype=bool)
        x, y = points[:, 0], points[:, 1]
        for ring in self.rings:
            lo, hi = ring.min(axis=0), ring.max(axis=0)
            near = np.flatnonzero((x >= lo[0]) & (x <= hi[0]) & (y >= lo[1]) & (y <= hi[1]))
            if not len(near):
                continue
            x0, y0 = ring[:-1, 0], ring[:-1, 1]
            x1, y1 = ring[1:, 0], ring[1:, 1]
            for start in range(0, len(near), 256):
                chosen = near[start : start + 256]
                px, py = x[chosen, None], y[chosen, None]
                spans = (y0 > py) != (y1 > py)
                with np.errstate(divide="ignore", invalid="ignore"):
                    cross = x0 + (py - y0) * (x1 - x0) / (y1 - y0)
                inside[chosen] ^= ((spans & (px < cross)).sum(axis=1) % 2).astype(bool)
        return inside


def arc_km(dot):
    """Great-circle distance from the dot product of two unit vectors."""
    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(min(1.0, max(0.0, (1 - dot) / 2))))


def distance_range(origin, target):
    """(nearest, farthest) great-circle km between any part of one and of the other.

    Nearest is 0 if they overlap or one holds the other.
    """
    smallest, largest = 1.0, -1.0  # dot products: farthest and nearest
    for start in range(0, len(origin.vectors), 512):
        dots = origin.vectors[start : start + 512] @ target.vectors.T
        smallest = min(smallest, float(dots.min()))
        largest = max(largest, float(dots.max()))
    overlap = target.contains(origin.points).any() or origin.contains(target.points).any()
    return (0.0 if overlap else arc_km(largest)), arc_km(smallest)


def rounded_range(nearest, farthest, step=ROUND_KM):
    """Rounded outward, so the printed range never claims less than the real spread."""
    return int(nearest // step) * step, int(math.ceil(farthest / step)) * step


def range_status(km_low, km_high, longest):
    """Where a pair sits against the class's longest published range."""
    if km_low > longest:
        return "beyond"
    return "partly_beyond" if km_high > longest else "within"


def minutes_range(km_low, km_high, band):
    """Distance range over the speed range, rounded outward to 0.1 min."""
    low = km_low / band.fastest.value * 60
    high = km_high / band.slowest.value * 60
    return math.floor(low * 10 + 1e-9) / 10, math.ceil(high * 10 - 1e-9) / 10


def read_outlines(path):
    """({ISO code: geometry}, the file's attribution)."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise PipelineError(f"Couldn't read {path.name}: {error}") from error
    shapes = {f["properties"]["iso_3166_2"]: f["geometry"] for f in data["features"]}
    return shapes, {"credit": data["attribution"], "license": data["license"]}


def names_a_weapon(model, known):
    """Whether a raw model string names one of the weapons in `known`.

    A report can name several ("A and B") or leave two open ("A/B"). One match
    is enough. A "/" string that's listed whole, such as X-101/X-555, matches as it is.
    """
    return any(
        part in known or any(piece in known for piece in part.split("/"))
        for part in model.split(" and ")
    )


def reported_pairs(daily, classes, areas):
    """{(class, token): the raw model strings reported with it}, for counted classes."""
    pairs = {}
    for model, cell in zip(daily["model"], daily["launch_place"], strict=True):
        class_id = classes.models.get(model)
        if class_id is None:
            raise PipelineError(f"model_classes.csv has no class for model {model!r}.")
        if not classes.classes[class_id].counts_in_totals:
            continue
        for token in tokens_of(cell):
            pairs.setdefault((class_id, token), set()).add(model)
    return pairs


def end_record(end, unit):
    value = round(end.value, 1)
    return {unit: int(value) if value == int(value) else value,
            "member": end.member, "source": end.source}


def build_flight_times(daily, classes, areas, gazetteer, reference_dir, source, first_day,
                       last_day):
    """The launch_flight_times table. See data/README.md#launch-area-flight-times."""
    bands = class_bands(reference_dir)
    targets, target_credit = read_outlines(reference_dir / "ukraine_admin1.geojson")
    regions, region_credit = read_outlines(reference_dir / "launch_regions.geojson")
    missing = sorted(set(gazetteer.areas) - set(targets))
    if missing:
        raise PipelineError(f"ukraine_admin1.geojson has no outline for {missing}.")
    outlines = {**regions, **targets}
    target_shapes = {iso: Shape.outline([targets[iso]]) for iso in sorted(gazetteer.areas)}

    pairs = reported_pairs(daily, classes, areas)
    used, included, not_computed = {}, set(), {}
    classes_left_out = set()
    for (class_id, token), models in pairs.items():
        if class_id not in bands:
            classes_left_out.add(class_id)
            continue
        area = areas[token]
        if area.precision == "unplaced":
            reason = UNPLACED
        elif area.origin_use == "unknown":
            reason = UNKNOWN_ORIGIN
        elif not any(names_a_weapon(m, bands[class_id].models) for m in models):
            reason = NO_SPEED_REPORTED
        else:
            # Tokens that name the same place share one entry.
            known = used.setdefault(area.place, area)
            if (known.point, known.area_iso) != (area.point, area.area_iso):
                raise PipelineError(f"launch_areas.csv: two locations for {area.place!r}.")
            included.add((class_id, area.place))
            continue
        not_computed[(class_id, area.place)] = reason

    shapes = {}
    for place, area in used.items():
        if area.precision == "point":
            shapes[place] = Shape.point(*area.point)
        else:
            unknown = [c for c in area.area_iso if c not in outlines]
            if unknown:
                raise PipelineError(
                    f"No outline for launch area {place!r} ({unknown}). Run "
                    "pipeline/reference/build_launch_regions.py."
                )
            shapes[place] = Shape.outline([outlines[c] for c in area.area_iso])

    distances = {
        (place, iso): rounded_range(*distance_range(shapes[place], target))
        for place in sorted(shapes)
        for iso, target in target_shapes.items()
    }

    order = [c for c in classes.classes if c in bands]
    rows = []
    for class_id in order:
        band = bands[class_id]
        for place in sorted(p for c, p in included if c == class_id):
            for iso in target_shapes:
                km_low, km_high = distances[(place, iso)]
                status = range_status(km_low, km_high, band.longest.value)
                low, high = (
                    (None, None) if status == "beyond"
                    else minutes_range(km_low, km_high, band)
                )
                rows.append({
                    "class": class_id, "launch_area": place, "iso_3166_2": iso,
                    "km_low": km_low, "km_high": km_high,
                    "minutes_low": low, "minutes_high": high, "range_status": status,
                })

    return {
        "table": "launch_flight_times",
        "source": {**source, "file": "missile_attacks_daily.csv"},
        "boundaries": {"targets": target_credit, "launch_regions": region_credit},
        "first_day": first_day,
        "last_day": last_day,
        "method": {
            "distance": "great-circle, nearest to farthest",
            "earth_radius_km": EARTH_RADIUS_KM,
            "round_km": ROUND_KM,
            "mach_kmh": MACH_KMH,
        },
        "classes": [
            {"class": c, "slowest": end_record(bands[c].slowest, "kmh"),
             "fastest": end_record(bands[c].fastest, "kmh"),
             "longest": end_record(bands[c].longest, "km")}
            for c in order
        ],
        "classes_left_out": [
            {"class": c, "reason": CLASS_SPEEDS_MISSING}
            for c in classes.classes if c in classes_left_out
        ],
        "launch_areas": [
            {"launch_area": place, "precision": used[place].precision,
             "location_source": used[place].location_source}
            for place in sorted(used)
        ],
        # A place can be computed through one token and left out through another.
        "not_computed": [
            {"class": c, "launch_area": place, "reason": reason}
            for (c, place), reason in sorted(not_computed.items())
            if (c, place) not in included
        ],
        "rows": rows,
    }
