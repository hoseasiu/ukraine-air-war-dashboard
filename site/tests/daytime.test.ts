import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseAlertMonthly } from "../src/alerts/alertData.ts";
import { parseAreas } from "../src/buildData.ts";
import { chartFlags, type ColumnSpec } from "../src/chart/flags.ts";
import { daytimeRows } from "../src/strikes/daytimeData.ts";
import { parseMonthly } from "../src/strikes/strikeData.ts";
import { daytimeHeadline } from "../src/summary/headlineText.ts";
import { CLASS_IDS } from "../src/theme/classStyles.ts";
import { ALERT_LAST_MONTH, STRIKE_LAST_MONTH } from "./snapshot.ts";

const read = (path: string): string => readFileSync(new URL(`../../data/${path}`, import.meta.url), "utf8");
const areas = parseAreas(read("reference/oblasts.csv"));
const alerts = parseAlertMonthly(JSON.parse(read("processed/alert_hours_monthly.json")), areas);
const strikes = parseMonthly(JSON.parse(read("processed/monthly_by_class.json")));
const all = { from: "2022-01", to: "2099-12", classes: [...CLASS_IDS] };
const rows = daytimeRows(strikes, alerts, all, (date) => date);
const row = (month: string) => rows.find((found) => found.month === month)!;

test("there is a row for every strike month, with daytime figures from the tables", () => {
  assert.equal(rows[0]!.month, "2022-09");
  assert.equal(rows.at(-1)!.month, STRIKE_LAST_MONTH);
  const month = strikes.rows.filter((found) => found.month === "2026-05");
  assert.equal(row("2026-05").launched, month.reduce((sum, found) => sum + (found.daytime_launched ?? 0), 0));
  assert.equal(row("2026-05").daytime_reports, month.reduce((sum, found) => sum + found.n_daytime_reports, 0));
});

test("a month with no daytime report has no figure, not zero", () => {
  const quiet = rows.find((found) => found.daytime_reports === 0)!;
  assert.equal(quiet.launched, null);
});

test("alert hours stop where the alert table does, and are null after it", () => {
  assert.ok(row(ALERT_LAST_MONTH).daytime_hours! > 0);
  for (const found of rows.filter((r) => r.month > ALERT_LAST_MONTH)) assert.equal(found.daytime_hours, null);
});

test("daytime launches follow the class filter and alert hours don't", () => {
  const cruise = daytimeRows(strikes, alerts, { ...all, classes: ["cruise"] }, (date) => date);
  const month = cruise.find((found) => found.month === "2026-05")!;
  assert.equal(month.daytime_hours, row("2026-05").daytime_hours);
  assert.ok((month.launched ?? 0) < row("2026-05").launched!);
  assert.equal(month.classes_not_split, true);
});

test("the badges include the restriction from August 2026 and the alert caveats", () => {
  const columns: ColumnSpec[] = [
    { key: "launched", label: "Launched", type: "number", measure: "launched" },
    { key: "daytime_hours", label: "Alert hours", type: "number", measure: "alert_hours" },
  ];
  const flags = (month: string) => chartFlags({ columns, rows: [row(month)], coverage: { from: `${month}-01`, to: `${month}-28` } });
  assert.ok(!flags("2026-07").includes("ballistic_restricted"));
  assert.ok(flags("2026-08").includes("ballistic_restricted"));
  assert.ok(flags("2026-07").includes("alert_regions_excluded"));
});

test("the headline names the month with the most daytime launches, or says there are none", () => {
  const peak = [...rows].sort((a, b) => (b.launched ?? 0) - (a.launched ?? 0))[0]!;
  assert.ok(daytimeHeadline(rows)!.includes(peak.launched!.toLocaleString("en-US")));
  assert.equal(
    daytimeHeadline(rows.filter((found) => found.launched === null)),
    "No launches counted in daytime reports in the months shown",
  );
  assert.equal(daytimeHeadline([]), undefined);
});
