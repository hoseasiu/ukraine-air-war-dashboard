/**
 * Reported altitudes and dive angles of Shahed-type drones by period (#153),
 * from weapon_profile_periods.csv. Every figure is one page's, cited; a period
 * with no figure for a measure has one unknown row saying so. Nothing is
 * worked out here beyond grouping, so the drawing shows only what was reported.
 *
 * Types of weapon only: no places, no particular flights and no flight times
 * (AGENTS.md rule 7).
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import { csvParse } from "d3-dsv";
import type { Member, WeaponSource, Weapons } from "../weapons/weaponData.ts";

/** The drawing's panels, in order. Their names say whose reports they hold, not exact dates. */
export const PROFILE_PANELS = [
  { id: "propeller_early", label: "Propeller drones, earlier reports" },
  { id: "propeller_2025", label: "Propeller drones, mid-2025 reports" },
  { id: "jet_2026", label: "Jet-powered variants, 2026 reports" },
] as const;

export type PanelId = (typeof PROFILE_PANELS)[number]["id"];

export const PROFILE_MEASURES = {
  altitude: { label: "Altitude", unit: "km", most: 20 },
  dive_angle: { label: "Dive angle", unit: "degrees", most: 90 },
} as const;

export type ProfileMeasure = keyof typeof PROFILE_MEASURES;

/** The class every row's member belongs to. */
const CLASS_ID = "shahed_drone";

export interface ProfileRow {
  panel: PanelId;
  /** As the page dates it. Empty on an unknown row. */
  period: string;
  /** As the page names it. Empty on an unknown row. */
  weapon: string;
  /** Null where the page's weapon isn't one of the reference table's members. */
  member: Member | null;
  measure: ProfileMeasure;
  /** Null for an "up to" figure, or where the page gives words but no number. */
  low: number | null;
  high: number | null;
  /** The page's own words for the figure. Empty on an unknown row. */
  asPublished: string;
  /** Null only on an unknown row. */
  source: WeaponSource | null;
  note: string;
}

const isPanel = (value: string): value is PanelId => PROFILE_PANELS.some((panel) => panel.id === value);
const isMeasure = (value: string): value is ProfileMeasure => value in PROFILE_MEASURES;

/** Fails on a row that is neither cited nor marked unknown, or a panel left without a row for a measure. */
export function parseProfilePeriods(csv: string, weapons: Weapons): ProfileRow[] {
  const rows = csvParse(csv).map((row, index): ProfileRow => {
    const where = `weapon_profile_periods.csv row ${index + 2}`;
    const { panel = "", measure = "" } = row;
    if (!isPanel(panel)) throw new Error(`${where}: unknown panel ${JSON.stringify(panel)}`);
    if (!isMeasure(measure)) throw new Error(`${where}: unknown measure ${JSON.stringify(measure)}`);
    const number = (value: string | undefined) => (value ? Number(value) : null);
    const low = number(row.low);
    const high = number(row.high);
    const cited = Boolean(row.source);
    if (!cited) {
      if (row.period || row.weapon || row.member || row.low || row.high || row.unit || row.as_published || !row.note) {
        throw new Error(`${where}: an unknown row gives only its panel, measure and a reason`);
      }
      return { panel, period: "", weapon: "", member: null, measure, low, high, asPublished: "", source: null, note: row.note };
    }
    const source = weapons.sources.find((candidate) => candidate.id === row.source);
    if (!source) throw new Error(`${where} cites an unknown source ${JSON.stringify(row.source)}`);
    if (!row.period || !row.weapon || !row.as_published) {
      throw new Error(`${where}: a cited row needs its period, weapon and the page's own words`);
    }
    let member: Member | null = null;
    if (row.member) {
      member = weapons.members.find((candidate) => candidate.id === row.member) ?? null;
      if (!member || member.classId !== CLASS_ID) throw new Error(`${where}: ${row.member} is no ${CLASS_ID} member`);
    }
    const { unit, most } = PROFILE_MEASURES[measure];
    if (high === null) {
      if (low !== null || row.unit) throw new Error(`${where}: a figure needs a high; words alone have no unit`);
    } else {
      if (row.unit !== unit) throw new Error(`${where}: ${measure} is in ${unit}`);
      if (!(high > 0 && high <= most)) throw new Error(`${where}: high out of range`);
      if (low !== null && !(low > 0 && low <= high)) throw new Error(`${where}: low must be above 0 and at most high`);
    }
    return { panel, period: row.period, weapon: row.weapon, member, measure, low, high, asPublished: row.as_published, source, note: row.note ?? "" };
  });

  for (const { id } of PROFILE_PANELS) {
    for (const measure of Object.keys(PROFILE_MEASURES) as ProfileMeasure[]) {
      const own = rows.filter((row) => row.panel === id && row.measure === measure);
      if (!own.length) throw new Error(`weapon_profile_periods.csv: ${id} has no ${measure} row`);
      if (own.some((row) => !row.source) && own.length > 1) {
        throw new Error(`weapon_profile_periods.csv: ${id} ${measure} is unknown, so it has only that row`);
      }
    }
  }
  return rows;
}

/** One period's altitude span: lowest to highest of its rows that give both ends. */
export interface AltitudeBand {
  period: string;
  low: number;
  high: number;
  rows: ProfileRow[];
}

/** An "up to" altitude, with every row that gives it. */
export interface Ceiling {
  high: number;
  rows: ProfileRow[];
}

export interface PanelFigures {
  id: PanelId;
  label: string;
  bands: AltitudeBand[];
  ceilings: Ceiling[];
  /** The steepest dive angle a page gives, and its rows. Null if no page gives a number. */
  steepest: { degrees: number; rows: ProfileRow[] } | null;
  /** Dives described in words, with no angle. */
  described: ProfileRow[];
  /** Unknown rows, each with its reason. */
  unknown: ProfileRow[];
}

/** What each panel draws. Groups the rows; it adds no figure of its own. */
export function panelFigures(rows: readonly ProfileRow[]): PanelFigures[] {
  return PROFILE_PANELS.map(({ id, label }) => {
    const own = rows.filter((row) => row.panel === id && row.source);
    const altitude = own.filter((row) => row.measure === "altitude");
    const spans = altitude.filter((row) => row.low !== null && row.high !== null);
    const bands = [...new Set(spans.map((row) => row.period))].map((period) => {
      const of = spans.filter((row) => row.period === period);
      return {
        period,
        low: Math.min(...of.map((row) => row.low!)),
        high: Math.max(...of.map((row) => row.high!)),
        rows: of,
      };
    });
    const upTo = altitude.filter((row) => row.low === null && row.high !== null);
    const ceilings = [...new Set(upTo.map((row) => row.high!))].map((high) => ({
      high,
      rows: upTo.filter((row) => row.high === high),
    }));
    const angles = own.filter((row) => row.measure === "dive_angle" && row.high !== null);
    const degrees = angles.length ? Math.max(...angles.map((row) => row.high!)) : null;
    return {
      id,
      label,
      bands,
      ceilings,
      steepest: degrees === null ? null : { degrees, rows: angles.filter((row) => row.high === degrees) },
      described: own.filter((row) => row.measure === "dive_angle" && row.high === null),
      unknown: rows.filter((row) => row.panel === id && !row.source),
    };
  });
}

const figure = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** "0.1 km", "60°". */
export function valueText(value: number, measure: ProfileMeasure): string {
  return measure === "dive_angle" ? `${figure.format(value)}°` : `${figure.format(value)} km`;
}

/** "0.1–0.3 km", "up to 5 km", "up to 60°". */
export function spanText(low: number | null, high: number, measure: ProfileMeasure): string {
  if (low === null) return `up to ${valueText(high, measure)}`;
  if (low === high) return valueText(high, measure);
  return `${figure.format(low)}–${valueText(high, measure)}`;
}

/** "1 page" or "3 pages". */
export const pages = (rows: readonly ProfileRow[]) => {
  const count = new Set(rows.map((row) => row.source?.id)).size;
  return `${count} page${count === 1 ? "" : "s"}`;
};

/** The pages behind the rows, each once, in table order. */
export function profileSources(rows: readonly ProfileRow[]): WeaponSource[] {
  return [...new Set(rows.flatMap((row) => (row.source ? [row.source] : [])))];
}
