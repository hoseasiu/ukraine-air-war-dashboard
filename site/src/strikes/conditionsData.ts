/**
 * Night sizes grouped by each night's moonlight and weather (#131): the built
 * table, its checks and the rows that chart draws.
 *
 * Launch decisions aren't in the data, so the wording built on this mustn't say
 * that any condition changes what was launched.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import { allNights, isSubset, nightsInRange, type NightTable, type Selection } from "./strikeData.ts";

export interface WeatherPoint {
  id: string;
  name: string;
  role: string;
}

export interface ConditionsTable {
  firstDay: string;
  lastDay: string;
  points: WeatherPoint[];
  /** One value per date from firstDay to lastDay, in order. */
  moon: number[];
  wind: Record<string, number[]>;
  cloud: Record<string, number[]>;
  icing: Record<string, number[]>;
}

const DAY_MS = 86_400_000;
const dayNumber = (date: string) => Math.round(Date.parse(date) / DAY_MS);

export function parseConditions(json: unknown): ConditionsTable {
  const fail = (what: string): never => {
    throw new Error(`night_conditions.json: ${what}`);
  };
  const table = json as {
    first_day?: string;
    last_day?: string;
    points?: WeatherPoint[];
    series?: Record<string, unknown>;
  } | null;
  const { first_day: firstDay, last_day: lastDay, points, series } = table ?? {};
  if (!firstDay || !lastDay || !points?.length || !series) return fail("needs dates, points and series");
  const days = dayNumber(lastDay) - dayNumber(firstDay) + 1;
  if (!Number.isInteger(days) || days < 1) fail("needs the first day before the last");
  const check = (values: unknown, name: string): number[] => {
    if (!Array.isArray(values) || values.length !== days || !values.every((v) => Number.isFinite(v))) {
      fail(`${name} needs one number for each of the ${days} days`);
    }
    return values as number[];
  };
  const byPoint = (name: string) => {
    const found = series[name] as Record<string, unknown> | undefined;
    return Object.fromEntries(points.map(({ id }) => [id, check(found?.[id], `${name}.${id}`)]));
  };
  return {
    firstDay,
    lastDay,
    points,
    moon: check(series["moon_illuminated"], "moon_illuminated"),
    wind: byPoint("wind_100m_ms"),
    cloud: byPoint("cloud_cover_pct"),
    icing: byPoint("icing_hours"),
  };
}

export const CONDITION_IDS = ["moon", "wind", "cloud", "icing"] as const;
export type ConditionId = (typeof CONDITION_IDS)[number];

interface Condition {
  /** In the control and the table's column heading. */
  label: string;
  /** In a sentence. */
  noun: string;
  /** What the group labels count. */
  unit: string;
  /** False for moonlight, which is the same everywhere. */
  atPoint: boolean;
  /** Each group's lower edge, in order. A group runs up to the next one's. */
  groups: readonly { from: number; label: string }[];
  value(table: ConditionsTable, point: string, day: number): number;
}

const quarters = [0, 25, 50, 75].map((from) => ({ from, label: `${from}–${from + 25}` }));

export const CONDITIONS: Record<ConditionId, Condition> = {
  moon: {
    label: "Moonlight",
    noun: "moonlight",
    unit: "% of the Moon’s disk lit",
    atPoint: false,
    groups: quarters,
    value: (table, _point, day) => table.moon[day]! * 100,
  },
  wind: {
    label: "Wind at 100 m",
    noun: "wind speed",
    unit: "m/s",
    atPoint: true,
    groups: [
      { from: 0, label: "0–4" },
      { from: 4, label: "4–8" },
      { from: 8, label: "8–12" },
      { from: 12, label: "12+" },
    ],
    value: (table, point, day) => table.wind[point]![day]!,
  },
  cloud: {
    label: "Cloud cover",
    noun: "cloud cover",
    unit: "% of the sky covered",
    atPoint: true,
    groups: quarters,
    value: (table, point, day) => table.cloud[point]![day]!,
  },
  icing: {
    label: "Near-freezing humid hours",
    noun: "near-freezing humid hours",
    unit: "hours in the night",
    atPoint: true,
    groups: [
      { from: 0, label: "0" },
      { from: 1, label: "1–3" },
      { from: 4, label: "4–8" },
      { from: 9, label: "9+" },
    ],
    value: (table, point, day) => table.icing[point]![day]!,
  },
};

/** A group with fewer nights is drawn hollow, and no headline quotes it. */
export const FEW_NIGHTS = 10;

/** The value a share `at` of the way through sorted values, between neighbors where it falls between them. */
export function quantile(sorted: readonly number[], at: number): number | null {
  if (!sorted.length) return null;
  const position = (sorted.length - 1) * at;
  const low = Math.floor(position);
  const next = sorted[Math.min(low + 1, sorted.length - 1)]!;
  return sorted[low]! + (next - sorted[low]!) * (position - low);
}

export interface ConditionRow {
  year: string;
  group: string;
  nights: number;
  /** null for a group with no night. */
  median: number | null;
  lower_quarter: number | null;
  upper_quarter: number | null;
  /** The first and last night shown in the year, which every row of the year shares. */
  from: string;
  to: string;
  ballistic_restricted: boolean;
  classes_not_split: boolean;
}

/** One row for each year and group, from the nights with a known size in the classes shown. */
export function conditionRows(
  nights: NightTable,
  conditions: ConditionsTable,
  selection: Selection,
  id: ConditionId,
  point: string,
): ConditionRow[] {
  const condition = CONDITIONS[id];
  const first = dayNumber(conditions.firstDay);
  const sized = nightsInRange(allNights(nights, selection.classes), selection).flatMap((night) => {
    if (night.size === null || !night.reported) return [];
    const day = dayNumber(night.date) - first;
    if (day < 0 || day >= conditions.moon.length) throw new Error(`No conditions for the night of ${night.date}`);
    const value = condition.value(conditions, point, day);
    const group = condition.groups.filter((entry) => value >= entry.from).length - 1;
    return [{ ...night, size: night.size, group }];
  });
  const subset = isSubset(selection.classes);
  return [...new Set(sized.map((night) => night.date.slice(0, 4)))].flatMap((year) => {
    const inYear = sized.filter((night) => night.date.startsWith(year));
    return condition.groups.map((entry, index) => {
      const found = inYear.filter((night) => night.group === index);
      const sizes = found.map((night) => night.size).sort((a, b) => a - b);
      return {
        year,
        group: entry.label,
        nights: found.length,
        median: quantile(sizes, 0.5),
        lower_quarter: quantile(sizes, 0.25),
        upper_quarter: quantile(sizes, 0.75),
        from: inYear[0]!.date,
        to: inYear.at(-1)!.date,
        ballistic_restricted: found.some((night) => night.ballistic_restricted),
        classes_not_split: subset,
      };
    });
  });
}
