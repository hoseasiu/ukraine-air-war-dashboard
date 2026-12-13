/**
 * The massive-night label at a percentile the reader chooses (#135). The
 * published definition is the 95th (docs/data-audit.md#definitions), worked out
 * by the pipeline; this repeats its arithmetic on the built nights table.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import { CLASS_IDS } from "../theme/classStyles.ts";
import { allNights, type NightTable } from "./strikeData.ts";

/** "90th", "91st", "92nd", "93rd". */
export function ordinal(value: number): string {
  const teen = value % 100 >= 11 && value % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][value % 10] ?? "th");
  return `${value}${suffix}`;
}

/** The value `fraction` of the way through sorted values, interpolating linearly, as pandas does. */
function quantileOf(sorted: readonly number[], fraction: number): number {
  const at = (sorted.length - 1) * fraction;
  const low = Math.floor(at);
  const high = Math.min(low + 1, sorted.length - 1);
  return sorted[low]! + (sorted[high]! - sorted[low]!) * (at - low);
}

/**
 * The table with each year's bar and each night's massive label worked out at
 * `percentile`. At the table's own percentile it's returned as it is, so the
 * published figures are the pipeline's.
 */
export function atPercentile(table: NightTable, percentile: number): NightTable {
  const quantile = percentile / 100;
  if (quantile === table.quantile) return table;
  const nights = allNights(table, CLASS_IDS).filter((night) => night.total !== null);
  const massive = new Set<string>();
  const years = table.years.map((entry) => {
    const own = nights.filter((night) => night.date.startsWith(`${entry.year}-`));
    const bar = quantileOf(own.map((night) => night.total!).sort((a, b) => a - b), quantile);
    const chosen = own.filter((night) => night.total! > bar);
    for (const night of chosen) massive.add(night.date);
    return { ...entry, massive_above: Math.round(bar * 10_000) / 10_000, n_massive: chosen.length };
  });
  const known = new Set(nights.map((night) => night.date));
  const rows = table.rows.map((row) => ({ ...row, is_massive: known.has(row.date) ? massive.has(row.date) : null }));
  return { ...table, quantile, years, rows };
}
