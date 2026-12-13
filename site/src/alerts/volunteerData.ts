/**
 * The volunteer alert table for September to November 2026 (#130): checks on it,
 * and the rows its chart draws. It is a different measure from the official
 * table (any part of an oblast, not the average raion), so the two are never
 * joined. Columns are described in data/README.md.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import type { Area } from "../buildData.ts";

export interface VolunteerMonth {
  /** ISO 3166-2 code. */
  oblast: string;
  /** YYYY-MM, in Kyiv time. */
  month: string;
  /** Hours when any part of the area was under alert. */
  hours: number;
  source: "volunteer";
  alert_end_assumed: boolean;
  alert_regions_excluded: boolean;
  alert_volunteer_any_part: boolean;
}

export interface VolunteerTable {
  months: string[];
  /** YYYY-MM-DD. */
  lastDay: string;
  /** ISO codes with figures. */
  areas: string[];
  excluded: { oblast: string; name: string; reason: string }[];
  rows: VolunteerMonth[];
}

/** One area in one month, including the areas without figures. */
export interface VolunteerRow extends Omit<VolunteerMonth, "hours" | "source"> {
  name: string;
  /** Null for an area that's left out, never 0. */
  hours: number | null;
  /** Why an area has no figure. Empty otherwise. */
  note: string;
}

function fail(message: string): never {
  throw new Error(`alert_volunteer_monthly.json: ${message}`);
}

export function parseVolunteerMonthly(json: unknown, areas: readonly Area[]): VolunteerTable {
  const table = (json ?? {}) as {
    last_day?: unknown;
    areas?: string[];
    excluded_areas?: VolunteerTable["excluded"];
    rows?: VolunteerMonth[];
  };
  if (typeof table.last_day !== "string" || !Array.isArray(table.areas) || !Array.isArray(table.rows)) {
    fail("needs last_day, areas and rows");
  }
  if (!Array.isArray(table.excluded_areas)) fail("needs excluded_areas");

  const listed = [...table.areas, ...table.excluded_areas.map((area) => area.oblast)].sort();
  if (listed.join() !== areas.map((area) => area.id).sort().join()) {
    fail("every area in oblasts.csv must be listed once, with figures or as excluded");
  }
  for (const area of table.excluded_areas) {
    if (!area.name || !area.reason) fail(`${area.oblast}: an excluded area needs a name and a reason`);
  }

  const months = [...new Set(table.rows.map((row) => row.month))].sort();
  const seen = new Set<string>();
  for (const row of table.rows) {
    const where = `${row.oblast} ${row.month}`;
    if (!table.areas.includes(row.oblast)) fail(`${where}: not an area with figures`);
    if (seen.has(where)) fail(`${where}: repeated`);
    seen.add(where);
    if (typeof row.hours !== "number" || !Number.isFinite(row.hours) || row.hours < 0) {
      fail(`${where}: hours must be a number of at least 0`);
    }
    if (row.source !== "volunteer") fail(`${where}: source must be volunteer`);
    if (typeof row.alert_end_assumed !== "boolean") fail(`${where}: alert_end_assumed must be true or false`);
    if (row.alert_regions_excluded !== true || row.alert_volunteer_any_part !== true) {
      fail(`${where}: every row must be flagged`);
    }
  }
  if (!months.length || seen.size !== months.length * table.areas.length) fail("needs every area in every month");

  return { months, lastDay: table.last_day, areas: table.areas, excluded: table.excluded_areas, rows: table.rows };
}

/**
 * The months in range: areas with figures first, from most to fewest hours over
 * those months, then the areas left out, which have no place in the order.
 */
export function volunteerRows(table: VolunteerTable, areas: readonly Area[], from: string, to: string): VolunteerRow[] {
  const months = table.months.filter((month) => month >= from && month <= to);
  if (!months.length) return [];
  const figures = new Map(table.rows.map((row) => [`${row.oblast} ${row.month}`, row]));
  const total = (id: string) => months.reduce((sum, month) => sum + figures.get(`${id} ${month}`)!.hours, 0);
  const name = (id: string) => areas.find((area) => area.id === id)!.name;
  const counted = [...table.areas].sort((a, b) => total(b) - total(a) || name(a).localeCompare(name(b), "en"));
  const excluded = [...table.excluded].sort((a, b) => a.name.localeCompare(b.name, "en"));

  return [
    ...counted.flatMap((oblast) =>
      months.map((month) => {
        const { source: _, ...row } = figures.get(`${oblast} ${month}`)!;
        return { ...row, name: name(oblast), note: "" };
      }),
    ),
    ...excluded.flatMap(({ oblast, reason }) =>
      months.map((month) => ({
        oblast,
        month,
        name: name(oblast),
        hours: null,
        note: reason,
        alert_end_assumed: false,
        alert_regions_excluded: true,
        alert_volunteer_any_part: true,
      })),
    ),
  ];
}
