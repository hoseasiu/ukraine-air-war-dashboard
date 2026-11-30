import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chartFlags } from "../src/chart/flags.ts";
import {
  budgetRows,
  budgetSummary,
  delayEntry,
  distanceEntry,
  leftText,
  MAX_DELAY_MIN,
  timeText,
} from "../src/flight/budgetData.ts";
import { classBands, hasBand, nominalMinutes, parsePublishedFigures } from "../src/flight/flightData.ts";
import { parseWeapons } from "../src/weapons/weaponData.ts";

const read = (name: string) => readFileSync(new URL(`../../data/reference/${name}`, import.meta.url), "utf8");
const figuresCsv = read("weapon_figures.csv");
const weapons = parseWeapons(read("weapon_members.csv"), figuresCsv, read("weapon_sources.csv"));
const bands = classBands(weapons, parsePublishedFigures(figuresCsv)).filter(hasBand);

// A made-up band: at 600 km/h and 300 km/h, 100 km takes 10 and 20 minutes.
const real = bands[0]!;
const band = { ...real, fastest: { ...real.fastest, value: 600 }, slowest: { ...real.slowest, value: 300 } };

test("the budget is the nominal time at each band speed, less both delays", () => {
  const [fast, slow] = budgetRows(band, 100, 3, 4);
  assert.deepEqual([fast!.nominal, slow!.nominal], [10, 20]);
  assert.deepEqual([fast!.left, slow!.left], [3, 13]);
  for (const entry of bands) {
    const [first, second] = budgetRows(entry, 100, 0, 0);
    assert.equal(first!.left, nominalMinutes(100, entry.fastest.value));
    assert.equal(second!.left, nominalMinutes(100, entry.slowest.value));
    assert.ok(first!.speedFrom.includes(entry.fastest.member.name));
    assert.ok(second!.speedFrom.includes(entry.slowest.member.name));
  }
});

test("a delay that isn't set is never taken as zero", () => {
  for (const [detection, alert] of [[null, null], [2, null], [null, 2]] as const) {
    assert.ok(budgetRows(band, 100, detection, alert).every((row) => row.left === null));
  }
  assert.deepEqual(delayEntry(""), { value: null, error: "" });
  assert.deepEqual(delayEntry("0"), { value: 0, error: "" });
  assert.match(budgetSummary(budgetRows(band, 100, 2, null)), /Set both delays/);
});

test("nothing left is said in words, with how far the delays run past", () => {
  assert.equal(leftText(13), "13 min");
  assert.equal(leftText(0), "Nothing left");
  assert.equal(leftText(0.3 - 0.1 - 0.2), "Nothing left");
  assert.equal(leftText(0.01), "under 0.1 min");
  assert.equal(leftText(-2), "Nothing left (the delays are 2 min longer)");
  const some = budgetSummary(budgetRows(band, 100, 10, 5));
  assert.match(some, /Left after 15 min of delays you set/);
  assert.match(some, /At the fastest speed: Nothing left \(the delays are 5 min longer\)\./);
  assert.match(some, /At the slowest speed: 5 min\./);
  assert.ok(!some.includes(".."));
});

test("a very short nominal time is never shown as zero", () => {
  assert.equal(timeText(0.006), "under 0.1 min");
  assert.match(budgetSummary(budgetRows(band, 0.1, null, null)), /nominal time is under 0\.1 min at the fastest/);
});

test("the boxes accept only distances within the class's range, and bounded delays", () => {
  assert.equal(distanceEntry(" 250.5 ", 1000).value, 250.5);
  assert.equal(distanceEntry("1000", 1000).value, 1000);
  assert.deepEqual(distanceEntry("", 1000), { value: null, error: "" });
  for (const bad of ["0", "-5", "ten", "1e3", "1,000"]) {
    assert.match(distanceEntry(bad, 1000).error, /above zero/, bad);
  }
  assert.match(distanceEntry("1001", 1000).error, /1,000 km/);
  assert.equal(delayEntry(String(MAX_DELAY_MIN)).value, MAX_DELAY_MIN);
  assert.equal(delayEntry(".5").value, 0.5);
  for (const bad of ["-1", "abc", String(MAX_DELAY_MIN + 1)]) assert.ok(delayEntry(bad).error, bad);
});

test("the page's starting distance is within every class's longest range", () => {
  for (const entry of bands) assert.equal(distanceEntry("500", entry.longest.value).value, 500, entry.classId);
});

test("the budget carries no data-quality badge", () => {
  const columns = [
    { key: "nominal", label: "Nominal time", type: "number", measure: "nominal_time" },
    { key: "detection", label: "Detection delay you set", type: "number", measure: "assumed_delay" },
    { key: "classId", label: "Weapon class", type: "class" },
  ] as const;
  const day = weapons.sources[0]!.checkedOn;
  assert.deepEqual(chartFlags({ columns, rows: budgetRows(band, 100, 1, 1), coverage: { from: day, to: day } }), []);
});
