"""The data build.

It checks the inputs, writes the manifest, the snapshot date, the alert tables and
the strike tables, the launch-area flight times and each night's moonlight and
weather, and prints the summary report.
"""

import json
from datetime import date, timedelta

from pipeline.alerts import OFFICIAL, build_tables
from pipeline.alerts_volunteer import RECENT_VOLUNTEER, build_volunteer_table
from pipeline.budget import BUDGET_BYTES, check_budget, font_sizes, reference_sizes
from pipeline.columns import read_raw
from pipeline.conditions import (
    WEATHER_SOURCE,
    build_conditions,
    fetch_weather,
    load_weather_points,
)
from pipeline.errors import PipelineError
from pipeline.flight_times import build_flight_times
from pipeline.gazetteer import load_gazetteer
from pipeline.launch_areas import check_launch_places, load_launch_areas
from pipeline.sources import (
    ALERTS_COMMIT,
    ALERTS_REPO,
    ALERTS_SHA256,
    KAGGLE_DAILY,
    KAGGLE_FILES,
    KAGGLE_LICENSE,
    KAGGLE_URL,
    RECENT_ALERTS_COMMIT,
    RECENT_ALERTS_SHA256,
    REFERENCE_DIR,
    download,
    fetch_all,
    require_kaggle,
    sha256_of,
)
from pipeline.strikes import build_strike_tables
from pipeline.summary import summary_report
from pipeline.weapon_classes import load_weapon_classes

# `time_end` comes as a date, with or without a time of day, sometimes with trailing spaces.
TIME_END = r"\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?"


def snapshot_date(daily):
    """The latest `time_end` date in the daily strike file, as YYYY-MM-DD.

    It comes from the data, not from file timestamps, which change when files are
    copied. It describes the strike data only, not the alert data.
    """
    if daily.empty:
        raise PipelineError(f"{KAGGLE_DAILY} has no rows.")
    ends = daily["time_end"].str.strip()
    bad = ends[~ends.str.fullmatch(TIME_END)]
    if not bad.empty:
        raise PipelineError(
            f"{KAGGLE_DAILY} has {len(bad)} unreadable time_end value(s), "
            f"such as {bad.iloc[0]!r}."
        )
    try:
        return max(date.fromisoformat(day) for day in set(ends.str[:10])).isoformat()
    except ValueError as error:
        raise PipelineError(f"{KAGGLE_DAILY} has an impossible time_end date: {error}") from error


def describe(raw_dir, name, frame):
    path = raw_dir / name
    return {
        "name": name,
        "rows": len(frame),
        "bytes": path.stat().st_size,
        "sha256": sha256_of(path),
    }


def describe_weather(raw_dir, path):
    """Like describe(), with the number of hours as its rows."""
    hours = json.loads(path.read_text(encoding="utf-8"))["hourly"]["time"]
    return describe(raw_dir, path.name, hours)


def render_json(value):
    return json.dumps(value, indent=2) + "\n"


def dump_lines(items, opener, closer, indent):
    """One item per line, so a rebuild gives a readable diff and the file stays small."""
    pad = " " * indent
    body = ",\n".join(f"{pad}  {item}" for item in items)
    return f"{opener}\n{body}\n{pad}{closer}"


def compact(value):
    return json.dumps(value, separators=(",", ":"))


def render_table(table):
    """Like render_json, but with one row (or one area's series) per line."""
    parts = []
    for key, value in table.items():
        if key == "rows":
            text = dump_lines(map(compact, value), "[", "]", 2)
        elif key == "hours":
            text = dump_lines(
                (f"{compact(k)}:{compact(v)}" for k, v in value.items()), "{", "}", 2
            )
        else:
            text = compact(value)
        parts.append(f"{compact(key)}: {text}")
    return dump_lines(parts, "{", "}", 0) + "\n"


def render_conditions(table):
    """One line per series, so a refresh gives a readable diff."""
    parts = []
    for key, value in table.items():
        if key == "series":
            series = []
            for name, values in value.items():
                if isinstance(values, dict):
                    lines = (f"{compact(k)}:{compact(v)}" for k, v in values.items())
                    series.append(f"{compact(name)}: {dump_lines(lines, '{', '}', 4)}")
                else:
                    series.append(f"{compact(name)}: {compact(values)}")
            text = dump_lines(series, "{", "}", 2)
        else:
            text = compact(value)
        parts.append(f"{compact(key)}: {text}")
    return dump_lines(parts, "{", "}", 0) + "\n"


def render_flight_times(table):
    """One line per row and per list entry, so a refresh gives a readable diff."""
    listed = ("classes", "classes_left_out", "launch_areas", "not_computed", "rows")
    parts = [
        f"{compact(key)}: "
        + (dump_lines(map(compact, value), "[", "]", 2) if key in listed else compact(value))
        for key, value in table.items()
    ]
    return dump_lines(parts, "{", "}", 0) + "\n"


def build(
    raw_dir,
    out_dir,
    alert_checksums=ALERTS_SHA256,
    reference_dir=REFERENCE_DIR,
    recent_checksums=RECENT_ALERTS_SHA256,
    weather_downloader=download,
):
    # Kaggle first: it can't be downloaded, so fail before fetching anything.
    require_kaggle(raw_dir)
    fetch_all(raw_dir, alert_checksums, recent_checksums)

    kaggle = {name: read_raw(raw_dir, name) for name in KAGGLE_FILES}
    snapshot = snapshot_date(kaggle[KAGGLE_DAILY])
    alerts = {name: read_raw(raw_dir, name) for name in alert_checksums}
    recent = read_raw(raw_dir, RECENT_VOLUNTEER)
    # Build every table before writing anything, so a failure leaves no mixed outputs.
    alert_source = {
        "url": f"https://github.com/{ALERTS_REPO}",
        "commit": ALERTS_COMMIT,
        "license": "MIT",
    }
    gazetteer = load_gazetteer(reference_dir)
    monthly, daily = build_tables(alerts[OFFICIAL], gazetteer, alert_source)
    recent_source = {**alert_source, "commit": RECENT_ALERTS_COMMIT}
    volunteer = build_volunteer_table(recent, gazetteer, recent_source)
    launch_areas = load_launch_areas(reference_dir)
    check_launch_places(kaggle[KAGGLE_DAILY], launch_areas)
    kaggle_source = {"url": KAGGLE_URL, "license": KAGGLE_LICENSE}
    weapon_classes = load_weapon_classes(reference_dir)
    nights, monthly_by_class, reconciliation = build_strike_tables(
        kaggle[KAGGLE_DAILY], weapon_classes, kaggle_source
    )
    flight_times = build_flight_times(
        kaggle[KAGGLE_DAILY], weapon_classes, launch_areas, gazetteer, reference_dir,
        kaggle_source, nights["first_day"], nights["last_day"],
    )
    # The first night's window starts the evening before it.
    weather_from = date.fromisoformat(nights["first_day"]) - timedelta(days=1)
    weather_points = load_weather_points(reference_dir)
    weather_paths = fetch_weather(
        raw_dir, weather_points, weather_from.isoformat(), nights["last_day"], weather_downloader
    )
    conditions = build_conditions(
        weather_points, weather_paths, nights["first_day"], nights["last_day"]
    )
    manifest = {
        "snapshot_date": snapshot,
        "sources": {
            "kaggle": {
                **kaggle_source,
                "files": [describe(raw_dir, name, frame) for name, frame in kaggle.items()],
            },
            "alerts": {
                **alert_source,
                "files": [describe(raw_dir, name, frame) for name, frame in alerts.items()],
            },
            "alerts_recent": {
                **recent_source,
                "files": [describe(raw_dir, RECENT_VOLUNTEER, recent)],
            },
            "weather": {
                "url": WEATHER_SOURCE["url"],
                "license": WEATHER_SOURCE["license"],
                "files": [
                    describe_weather(raw_dir, path) for path in weather_paths.values()
                ],
            },
        },
    }

    # No build time in any file: the same inputs must give the same bytes.
    outputs = {
        "manifest.json": render_json(manifest),
        "build_info.json": render_json({"snapshot_date": snapshot}),
        "alert_hours_monthly.json": render_table(monthly),
        "alert_daily.json": render_table(daily),
        "alert_volunteer_monthly.json": render_table(volunteer),
        "nights.json": render_table(nights),
        "monthly_by_class.json": render_table(monthly_by_class),
        "strike_reconciliation.json": render_json(reconciliation),
        "launch_flight_times.json": render_flight_times(flight_times),
        "night_conditions.json": render_conditions(conditions),
    }
    sizes = {name: len(content.encode("utf-8")) for name, content in outputs.items()}
    sizes.update(reference_sizes(reference_dir))
    sizes.update(font_sizes())
    check_budget(sizes)

    out_dir.mkdir(parents=True, exist_ok=True)
    for name, content in outputs.items():
        (out_dir / name).write_text(content, encoding="utf-8", newline="\n")
        print(f"Wrote {name}")
    print(
        f"Snapshot date: {snapshot}. Alert figures run {monthly['first_day']} to "
        f"{monthly['last_day']}, and volunteer figures {volunteer['first_day']} to "
        f"{volunteer['last_day']}. Strike figures run {nights['first_day']} to "
        f"{nights['last_day']}."
    )
    print()
    print(
        summary_report(nights, monthly_by_class, monthly, reconciliation, sizes, BUDGET_BYTES)
    )
