/**
 * Volunteer alert hours by area for September to November 2026 (#130): one panel
 * a month on one scale. It's kept apart from the official charts because it
 * counts a different thing. It takes its months as settings and reads no filters.
 */
import * as Plot from "@observablehq/plot";
import { chartFrame, formatMonth, type Drawing, type Target } from "../chart/chartFrame.ts";
import { monthPeriod } from "../chart/flags.ts";
import { linkedMonths } from "../chart/monthLink.ts";
import type { ChartSource } from "../chart/sourceData.ts";
import { alertAreas, alertVolunteer, formatDate, manifest } from "../data.ts";
import { COMBINED_LAUNCH_FILL } from "../theme/areaStyles.ts";
import { plotDefaults, titledScale } from "../theme/plot.ts";
import { volunteerRows, type VolunteerRow } from "./volunteerData.ts";
import { paragraph } from "./notes.ts";

export interface VolunteerSettings {
  /** First and last month shown, as YYYY-MM. */
  from: string;
  to: string;
}

const ROW = 22;
const NAME_WIDTH = 176;
const MARGIN = { top: 44, right: 16, bottom: 44 };

function source(): ChartSource {
  return {
    kind: "volunteer_alerts",
    asOf: alertVolunteer.lastDay,
    credit: () =>
      paragraph(
        "Alerts: volunteer (eTryvoga) file of the Ukrainian air-raid sirens dataset (Vadimkin, MIT license), " +
          `commit ${manifest.alerts_recent.commit.slice(0, 7)}. Collected by eTryvoga volunteers.`,
      ),
  };
}

function draw(rows: readonly VolunteerRow[], width: number): Drawing<VolunteerRow> {
  const names = [...new Set(rows.map((row) => row.name))];
  const months = [...new Set(rows.map((row) => row.month))];
  const height = MARGIN.top + names.length * ROW + MARGIN.bottom;
  const panel = (width - NAME_WIDTH - MARGIN.right) / months.length;
  const longest = Math.max(1, ...rows.map((row) => row.hours ?? 0));
  const excluded = new Set(rows.filter((row) => row.hours === null).map((row) => row.name));
  const plot = Plot.plot({
    ...plotDefaults,
    width,
    height,
    marginLeft: NAME_WIDTH,
    marginRight: MARGIN.right,
    marginTop: MARGIN.top,
    marginBottom: MARGIN.bottom,
    fx: { domain: months, label: null, padding: 0.08, tickFormat: (month: string) => formatMonth(month) },
    x: titledScale({ label: "Hours with any part under alert", domain: [0, longest], nice: true, grid: true, ticks: 4 }),
    y: { type: "band", domain: names, label: null, padding: 0.2 },
    marks: [
      Plot.barX(
        rows.filter((row) => row.hours !== null),
        { x: "hours", y: "name", fx: "month", fill: COMBINED_LAUNCH_FILL },
      ),
      // Said in words in each panel, so an empty row can't be read as zero.
      Plot.text(
        rows.filter((row) => excluded.has(row.name)),
        { x: () => 0, y: "name", fx: "month", text: () => "Excluded", textAnchor: "start", dx: 4 },
      ),
      Plot.ruleX([0]),
    ],
  });

  // One target per area, listing each month shown, at its name's end of the row.
  const y = plot.scale("y")!;
  const targets: Target<VolunteerRow>[] = names.map((name) => ({
    x: NAME_WIDTH + panel / 2,
    y: Number(y.apply(name)) + (y.bandwidth ?? 0) / 2,
    rows: rows.filter((row) => row.name === name),
  }));
  return { element: plot, targets, mark: () => linkedMonths.show(null) };
}

export function volunteerChart(settings: VolunteerSettings): HTMLElement {
  const rows = volunteerRows(alertVolunteer, alertAreas, settings.from, settings.to);
  const months = [...new Set(rows.map((row) => row.month))];
  const first = formatMonth(alertVolunteer.months[0]!);
  const last = formatMonth(alertVolunteer.months.at(-1)!);
  const span = months.length > 1 ? `${formatMonth(months[0]!)} to ${formatMonth(months.at(-1)!)}` : months.map(formatMonth).join();

  const footnote = document.createElement("div");
  footnote.className = "chart-footnote";
  footnote.append(
    ...alertVolunteer.excluded.map((area) => paragraph(`${area.name}: ${area.reason}`)),
    paragraph(
      "Since Sept 5, 2026, the volunteer file counts an oblast as under alert while any of its districts is. " +
        "Sept 1 to 4 were read from a Telegram channel by the older method. Yellow and red alerts both count.",
    ),
  );

  return chartFrame<VolunteerRow>({
    title: `Volunteer alert hours by oblast, ${first} to ${last}`,
    subtitle:
      `After the official figures end. Hours with any part of an oblast under alert, not comparable with the ` +
      `charts above. Data to ${formatDate(alertVolunteer.lastDay)}.`,
    howToRead:
      "Each panel is a month, on one scale, and each bar is the hours in that month when any part of the area was " +
      "under air-raid alert. One raion under alert counts the same as all of them, so these figures run higher " +
      "than an average over raions would and mustn’t be set against the official charts above. Areas are in order " +
      "of their hours over the months shown. Excluded areas come last and have no figure, which doesn’t mean no alerts.",
    description: rows.length
      ? `Bar charts of hours under air-raid alert by oblast, one for each month, ${span}. The table gives each figure.`
      : "No chart: the chosen months have no volunteer figures.",
    columns: [
      { key: "name", label: "Oblast", type: "text" },
      { key: "month", label: "Month", type: "month" },
      {
        key: "hours",
        label: "Alert hours (any part of the area)",
        type: "number",
        measure: "volunteer_alert_hours",
        missing: "Excluded: no figures",
      },
      { key: "note", label: "Why excluded", type: "text", tableOnly: true },
    ],
    rows,
    coverage: rows.length
      ? (row) => monthPeriod(row.month)
      : monthPeriod(alertVolunteer.months[0]!),
    sources: [source()],
    footnote,
    emptyText: rows.length
      ? undefined
      : `Volunteer figures cover ${first} to ${last} only. Widen “Months shown” to include some of them.`,
    pointer: "xy",
    draw,
  });
}
