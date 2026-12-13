import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { conditionsHeadline } from "../src/summary/headlineText.ts";
import { conditionRows, parseConditions, quantile } from "../src/strikes/conditionsData.ts";
import { parseNights } from "../src/strikes/strikeData.ts";
import { CLASS_IDS } from "../src/theme/classStyles.ts";

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../data/processed/${name}`, import.meta.url), "utf8"));
const nights = parseNights(read("nights.json"));
const conditions = parseConditions(read("night_conditions.json"));
const everything = {
  from: nights.firstDay.slice(0, 7),
  to: nights.lastDay.slice(0, 7),
  classes: [...CLASS_IDS],
};

test("the built table covers every date of the strike data", () => {
  assert.equal(conditions.firstDay, nights.firstDay);
  assert.equal(conditions.lastDay, nights.lastDay);
  assert.ok(conditions.moon.every((value) => value >= 0 && value <= 1));
});

test("a series with a day missing is refused", () => {
  const broken = read("night_conditions.json");
  broken.series.cloud_cover_pct.kyiv.pop();
  assert.throws(() => parseConditions(broken), /cloud_cover_pct\.kyiv/);
});

test("quantiles fall between neighbors", () => {
  assert.equal(quantile([], 0.5), null);
  assert.equal(quantile([3], 0.25), 3);
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(quantile([0, 10, 20, 30, 40], 0.75), 30);
});

test("every night with a known size is in one group of its year", () => {
  for (const id of ["moon", "wind", "cloud", "icing"] as const) {
    const rows = conditionRows(nights, conditions, everything, id, "kyiv");
    const sized = new Set(nights.rows.filter((row) => row.launched !== null).map((row) => row.date));
    assert.equal(
      rows.reduce((sum, row) => sum + row.nights, 0),
      sized.size,
    );
    assert.equal(rows.length, 4 * new Set(rows.map((row) => row.year)).size);
    assert.ok(rows.every((row) => (row.nights === 0) === (row.median === null)));
    assert.ok(rows.every((row) => !row.classes_not_split));
  }
});

test("restricted nights and switched-off classes set their flags", () => {
  const rows = conditionRows(nights, conditions, { ...everything, classes: ["cruise"] }, "moon", "kyiv");
  assert.ok(rows.every((row) => row.classes_not_split));
  assert.ok(rows.some((row) => row.ballistic_restricted));
  assert.ok(rows.filter((row) => row.year < "2026").every((row) => !row.ballistic_restricted));
});

test("the headline gives a year's spread and passes over small groups", () => {
  const row = { from: "", to: "", ballistic_restricted: false, classes_not_split: false };
  const spread = { lower_quarter: 1, upper_quarter: 9 };
  const rows = [
    { ...row, ...spread, year: "2025", group: "a", nights: 40, median: 120 },
    { ...row, ...spread, year: "2025", group: "b", nights: 40, median: 90 },
    { ...row, ...spread, year: "2026", group: "a", nights: 40, median: 300 },
    { ...row, ...spread, year: "2026", group: "b", nights: 2, median: 900 },
  ];
  assert.equal(conditionsHeadline(rows, "moonlight"), "2025: median night of 90 to 120 weapons across groups of moonlight");
  assert.equal(conditionsHeadline([], "moonlight"), undefined);
});
