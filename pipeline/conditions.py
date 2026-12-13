"""Moonlight and weather for each attack night (#131).

One value per calendar date across the strike data, keyed like a night: the date
it ends. The chart and the teams that use the table can describe how night sizes
vary with these. Launch decisions aren't in the data, so nothing here shows why
a night was large or small. Table notes: data/README.md#night-conditions.

Moonlight is computed. Weather is ERA5 reanalysis, a model's reconstruction of
past weather on a grid of about 25 km, read through Open-Meteo at the points in
data/reference/weather_points.csv. It's never a forecast or current weather.
"""

import json
import math
from datetime import UTC, date, datetime, time, timedelta
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from pipeline.errors import PipelineError
from pipeline.reference_files import read_rows

KYIV = ZoneInfo("Europe/Kyiv")

# The evening before through the morning of the date: about what an Air Force
# night report covers (docs/plan.md §4). The end hour is left out.
WINDOW_FROM_HOUR = 18
WINDOW_TO_HOUR = 9

# A stand-in for icing weather, from near-surface values. ERA5 has no icing
# variable at these levels, and this says nothing about icing at flight height.
ICING_MIN_C = -10.0
ICING_MAX_C = 0.0
ICING_MIN_HUMIDITY = 90.0

WEATHER_API = "https://archive-api.open-meteo.com/v1/archive"
WEATHER_MODEL = "era5"
# {Open-Meteo name: the unit the response must give}
VARIABLES = {
    "wind_speed_100m": "m/s",
    "cloud_cover": "%",
    "temperature_2m": "°C",
    "relative_humidity_2m": "%",
}
WEATHER_SOURCE = {
    "url": "https://open-meteo.com/",
    "license": "CC BY 4.0",
    "credit": "Weather data by Open-Meteo.com",
    "dataset": (
        "ERA5 hourly data on single levels, Copernicus Climate Change Service "
        "(https://doi.org/10.24381/cds.adbb2d47)"
    ),
    "notice": "Generated using Copernicus Climate Change Service information 2026.",
}
MOON_METHOD = (
    "Illuminated fraction of the Moon's disk at 00:00 Kyiv time, computed with the "
    "shorter method in Meeus, Astronomical Algorithms, chapter 48."
)
POINT_COLUMNS = ("id", "name", "role", "lat", "lon", "location_source")


def load_weather_points(reference_dir):
    rows = read_rows(reference_dir / "weather_points.csv")
    if not rows:
        raise PipelineError("weather_points.csv has no points.")
    points = []
    for row in rows:
        if tuple(row) != POINT_COLUMNS or not all(row.values()):
            raise PipelineError(f"weather_points.csv needs {', '.join(POINT_COLUMNS)}: {row}")
        points.append({**row, "lat": float(row["lat"]), "lon": float(row["lon"])})
    if len({p["id"] for p in points}) != len(points):
        raise PipelineError("weather_points.csv has a repeated id.")
    return points


def weather_file(point, first_day, last_day):
    """The raw file's name. The dates are in it, so a longer snapshot gets a new file."""
    return f"weather_{WEATHER_MODEL}_{point['id']}_{first_day}_{last_day}.json"


def weather_url(point, first_day, last_day):
    query = {
        "latitude": point["lat"],
        "longitude": point["lon"],
        "start_date": first_day,
        "end_date": last_day,
        "hourly": ",".join(VARIABLES),
        "models": WEATHER_MODEL,
        "wind_speed_unit": "ms",
        "timeformat": "unixtime",
    }
    return f"{WEATHER_API}?{urlencode(query, safe=',')}"


def fetch_weather(raw_dir, points, first_day, last_day, downloader):
    """{point id: path} of each point's hourly file, downloading the ones that are missing.

    The response's own timing figure differs on every request, so it's dropped:
    otherwise the same weather would give a different checksum. Nothing else
    is changed. The manifest records each file's checksum.
    """
    raw_dir.mkdir(parents=True, exist_ok=True)
    paths = {}
    for point in points:
        path = raw_dir / weather_file(point, first_day, last_day)
        paths[point["id"]] = path
        if path.is_file():
            continue
        print(f"{path.name}: downloading from Open-Meteo")
        partial = path.with_name(path.name + ".part")
        try:
            downloader(weather_url(point, first_day, last_day), partial)
            try:
                response = json.loads(partial.read_text(encoding="utf-8"))
                response.pop("generationtime_ms", None)
            except (ValueError, AttributeError) as error:
                raise PipelineError(f"{path.name}: the download isn't a JSON object.") from error
            read_hours(response, path.name)
            partial.write_text(
                json.dumps(response, separators=(",", ":"), ensure_ascii=False) + "\n",
                encoding="utf-8",
                newline="\n",
            )
            partial.replace(path)
        finally:
            partial.unlink(missing_ok=True)
    return paths


def read_hours(response, name):
    """{Unix time: {variable: value}} from one Open-Meteo response."""
    hourly = response.get("hourly")
    units = response.get("hourly_units")
    if not isinstance(hourly, dict) or not isinstance(units, dict):
        raise PipelineError(f"{name} has no hourly values.")
    for variable, unit in {"time": "unixtime", **VARIABLES}.items():
        if units.get(variable) != unit:
            raise PipelineError(
                f"{name}: {variable} is in {units.get(variable)!r}, expected {unit!r}."
            )
        if len(hourly.get(variable) or []) != len(hourly.get("time") or []):
            raise PipelineError(f"{name}: {variable} doesn't have one value per hour.")
    return {
        stamp: {variable: hourly[variable][i] for variable in VARIABLES}
        for i, stamp in enumerate(hourly["time"])
    }


def window_hours(night):
    """The Unix times of each hour in the window that ends on `night`.

    Counted in real hours, so it's one shorter or longer when the clocks change.
    """
    def local(day, hour):
        return int(datetime.combine(day, time(hour), KYIV).timestamp())

    start = local(night - timedelta(days=1), WINDOW_FROM_HOUR)
    return range(start, local(night, WINDOW_TO_HOUR), 3600)


def moon_illumination(moment):
    """The illuminated fraction of the Moon's disk, 0 to 1 (Meeus, ch. 48, lower accuracy)."""
    julian_day = moment.astimezone(UTC).timestamp() / 86400 + 2440587.5
    t = (julian_day - 2451545.0) / 36525
    elongation = math.radians(297.8501921 + 445267.1114034 * t)
    sun = math.radians(357.5291092 + 35999.0502909 * t)
    moon = math.radians(134.9633964 + 477198.8675055 * t)
    phase_angle = (
        180
        - math.degrees(elongation)
        - 6.289 * math.sin(moon)
        + 2.100 * math.sin(sun)
        - 1.274 * math.sin(2 * elongation - moon)
        - 0.658 * math.sin(2 * elongation)
        - 0.214 * math.sin(2 * moon)
        - 0.110 * math.sin(elongation)
    )
    return (1 + math.cos(math.radians(phase_angle))) / 2


def summarize_window(hours, night, name):
    """(mean wind, mean cloud, icing hours) over one night's window."""
    values = []
    for stamp in window_hours(night):
        hour = hours.get(stamp)
        if hour is None or any(value is None for value in hour.values()):
            raise PipelineError(f"{name} has no complete values for the night ending {night}.")
        values.append(hour)
    icing = sum(
        ICING_MIN_C <= v["temperature_2m"] <= ICING_MAX_C
        and v["relative_humidity_2m"] >= ICING_MIN_HUMIDITY
        for v in values
    )
    mean = lambda key: sum(v[key] for v in values) / len(values)  # noqa: E731
    return round(mean("wind_speed_100m"), 1), round(mean("cloud_cover")), icing


def build_conditions(points, paths, first_day, last_day):
    """The processed table: one series per figure, a value for each date from first to last."""
    first, last = date.fromisoformat(first_day), date.fromisoformat(last_day)
    nights = [first + timedelta(days=i) for i in range((last - first).days + 1)]
    wind, cloud, icing = {}, {}, {}
    for point in points:
        path = paths[point["id"]]
        hours = read_hours(json.loads(path.read_text(encoding="utf-8")), path.name)
        summaries = [summarize_window(hours, night, path.name) for night in nights]
        key = point["id"]
        wind[key], cloud[key], icing[key] = map(list, zip(*summaries, strict=True))
    return {
        "moon_method": MOON_METHOD,
        "weather_source": {**WEATHER_SOURCE, "model": WEATHER_MODEL},
        "time_zone": "Europe/Kyiv",
        "window": {"from_hour": WINDOW_FROM_HOUR, "to_hour": WINDOW_TO_HOUR},
        "icing_rule": {
            "min_c": ICING_MIN_C,
            "max_c": ICING_MAX_C,
            "min_relative_humidity": ICING_MIN_HUMIDITY,
        },
        "first_day": first_day,
        "last_day": last_day,
        "points": [{k: p[k] for k in ("id", "name", "role", "lat", "lon")} for p in points],
        "series": {
            "moon_illuminated": [
                round(moon_illumination(datetime.combine(night, time(0), KYIV)), 2)
                for night in nights
            ],
            "wind_100m_ms": wind,
            "cloud_cover_pct": cloud,
            "icing_hours": icing,
        },
    }
