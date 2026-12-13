import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseAlertMonthly } from "../src/alerts/alertData.ts";
import { parseVolunteerMonthly, volunteerRows } from "../src/alerts/volunteerData.ts";
import { parseAreas } from "../src/buildData.ts";
import { chartFlags, monthPeriod, type ColumnSpec } from "../src/chart/flags.ts";
import { checkSources } from "../src/chart/sourceData.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

const areas = parseAreas(read("../../data/reference/oblasts.csv"));
const json = JSON.parse(read("../../data/processed/alert_volunteer_monthly.json"));
const table = parseVolunteerMonthly(json, areas);
const column: ColumnSpec = { key: "hours", label: "Alert hours", type: "number", measure: "volunteer_alert_hours" };

test("the volunteer table covers September to November 2026, apart from the official months", () => {
  assert.deepEqual(table.months, ["2026-09", "2026-10", "2026-11"]);
  const official = parseAlertMonthly(JSON.parse(read("../../data/processed/alert_hours_monthly.json")), areas);
  assert.ok(official.lastDay < "2026-09-01");
  for (const id of ["UA-12", "UA-14"]) assert.ok(!table.areas.includes(id), id);
});

test("a row without its flags or source is rejected", () => {
  for (const change of [{ source: "official" }, { alert_volunteer_any_part: false }, { hours: -1 }]) {
    const copy = structuredClone(json);
    Object.assign(copy.rows[0], change);
    assert.throws(() => parseVolunteerMonthly(copy, areas));
  }
});

test("areas are ranked by hours, with the ones left out last and never zero", () => {
  const rows = volunteerRows(table, areas, "2026-10", "2026-10");
  assert.equal(rows.length, areas.length);
  const hours = rows.slice(0, table.areas.length).map((row) => row.hours!);
  assert.deepEqual(hours, [...hours].sort((a, b) => b - a));
  for (const row of rows.slice(table.areas.length)) assert.ok(row.hours === null && row.note);
  assert.deepEqual(volunteerRows(table, areas, "2026-01", "2026-08"), []);
});

test("volunteer hours always carry their caveat and need their own source", () => {
  const coverage = monthPeriod("2026-09");
  assert.deepEqual(chartFlags({ columns: [column], rows: [], coverage }), [
    "alert_regions_excluded",
    "alert_volunteer_any_part",
  ]);
  assert.throws(() => checkSources([{ kind: "official_alerts" }], [column]), /volunteer_alerts/);
});
