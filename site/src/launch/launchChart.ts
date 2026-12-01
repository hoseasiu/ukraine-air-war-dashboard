/**
 * The ranked dot-and-range chart of nominal times from reported launch areas to
 * each oblast (#94), and what it says about itself. Retrospective, straight-line
 * and nominal: nothing here is worded as warning or shelter advice (AGENTS.md
 * rule 7).
 */
import type { ChartSpec, Drawing, Target } from "../chart/chartFrame.ts";
import type { ChartSource } from "../chart/sourceData.ts";
import { weaponClasses } from "../data.ts";
import { drawingRoot, text, tickStep, ticks } from "../flight/svgText.ts";
import { CLASS_STYLES } from "../theme/classStyles.ts";
import { classSymbolPath, svgElement } from "../theme/marks.ts";
import type { PrimerClassId } from "../weapons/weaponData.ts";
import { distanceText, isUpTo, NO_TIME, STATUS_TEXT, timeText, type ViewRow } from "./launchData.ts";

const FONT = 16;
const ROW = 30;
const AXIS = 44;
const DASH = "5 4";

/** The chart is for one class at a time, so its marks all take that class's color. */
type Row = ViewRow & { classId: PrimerClassId };

function dot(classId: PrimerClassId, x: number, y: number, hollow: boolean): SVGPathElement {
  const { color } = CLASS_STYLES[classId];
  return svgElement("path", {
    d: classSymbolPath(classId, 90),
    transform: `translate(${x},${y})`,
    fill: hollow ? "var(--surface)" : color,
    stroke: color,
    "stroke-width": 2,
  });
}

function draw(rows: readonly Row[], width: number): Drawing<Row> {
  const labelWidth = Math.min(210, Math.round(width * 0.36));
  const left = labelWidth + 20;
  const right = width - 24;
  const longest = Math.max(...rows.map((row) => row.minutesHigh ?? 0), 1);
  // Hours once the times run past three of them.
  const unit = longest > 180 ? 60 : 1;
  const step = tickStep(longest / unit, right - left > 480 ? 6 : 3);
  const max = Math.ceil(longest / unit / step) * step;
  const x = (minutes: number) => left + ((right - left) * minutes) / unit / max;
  const bottom = AXIS + rows.length * ROW + 4;
  const svg = drawingRoot(width, bottom + AXIS);
  const tickText = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

  for (const value of ticks(max, step)) {
    const at = x(value * unit);
    svg.append(svgElement("line", { class: "flight-grid", x1: at, x2: at, y1: AXIS - 4, y2: bottom }));
    for (const y of [AXIS - 10, bottom + 18]) svg.append(text(at, y, tickText.format(value), { "text-anchor": "middle" }));
  }
  const axisTitle = `Nominal time, ${unit === 60 ? "hours" : "minutes"}`;
  for (const y of [14, bottom + 40]) svg.append(text(width - 4, y, axisTitle, { "text-anchor": "end" }));

  const highlight = svgElement("rect", { class: "flight-highlight", x: 1, width: width - 2, visibility: "hidden" });
  const targets: Target<Row>[] = [];
  const areas: SVGRectElement[] = [];
  rows.forEach((row, index) => {
    const top = AXIS + index * ROW;
    const middle = top + ROW / 2;
    svg.append(text(labelWidth, middle + FONT / 2 - 3, row.oblast, { "text-anchor": "end" }));
    let at = left + 24;
    if (row.minutesLow === null || row.minutesHigh === null) {
      svg.append(text(left + 6, middle + 5, "Beyond the published range", { class: "flight-unknown" }));
    } else {
      const end = x(row.minutesHigh);
      const partly = row.status === "partly_beyond";
      if (isUpTo(row)) {
        // No lower mark and no line, which would draw the lower end the page doesn't show.
        const room = end - left > 70;
        svg.append(
          text(room ? end - 12 : end + 12, middle + 5, "up to", {
            "text-anchor": room ? "end" : "start",
            class: "launch-up-to",
          }),
          dot(row.classId, end, middle, partly),
        );
        at = end;
      } else {
        const start = x(row.minutesLow);
        svg.append(
          svgElement("line", {
            x1: start,
            x2: end,
            y1: middle,
            y2: middle,
            stroke: CLASS_STYLES[row.classId].color,
            "stroke-width": 3,
            ...(partly ? { "stroke-dasharray": DASH } : {}),
          }),
          dot(row.classId, start, middle, partly),
          dot(row.classId, end, middle, partly),
        );
        at = (start + end) / 2;
      }
    }
    const shape = svgElement("rect", { x: 0, y: top, width, height: ROW, fill: "transparent" });
    areas.push(shape);
    targets.push({ x: at, y: middle, rows: [row], shape });
  });
  svg.append(...areas, highlight);

  return {
    element: svg,
    targets,
    mark(target) {
      const index = target?.shape ? areas.indexOf(target.shape as SVGRectElement) : -1;
      highlight.setAttribute("visibility", index < 0 ? "hidden" : "visible");
      if (index < 0) return;
      highlight.setAttribute("y", String(AXIS + index * ROW));
      highlight.setAttribute("height", String(ROW));
    },
  };
}

/** What the marks mean, beside the drawing. The words carry it, not the color. */
function markKey(classId: PrimerClassId): HTMLElement {
  const { color } = CLASS_STYLES[classId];
  const item = (label: string, ...shapes: SVGElement[]) => {
    const svg = svgElement("svg", { width: 56, height: 18, "aria-hidden": "true", focusable: "false" });
    svg.append(...shapes);
    const entry = document.createElement("li");
    entry.append(svg, label);
    return entry;
  };
  const line = (dash?: string) =>
    svgElement("line", {
      x1: 8,
      x2: 48,
      y1: 9,
      y2: 9,
      stroke: color,
      "stroke-width": 3,
      ...(dash ? { "stroke-dasharray": dash } : {}),
    });
  const list = document.createElement("ul");
  list.className = "chart-legend";
  list.setAttribute("aria-label", "Legend");
  list.append(
    item("Shortest to longest", line(), dot(classId, 8, 9, false), dot(classId, 48, 9, false)),
    item("Up to (one mark, no line)", dot(classId, 28, 9, false)),
    item("Partly beyond the published range (dashed, hollow)", line(DASH), dot(classId, 8, 9, true), dot(classId, 48, 9, true)),
  );
  return list;
}

export const CAVEAT =
  "Nominal published estimates over straight-line distance, for analysis and design. Real flight paths are longer " +
  "and indirect, and real warning time also depends on detection and alert delays.";

export interface LaunchChartInput {
  classId: PrimerClassId;
  /** The chosen launch area, or null for all of the class's computed ones together. */
  launchArea: string | null;
  rows: readonly ViewRow[];
  coverage: { from: string; to: string };
  roundKm: number;
  sources: readonly ChartSource[];
  shownCredit: HTMLElement;
  controls: HTMLElement;
}

export function launchChartSpec(input: LaunchChartInput): ChartSpec<Row> {
  const { classId, launchArea } = input;
  const label = weaponClasses.find((entry) => entry.id === classId)!.label;
  const from = launchArea ?? "all computed launch areas together";
  const together = launchArea === null;
  return {
    title: `Nominal time to each oblast: ${label}, from ${from}`,
    subtitle: CAVEAT,
    howToRead:
      "Each row is the spread of straight-line distance from any part of the launch area to any part of the " +
      "oblast, divided by the fastest and by the slowest published speed used for the class. It isn’t a flight " +
      "time or a warning time, and it says nothing about any particular launch. " +
      `“Up to” means the two areas overlap, touch or come within ${input.roundKm} km of each other, so no lower ` +
      "end is shown. It doesn’t mean that anything arrives at once. " +
      "Where an area is only partly within the class’s longest published range, the whole spread is still shown, " +
      "and marked. Where all of it is farther, no time is given. " +
      (together
        ? "With all launch areas together, a row runs from the lowest lower end of any of them to the highest " +
          "upper end of any of them, so it’s much wider than the spread from any one place. "
        : "") +
      "Rows are ranked by the shortest nominal time, then the longest. “Up to” rows come first.",
    description:
      `Ranked ranges of nominal time for ${label} from ${from}, one row for each oblast and city, on an axis of ` +
      "time. The table gives each row’s straight-line distance and nominal time.",
    columns: [
      { key: "oblast", label: "Oblast or city", type: "text" },
      {
        key: "kmHigh",
        label: "Straight-line distance",
        type: "number",
        measure: "straight_distance",
        format: (_, row) => distanceText(row as ViewRow),
      },
      {
        key: "minutesHigh",
        label: "Nominal published estimate of time",
        type: "number",
        measure: "nominal_time",
        missing: NO_TIME,
        format: (_, row) => timeText(row as ViewRow),
      },
      { key: "statusText", label: "Against the longest published range", type: "text" },
      ...(together
        ? ([
            { key: "nearest", label: "Launch area giving the shortest distance", type: "text", tableOnly: true },
            { key: "farthest", label: "Launch area giving the longest distance", type: "text", tableOnly: true },
          ] as const)
        : []),
    ],
    rows: input.rows.map((row) => ({ ...row, classId, statusText: STATUS_TEXT[row.status] })),
    coverage: input.coverage,
    scaleKey: markKey(classId),
    controls: input.controls,
    sources: input.sources,
    shownCredit: input.shownCredit,
    pointer: "shape",
    draw,
  };
}
