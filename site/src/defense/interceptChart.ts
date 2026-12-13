/** Reported intercept rate by month, one panel per weapon class (plan §2 B1). */
import * as Plot from "@observablehq/plot";
import { formatMonth, liveChartFrame, type ChartSpec, type Target } from "../chart/chartFrame.ts";
import { chartOption, SAME_SCALE, type ChartOption } from "../chart/chartOption.ts";
import { monthPeriod } from "../chart/flags.ts";
import { drawMarkerRules, drawMarkers, eventKey, eventOption, markerHeadroom, MARKER_WIDTH } from "../annotations/eventMarkers.ts";
import { placeMarkers } from "../annotations/markerLayout.ts";
import { monthHighlight } from "../chart/monthHighlight.ts";
import { linkedMonths, type ShowMonth } from "../chart/monthLink.ts";
import { monthBand } from "../chart/periodBandMarks.ts";
import { RESTRICTED_BAND } from "../chart/periodBands.ts";
import { plotTargets } from "../chart/plotTargets.ts";
import { annotations, rateTable } from "../data.ts";
import {
  chartSvg,
  classLabels,
  create,
  monthAxisTicks,
  percent,
  footnote,
  strikeSource,
  svgText,
  type FixedView,
} from "../strikes/shared.ts";
import { monthsShown, type Selection } from "../strikes/strikeData.ts";
import { CLASS_IDS, CLASS_STYLES, type ClassId } from "../theme/classStyles.ts";
import { classSymbolPath, svgElement } from "../theme/marks.ts";
import { classColorScale, classSymbolScale, plotDefaults } from "../theme/plot.ts";
import { interceptHeadline } from "../summary/headlineText.ts";
import { minimumNote, RATE_SHOWN, rateRows, tooFewStatus, type RateChartRow, type RateTable } from "./defenseData.ts";
import { equalRateLayout, hasTwoSizes, rateLayout, withHeadroom } from "./ratePanels.ts";

/** Rates the eye can measure against, besides 0% and 100%. */
const REFERENCE_RATES = [0.5, 0.75, 0.9];
const REFERENCE_COLOR = "#b8b8b8";

const MARGIN_TOP = 22; // Room for the band's label.
const MARGIN_LEFT = 52;
const MARGIN_BOTTOM = 30;
/** The row under the month labels for months with too few launches for a rate. */
const LANE = 24;
/** About how tall the key to that row is, so a guided view can leave room for it. */
const KEY_HEIGHT = 30;
/** A plot shorter than this between its margins has no room to label both 90% and 100%. */
const ROOM_FOR_ALL_TICKS = 180;

/** A guided stop's projector setting draws text this large, so names there are wrapped to fit it. */
const PROJECTOR_SIZE = 16;

/** Two lines for a name too long for its panel, split near the middle. */
function nameLines(name: string, width: number, size: number): string[] {
  // A bold character is about 0.6 of the type size wide.
  const fits = Math.floor((width - 8) / (size * 0.6));
  const words = name.split(" ");
  if (name.length <= fits || words.length < 2) return [name];
  let first = words.shift()!;
  while (words.length > 1 && `${first} ${words[0]}`.length <= fits) first += ` ${words.shift()}`;
  return [first, words.join(" ")];
}

/** Month labels for a panel, thinned where even one a year would collide. */
function panelTicks(months: readonly string[], width: number) {
  const axis = monthAxisTicks(months, width);
  const every = Math.ceil((axis.ticks.length * 40) / width);
  return every > 1 ? { ...axis, ticks: axis.ticks.filter((_, index) => index % every === 0) } : axis;
}

function summary(rows: readonly RateChartRow[], id: ClassId, tooFew: string): string {
  const own = rows.filter((row) => row.class === id);
  const shown = own.filter((row) => row.intercept_rate !== null);
  const few = own.filter((row) => row.status === tooFew).length;
  const fewText = few ? ` ${few} ${few === 1 ? "month has" : "months have"} too few launches for a rate.` : "";
  if (!shown.length) return `${classLabels[id]}: no month with a rate.${fewText}`;
  const rates = shown.map((row) => row.intercept_rate!);
  return (
    `${classLabels[id]}: ${shown.length} months with a rate, from ${formatMonth(shown[0]!.month)} to ` +
    `${formatMonth(shown[shown.length - 1]!.month)}, between ${percent.format(Math.min(...rates))} and ` +
    `${percent.format(Math.max(...rates))}.${fewText}`
  );
}

/** A hollow version of the class's symbol: a month that has launches but no rate. */
function hollowSymbol(id: ClassId, area: number, transform: string): SVGPathElement {
  return svgElement("path", {
    d: classSymbolPath(id, area),
    transform,
    fill: "#ffffff",
    stroke: CLASS_STYLES[id].color,
    "stroke-width": 1.5,
  });
}

function tooFewKey(classes: readonly ClassId[], minLaunched: number): HTMLElement {
  const key = create("p", "strike-key");
  const icons = svgElement("svg", {
    width: classes.length * 14,
    height: 14,
    "aria-hidden": "true",
    focusable: "false",
  });
  classes.forEach((id, index) => icons.append(hollowSymbol(id, 55, `translate(${index * 14 + 7},7)`)));
  key.append(icons, `Hollow, in a “<${minLaunched}” row: under ${minLaunched} launches with an outcome, so no rate.`);
  return key;
}

export interface InterceptChartOptions {
  /** Numbered markers for the cited events, with their dates and citations under the chart. */
  events?: boolean;
  /** Offers a checkbox that turns the markers on and off, and is told each change. */
  onEventsChange?: (events: boolean) => void;
  /** The rates, with the reader's minimum launches. Left out, the published ones. */
  table?: RateTable;
  /** Draws every panel the same size. */
  sameScale?: boolean;
  /** Offers a checkbox for that, where the panels shown differ in size, and is told each change. */
  onSameScaleChange?: (sameScale: boolean) => void;
}

/** `fixed` is a guided stop's view: panels sized so all of them fit the screen. */
export function interceptRateChart(
  selection: Selection,
  fixed?: FixedView,
  options: InterceptChartOptions = {},
): HTMLElement {
  const table = options.table ?? rateTable;
  const rows = rateRows(table, selection);
  const months = monthsShown(table, selection.from, selection.to);
  const classes = CLASS_IDS.filter((id) => rows.some((row) => row.class === id));
  const end = formatMonth(table.missileRatesEndBefore);
  const tooFew = tooFewStatus(table.minLaunched);
  const fewClasses = classes.filter((id) => rows.some((row) => row.class === id && row.status === tooFew));
  const lane = fewClasses.length ? LANE : 0;
  const placed = rows.length ? placeMarkers(annotations, months) : [];
  const twoSizes = !fixed && hasTwoSizes(classes);
  let events = options.events ?? false;
  let sameScale = options.sameScale ?? false;
  const equal = () => sameScale && twoSizes;

  const spec = (): ChartSpec<RateChartRow> => ({
    title: "Reported intercept rate over time, by weapon class",
    headline: fixed ? undefined : interceptHeadline(rows, classLabels),
    subtitle: "Share of each month’s launches reported destroyed. A missing point or a break in a line is a gap, not 0%." +
      minimumNote(table, rateTable.minLaunched),
    howToRead:
      "One panel for each weapon class, all from 0% to 100%: the share of each month’s launches reported destroyed, " +
      "daytime reports included. " +
      (equal()
        ? "All panels are the same size, so heights and slopes compare across them. Some panels join the months " +
          "with a line; those for rarer classes show each month as a dot. "
        : "Large panels join the months with a line; the smaller ones, for rarer classes, show each month as a dot. ") +
      "Thin gray lines mark 50%, 75% and 90%. A missing point or a break in a line is a " +
      `gap, not 0%: fewer than ${table.minLaunched} launches with an outcome, no report, or, for missiles from ` +
      `${end}, restricted reporting. ` +
      (lane ? "Months with too few launches are marked by hollow symbols under the panel. " : "") +
      (events && placed.length
        ? "Each numbered marker sits over the month of an event listed under the chart; panels below the top row " +
          "show its line alone. "
        : "") +
      `A rate on few launches is coarse: on ${table.minLaunched}, one weapon moves it ` +
      `${Math.round(100 / table.minLaunched)} points. Tooltips and the table give both counts.`,
    description: classes.length
      ? `Charts of the monthly reported intercept rate, one for each weapon class, ` +
        `${formatMonth(months[0]!)} to ${formatMonth(months[months.length - 1]!)}, with gaps where there is no rate. ` +
        classes.map((id) => summary(rows, id, tooFew)).join(" ")
      : "No chart: no month or weapon class with a class rate is selected.",
    columns: [
      { key: "month", label: "Month", type: "month" },
      { key: "class", label: "Class", type: "class" },
      { key: "intercept_rate", label: "Reported intercept rate", type: "number", measure: "intercept_rate", missing: "No rate" },
      { key: "destroyed", label: "Reported destroyed", type: "number", measure: "destroyed", missing: "Not shown" },
      {
        key: "launched_with_outcome",
        label: "Launches with a usable outcome",
        type: "number",
        measure: "launched",
        missing: "Not shown",
      },
      { key: "status", label: "Rate or gap", type: "text" },
      {
        key: "n_unknown_launched",
        label: "Reports with no published launch count",
        type: "number",
        measure: "launch_derived",
        missing: "No report",
      },
    ],
    rows,
    coverage: (row) => monthPeriod(row.month),
    pointer: "xy",
    scaleKey: lane ? tooFewKey(fewClasses, table.minLaunched) : undefined,
    sources: [strikeSource()],
    footnote: footnote(
      "Rate = reported destroyed ÷ launches in the same reports. Reports that are unpublished, blank or give more " +
        "destroyed than launched are left out of both. These are reported figures, not verified performance, and " +
        "say nothing about hits or damage.",
      "Counts reported jointly for different classes (“mixed”) have no class rate, so no panel. The first and last " +
        "months of the data are partial.",
      "The anti-ship and other group is varied, so read its changes with care: they can reflect which weapons were " +
        "reported.",
    ),
    draw(data, width) {
      // The lane is part of each panel's height, so a guided view still fits.
      const sized = equal()
        ? equalRateLayout(classes, width)
        : rateLayout(classes, width, fixed && fixed.height - (lane ? KEY_HEIGHT : 0));
      // Markers closer than a marker's width go in different rows, so the clearance depends on the panel.
      const markersFor = (panelWidth: number) =>
        events
          ? placeMarkers(annotations, months, Math.ceil(MARKER_WIDTH / ((panelWidth - MARGIN_LEFT - 14) / months.length)))
          : [];
      const headroom = Math.max(
        0,
        ...sized.panels
          .filter((panel) => panel.top === 0)
          .map((panel) => markerHeadroom(markersFor(panel.width))),
      );
      const layout = withHeadroom(sized, headroom);
      const svg = chartSvg(width, layout.height);
      const targets: Target<RateChartRow>[] = [];
      const highlights: ShowMonth[] = [];

      for (const { id, large, left, top, width: panelWidth, height, titleHeight } of layout.panels) {
        const plotHeight = height - titleHeight;
        const numbered = top === 0;
        const marginTop = MARGIN_TOP + (numbered ? headroom : 0);
        const tall = plotHeight - marginTop - MARGIN_BOTTOM - lane >= ROOM_FOR_ALL_TICKS;
        const own = data.filter((row) => row.class === id);
        const drawn = own.filter((row) => row.status === RATE_SHOWN);
        const few = own.filter((row) => row.status === tooFew);
        const points = { x: "month", y: "intercept_rate", fill: "class", symbol: "class" } as const;
        const plot = Plot.plot({
          ...plotDefaults,
          style: { ...plotDefaults.style, fontSize: "14px" },
          width: panelWidth,
          height: plotHeight,
          marginLeft: MARGIN_LEFT,
          marginRight: 14,
          marginTop,
          marginBottom: MARGIN_BOTTOM + lane,
          x: { type: "point", domain: months, padding: 0.5, label: null, ...panelTicks(months, panelWidth - 66) },
          y: { label: null, domain: [0, 1], ticks: [0, ...REFERENCE_RATES, ...(tall ? [1] : [])], tickFormat: "%" },
          color: classColorScale(classLabels),
          symbol: classSymbolScale(classLabels),
          marks: [
            Plot.ruleY([...REFERENCE_RATES, 1], { stroke: REFERENCE_COLOR, strokeWidth: 1 }),
            // Rows with a null rate stay in, so the line breaks there.
            large
              ? Plot.lineY(own, {
                  x: "month",
                  y: "intercept_rate",
                  stroke: "class",
                  strokeWidth: 2,
                  strokeDasharray: CLASS_STYLES[id].dash,
                })
              : null,
            // Points keep a month with gaps on both sides visible.
            Plot.dot(drawn, { ...points, r: large ? 3 : 3.5 }),
            Plot.ruleY([0]),
          ],
        }) as SVGSVGElement & Plot.Plot;
        // With markers, the band's label goes above them.
        const markers = markersFor(panelWidth);
        monthBand(plot, months, RESTRICTED_BAND, numbered && markers.length ? 14 : undefined);
        if (numbered) drawMarkers(plot, markers);
        else drawMarkerRules(plot, markers);
        highlights.push(monthHighlight(plot, months));
        const panelTargets = plotTargets(plot, drawn, { x: (r) => r.month, y: (r) => r.intercept_rate });

        // The lane's markers are placed by month alone: they have no rate to give them a height.
        const laneY = plotHeight - LANE / 2;
        if (few.length) {
          const label = svgText(MARGIN_LEFT - 9, laneY + 4, `<${table.minLaunched}`, {
            "text-anchor": "end",
            "font-size": 13,
          });
          plot.append(label);
          const x = plot.scale("x")!;
          for (const row of few) {
            const at = Number(x.apply(row.month));
            plot.append(hollowSymbol(id, large ? 40 : 30, `translate(${at},${laneY})`));
            panelTargets.push({ x: at, y: laneY, rows: [row] });
          }
        }
        // In month order, for the keyboard.
        panelTargets.sort((a, b) => a.x - b.x);
        for (const target of panelTargets) {
          targets.push({ ...target, x: target.x + left, y: target.y + top + titleHeight });
        }

        plot.setAttribute("x", String(left));
        plot.setAttribute("y", String(top + titleHeight));
        const size = large ? 16 : 14;
        nameLines(classLabels[id], panelWidth, fixed ? PROJECTOR_SIZE : size).forEach((line, index) => {
          svg.append(svgText(left + 4, top + 18 + index * 17, line, { "font-weight": 700, "font-size": size }));
        });
        svg.append(plot);
        if (!drawn.length) {
          svg.append(
            svgText(left + panelWidth / 2, top + titleHeight + plotHeight / 2, "No month with a rate", {
              "text-anchor": "middle",
              "font-size": 14,
            }),
          );
        }
      }
      linkedMonths.add(svg, (month) => highlights.forEach((highlight) => highlight(month)));
      return { element: svg, targets, mark: (target) => linkedMonths.show(target?.rows[0]!.month ?? null) };
    },
  });

  const { onEventsChange, onSameScaleChange } = options;
  const offered: ChartOption[] = [];
  if (onSameScaleChange && twoSizes) {
    offered.push(
      chartOption(SAME_SCALE, "Every panel already runs 0% to 100%; this makes them one size.", sameScale, (checked) => {
        sameScale = checked;
        onSameScaleChange(checked);
        live.update(spec());
      }),
    );
  }
  if (onEventsChange && rows.length) {
    offered.push(
      eventOption(placed, events, (checked) => {
        events = checked;
        onEventsChange(checked);
        live.update(spec());
        showKey();
      }),
    );
  }
  let controls: HTMLElement | undefined;
  if (offered.length) {
    controls = create("div", "chart-options");
    controls.append(...offered.map((option) => option.element));
  }
  const live = liveChartFrame<RateChartRow>({ ...spec(), controls });
  if (!onEventsChange && !(events && placed.length)) return live.element;

  const wrapper = create("div", "event-chart");
  wrapper.append(live.element);
  let key: HTMLElement | null = null;
  function showKey(): void {
    key?.remove();
    key = events && placed.length ? eventKey(placed, rateTable.firstDay) : null;
    if (key) wrapper.append(key);
  }
  showKey();
  return wrapper;
}
