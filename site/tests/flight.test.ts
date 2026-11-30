import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chartFlags } from "../src/chart/flags.ts";
import {
  AIR_DEFENSE_SPEEDS,
  classBands,
  durationText,
  hasBand,
  nominalMinutes,
  parseProfiles,
  parsePublishedFigures,
  rangeRows,
  speedCategories,
  timeRows,
  toKmh,
  type ClassBand,
} from "../src/flight/flightData.ts";
import { parseWeapons, PRIMER_CLASS_IDS } from "../src/weapons/weaponData.ts";

const read = (name: string) => readFileSync(new URL(`../../data/reference/${name}`, import.meta.url), "utf8");

const figuresCsv = read("weapon_figures.csv");
const profilesCsv = read("weapon_profiles.csv");
const weapons = parseWeapons(read("weapon_members.csv"), figuresCsv, read("weapon_sources.csv"));
const figures = parsePublishedFigures(figuresCsv);
const bands = classBands(weapons, figures);

const rowsFor = (member: string, measure: string) =>
  figures.filter((row) => row.member === member && row.measure === measure);

test("every weapon has a range row, and a missing range is null, never zero", () => {
  const rows = rangeRows(weapons, figures);
  assert.deepEqual(
    rows.map((row) => row.member),
    weapons.members.map((member) => member.id),
  );
  for (const row of rows) {
    const cited = rowsFor(row.member, "range");
    assert.ok(row.detail, row.member);
    if (!cited.length) {
      assert.deepEqual([row.low, row.high], [null, null], row.member);
    } else {
      assert.equal(row.low, Math.min(...cited.map((figure) => figure.low)), row.member);
      assert.equal(row.high, Math.max(...cited.map((figure) => figure.high)), row.member);
    }
  }
  assert.ok(rows.some((row) => row.low === null));
});

test("speeds convert to km/h, with Mach at sea level", () => {
  assert.equal(toKmh(180, "km/h"), 180);
  assert.equal(toKmh(1000, "m/s"), 3600);
  assert.equal(toKmh(2, "Mach"), 2450);
  assert.throws(() => toKmh(1, "knots"));
});

test("each end of a class's band is a cited figure of one of its weapons, and none lies outside it", () => {
  assert.deepEqual(
    bands.map((band) => band.classId),
    PRIMER_CLASS_IDS,
  );
  for (const band of bands.filter(hasBand)) {
    const members = weapons.members.filter((member) => member.classId === band.classId);
    const of = (measure: string) => members.flatMap((member) => rowsFor(member.id, measure));
    const speeds = of("speed").filter((row) => !AIR_DEFENSE_SPEEDS.includes(row.member));
    assert.equal(band.slowest.value, Math.min(...speeds.map((row) => toKmh(row.low, row.unit))));
    assert.equal(band.fastest.value, Math.max(...speeds.map((row) => toKmh(row.high, row.unit))));
    assert.equal(band.longest.value, Math.max(...of("range").map((row) => row.high)));
    for (const end of [band.slowest, band.fastest, band.longest]) {
      assert.equal(end.member.classId, band.classId);
      assert.ok(end.figure.source.url.startsWith("https://"));
      assert.ok(end.member.measures.some((measure) => measure.figures.includes(end.figure)));
    }
    assert.equal(band.withSpeed.length + band.withoutSpeed.length + band.speedLeftOut.length, members.length);
  }
});

test("speeds published for air defense set no end of a band, and are named as left out", () => {
  const band = bands.filter(hasBand).find((entry) => entry.classId === "antiship_other")!;
  assert.deepEqual(
    band.speedLeftOut.map((member) => member.id),
    AIR_DEFENSE_SPEEDS,
  );
  // The table cites a speed for each and no range, which is why the range chart shows them as unknown.
  for (const member of AIR_DEFENSE_SPEEDS) {
    assert.ok(rowsFor(member, "speed").length, member);
    assert.equal(rowsFor(member, "range").length, 0, member);
  }
  assert.ok(![band.slowest, band.fastest].some((end) => AIR_DEFENSE_SPEEDS.includes(end.member.id)));
});

test("a class with no cited speed gets a reason instead of a band, and no rows", () => {
  const none = weapons.members.filter((member) => member.classId === "ballistic").map((member) => member.id);
  const stripped = {
    ...weapons,
    members: weapons.members.map((member) =>
      none.includes(member.id)
        ? {
            ...member,
            measures: member.measures.map((measure) =>
              measure.id === "speed" ? { ...measure, value: null, figures: [], sources: [] } : measure,
            ),
          }
        : member,
    ),
  };
  const without = classBands(
    stripped,
    figures.filter((row) => !(row.measure === "speed" && none.includes(row.member))),
  );
  const ballistic = without.find((band) => band.classId === "ballistic")!;
  assert.ok(!hasBand(ballistic));
  assert.match(ballistic.reason, /No published speed/);
  assert.ok(!timeRows(without).some((row) => row.classId === "ballistic"));
});

test("time rows run to each class's longest range, at its two speeds", () => {
  const rows = timeRows(bands);
  for (const band of bands.filter(hasBand) as ClassBand[]) {
    const own = rows.filter((row) => row.classId === band.classId);
    assert.equal(own.at(-1)!.km, band.longest.value);
    assert.ok(own.every((row) => row.km <= band.longest.value));
    for (const row of own) {
      assert.equal(row.shortest, nominalMinutes(row.km, band.fastest.value));
      assert.equal(row.longest, nominalMinutes(row.km, band.slowest.value));
      assert.ok(row.shortest > 0 && row.shortest <= row.longest);
      assert.ok(row.fastestFrom.includes(band.fastest.member.name));
      assert.ok(row.slowestFrom.includes(band.slowest.member.name));
    }
  }
  assert.equal(nominalMinutes(100, 200), 30);
});

test("durations read as minutes, then hours and minutes", () => {
  assert.equal(durationText(0.64), "0.6 min");
  assert.equal(durationText(9.94), "9.9 min");
  assert.equal(durationText(38.4), "38 min");
  assert.equal(durationText(119.6), "2 h");
  assert.equal(durationText(937.5), "15 h 38 min");
});

test("the figures here carry no data-quality badge: they aren't counts from the data", () => {
  const columns = [
    { key: "km", label: "Distance (km)", type: "number", measure: "nominal_range" },
    { key: "shortest", label: "Nominal time", type: "number", measure: "nominal_time" },
    { key: "classId", label: "Weapon class", type: "class" },
  ] as const;
  const day = weapons.sources[0]!.checkedOn;
  assert.deepEqual(chartFlags({ columns, rows: timeRows(bands), coverage: { from: day, to: day } }), []);
});

test("every class has a cited flight profile, and a bad row is rejected", () => {
  const profiles = parseProfiles(profilesCsv, weapons);
  for (const classId of PRIMER_CLASS_IDS) {
    assert.ok(profiles.some((profile) => profile.member.classId === classId), classId);
  }
  assert.ok(profiles.every((profile) => profile.sources.length && profile.text));
  const [header, first, ...rest] = profilesCsv.trim().split(/\r?\n/);
  const table = (...rows: string[]) => [header, ...rows].join("\n");
  assert.throws(() => parseProfiles(table(...rest), weapons), /none in shahed_drone/);
  assert.throws(() => parseProfiles(table(first!, first!, ...rest), weapons), /only once/);
  assert.throws(() => parseProfiles(table("nobody,Flies.,wp-shahed,", first!, ...rest), weapons), /no member/);
  assert.throws(() => parseProfiles(table("gerbera,Flies.,,", first!, ...rest), weapons), /a source/);
  assert.throws(() => parseProfiles(table("gerbera,Flies.,nowhere,", first!, ...rest), weapons), /unknown source/);
});

test("speed categories group every weapon in a class", () => {
  for (const classId of PRIMER_CLASS_IDS) {
    const grouped = speedCategories(weapons, classId).flatMap((entry) => entry.members);
    assert.equal(grouped.length, weapons.members.filter((member) => member.classId === classId).length);
  }
});
