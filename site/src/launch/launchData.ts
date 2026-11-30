/**
 * The built table of nominal times from reported launch areas to each oblast
 * (#94): checks on it, and the rows and wording the page draws from it.
 *
 * A nominal time is a straight-line distance divided by a published speed. It
 * isn't a flight time or a warning time (AGENTS.md rule 7).
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import { durationText, hasBand, type ClassBand, type NoBand } from "../flight/flightData.ts";
import { PRIMER_CLASS_IDS, type PrimerClassId } from "../weapons/weaponData.ts";

export const RANGE_STATUSES = ["within", "partly_beyond", "beyond"] as const;
export type RangeStatus = (typeof RANGE_STATUSES)[number];

export interface Pair {
  classId: PrimerClassId;
  launchArea: string;
  iso: string;
  kmLow: number;
  kmHigh: number;
  /** Both null if the pair is beyond the class's longest published range. */
  minutesLow: number | null;
  minutesHigh: number | null;
  status: RangeStatus;
}

export interface TableBand {
  classId: PrimerClassId;
  slowestKmh: number;
  fastestKmh: number;
  longestKm: number;
}

export interface LeftOut {
  classId: PrimerClassId;
  launchArea: string;
  reason: string;
}

export interface FlightTimes {
  firstDay: string;
  lastDay: string;
  /** Distances are rounded outward to this, and a nearer pair has a lower end of 0. */
  roundKm: number;
  bands: TableBand[];
  /** Class ids with no table, and why. They may include classes outside the five. */
  classesLeftOut: { classId: string; reason: string }[];
  notComputed: LeftOut[];
  rows: Pair[];
  /** The outline credits, for the targets and for the launch regions. */
  credits: { targets: string; launchRegions: string };
}

function fail(why: string): never {
  throw new Error(`launch_flight_times.json: ${why}`);
}

function classIdOf(value: unknown): PrimerClassId {
  if (!(PRIMER_CLASS_IDS as readonly unknown[]).includes(value)) fail(`unknown class ${JSON.stringify(value)}`);
  return value as PrimerClassId;
}

const isDistance = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

function pairOf(raw: Record<string, unknown>, areaIds: ReadonlySet<string>, longest: number): Pair {
  const classId = classIdOf(raw.class);
  const where = `${classId}, ${String(raw.launch_area)}, ${String(raw.iso_3166_2)}`;
  const { km_low: kmLow, km_high: kmHigh, minutes_low: low, minutes_high: high } = raw;
  const status = raw.range_status as RangeStatus;
  if (typeof raw.launch_area !== "string" || !raw.launch_area) fail(`${where}: no launch area`);
  if (!areaIds.has(raw.iso_3166_2 as string)) fail(`${where}: unknown area`);
  if (!isDistance(kmLow) || !isDistance(kmHigh) || kmLow >= kmHigh) fail(`${where}: bad distance range`);
  const expected = kmLow > longest ? "beyond" : kmHigh > longest ? "partly_beyond" : "within";
  if (status !== expected) fail(`${where}: range status ${JSON.stringify(status)}, expected ${expected}`);
  const timed = isDistance(low) && isDistance(high) && low <= high && high > 0;
  if (status === "beyond" ? low !== null || high !== null : !timed) fail(`${where}: bad time range`);
  return {
    classId,
    launchArea: raw.launch_area,
    iso: raw.iso_3166_2 as string,
    kmLow,
    kmHigh,
    minutesLow: low as number | null,
    minutesHigh: high as number | null,
    status,
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseFlightTimes(json: any, areaIds: readonly string[]): FlightTimes {
  if (json?.table !== "launch_flight_times") fail("not the flight-time table");
  const bands: TableBand[] = json.classes.map((entry: any) => ({
    classId: classIdOf(entry.class),
    slowestKmh: entry.slowest.kmh,
    fastestKmh: entry.fastest.kmh,
    longestKm: entry.longest.km,
  }));
  const ids = new Set(areaIds);
  const rows: Pair[] = json.rows.map((raw: Record<string, unknown>) => {
    const band = bands.find((entry) => entry.classId === raw.class);
    if (!band) fail(`a row's class ${JSON.stringify(raw.class)} has no band`);
    return pairOf(raw, ids, band.longestKm);
  });
  // Every reported pair of class and launch area has every oblast, once.
  const seen = new Map<string, Set<string>>();
  for (const row of rows) {
    const key = `${row.classId}|${row.launchArea}`;
    const targets = seen.get(key) ?? new Set<string>();
    if (targets.has(row.iso)) fail(`${key}: ${row.iso} is listed twice`);
    seen.set(key, targets.add(row.iso));
  }
  for (const [key, targets] of seen) {
    if (targets.size !== ids.size) fail(`${key}: ${targets.size} areas, expected ${ids.size}`);
  }
  return {
    firstDay: json.first_day,
    lastDay: json.last_day,
    roundKm: json.method.round_km,
    bands,
    classesLeftOut: json.classes_left_out.map((entry: any) => ({ classId: entry.class, reason: entry.reason })),
    notComputed: json.not_computed.map((entry: any) => ({
      classId: classIdOf(entry.class),
      launchArea: entry.launch_area,
      reason: entry.reason,
    })),
    rows,
    credits: { targets: json.boundaries.targets.credit, launchRegions: json.boundaries.launch_regions.credit },
  };
}

/**
 * The built table has to use the same speeds and ranges as the range and speed
 * page. It's out of date if the reference tables changed and it wasn't rebuilt.
 */
export function checkBands(table: FlightTimes, bands: readonly (ClassBand | NoBand)[]): void {
  const published = bands.filter(hasBand);
  const ids = (list: readonly { classId: string }[]) => list.map((entry) => entry.classId).sort().join();
  if (ids(published) !== ids(table.bands)) fail("its classes don't match the reference tables'; rebuild the data");
  for (const band of published) {
    const own = table.bands.find((entry) => entry.classId === band.classId)!;
    const same = (a: number, b: number) => Math.abs(a - b) <= 0.05;
    if (
      !same(own.slowestKmh, band.slowest.value) ||
      !same(own.fastestKmh, band.fastest.value) ||
      !same(own.longestKm, band.longest.value)
    ) {
      fail(`${band.classId}: its speeds or range don't match the reference tables'; rebuild the data`);
    }
  }
}

/** The entries in groups that share a key, each group and entry in the order met. */
export function grouped<T>(entries: readonly T[], keyOf: (entry: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const entry of entries) {
    const key = keyOf(entry);
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  return groups;
}

/** The choice that takes every computed launch area of a class together. */
export const ALL_AREAS = "";

/** A class's computed launch areas, by name. */
export function launchAreasOf(table: FlightTimes, classId: PrimerClassId): string[] {
  const names = new Set(table.rows.filter((row) => row.classId === classId).map((row) => row.launchArea));
  return [...names].sort((a, b) => a.localeCompare(b, "en-US"));
}

export interface ViewRow {
  oblast: string;
  kmLow: number;
  kmHigh: number;
  minutesLow: number | null;
  minutesHigh: number | null;
  status: RangeStatus;
  /** For the table: the launch areas that set each end, when several are taken together. */
  nearest: string;
  farthest: string;
}

/**
 * One row for an oblast from one pair, or from several taken together: the
 * smallest lower ends and the largest upper ends. Pairs beyond the range give
 * distances but no times.
 */
function combine(oblast: string, pairs: readonly Pair[]): ViewRow {
  const first = pairs[0]!;
  const near = pairs.reduce((best, pair) => (pair.kmLow < best.kmLow ? pair : best), first);
  const far = pairs.reduce((best, pair) => (pair.kmHigh > best.kmHigh ? pair : best), first);
  const timed = pairs.filter((pair) => pair.status !== "beyond");
  const status: RangeStatus = !timed.length
    ? "beyond"
    : pairs.every((pair) => pair.status === "within")
      ? "within"
      : "partly_beyond";
  const tied = (end: Pair, value: (pair: Pair) => number) => {
    const count = pairs.filter((pair) => value(pair) === value(end)).length;
    return count > 1 ? `${end.launchArea} and ${count - 1} more` : end.launchArea;
  };
  return {
    oblast,
    kmLow: near.kmLow,
    kmHigh: far.kmHigh,
    minutesLow: timed.length ? Math.min(...timed.map((pair) => pair.minutesLow!)) : null,
    minutesHigh: timed.length ? Math.max(...timed.map((pair) => pair.minutesHigh!)) : null,
    status,
    nearest: tied(near, (pair) => pair.kmLow),
    farthest: tied(far, (pair) => pair.kmHigh),
  };
}

/**
 * Every oblast for a class from one launch area, or from all of them. Ranked by
 * the shortest nominal time and then the longest, with those that have no time
 * last, nearest first.
 */
export function viewRows(
  table: FlightTimes,
  classId: PrimerClassId,
  launchArea: string,
  names: ReadonlyMap<string, string>,
): ViewRow[] {
  const own = table.rows.filter(
    (row) => row.classId === classId && (launchArea === ALL_AREAS || row.launchArea === launchArea),
  );
  const byOblast = grouped(own, (row) => row.iso);
  const rows = [...byOblast].map(([iso, pairs]) => combine(names.get(iso)!, pairs));
  // A pair that comes within the rounding step has no printed lower end, so those rank by the upper one.
  const lower = (row: ViewRow) => (isUpTo(row) ? 0 : row.minutesLow!);
  return rows.sort((a, b) => {
    if (a.status === "beyond" || b.status === "beyond") {
      if (a.status !== b.status) return a.status === "beyond" ? 1 : -1;
      return a.kmLow - b.kmLow || a.oblast.localeCompare(b.oblast, "en-US");
    }
    return lower(a) - lower(b) || a.minutesHigh! - b.minutesHigh! || a.oblast.localeCompare(b.oblast, "en-US");
  });
}

/**
 * True if the two areas overlap, touch or come within the rounding step. The
 * table keeps 0 for the lower end, and the site words the pair as "up to"
 * (owner, Nov 30, 2026, #94). It never prints the 0.
 */
export const isUpTo = (row: Pick<ViewRow, "kmLow">) => row.kmLow === 0;

const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function distanceText(row: Pick<ViewRow, "kmLow" | "kmHigh">): string {
  return isUpTo(row)
    ? `up to ${wholeNumber.format(row.kmHigh)} km`
    : `${wholeNumber.format(row.kmLow)} to ${wholeNumber.format(row.kmHigh)} km`;
}

/** A time too short to round to one decimal isn't shown as zero. */
export const shortDuration = (minutes: number) => (minutes < 0.1 ? "under 0.1 min" : durationText(minutes));

export const NO_TIME = "No time: beyond the published range";

export function timeText(row: Pick<ViewRow, "kmLow" | "minutesLow" | "minutesHigh">): string {
  if (row.minutesLow === null || row.minutesHigh === null) return NO_TIME;
  if (isUpTo(row)) return `up to ${shortDuration(row.minutesHigh)}`;
  return `${shortDuration(row.minutesLow)} to ${shortDuration(row.minutesHigh)}`;
}

export const STATUS_TEXT: Record<RangeStatus, string> = {
  within: "Within the longest published range",
  partly_beyond: "Partly beyond the longest published range",
  beyond: "Beyond the longest published range",
};
