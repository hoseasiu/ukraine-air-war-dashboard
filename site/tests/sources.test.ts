import assert from "node:assert/strict";
import { test } from "node:test";
import type { ColumnSpec, Measure } from "../src/chart/flags.ts";
import { checkSources, chipText } from "../src/chart/sourceData.ts";

const column = (measure: Measure): ColumnSpec => ({ key: "value", label: "Value", type: "number", measure });

test("a chip names the kind of source and the month it runs to", () => {
  assert.equal(chipText({ kind: "strikes", asOf: "2026-11-21" }), "Strike reports · to Nov 2026");
  assert.equal(chipText({ kind: "official_alerts", asOf: "2026-07-31" }), "Official alerts · to Jul 2026");
  assert.equal(chipText({ kind: "weapon_figures", asOf: "2026-11-27" }), "Published weapon figures · checked Nov 2026");
  assert.throws(() => chipText({ kind: "strikes", asOf: "2026-11" }), /YYYY-MM-DD/);
});

test("a chart must list the kind of source each of its numbers comes from", () => {
  const strikes = { kind: "strikes" } as const;
  const alerts = { kind: "official_alerts" } as const;
  const figures = { kind: "weapon_figures" } as const;

  for (const measure of ["launched", "launch_derived", "destroyed", "not_intercepted", "intercept_rate"] as const) {
    checkSources([strikes], [column(measure)]);
    assert.throws(() => checkSources([alerts], [column(measure)]), /no strikes source/);
  }
  for (const measure of ["alert_hours", "alert_count"] as const) {
    checkSources([alerts], [column(measure)]);
    assert.throws(() => checkSources([strikes], [column(measure)]), /no official_alerts source/);
  }
  for (const measure of ["nominal_range", "nominal_time", "published_profile"] as const) {
    checkSources([figures], [column(measure)]);
    assert.throws(() => checkSources([strikes], [column(measure)]), /no weapon_figures source/);
  }
  // The reader sets the delays, so they need no source of their own.
  checkSources([figures], [column("assumed_delay")]);

  assert.throws(() => checkSources([strikes], [column("launched"), column("alert_hours")]), /no official_alerts source/);
  checkSources([strikes, alerts], [column("launched"), column("alert_hours")]);
});

test("a chart lists at least one source, and each kind once", () => {
  assert.throws(() => checkSources([], []), /at least one source/);
  assert.throws(() => checkSources([{ kind: "strikes" }, { kind: "strikes" }], []), /once/);
});
