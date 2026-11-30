/**
 * The arithmetic behind the warning lead-time budget (#96): a class's nominal
 * time over a distance, less two delays the reader sets. The delays are the
 * reader's assumptions, so there is no default for either, and a delay that
 * isn't set is null, never zero.
 *
 * No places, and no time to one (AGENTS.md rule 7). No DOM or Vite imports here,
 * so Node can test this file directly.
 */
import { durationText, endText, nominalMinutes, speedText, type ClassBand } from "./flightData.ts";
import type { PrimerClassId } from "../weapons/weaponData.ts";

/** The longest delay the boxes take, in minutes. It only keeps the drawing readable. */
export const MAX_DELAY_MIN = 600;

/** What a box holds: nothing yet, a usable number, or why it can't be used. */
export type Entry = { value: number | null; error: "" } | { value: null; error: string };

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function parseNumber(raw: string): number | null {
  const trimmed = raw.trim();
  return /^(\d+(\.\d*)?|\.\d+)$/.test(trimmed) ? Number(trimmed) : null;
}

const accept = (value: number | null): Entry => ({ value, error: "" });
const refuse = (error: string): Entry => ({ value: null, error });

/** A distance in km, above zero and no farther than the class's longest published range. */
export function distanceEntry(raw: string, longestKm: number): Entry {
  if (!raw.trim()) return accept(null);
  const value = parseNumber(raw);
  if (value === null || value <= 0) return refuse("Enter the distance as a number of kilometers above zero.");
  if (value > longestKm) {
    return refuse(`The longest published range in this class is ${number.format(longestKm)} km. Enter that or less.`);
  }
  return accept(value);
}

/** A delay in minutes. Zero is allowed, since the reader chose it. */
export function delayEntry(raw: string): Entry {
  if (!raw.trim()) return accept(null);
  const value = parseNumber(raw);
  if (value === null || value > MAX_DELAY_MIN) {
    return refuse(`Enter the delay in minutes, from 0 to ${MAX_DELAY_MIN}.`);
  }
  return accept(value);
}

/** The reader's delay as they set it: "2.5 min". */
export const delayText = (minutes: number) => `${number.format(minutes)} min`;

/** A time above zero. One too short to round to a figure isn't shown as zero. */
export const timeText = (minutes: number) => (minutes < 0.05 ? "under 0.1 min" : durationText(minutes));

/** Nominal time less both delays, in words. Zero or less means nothing is left. */
export function leftText(minutes: number): string {
  // Differences of decimals can miss zero by a rounding error.
  if (Math.abs(minutes) < 1e-9) return "Nothing left";
  const size = timeText(Math.abs(minutes));
  return minutes > 0 ? size : `Nothing left (the delays are ${size} longer)`;
}

export interface BudgetRow {
  classId: PrimerClassId;
  /** Which of the class's two band speeds this row uses. */
  speed: "Fastest published speed" | "Slowest published speed";
  kmh: string;
  km: number;
  /** The distance divided by the speed, in minutes. */
  nominal: number;
  detection: number | null;
  alert: number | null;
  /** nominal less both delays, which may be negative. Null until both are set. */
  left: number | null;
  /** The speed's weapon, published figure and source. */
  speedFrom: string;
}

/** Two rows, the fastest speed first. */
export function budgetRows(
  band: ClassBand,
  km: number,
  detection: number | null,
  alert: number | null,
): BudgetRow[] {
  return (
    [
      ["Fastest published speed", band.fastest],
      ["Slowest published speed", band.slowest],
    ] as const
  ).map(([speed, end]) => {
    const nominal = nominalMinutes(km, end.value);
    return {
      classId: band.classId,
      speed,
      kmh: speedText(end.value),
      km,
      nominal,
      detection,
      alert,
      left: detection === null || alert === null ? null : nominal - detection - alert,
      speedFrom: endText(end),
    };
  });
}

/** The result in sentences, shown above the drawing and read out as it changes. */
export function budgetSummary(rows: readonly BudgetRow[]): string {
  const [fast, slow] = rows;
  if (!fast || !slow) return "";
  const times =
    `Over ${number.format(fast.km)} km, the nominal time is ${timeText(fast.nominal)} at the fastest ` +
    `published speed and ${timeText(slow.nominal)} at the slowest.`;
  if (fast.left === null || slow.left === null) return `${times} Set both delays to see what’s left.`;
  const delays = delayText(fast.detection! + fast.alert!);
  const left = (row: BudgetRow, which: string) => `At the ${which} speed: ${leftText(row.left!)}.`;
  return `${times} Left after ${delays} of delays you set. ${left(fast, "fastest")} ${left(slow, "slowest")}`.replace(
    /\.\./g,
    ".",
  );
}
