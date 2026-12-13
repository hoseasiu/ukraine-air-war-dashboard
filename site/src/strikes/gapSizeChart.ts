/**
 * Days since the previous massive night against the night's size, by year
 * (plan §2 A2, A4; #134). It describes the pairs; it fits no line and compares
 * no years.
 */
import * as Plot from "@observablehq/plot";
import { chartFrame } from "../chart/chartFrame.ts";
import { plotTargets } from "../chart/plotTargets.ts";
import { nightTable } from "../data.ts";
import { promptList } from "../teaching/promptList.ts";
import { GAP_SIZE_PROMPTS } from "../teaching/prompts.ts";
import { areaSymbolPath, svgElement } from "../theme/marks.ts";
import { plotDefaults, titledScale } from "../theme/plot.ts";
import { yearStyle } from "../theme/yearStyles.ts";
import {
  barText,
  barValue,
  count,
  create,
  footnote,
  massiveDefinition,
  RESTRICTED_BAR_NOTE,
  settingNote,
  strikeSource,
} from "./shared.ts";
import { gapSizeRows, type GapSizeRow, type NightTable, type Selection } from "./strikeData.ts";

const HEIGHT = 380;

export function gapSizeChart(
  selection: Pick<Selection, "from" | "to">,
  table: NightTable = nightTable,
): HTMLElement {
  const rows = gapSizeRows(table, selection);
  // A year keeps its style whatever months are shown, so styles go by its place in the data.
  const years = table.years.map((entry, index) => ({
    year: String(entry.year),
    bar: entry.massive_above,
    style: yearStyle(index),
  }));
  const shown = years.filter((entry) => rows.some((row) => row.year === entry.year));

  const key = create("ul", "chart-legend");
  key.setAttribute("aria-label", "Key: each year’s points and massive bar");
  for (const { year, bar, style } of shown) {
    const item = create("li");
    const mark = svgElement("svg", { width: 40, height: 16, "aria-hidden": "true", focusable: "false" });
    mark.append(
      svgElement("line", {
        x1: 0,
        x2: 40,
        y1: 8,
        y2: 8,
        stroke: style.color,
        "stroke-width": 2,
        "stroke-dasharray": style.dash,
      }),
      svgElement("path", { d: areaSymbolPath(style, 70), transform: "translate(20,8)", fill: style.color }),
    );
    item.append(mark, `${year}: massive above ${barText(bar)}`);
    key.append(item);
  }

  const chart = chartFrame<GapSizeRow>({
    title: "Gaps before massive nights and their size",
    subtitle:
      "Each point is a massive night. The bar differs by year, so don’t compare gaps between years as a measure of " +
      `size; a date with no night may be unreported, not quiet.${settingNote(table)}`,
    howToRead:
      "Each point is a massive night: across, the days since the massive night before it; up, the weapons launched. " +
      "Each year has its own symbol and color, and a horizontal line at its massive bar. The days axis is " +
      "stretched at the short end (a square-root scale), where most points are. The chart describes what was " +
      `reported; no line is fitted and it shows no cause. ${massiveDefinition(table)} The weapon-class filter ` +
      "doesn’t apply here.",
    description: rows.length
      ? `Scatter of days since the previous massive night against weapons launched, for ${rows.length} massive ` +
        `nights in the months shown, with gaps from ${Math.min(...rows.map((r) => r.gap_days))} to ` +
        `${Math.max(...rows.map((r) => r.gap_days))} days. ` +
        shown.map(({ year, bar }) => `${year}: massive above ${barText(bar)}.`).join(" ")
      : "No chart: there is no massive night with an earlier one in the months chosen.",
    columns: [
      { key: "year", label: "Year", type: "text" },
      { key: "date", label: "Massive night ending", type: "date" },
      { key: "previous", label: "Massive night before it", type: "date" },
      { key: "gap_days", label: "Days since the massive night before", type: "number", measure: "launch_derived" },
      { key: "total", label: "Launched that night, all counted classes", type: "number", measure: "launched" },
      {
        key: "massive_above",
        label: "That year’s massive bar (massive means more)",
        type: "number",
        measure: "launch_derived",
        format: barValue.format,
      },
    ],
    rows,
    coverage: (row) => ({ from: row.previous, to: row.date }),
    scaleKey: key,
    pointer: "xy",
    sources: [strikeSource()],
    footnote: footnote(
      "A gap is counted from the massive night before, even if that night is in an earlier year or outside the " +
        "months shown. The first massive night in the data has no gap, so it isn’t here.",
      "Dates with no night may have been quiet or unreported, so a long gap isn’t evidence that nothing was " +
        "launched.",
      RESTRICTED_BAR_NOTE,
    ),
    draw(data, width) {
      const gaps = data.map((row) => row.gap_days);
      const top = Math.max(1, ...data.map((row) => row.total), ...shown.map((entry) => entry.bar)) * 1.05;
      const plot = Plot.plot({
        ...plotDefaults,
        width,
        height: HEIGHT,
        x: titledScale({
          type: "sqrt",
          label: "Days since the massive night before",
          domain: [0, Math.max(1, ...gaps) * 1.02],
          ticks: width >= 700 ? 12 : 6,
          tickFormat: (value: number) => count.format(value),
        }),
        y: titledScale({ label: "Weapons launched in the night", grid: true, domain: [0, top] }),
        marks: [
          ...shown.map(({ bar, style }) =>
            Plot.ruleY([bar], { stroke: style.color, strokeWidth: 2, strokeDasharray: style.dash }),
          ),
          ...shown.map(({ year, style }) =>
            Plot.dot(
              data.filter((row) => row.year === year),
              { x: "gap_days", y: "total", symbol: style.symbol, r: 5, fill: style.color, stroke: "#ffffff" },
            ),
          ),
          Plot.ruleY([0]),
        ],
      });
      const targets = plotTargets(plot, data, { x: (row) => row.gap_days, y: (row) => row.total });
      return { element: plot, targets };
    },
  });

  const wrapper = create("div");
  wrapper.append(chart, create("h4", "", "A question to discuss"), promptList(GAP_SIZE_PROMPTS));
  return wrapper;
}
