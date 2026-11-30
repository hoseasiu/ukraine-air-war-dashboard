# /// script
# requires-python = ">=3.12"
# dependencies = ["pyshp==2.3.1", "shapely==2.1.2"]
# ///
"""Build the outlines of the Russian regions and Belarus used as launch areas (#94).

Run from anywhere:  uv run pipeline/reference/build_launch_regions.py

Reads the Natural Earth Admin-1 download in data/raw/ (see data/README.md) and
data/reference/launch_areas.csv. Writes data/reference/launch_regions.geojson,
which only the pipeline reads, to work out distances. The site doesn't draw it.

Ukrainian areas aren't taken from Natural Earth, which draws Crimea and
Sevastopol as Russian. They keep the outlines in ukraine_admin1.geojson.
"""

import csv
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

import shapefile
import shapely
from shapely.geometry import mapping, shape

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "data" / "raw" / "ne_10m_admin_1_states_provinces.zip"
SOURCE_SHA256 = "efc59726337323058f9446210adc96673179cd344e053666ee3d28cb58ba2b05"
STEM = "ne_10m_admin_1_states_provinces"
LAUNCH_AREAS = ROOT / "data" / "reference" / "launch_areas.csv"
OUTPUT = ROOT / "data" / "reference" / "launch_regions.geojson"

# In degrees, about 1 km. The distances are rounded outward to 10 km.
TOLERANCE = 0.01
DECIMALS = 4

ATTRIBUTION = "Made with Natural Earth (Admin-1 states and provinces, 10m, v5.1.1). Simplified."
LICENSE = "Public domain: https://www.naturalearthdata.com/about/terms-of-use/"


def wanted_codes():
    """The Russian and Belarusian area codes that launch_areas.csv uses."""
    with LAUNCH_AREAS.open(encoding="utf-8", newline="") as f:
        codes = {c for r in csv.DictReader(f) for c in r["area_iso"].split(";") if c}
    return {c for c in codes if not c.startswith("UA-")}


def read_source():
    with zipfile.ZipFile(SOURCE) as archive:
        parts = {
            ext: io.BytesIO(archive.read(f"{STEM}.{ext}")) for ext in ("shp", "shx", "dbf")
        }
    return shapefile.Reader(**parts, encoding="utf-8")


def rounded(value):
    if isinstance(value, float):
        return round(value, DECIMALS)
    return [rounded(item) for item in value]


def main():
    if not SOURCE.exists():
        sys.exit(f"Missing {SOURCE}. See data/README.md.")
    found = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    if found != SOURCE_SHA256:
        sys.exit(f"{SOURCE.name} has SHA-256 {found}, not {SOURCE_SHA256}. "
                 "The download changed: review it, then update this script and the docs.")

    wanted = wanted_codes()
    pieces = {code: [] for code in wanted}
    for record in read_source().iterShapeRecords():
        fields = record.record.as_dict()
        if fields["adm0_a3"] == "BLR":
            code = "BY"  # the country is the union of its regions
        elif fields["adm0_a3"] == "RUS" and fields["iso_3166_2"].startswith("RU-"):
            code = fields["iso_3166_2"]
        else:
            continue
        if code in pieces:
            pieces[code].append(shape(record.shape.__geo_interface__))
    missing = sorted(code for code, found_ in pieces.items() if not found_)
    if missing:
        sys.exit(f"No Natural Earth outline for {missing}.")

    features = []
    for code in sorted(pieces):
        geometry = shapely.union_all(pieces[code]).simplify(TOLERANCE, preserve_topology=True)
        result = mapping(geometry)
        features.append({
            "type": "Feature",
            "properties": {"iso_3166_2": code},
            "geometry": {"type": result["type"], "coordinates": rounded(result["coordinates"])},
        })

    collection = {"type": "FeatureCollection", "attribution": ATTRIBUTION,
                  "license": LICENSE, "features": features}
    text = json.dumps(collection, ensure_ascii=False, separators=(",", ":")) + "\n"
    OUTPUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"features {len(features)}; bytes {len(text.encode()):,}")


if __name__ == "__main__":
    main()
