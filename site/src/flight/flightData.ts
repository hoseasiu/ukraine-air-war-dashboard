/**
 * The rows behind the range and flight-time charts (#88), worked out from the
 * weapon reference tables. Everything is by class or weapon: no places, and no
 * flight time to a place.
 *
 * A "nominal time" is a distance divided by one published speed held for the
 * whole of it. It isn't a flight time (AGENTS.md rule 7).
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import { csvParse } from "d3-dsv";
import {
  PRIMER_CLASS_IDS,
  type Member,
  type PrimerClassId,
  type SourceFigure,
  type WeaponSource,
  type Weapons,
} from "../weapons/weaponData.ts";

/** One member's published figures for range or speed, widest span. */
export interface RangeRow {
  member: string;
  classId: PrimerClassId;
  name: string;
  /** Both null if no figure could be cited. Never zero. */
  low: number | null;
  high: number | null;
  /** Who gives each figure, and its note, or why there's none. */
  detail: string;
}

/** "CSIS Missile Threat". Naming Wikipedia says which figures are the weakest. */
const publisher = (source: WeaponSource) => source.publisher.split(",")[0]!;

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** One source's own figure, with its note: "CSIS Missile Threat: 400–500 km." */
export function figureText(figure: SourceFigure): string {
  return `${publisher(figure.source)}: ${sentence(figure.value)}${figure.note ? ` ${figure.note}` : ""}`;
}

const measureOf = (member: Member, id: "range" | "speed") => member.measures.find((entry) => entry.id === id)!;

/** Every member's range, in class order. `figures` are the rows of weapon_figures.csv. */
export function rangeRows(weapons: Weapons, figures: readonly PublishedFigure[]): RangeRow[] {
  return weapons.members.map((member) => {
    const measure = measureOf(member, "range");
    const own = figures.filter((row) => row.member === member.id && row.measure === "range");
    const known = measure.value !== null;
    return {
      member: member.id,
      classId: member.classId,
      name: member.name,
      low: known ? Math.min(...own.map((row) => row.low)) : null,
      high: known ? Math.max(...own.map((row) => row.high)) : null,
      detail: known ? measure.figures.map(figureText).join(" ") : measure.unknownReason,
    };
  });
}

/** A figure's numbers. weaponData.ts has already checked the table; it keeps only the text. */
export interface PublishedFigure {
  member: string;
  measure: string;
  low: number;
  high: number;
  unit: string;
  source: string;
}

export function parsePublishedFigures(figuresCsv: string): PublishedFigure[] {
  return csvParse(figuresCsv)
    .filter((row) => row.low)
    .map((row) => ({
      member: row.member!,
      measure: row.measure!,
      low: Number(row.low),
      high: Number(row.high),
      unit: row.unit!,
      source: row.source!,
    }));
}

/**
 * Mach at sea level, as the reference tables' speed categories use
 * (tests/test_weapons.py). Mach depends on altitude, so it's a convention.
 */
export const MACH_KMH = 1225;

const KMH_PER_UNIT: Record<string, number> = { "km/h": 1, "m/s": 3.6, Mach: MACH_KMH };

export function toKmh(value: number, unit: string): number {
  const factor = KMH_PER_UNIT[unit];
  if (!factor) throw new Error(`Unknown speed unit: ${JSON.stringify(unit)}`);
  return value * factor;
}

/** One end of a class's band, and the cited figure that sets it. */
export interface BandEnd {
  /** km/h for a speed, km for a range. */
  value: number;
  member: Member;
  figure: SourceFigure;
}

/**
 * Members whose published speeds are for air defense. The bands leave them out,
 * as the reference table leaves out their ranges (owner, Nov 29, 2026, #88).
 */
export const AIR_DEFENSE_SPEEDS: readonly string[] = ["s_300", "s_400"];

export interface ClassBand {
  classId: PrimerClassId;
  slowest: BandEnd;
  fastest: BandEnd;
  longest: BandEnd;
  /** The weapons the speeds come from, and those with none cited. */
  withSpeed: Member[];
  withoutSpeed: Member[];
  /** Weapons with a cited speed that the band leaves out (AIR_DEFENSE_SPEEDS). */
  speedLeftOut: Member[];
  withoutRange: Member[];
}

/** A class with no cited speed or no cited range has no band, and says why. */
export interface NoBand {
  classId: PrimerClassId;
  reason: string;
}

export const hasBand = (entry: ClassBand | NoBand): entry is ClassBand => "slowest" in entry;

/**
 * A member's cited figures for one measure, with their numbers. The figures of
 * weaponData.ts are in table order, as these rows are.
 */
function ends(member: Member, id: "range" | "speed", figures: readonly PublishedFigure[]) {
  const rows = figures.filter((row) => row.member === member.id && row.measure === id);
  const shown = measureOf(member, id).figures;
  if (rows.length !== shown.length || rows.some((row, index) => row.source !== shown[index]!.source.id)) {
    throw new Error(`${member.id} ${id}: the figures don't line up with the table's rows`);
  }
  return rows.map((row, index) => ({ row, member, figure: shown[index]! }));
}

/**
 * One band per class: its slowest and fastest cited speeds, apart from those
 * published for air defense, and its longest cited range.
 */
export function classBands(weapons: Weapons, figures: readonly PublishedFigure[]): (ClassBand | NoBand)[] {
  return PRIMER_CLASS_IDS.map((classId) => {
    const members = weapons.members.filter((member) => member.classId === classId);
    const leftOut = members.filter(
      (member) => AIR_DEFENSE_SPEEDS.includes(member.id) && measureOf(member, "speed").value !== null,
    );
    const inBand = members.filter((member) => !leftOut.includes(member));
    const speeds = inBand.flatMap((member) => ends(member, "speed", figures));
    const ranges = members.flatMap((member) => ends(member, "range", figures));
    if (!speeds.length || !ranges.length) {
      const missing = [speeds.length ? "" : "speed", ranges.length ? "" : "range"].filter(Boolean).join(" or ");
      return { classId, reason: `No published ${missing} that we could cite for this class, so no band is drawn.` };
    }
    // The first of equals keeps the choice stable.
    const pick = <T>(list: readonly T[], value: (entry: T) => number, better: (a: number, b: number) => boolean) =>
      list.reduce((best, entry) => (better(value(entry), value(best)) ? entry : best));
    const slow = pick(speeds, (entry) => toKmh(entry.row.low, entry.row.unit), (a, b) => a < b);
    const fast = pick(speeds, (entry) => toKmh(entry.row.high, entry.row.unit), (a, b) => a > b);
    const long = pick(ranges, (entry) => entry.row.high, (a, b) => a > b);
    return {
      classId,
      slowest: { value: toKmh(slow.row.low, slow.row.unit), member: slow.member, figure: slow.figure },
      fastest: { value: toKmh(fast.row.high, fast.row.unit), member: fast.member, figure: fast.figure },
      longest: { value: long.row.high, member: long.member, figure: long.figure },
      withSpeed: inBand.filter((member) => measureOf(member, "speed").value !== null),
      withoutSpeed: members.filter((member) => measureOf(member, "speed").value === null),
      speedLeftOut: leftOut,
      withoutRange: members.filter((member) => measureOf(member, "range").value === null),
    };
  });
}

export const nominalMinutes = (km: number, kmh: number) => (km / kmh) * 60;

const oneDecimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * "4.3 min", "38 min" or "13 h 53 min". The inputs are rough, so nothing finer
 * than a minute is shown from 10 minutes up.
 */
export function durationText(minutes: number): string {
  if (minutes < 10) return `${oneDecimal.format(minutes)} min`;
  const whole = Math.round(minutes);
  if (whole < 120) return `${whole} min`;
  const rest = whole % 60;
  return `${Math.floor(whole / 60)} h${rest ? ` ${rest} min` : ""}`;
}

export const speedText = (kmh: number) => `${wholeNumber.format(kmh)} km/h`;

/** The weapon, the published figure and who gives it: what an end of a band traces to. */
export function endText(end: BandEnd): string {
  return `${end.member.name}. ${figureText(end.figure)}`;
}

/**
 * The distances every panel's points and the table use, so classes can be
 * compared at the same distance. Each class adds its own longest range.
 */
export const SHARED_DISTANCES_KM = [100, 250, 500, 1000, 2500, 5000] as const;

export interface TimeRow {
  classId: PrimerClassId;
  km: number;
  /** At the class's fastest published speed. */
  shortest: number;
  /** At its slowest. */
  longest: number;
  /** The two speeds used, each with its weapon and source. */
  fastestFrom: string;
  slowestFrom: string;
}

export function timeRows(bands: readonly (ClassBand | NoBand)[]): TimeRow[] {
  return bands.filter(hasBand).flatMap((band) => {
    const max = band.longest.value;
    return [...SHARED_DISTANCES_KM.filter((km) => km < max), max].map((km) => ({
      classId: band.classId,
      km,
      shortest: nominalMinutes(km, band.fastest.value),
      longest: nominalMinutes(km, band.slowest.value),
      fastestFrom: `${speedText(band.fastest.value)}: ${endText(band.fastest)}`,
      slowestFrom: `${speedText(band.slowest.value)}: ${endText(band.slowest)}`,
    }));
  });
}

/** What a reference table's page says about how a weapon typically flies. */
export interface FlightProfile {
  member: Member;
  text: string;
  sources: WeaponSource[];
  note: string;
}

/** weapon_profiles.csv. Every class with a card needs at least one, and each row a source. */
export function parseProfiles(profilesCsv: string, weapons: Weapons): FlightProfile[] {
  const profiles = csvParse(profilesCsv).map((row): FlightProfile => {
    const where = `weapon_profiles.csv: ${row.member}`;
    const member = weapons.members.find((candidate) => candidate.id === row.member);
    if (!member) throw new Error(`${where} is no member`);
    const sources = (row.sources ?? "")
      .split(";")
      .filter(Boolean)
      .map((id) => {
        const source = weapons.sources.find((candidate) => candidate.id === id);
        if (!source) throw new Error(`${where} cites an unknown source ${JSON.stringify(id)}`);
        return source;
      });
    if (!row.profile || !sources.length) throw new Error(`${where} needs a profile and a source`);
    return { member, text: row.profile, sources, note: row.note ?? "" };
  });
  if (new Set(profiles.map((profile) => profile.member)).size !== profiles.length) {
    throw new Error("weapon_profiles.csv: each member only once");
  }
  for (const classId of PRIMER_CLASS_IDS) {
    if (!profiles.some((profile) => profile.member.classId === classId)) {
      throw new Error(`weapon_profiles.csv: none in ${classId}`);
    }
  }
  return profiles;
}

export interface SpeedCategory {
  /** "subsonic", "supersonic", "hypersonic" or "unknown". */
  category: string;
  members: Member[];
  /** The pages behind it, each once. Empty if unknown. */
  sources: WeaponSource[];
}

/** A class's members grouped by the table's speed category, slowest first and unknown last. */
export function speedCategories(weapons: Weapons, classId: PrimerClassId): SpeedCategory[] {
  const members = weapons.members.filter((member) => member.classId === classId);
  const found = ["subsonic", "supersonic", "hypersonic", "unknown"].map((category) => {
    const of = members.filter((member) => member.speedCategory.text === category);
    return { category, members: of, sources: [...new Set(of.flatMap((member) => member.speedCategory.sources))] };
  });
  if (found.reduce((total, entry) => total + entry.members.length, 0) !== members.length) {
    throw new Error(`${classId}: a member has a speed category this page doesn't know`);
  }
  return found.filter((entry) => entry.members.length);
}
