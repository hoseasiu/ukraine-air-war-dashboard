/**
 * Whether readings of the charts hold across a range of the two definition
 * choices (#135). Each finding is tested on the built tables, so a data refresh
 * can change a verdict but not leave a wrong one.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import { atMinimum, type RateTable } from "../defense/defenseData.ts";
import { atPercentile } from "../strikes/massive.ts";
import { allNights, median, WEEKDAYS, weekdayIndex, type Night, type NightTable } from "../strikes/strikeData.ts";
import { CLASS_IDS, type ClassId } from "../theme/classStyles.ts";

/** The values tried: around each published one, as far as a reader might reasonably defend. */
export const PERCENTILES_TRIED = [90, 95, 97, 99] as const;
export const MINIMUMS_TRIED = [5, 10, 20, 30] as const;

export interface Result {
  holds: boolean;
  /** The figures behind the verdict at this value. */
  detail: string;
}

export interface Finding {
  statement: string;
  /** One for each value tried, in order. */
  results: Result[];
}

// Bars in full, as the Data & Methods bar table gives them.
const barValue = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const list = new Intl.ListFormat("en-US");
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

const yearOf = (night: Night) => night.date.slice(0, 4);

/** Indexes of the largest value. More than one if they tie. */
const tops = (values: readonly number[]) => values.flatMap((v, i) => (v === Math.max(...values) ? [i] : []));

/** Massive nights on each weekday, Monday first. */
function byWeekday(nights: readonly Night[]): number[] {
  return WEEKDAYS.map((_, day) => nights.filter((night) => night.is_massive && weekdayIndex(night.date) === day).length);
}

export function massiveFindings(published: NightTable): Finding[] {
  const tables = PERCENTILES_TRIED.map((value) => atPercentile(published, value));
  const nights = tables.map((table) => allNights(table, CLASS_IDS).filter((night) => night.total !== null));

  // What the published figures show, then tested at every value.
  const highest = published.years.reduce((best, year) => (year.massive_above > best.massive_above ? year : best));
  const publishedDays = byWeekday(allNights(published, CLASS_IDS));
  const leading = tops(publishedDays)[0]!;

  return [
    {
      statement: `${highest.year} has the highest massive bar of any year.`,
      results: tables.map((table) => {
        const best = table.years.reduce((a, b) => (b.massive_above > a.massive_above ? b : a));
        return {
          holds: best.year === highest.year,
          detail: `${best.year} highest, more than ${barValue.format(best.massive_above)}`,
        };
      }),
    },
    {
      statement: "A massive night in one year can be smaller than a night that isn’t massive in another.",
      results: nights.map((own) => {
        const smallest = own.filter((n) => n.is_massive).reduce((a, b) => (b.total! < a.total! ? b : a));
        const ordinary = own.filter((n) => !n.is_massive && yearOf(n) !== yearOf(smallest));
        const largest = Math.max(...ordinary.map((n) => n.total!));
        return {
          holds: smallest.total! < largest,
          detail: `smallest massive ${smallest.total}, largest other ${largest}`,
        };
      }),
    },
    {
      statement: `${WEEKDAYS[leading]} has more massive nights than any other weekday.`,
      results: nights.map((own) => {
        const days = byWeekday(own);
        const best = tops(days);
        return {
          holds: best.length === 1 && best[0] === leading,
          detail:
            best.length === 1
              ? `${WEEKDAYS[best[0]!]}: ${days[best[0]!]}`
              : `${list.format(best.map((i) => WEEKDAYS[i]!))} tie at ${days[best[0]!]}`,
        };
      }),
    },
    {
      statement: "Every weekday has had massive nights.",
      results: nights.map((own) => {
        const fewest = Math.min(...byWeekday(own));
        return { holds: fewest > 0, detail: `fewest on one weekday: ${fewest}` };
      }),
    },
  ];
}

/** A class's monthly rates, keyed by month. */
function rates(table: RateTable, id: ClassId): Map<string, number> {
  return new Map(
    table.rows.flatMap((row) =>
      row.class === id && row.intercept_rate !== null ? [[row.month, row.intercept_rate] as const] : [],
    ),
  );
}

export function rateFindings(published: RateTable): Finding[] {
  const tables = MINIMUMS_TRIED.map((value) => atMinimum(published, value));
  return [
    {
      statement:
        "In every month where both have a rate, the reported rate for cruise missiles is higher than for " +
        "ballistic missiles.",
      results: tables.map((table) => {
        const cruise = rates(table, "cruise");
        const both = [...rates(table, "ballistic")].filter(([month]) => cruise.has(month));
        const higher = both.filter(([month, rate]) => cruise.get(month)! > rate).length;
        return { holds: both.length > 0 && higher === both.length, detail: `${higher} of ${both.length} months` };
      }),
    },
    {
      statement: "The median monthly rate for Shahed-type drones is higher than for ballistic missiles.",
      results: tables.map((table) => {
        const drones = median([...rates(table, "shahed_drone").values()]);
        const ballistic = median([...rates(table, "ballistic").values()]);
        const both = drones !== null && ballistic !== null;
        return {
          holds: both && drones > ballistic,
          detail: both ? `${percent.format(drones)} and ${percent.format(ballistic)}` : "no months with a rate",
        };
      }),
    },
    {
      statement: "No month’s reported rate for ballistic missiles is above 50%.",
      results: tables.map((table) => {
        const own = [...rates(table, "ballistic").values()];
        const highest = own.length ? Math.max(...own) : null;
        return {
          holds: highest !== null && highest <= 0.5,
          detail: highest === null ? "no months with a rate" : `highest ${percent.format(highest)}`,
        };
      }),
    },
  ];
}
