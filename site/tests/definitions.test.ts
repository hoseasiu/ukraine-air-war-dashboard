import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { atMinimum, parseRates } from "../src/defense/defenseData.ts";
import { MASSIVE_SETTING, MINIMUM_SETTING, readSetting, settingSearch } from "../src/filters/definitions.ts";
import { massiveFindings, MINIMUMS_TRIED, PERCENTILES_TRIED, rateFindings } from "../src/methods/robustness.ts";
import { atPercentile, ordinal } from "../src/strikes/massive.ts";
import { allNights, gapSizeRows, massiveGaps, parseNights } from "../src/strikes/strikeData.ts";
import { CLASS_IDS } from "../src/theme/classStyles.ts";
import { LAST_MONTH } from "./snapshot.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../data/processed/${name}`, import.meta.url), "utf8"));
const nights = parseNights(read("nights.json"));
const rates = parseRates(read("monthly_by_class.json"));

test("a setting is read from the URL, and written only when it isn't the published value", () => {
  assert.equal(readSetting("?massive=90", MASSIVE_SETTING), 90);
  for (const bad of ["", "?massive=", "?massive=100", "?massive=79", "?massive=90.5", "?massive=high"]) {
    assert.equal(readSetting(bad, MASSIVE_SETTING), MASSIVE_SETTING.published, bad);
  }
  assert.equal(settingSearch("?from=2023-01", MINIMUM_SETTING, 5), "?from=2023-01&minimum=5");
  assert.equal(settingSearch("?from=2023-01&minimum=5", MINIMUM_SETTING, 10), "?from=2023-01");
  assert.equal(settingSearch("?massive=90", MASSIVE_SETTING, 95), "");
});

test("the settings' published values are the built tables'", () => {
  assert.equal(MASSIVE_SETTING.published, nights.quantile * 100);
  assert.equal(MINIMUM_SETTING.published, rates.minLaunched);
});

test("ordinals", () => {
  assert.deepEqual([81, 92, 93, 95, 11].map(ordinal), ["81st", "92nd", "93rd", "95th", "11th"]);
});

test("the published percentile leaves the table as built", () => {
  assert.equal(atPercentile(nights, 95), nights);
});

test("recomputing at the published percentile gives the pipeline's bars and labels", () => {
  // A different quantile value forces the recalculation, so it can be compared with the built one.
  const again = atPercentile({ ...nights, quantile: 0 }, 95);
  assert.deepEqual(again.years, nights.years);
  assert.deepEqual(again.rows, nights.rows);
});

test("a lower percentile never lowers the number of massive nights, and keeps labels consistent with bars", () => {
  const lower = atPercentile(nights, 90);
  lower.years.forEach((year, i) => assert.ok(year.massive_above <= nights.years[i]!.massive_above));
  for (const night of allNights(lower, CLASS_IDS)) {
    const bar = lower.years.find((year) => night.date.startsWith(`${year.year}-`))!.massive_above;
    assert.equal(night.is_massive, night.total === null ? null : night.total > bar, night.date);
  }
});

test("the published minimum leaves the rates as built", () => {
  assert.equal(atMinimum(rates, rates.minLaunched), rates);
});

test("another minimum moves months across the line and nothing else", () => {
  for (const minimum of [2, 5, 20, 30]) {
    const table = atMinimum(rates, minimum);
    table.rows.forEach((row, i) => {
      const was = rates.rows[i]!;
      const published = was.intercept_rate ?? was.intercept_rate_below_minimum;
      if (was.intercept_rate_gap === "no_class_rate" || was.intercept_rate_gap === "missile_reporting_restricted") {
        assert.equal(row.intercept_rate, null);
        return;
      }
      const enough = published !== null && was.launched_with_outcome! >= minimum;
      assert.equal(row.intercept_rate, enough ? published : null, `${row.month} ${row.class} at ${minimum}`);
      assert.equal(row.intercept_rate_gap, enough ? null : "below_minimum");
    });
    // Going back gives the published table's figures again.
    assert.deepEqual(atMinimum(table, rates.minLaunched).rows, rates.rows);
  }
});

test("a rate below the minimum that disagrees with its counts is refused", () => {
  const json = read("monthly_by_class.json");
  const row = json.rows.find((r: { intercept_rate_below_minimum: number | null }) => r.intercept_rate_below_minimum !== null);
  row.intercept_rate_below_minimum = null;
  assert.throws(() => parseRates(json), /intercept_rate_below_minimum/);
});

test("the gap scatter has every massive night but the first, with its gap", () => {
  const range = { from: "2022-03", to: LAST_MONTH };
  const all = massiveGaps(nights, range);
  const rows = gapSizeRows(nights, range);
  assert.equal(rows.length, all.length - 1);
  for (const row of rows) assert.equal(row.year, row.date.slice(0, 4));
});

test("every reading has one result for each value tried, and holds where it was read", () => {
  for (const finding of massiveFindings(nights)) {
    assert.equal(finding.results.length, PERCENTILES_TRIED.length, finding.statement);
  }
  for (const finding of rateFindings(rates)) {
    assert.equal(finding.results.length, MINIMUMS_TRIED.length, finding.statement);
  }
  // The first and third massive readings are taken from the published figures, so they hold there.
  const at = PERCENTILES_TRIED.indexOf(95);
  const [highest, , weekday] = massiveFindings(nights);
  assert.ok(highest!.results[at]!.holds);
  // Unless two weekdays tie, which the verdict then says.
  assert.ok(weekday!.results[at]!.holds || weekday!.results[at]!.detail.includes(" tie at "));
});
