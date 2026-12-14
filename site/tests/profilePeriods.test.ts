import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chartFlags } from "../src/chart/flags.ts";
import {
  panelFigures,
  parseProfilePeriods,
  PROFILE_MEASURES,
  PROFILE_PANELS,
  spanText,
  valueText,
} from "../src/flight/profilePeriods.ts";
import { parseWeapons } from "../src/weapons/weaponData.ts";

const read = (name: string) => readFileSync(new URL(`../../data/reference/${name}`, import.meta.url), "utf8");

const csv = read("weapon_profile_periods.csv");
const weapons = parseWeapons(read("weapon_members.csv"), read("weapon_figures.csv"), read("weapon_sources.csv"));
const rows = parseProfilePeriods(csv, weapons);
const [header] = csv.trim().split(/\r?\n/);
const table = (...lines: string[]) => [header, ...lines].join("\n");

/** The panel and measure of a CSV line. */
const key = (line: string) => {
  const cells = line.split(",");
  return `${cells[0]} ${cells[4]}`;
};

/** The given lines, with an unknown row for every other panel and measure. */
function complete(...lines: string[]): string {
  const given = new Set(lines.map(key));
  const filler = PROFILE_PANELS.flatMap(({ id }) =>
    Object.keys(PROFILE_MEASURES).map((measure) => `${id},,,,${measure},,,,,,None found.`),
  );
  return table(...lines, ...filler.filter((line) => !given.has(key(line))));
}

test("every row is cited or unknown, and every panel has each measure", () => {
  for (const row of rows) {
    if (row.source) assert.ok(row.period && row.weapon && row.asPublished, row.note);
    else assert.ok(row.note && row.low === null && row.high === null && !row.asPublished);
  }
  for (const { id } of PROFILE_PANELS) {
    for (const measure of Object.keys(PROFILE_MEASURES)) {
      assert.ok(rows.some((row) => row.panel === id && row.measure === measure), `${id} ${measure}`);
    }
  }
});

test("a dive is drawn only at an angle a page gives", () => {
  for (const panel of panelFigures(rows)) {
    const angles = rows.filter((row) => row.panel === panel.id && row.measure === "dive_angle" && row.high !== null);
    if (!angles.length) {
      assert.equal(panel.steepest, null, panel.id);
      continue;
    }
    assert.equal(panel.steepest!.degrees, Math.max(...angles.map((row) => row.high!)));
    assert.ok(panel.steepest!.rows.every((row) => row.high === panel.steepest!.degrees && row.source));
  }
});

test("bands span each period's own rows and add no figure", () => {
  for (const panel of panelFigures(rows)) {
    for (const band of panel.bands) {
      assert.ok(band.rows.every((row) => row.period === band.period && row.measure === "altitude"));
      assert.equal(band.low, Math.min(...band.rows.map((row) => row.low!)));
      assert.equal(band.high, Math.max(...band.rows.map((row) => row.high!)));
    }
    for (const ceiling of panel.ceilings) assert.ok(ceiling.rows.every((row) => row.low === null && row.high === ceiling.high));
  }
});

test("bad rows are rejected", () => {
  const cited = "propeller_early,2022,Shahed-type drones,shahed_136,altitude,0.1,0.3,km,low,ukrweek-shaheds,";
  parseProfilePeriods(complete(cited), weapons);
  const bad = [
    // Unknown source, wrong unit, low above high, an angle past vertical, a member of another class.
    cited.replace("ukrweek-shaheds", "nowhere"),
    cited.replace(",km,", ",m,"),
    cited.replace("0.1,0.3", "0.5,0.3"),
    "propeller_early,2022,Shahed-type drones,,dive_angle,,95,degrees,steep,ukrweek-shaheds,",
    cited.replace("shahed_136", "kh_101"),
    // An unknown row with a figure, and a cited one without the page's words.
    "propeller_early,,,,altitude,,5,km,,,None found.",
    cited.replace(",low,", ",,"),
  ];
  for (const line of bad) assert.throws(() => parseProfilePeriods(complete(line), weapons), Error, line);
  // A panel with no row for a measure, and an unknown row beside a cited one.
  assert.throws(() => parseProfilePeriods(table(cited), weapons), /has no/);
  assert.throws(
    () => parseProfilePeriods(complete(cited, "propeller_early,,,,altitude,,,,,,None found."), weapons),
    /only that row/,
  );
});

test("figures read with their unit and an upper figure reads as up to", () => {
  assert.equal(valueText(0.1, "altitude"), "0.1 km");
  assert.equal(valueText(60, "dive_angle"), "60°");
  assert.equal(spanText(2, 3, "altitude"), "2–3 km");
  assert.equal(spanText(null, 60, "dive_angle"), "up to 60°");
});

test("published profile figures carry no data-quality badge", () => {
  const columns = [{ key: "high", label: "High", type: "number", measure: "published_profile" }] as const;
  assert.deepEqual(chartFlags({ columns, rows, coverage: { from: "2026-12-14", to: "2026-12-14" } }), []);
});
