import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseAreas } from "../src/buildData.ts";
import { checkSources } from "../src/chart/sourceData.ts";
import { classBands, parsePublishedFigures } from "../src/flight/flightData.ts";
import {
  ALL_AREAS,
  checkBands,
  distanceText,
  launchAreasOf,
  NO_TIME,
  parseFlightTimes,
  timeText,
  viewRows,
  type FlightTimes,
} from "../src/launch/launchData.ts";
import { parseWeapons } from "../src/weapons/weaponData.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const reference = (name: string) => read(`../../data/reference/${name}`);
const built = () => JSON.parse(read("../../data/processed/launch_flight_times.json"));

const areas = parseAreas(reference("oblasts.csv"));
const ids = areas.map((area) => area.id);
const figuresCsv = reference("weapon_figures.csv");
const bands = classBands(
  parseWeapons(reference("weapon_members.csv"), figuresCsv, reference("weapon_sources.csv")),
  parsePublishedFigures(figuresCsv),
);

test("the built table loads, and uses the range and speed page’s speeds and ranges", () => {
  const table = parseFlightTimes(built(), ids);
  checkBands(table, bands);
  assert.ok(table.rows.length);
  const stale = parseFlightTimes(built(), ids);
  stale.bands[0]!.fastestKmh += 1;
  assert.throws(() => checkBands(stale, bands), /rebuild the data/);
});

test("a row that doesn’t follow from its distance and the class’s range is rejected", () => {
  const broken = (change: (row: Record<string, unknown>) => void) => {
    const json = built();
    change(json.rows[0]);
    return () => parseFlightTimes(json, ids);
  };
  assert.throws(broken((row) => (row.range_status = "beyond")), /range status/);
  assert.throws(broken((row) => (row.minutes_high = null)), /time range/);
  assert.throws(broken((row) => (row.km_low = row.km_high)), /distance range/);
  assert.throws(broken((row) => (row.iso_3166_2 = "UA-99")), /unknown area/);
  const short = built();
  short.rows.pop();
  assert.throws(() => parseFlightTimes(short, ids), /expected/);
});

test("a pair whose areas come within the rounding step reads “up to”, and no zero is printed", () => {
  const touching = { kmLow: 0, kmHigh: 350, minutesLow: 0, minutesHigh: 2.8 };
  assert.equal(distanceText(touching), "up to 350 km");
  assert.equal(timeText(touching), "up to 2.8 min");
  const apart = { kmLow: 1040, kmHigh: 1230, minutesLow: 138.6, minutesHigh: 461.3 };
  assert.equal(distanceText(apart), "1,040 to 1,230 km");
  assert.equal(timeText(apart), "2 h 19 min to 7 h 41 min");
  // Too short for one decimal isn't zero either.
  assert.equal(timeText({ kmLow: 10, minutesLow: 0, minutesHigh: 1.2 }), "under 0.1 min to 1.2 min");
  assert.equal(timeText({ kmLow: 2000, minutesLow: null, minutesHigh: null }), NO_TIME);

  const table = parseFlightTimes(built(), ids);
  for (const row of table.rows) {
    for (const text of [distanceText(row), timeText(row)]) assert.doesNotMatch(text, /(^|[^\d.,])0 (km|min)/);
  }
});

const pair = (launchArea: string, iso: string, kmLow: number, kmHigh: number, status = "within") => ({
  classId: "cruise" as const,
  launchArea,
  iso,
  kmLow,
  kmHigh,
  minutesLow: status === "beyond" ? null : kmLow / 10,
  minutesHigh: status === "beyond" ? null : kmHigh / 10,
  status: status as "within" | "partly_beyond" | "beyond",
});

const sample = {
  rows: [
    pair("North", "a", 100, 300),
    pair("North", "b", 0, 500),
    pair("North", "c", 900, 950, "beyond"),
    pair("North", "d", 800, 850, "beyond"),
    pair("North", "e", 50, 200),
    pair("South", "a", 40, 600, "partly_beyond"),
    pair("South", "c", 200, 400),
  ],
} as unknown as FlightTimes;
const names = new Map(["a", "b", "c", "d", "e"].map((id) => [id, id.toUpperCase()]));
const only = (area: string) => viewRows(sample, "cruise", area, names);

test("rows are ranked by the shortest time, “up to” first and those with no time last", () => {
  assert.deepEqual(only("North").map((row) => row.oblast), ["B", "E", "A", "D", "C"]);
  assert.deepEqual(launchAreasOf(sample, "cruise"), ["North", "South"]);
});

test("taken together, a row spans every launch area, and only pairs in range give times", () => {
  const rows = new Map(only(ALL_AREAS).map((row) => [row.oblast, row]));
  const a = rows.get("A")!;
  assert.deepEqual([a.kmLow, a.kmHigh, a.minutesLow, a.minutesHigh, a.status], [40, 600, 4, 60, "partly_beyond"]);
  assert.deepEqual([a.nearest, a.farthest], ["South", "South"]);
  // One area is beyond the range and one within: the distances cover both, the times only the one in range.
  const c = rows.get("C")!;
  assert.deepEqual([c.kmLow, c.kmHigh, c.minutesLow, c.minutesHigh, c.status], [200, 950, 20, 40, "partly_beyond"]);
  assert.equal(rows.get("D")!.status, "beyond");
});

test("the chart’s two sources cover what its columns measure", () => {
  const columns = [
    { key: "kmHigh", label: "Straight-line distance", type: "number" as const, measure: "straight_distance" as const },
    { key: "minutesHigh", label: "Nominal time", type: "number" as const, measure: "nominal_time" as const },
  ];
  checkSources([{ kind: "strikes" }, { kind: "weapon_figures" }], columns);
  assert.throws(() => checkSources([{ kind: "strikes" }], columns), /weapon_figures/);
});
