/**
 * Published range spans for every weapon in the five classes, on one distance
 * axis (#88). The figures are nominal published estimates about types of weapon,
 * with no places and no particular flights (AGENTS.md rule 7).
 */
import { chartFrame, type Drawing, type Target } from "../chart/chartFrame.ts";
import type { Period } from "../chart/flags.ts";
import { weaponClasses } from "../data.ts";
import { CLASS_STYLES } from "../theme/classStyles.ts";
import { classFill, classKeyFill, classSymbolPath, svgElement } from "../theme/marks.ts";
import { PRIMER_CLASS_IDS, type PrimerClassId, type WeaponSource } from "../weapons/weaponData.ts";
import type { RangeRow } from "./flightData.ts";
import { WARNING_CAVEAT, weaponSource } from "./notes.ts";
import { drawingRoot, text, tickStep, ticks, wrap } from "./svgText.ts";

const FONT = 16;
const LINE = 18;
const ROW_PAD = 10;
const CLASS_ROW = 32;
const AXIS = 44;
const BAR = 14;

const km = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

type Placed = { top: number; height: number } & (
  | { heading: PrimerClassId }
  | { row: RangeRow; lines: string[] }
);

function draw(rows: readonly RangeRow[], width: number): Drawing<RangeRow> {
  const labelWidth = Math.min(340, Math.round(width * 0.42));
  const left = labelWidth + 8;
  const right = width - 24;
  const furthest = Math.max(...rows.map((row) => row.high ?? 0));
  const step = tickStep(furthest, right - left > 480 ? 6 : 3);
  const max = Math.ceil(furthest / step) * step;
  const x = (value: number) => left + ((right - left) * value) / max;

  // Names wrap by an estimate of how many characters fit the label column, with
  // room for a reader who widens the text spacing (WCAG 1.4.12). The drawing
  // isn't redrawn then, so the room has to be there from the start.
  const perLine = Math.floor(labelWidth / (FONT * 0.57));
  const placed: Placed[] = [];
  let top = AXIS;
  for (const classId of PRIMER_CLASS_IDS) {
    const own = rows.filter((row) => row.classId === classId);
    if (!own.length) continue;
    placed.push({ top, height: CLASS_ROW, heading: classId });
    top += CLASS_ROW;
    for (const row of own) {
      const lines = wrap(row.name, perLine);
      const height = lines.length * LINE + ROW_PAD;
      placed.push({ top, height, row, lines });
      top += height;
    }
  }
  const bottom = top + 4;
  const svg = drawingRoot(width, bottom + AXIS);

  for (const value of ticks(max, step)) {
    svg.append(svgElement("line", { class: "flight-grid", x1: x(value), x2: x(value), y1: AXIS - 4, y2: bottom }));
    // Ticks at both ends, since the chart is taller than most screens.
    for (const y of [AXIS - 10, bottom + 18]) svg.append(text(x(value), y, km.format(value), { "text-anchor": "middle" }));
  }
  for (const y of [14, bottom + 40]) {
    svg.append(text(width - 4, y, "Published range, km", { "text-anchor": "end" }));
  }

  const highlight = svgElement("rect", { class: "flight-highlight", x: 1, width: width - 2, visibility: "hidden" });
  const targets: Target<RangeRow>[] = [];
  const extents = new Map<Element, Placed>();
  for (const entry of placed) {
    const middle = entry.top + entry.height / 2;
    if ("heading" in entry) {
      const label = weaponClasses.find((weaponClass) => weaponClass.id === entry.heading)!.label;
      svg.append(
        svgElement("rect", { x: 0, y: middle - 8, width: 24, height: 16, fill: classKeyFill(entry.heading) }),
        text(32, middle + 6, label, { "font-weight": 700 }),
      );
      continue;
    }
    const { row, lines } = entry;
    lines.forEach((line, index) =>
      svg.append(text(labelWidth, middle + 5 + (index - (lines.length - 1) / 2) * LINE, line, { "text-anchor": "end" })),
    );
    const { color } = CLASS_STYLES[row.classId];
    let at = left + 24;
    if (row.low === null || row.high === null) {
      svg.append(text(left + 6, middle + 5, "Unknown", { class: "flight-unknown" }));
    } else if (row.low === row.high) {
      at = x(row.low);
      svg.append(
        svgElement("path", { d: classSymbolPath(row.classId, 120), transform: `translate(${at},${middle})`, fill: color }),
      );
    } else {
      at = (x(row.low) + x(row.high)) / 2;
      svg.append(
        svgElement("rect", {
          x: x(row.low),
          y: middle - BAR / 2,
          width: x(row.high) - x(row.low),
          height: BAR,
          fill: classFill(row.classId),
          stroke: color,
          "stroke-width": 1.5,
        }),
      );
    }
    const shape = svgElement("rect", { x: 0, y: entry.top, width, height: entry.height, fill: "transparent" });
    extents.set(shape, entry);
    targets.push({ x: at, y: middle, rows: [row], shape });
  }
  // The pointer areas go on top, then the outline of the row in use.
  svg.append(...extents.keys(), highlight);

  return {
    element: svg,
    targets,
    mark(target) {
      const extent = target?.shape && extents.get(target.shape);
      highlight.setAttribute("visibility", extent ? "visible" : "hidden");
      if (!extent) return;
      highlight.setAttribute("y", String(extent.top));
      highlight.setAttribute("height", String(extent.height));
    },
  };
}

export function rangeChart(rows: readonly RangeRow[], sources: readonly WeaponSource[], coverage: Period): HTMLElement {
  return chartFrame<RangeRow>({
    title: "Published range by weapon",
    subtitle: WARNING_CAVEAT,
    howToRead:
      "These are nominal ranges for analysis and design. Real flight paths aren’t straight lines, so a range isn’t " +
      "how far from any point a weapon can reach, and real warning time also depends on detection and alert delays. " +
      "Each bar runs from the lowest to the highest figure in the cited rows for one weapon, whether the versions " +
      "differ or the sources disagree. A single mark means the rows give one value. A bar isn’t a likely range. " +
      "“Unknown” means no figure we could cite was found, and never zero. Some figures are upper limits or " +
      "estimates; the table gives each source’s figure and note.",
    description:
      "Range bars on one distance axis in kilometers, one row for each weapon, grouped by weapon class. " +
      "Weapons with no cited range are marked Unknown.",
    columns: [
      { key: "name", label: "Weapon", type: "text" },
      { key: "classId", label: "Weapon class", type: "class" },
      { key: "low", label: "Lowest cited range (km)", type: "number", measure: "nominal_range", missing: "Unknown" },
      { key: "high", label: "Highest cited range (km)", type: "number", measure: "nominal_range", missing: "Unknown" },
      { key: "detail", label: "Each source’s figure and note, or why unknown", type: "text", tableOnly: true },
    ],
    rows,
    coverage,
    pointer: "shape",
    sources: [weaponSource(sources)],
    draw,
  });
}
