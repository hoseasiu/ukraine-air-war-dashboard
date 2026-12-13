/**
 * Night sizes beside moonlight and weather (#131): for each year, the median and
 * middle half of the nights in each group. Years are kept apart because night
 * sizes changed a great deal between them.
 *
 * Launch decisions aren't in the data, so nothing here says why a night was
 * large or small.
 */
import * as Plot from "@observablehq/plot";
import { liveChartFrame, type ChartSpec, type Drawing, type Target } from "../chart/chartFrame.ts";
import { chartOption, SAME_SCALE } from "../chart/chartOption.ts";
import type { ChartSource } from "../chart/sourceData.ts";
import { formatDate, nightConditions, nightTable } from "../data.ts";
import { conditionsHeadline } from "../summary/headlineText.ts";
import { plotDefaults } from "../theme/plot.ts";
import {
  CONDITION_IDS,
  CONDITIONS,
  conditionRows,
  FEW_NIGHTS,
  type ConditionId,
  type ConditionRow,
} from "./conditionsData.ts";
import { chartSvg, classLabels, create, footnote, strikeSource, svgText } from "./shared.ts";
import type { Selection } from "./strikeData.ts";

const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const TITLE = "Night sizes by moonlight and weather";
const PANEL_HEIGHT = 200;
const PANEL_MIN_WIDTH = 260;
const TITLE_HEIGHT = 24;

/** What the controls are set to, kept while the filters redraw the page. It isn't a filter. */
let chosenCondition: ConditionId = "moon";
let chosenPoint: string | undefined;
let sameScale = false;

function weatherSource(): ChartSource {
  return {
    kind: "weather",
    asOf: nightConditions.lastDay,
    credit: () =>
      create(
        "p",
        "",
        "Weather: ERA5 reanalysis (Copernicus Climate Change Service, https://doi.org/10.24381/cds.adbb2d47) " +
          "through Open-Meteo, CC BY 4.0, which we reduced to one value a night. Generated using Copernicus " +
          "Climate Change Service information 2026. Moonlight is our own calculation. Data from " +
          `${formatDate(nightConditions.firstDay)} through ${formatDate(nightConditions.lastDay)}.`,
      ),
  };
}

/** Open-Meteo asks for this link wherever its data show. */
function openMeteoCredit(): HTMLElement {
  const link = create("a", "", "Weather data by Open-Meteo.com");
  link.href = "https://open-meteo.com/";
  const line = create("p");
  line.append(link);
  return line;
}

function draw(rows: readonly ConditionRow[], width: number, unit: string, same: boolean): Drawing<ConditionRow> {
  const years = [...new Set(rows.map((row) => row.year))];
  const columns = Math.min(years.length, Math.max(1, Math.floor(width / PANEL_MIN_WIDTH)));
  const panelWidth = Math.floor(width / columns);
  const top = (own: readonly ConditionRow[]) => Math.max(1, ...own.map((row) => row.upper_quarter ?? 0));
  const groups = [...new Set(rows.map((row) => row.group))];
  const lines = Math.ceil(years.length / columns);
  const svg = chartSvg(width, lines * (TITLE_HEIGHT + PANEL_HEIGHT) + TITLE_HEIGHT);
  const targets: Target<ConditionRow>[] = [];

  years.forEach((year, index) => {
    const own = rows.filter((row) => row.year === year);
    const drawn = own.filter((row) => row.median !== null);
    const nights = new Map(own.map((row) => [row.group, row.nights]));
    const marginLeft = 40;
    const marginRight = 8;
    const marginTop = 10;
    const marginBottom = 40;
    const yTop = top(same ? rows : own);
    const plot = Plot.plot({
      ...plotDefaults,
      width: panelWidth,
      height: PANEL_HEIGHT,
      marginLeft,
      marginRight,
      marginTop,
      marginBottom,
      x: { type: "point", domain: groups, label: null, padding: 0.5, tickFormat: (g) => `${g}\n(${nights.get(g)})` },
      y: { label: null, domain: [0, yTop], nice: true, grid: true, ticks: 4 },
      marks: [
        Plot.ruleY([0]),
        Plot.ruleX(drawn, { x: "group", y1: "lower_quarter", y2: "upper_quarter", stroke: "var(--ink)", strokeWidth: 3 }),
        Plot.dot(drawn, {
          x: "group",
          y: "median",
          r: 5,
          stroke: "var(--ink)",
          strokeWidth: 2,
          fill: (row: ConditionRow) => (row.nights < FEW_NIGHTS ? "white" : "var(--ink)"),
        }),
      ],
    });
    const left = (index % columns) * panelWidth;
    const plotTop = Math.floor(index / columns) * (TITLE_HEIGHT + PANEL_HEIGHT) + TITLE_HEIGHT;
    plot.setAttribute("x", String(left));
    plot.setAttribute("y", String(plotTop));
    svg.append(svgText(left + 4, plotTop - 6, year, { "font-weight": 700, "font-size": 16 }), plot);

    const x = plot.scale("x")!;
    const y = plot.scale("y")!;
    for (const row of own) {
      targets.push({ x: left + Number(x.apply(row.group)), y: plotTop + Number(y.apply(row.median ?? 0)), rows: [row] });
    }
  });
  svg.append(
    svgText(width / 2, svg.height.baseVal.value - 6, `${unit} (nights in the group)`, {
      "text-anchor": "middle",
      "font-size": 14,
    }),
  );
  return { element: svg, targets };
}

export function conditionsChart(selection: Selection): HTMLElement {
  const points = nightConditions.points;
  chosenPoint ??= points[0]!.id;

  function spec(): ChartSpec<ConditionRow> {
    const condition = CONDITIONS[chosenCondition];
    const rows = conditionRows(nightTable, nightConditions, selection, chosenCondition, chosenPoint!);
    const point = points.find((entry) => entry.id === chosenPoint)!;
    const where = condition.atPoint ? ` at ${point.name}` : "";
    const shownClasses = selection.classes.map((id) => classLabels[id]).join("; ") || "none (choose one in the filters)";
    return {
      title: TITLE,
      controls,
      headline: conditionsHeadline(rows, condition.noun + where),
      subtitle:
        `Each year’s nights grouped by ${condition.noun}${where}. ` +
        (sameScale ? "Every year is on the same scale." : "Each year has its own vertical scale."),
      howToRead:
        "Each dot is the median number of weapons launched in the nights of one group, and its line runs across the " +
        "middle half of those nights. The number in brackets counts the nights. A hollow dot has fewer than " +
        `${FEW_NIGHTS} nights. The data don’t say how or why launches were decided, and no statistical test is run, ` +
        "so a difference between groups doesn’t show that moonlight or weather caused it. Cloud cover and freezing " +
        "weather change with the season, and night sizes also changed within years for other reasons.",
      description: rows.length
        ? `One panel for each year, showing the median and middle half of night sizes for each group of ` +
          `${condition.noun}${where}. The table gives each group’s figures.`
        : "No chart: no night in the chosen months has a launch count.",
      columns: [
        { key: "year", label: "Year", type: "text" },
        { key: "group", label: `${condition.label} (${condition.unit})`, type: "text" },
        { key: "nights", label: "Nights", type: "number", measure: "launch_derived" },
        {
          key: "median",
          label: "Median weapons launched in a night",
          type: "number",
          measure: "launch_derived",
          missing: "No nights",
          format: (value) => integer.format(value),
        },
        {
          key: "lower_quarter",
          label: "A quarter of nights were at or below",
          type: "number",
          measure: "launch_derived",
          missing: "No nights",
          format: (value) => integer.format(value),
        },
        {
          key: "upper_quarter",
          label: "Three quarters of nights were at or below",
          type: "number",
          measure: "launch_derived",
          missing: "No nights",
          format: (value) => integer.format(value),
        },
      ],
      rows,
      coverage: (row) => ({ from: row.from, to: row.to }),
      pointer: "xy",
      sources: [strikeSource(), weatherSource()],
      shownCredit: openMeteoCredit(),
      footnote: footnote(
        "A night is the reports ending on one Kyiv date, without daytime reports. Its size is the sum of the " +
          "published launch counts, so it can leave some out. Nights with no published count are not shown.",
        "Weather is ERA5, a model’s reconstruction of past weather on a grid of about 25 km, averaged from 18:00 " +
          "the evening before to 09:00, Kyiv time. It describes one point, not the routes flown. Moonlight is the " +
          "share of the Moon’s disk that was lit at midnight; it doesn’t say whether the Moon was up or hidden by cloud.",
        "“Near-freezing humid hours” counts hours with air at 2 m from −10 to 0 °C and relative humidity of 90% " +
          "or more. It’s a rough stand-in for icing weather and says nothing about icing at flight height.",
        `Weapon classes counted: ${shownClasses}.`,
      ),
      emptyText: "No night in the chosen months has a launch count in the classes shown.",
      draw: (data, width) =>
        draw(data, width, CONDITIONS[chosenCondition].unit, sameScale),
    };
  }

  const select = (label: string, options: [string, string][], value: string, onChange: (value: string) => void) => {
    const wrapper = create("label", "", `${label} `);
    const element = create("select");
    for (const [id, name] of options) element.add(new Option(name, id, false, id === value));
    element.addEventListener("change", () => onChange(element.value));
    wrapper.append(element);
    return { wrapper, element };
  };

  const condition = select(
    "Compare by",
    CONDITION_IDS.map((id) => [id, CONDITIONS[id].label]),
    chosenCondition,
    (value) => {
      chosenCondition = value as ConditionId;
      redraw();
    },
  );
  const place = select(
    "Weather at",
    points.map((point) => [point.id, point.name]),
    chosenPoint,
    (value) => {
      chosenPoint = value;
      redraw();
    },
  );
  const scale = chartOption(SAME_SCALE, "Off, each year has its own.", sameScale, (checked) => {
    sameScale = checked;
    redraw();
  });
  const controls = create("div", "condition-controls");
  controls.append(condition.wrapper, place.wrapper, scale.element);
  // Moonlight is the same everywhere, so the place has nothing to change.
  place.element.disabled = !CONDITIONS[chosenCondition].atPoint;

  const chart = liveChartFrame(spec());
  function redraw(): void {
    place.element.disabled = !CONDITIONS[chosenCondition].atPoint;
    chart.update(spec());
  }
  return chart.element;
}
