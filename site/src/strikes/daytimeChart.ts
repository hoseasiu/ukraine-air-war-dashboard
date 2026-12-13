/**
 * Launches in daytime reports by month, above alert hours in the daytime window
 * (#129). Two panels share the months, each with its own scale.
 *
 * Nothing here relates the two series, so the wording mustn't either.
 */
import * as Plot from "@observablehq/plot";
import { monthMarker } from "../alerts/monthMarker.ts";
import { alertSource } from "../alerts/notes.ts";
import { chartFrame, formatMonth, type Drawing, type Target } from "../chart/chartFrame.ts";
import { monthPeriod } from "../chart/flags.ts";
import { monthHighlight } from "../chart/monthHighlight.ts";
import { linkedMonths } from "../chart/monthLink.ts";
import { monthBand } from "../chart/periodBandMarks.ts";
import { RAION_BAND, RESTRICTED_BAND } from "../chart/periodBands.ts";
import { plotTargets } from "../chart/plotTargets.ts";
import { alertMonthly, formatDate, monthlyTable } from "../data.ts";
import { daytimeHeadline } from "../summary/headlineText.ts";
import { COMBINED_LAUNCH_FILL } from "../theme/areaStyles.ts";
import type { ClassId } from "../theme/classStyles.ts";
import { classFill } from "../theme/marks.ts";
import { plotDefaults } from "../theme/plot.ts";
import { daytimeRows, type DaytimeRow } from "./daytimeData.ts";
import { chartSvg, classLabels, footnote, monthAxisTicks, strikeSource, svgText } from "./shared.ts";
import type { Selection } from "./strikeData.ts";

const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Each panel's height between its margins, and the room for its name. */
const PLOT_HEIGHT = 140;
const TITLE_HEIGHT = 24;

/** The window as the build wrote it, such as "08:00 to 18:00". */
export const daytimeWindowText = (): string =>
  `${alertMonthly.daytimeWindow.from} to ${alertMonthly.daytimeWindow.to}`;

function draw(rows: readonly DaytimeRow[], width: number, classes: readonly ClassId[]): Drawing<DaytimeRow> {
  const months = rows.map((row) => row.month);
  const marginRight = 36;
  const plotWidth = width - plotDefaults.marginLeft - marginRight;
  const x = {
    type: "band" as const,
    domain: months,
    label: null,
    padding: 0.2,
    ...monthAxisTicks(months, plotWidth),
  };
  const top = (values: (number | null)[]) => [0, Math.max(1, ...values.filter((value) => value !== null))];
  const lastAlert = alertMonthly.months.at(-1)!;
  const afterAlerts = months.find((month) => month > lastAlert);
  const noHours = rows.every((row) => row.daytime_hours === null);
  const noLaunches = rows.every((row) => row.launched === null);
  const endText = `No official alert figures after ${formatDate(alertMonthly.lastDay)}`;

  const launches = Plot.plot({
    ...plotDefaults,
    width,
    marginRight,
    marginTop: 28,
    marginBottom: 8,
    height: PLOT_HEIGHT + 36,
    x: { ...x, axis: null },
    y: { label: null, domain: top(rows.map((row) => row.launched)), nice: true, grid: true, ticks: 4 },
    marks: [
      Plot.barY(rows, { x: "month", y: "launched", fill: classes.length === 1 ? classFill(classes[0]!) : COMBINED_LAUNCH_FILL }),
      Plot.ruleY([0]),
      ...(noLaunches ? [Plot.text(["No launches counted in daytime reports"], { frameAnchor: "middle" })] : []),
    ],
  });
  // Two lines above the plot: the band's label, then the end of the alert figures.
  const hours = Plot.plot({
    ...plotDefaults,
    width,
    marginRight,
    marginTop: 56,
    marginBottom: 32,
    height: PLOT_HEIGHT + 88,
    x,
    y: { label: null, domain: top(rows.map((row) => row.daytime_hours)), nice: true, grid: true, ticks: 4 },
    marks: [
      Plot.ruleY([0]),
      Plot.lineY(rows, { x: "month", y: "daytime_hours", stroke: "var(--ink)", strokeWidth: 2 }),
      Plot.dot(rows, { x: "month", y: "daytime_hours", fill: "var(--ink)", r: months.length > 30 ? 3 : 4.5 }),
      ...(noHours
        ? [Plot.text([endText], { frameAnchor: "middle" })]
        : afterAlerts
          ? monthMarker(months, afterAlerts, endText, plotWidth)
          : []),
    ],
  });
  monthBand(launches, months, RESTRICTED_BAND);
  monthBand(hours, months, RAION_BAND, 28);

  const panels = [
    { plot: launches, title: "Launched, in daytime reports" },
    { plot: hours, title: `Alert hours from ${daytimeWindowText()}, mean across areas` },
  ];
  const svg = chartSvg(width, panels.reduce((sum, panel) => sum + TITLE_HEIGHT + Number(panel.plot.getAttribute("height")), 0));
  let offset = 0;
  for (const { plot, title } of panels) {
    const plotTop = offset + TITLE_HEIGHT;
    plot.setAttribute("x", "0");
    plot.setAttribute("y", String(plotTop));
    svg.append(svgText(4, offset + 18, title, { "font-weight": 700, "font-size": 16 }), plot);
    offset = plotTop + Number(plot.getAttribute("height"));
  }

  // One target per month, listing both figures, at the top of its bar. A month
  // without a bar still gets one, so its missing figure can be read.
  const targets = plotTargets(launches, rows, { x: (r) => r.month, y: (r) => r.launched ?? 0 }).map((target) => ({
    ...target,
    y: target.y + TITLE_HEIGHT,
  }));
  const highlights = [monthHighlight(launches, months), monthHighlight(hours, months)];
  linkedMonths.add(svg, (month) => highlights.forEach((highlight) => highlight(month)));
  const mark = (target: Target<DaytimeRow> | null) => linkedMonths.show(target?.rows[0]!.month ?? null);
  return { element: svg, targets, mark };
}

export function daytimeChart(selection: Selection): HTMLElement {
  const rows = daytimeRows(monthlyTable, alertMonthly, selection, formatDate);
  const sum = (key: "reports" | "untimed") => rows.reduce((total, row) => total + row[key], 0);
  const untimed = sum("untimed");
  const shownClasses = selection.classes.map((id) => classLabels[id]).join("; ") || "none (choose one in the filters)";
  return chartFrame<DaytimeRow>({
    title: "Daytime reports and daytime alert hours by month",
    headline: daytimeHeadline(rows),
    subtitle: untimed
      ? `${integer.format(untimed)} of ${integer.format(sum("reports"))} report entries here give no time of day, ` +
        "so none of them can be counted as daytime."
      : "Every report entry here gives a time of day.",
    howToRead:
      "The top panel adds up the launches in daytime reports: those that start from 05:00 to 12:59 Kyiv time and " +
      "end from 15:00 the same day. The bottom panel shows the hours under air-raid alert between " +
      `${daytimeWindowText()} for the average area, on every day of the month and for alerts of any cause. The ` +
      "panels have separate scales. Seeing them side by side doesn’t show that one caused the other. A report with " +
      "only a date isn’t counted as daytime, and such reports are common before 2025, so earlier months can’t be " +
      "compared fairly with later ones.",
    description: rows.length
      ? `Two aligned panels by month, ${formatMonth(rows[0]!.month)} to ${formatMonth(rows.at(-1)!.month)}: a bar ` +
        `chart of launches in daytime reports above a line chart of mean alert hours from ${daytimeWindowText()}. ` +
        "The table gives each month’s figures."
      : "No chart: the chosen months have no strike reports.",
    columns: [
      { key: "month", label: "Month", type: "month" },
      {
        key: "launched",
        label: "Launched, in daytime reports",
        type: "number",
        measure: "launched",
        missing: "No count",
        format: (value) => integer.format(value),
      },
      { key: "daytime_reports", label: "Daytime report entries", type: "number", measure: "launch_derived" },
      {
        key: "daytime_unknown",
        label: "Daytime entries with no published launch count",
        type: "number",
        measure: "launch_derived",
        tableOnly: true,
      },
      { key: "untimed", label: "Report entries with no time of day", type: "number", measure: "launch_derived" },
      { key: "reports", label: "All report entries", type: "number", measure: "launch_derived", tableOnly: true },
      {
        key: "daytime_hours",
        label: `Alert hours, ${daytimeWindowText()} (mean across areas)`,
        type: "number",
        measure: "alert_hours",
        missing: "No figures",
      },
      { key: "days", label: "Days covered", type: "text" },
    ],
    rows,
    coverage: (row) => monthPeriod(row.month),
    pointer: "x",
    sources: [strikeSource(), alertSource()],
    footnote: footnote(
      `Weapon classes in the top panel: ${shownClasses}. The class filter doesn’t change alert hours. ` +
        "An entry is one report for one weapon model. A month with no bar had no launch count in a daytime report, " +
        "which doesn’t mean that nothing was launched in daytime.",
    ),
    draw: (data, width) => draw(data, width, selection.classes),
  });
}
