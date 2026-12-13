/**
 * Daytime reports by month, beside alert hours in the daytime window (#129):
 * the rows that chart draws. The pipeline says which reports are daytime
 * (pipeline/strikes.py) and which hours the window covers (pipeline/alerts.py).
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import { BALLISTIC_RESTRICTION_FROM, monthPeriod } from "../chart/flags.ts";
import { nationalMonth, type AlertTable } from "../alerts/alertData.ts";
import { isSubset, monthsShown, sumKnown, type MonthTable, type Selection } from "./strikeData.ts";

export interface DaytimeRow {
  month: string;
  /** Says which days a partial month has; otherwise "Whole month". */
  days: string;
  /** Launches in daytime reports of the chosen classes. null when none is known, never 0 for unknown. */
  launched: number | null;
  /** Report entries (one per report and model) that are daytime reports. */
  daytime_reports: number;
  daytime_unknown: number;
  /** All report entries of the chosen classes, and those with no time of day. */
  reports: number;
  untimed: number;
  /** Alert hours in the daytime window, mean over areas. null outside the alert table's months. */
  daytime_hours: number | null;
  ballistic_restricted: boolean;
  classes_not_split: boolean;
  alert_end_assumed: boolean;
  alert_regions_excluded: boolean;
  alert_granularity_change: boolean;
  alert_month_partial: boolean;
}

/** One row for every strike month in the range. */
export function daytimeRows(
  strikes: MonthTable,
  alerts: AlertTable,
  selection: Selection,
  formatDay: (date: string) => string,
): DaytimeRow[] {
  const subset = isSubset(selection.classes) && selection.classes.length > 0;
  return monthsShown(strikes, selection.from, selection.to).map((month) => {
    const found = strikes.rows.filter((row) => row.month === month && selection.classes.includes(row.class));
    const total = (key: "n_daytime_reports" | "n_daytime_unknown_launched" | "n_reports" | "n_untimed_reports") =>
      found.reduce((sum, row) => sum + row[key], 0);
    const whole = monthPeriod(month);
    const national = nationalMonth(alerts, month);
    return {
      month,
      days:
        strikes.firstDay > whole.from
          ? `Partial: from ${formatDay(strikes.firstDay)}`
          : strikes.lastDay < whole.to
            ? `Partial: through ${formatDay(strikes.lastDay)}`
            : "Whole month",
      launched: sumKnown(found.map((row) => row.daytime_launched)),
      daytime_reports: total("n_daytime_reports"),
      daytime_unknown: total("n_daytime_unknown_launched"),
      reports: total("n_reports"),
      untimed: total("n_untimed_reports"),
      daytime_hours: national.daytime_hours,
      ballistic_restricted:
        found.some((row) => row.ballistic_restricted) || whole.to >= BALLISTIC_RESTRICTION_FROM,
      classes_not_split: subset,
      alert_end_assumed: national.alert_end_assumed,
      alert_regions_excluded: national.alert_regions_excluded,
      alert_granularity_change: national.alert_granularity_change,
      alert_month_partial: national.alert_month_partial,
    };
  });
}
