/**
 * A panel for each weapon class: distances from zero to the class's longest
 * published range, divided by its slowest and fastest published speeds (#88).
 * It's arithmetic on class-level figures, not the time of any flight, with no
 * places (AGENTS.md rule 7).
 */
import { liveChartFrame, type ChartSpec, type Drawing, type Target } from "../chart/chartFrame.ts";
import { chartOption, SAME_SCALE } from "../chart/chartOption.ts";
import type { Period } from "../chart/flags.ts";
import { weaponClasses } from "../data.ts";
import { CLASS_STYLES, type ClassId } from "../theme/classStyles.ts";
import { classFill, classKeyFill, svgElement } from "../theme/marks.ts";
import type { WeaponSource } from "../weapons/weaponData.ts";
import { durationText, hasBand, MACH_KMH, speedText, type ClassBand, type NoBand, type TimeRow } from "./flightData.ts";
import { WARNING_CAVEAT, weaponSource } from "./notes.ts";
import { drawingRoot, text, tickStep, ticks, wrap } from "./svgText.ts";

const GAP = 32;
const HEAD = 104;
const PLOT = 210;
const FOOT = 64;
const PANEL = HEAD + PLOT + FOOT;
const LEFT = 52;
/** Room for the "slowest" and "fastest" labels at the ends of the two edges, even with wider text spacing. */
const RIGHT = 76;

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

const classLabel = (id: ClassId) => weaponClasses.find((entry) => entry.id === id)!.label;

function draw(bands: readonly (ClassBand | NoBand)[], sameScale: boolean) {
  return (rows: readonly TimeRow[], width: number): Drawing<TimeRow> => {
    const columns = width >= 820 ? 2 : 1;
    const panelWidth = Math.floor((width - GAP * (columns - 1)) / columns);
    const svg = drawingRoot(width, Math.ceil(bands.length / columns) * PANEL);
    const targets: Target<TimeRow>[] = [];
    const highlight = svgElement("path", { class: "flight-now", visibility: "hidden" });
    const marks = new Map<Element, string>();
    // On one scale, every panel's axes run to the longest range and the longest time of any class.
    const farthest = Math.max(...rows.map((row) => row.km));
    const longestAny = Math.max(...rows.map((row) => row.longest));

    bands.forEach((band, index) => {
      const x0 = (index % columns) * (panelWidth + GAP);
      const y0 = Math.floor(index / columns) * PANEL;
      svg.append(
        svgElement("rect", { x: x0, y: y0 + 6, width: 24, height: 16, fill: classKeyFill(band.classId) }),
        text(x0 + 32, y0 + 20, classLabel(band.classId), { "font-weight": 700 }),
      );
      if (!hasBand(band)) {
        wrap(band.reason, Math.floor(panelWidth / 8)).forEach((line, at) =>
          svg.append(text(x0, y0 + 48 + at * 20, line)),
        );
        return;
      }
      const own = rows.filter((row) => row.classId === band.classId);
      const end = own.at(-1)!;
      svg.append(
        text(x0, y0 + 44, `Speeds: ${speedText(band.slowest.value)} to ${speedText(band.fastest.value)}`),
        text(x0, y0 + 64, `At ${number.format(end.km)} km: ${durationText(end.shortest)} to ${durationText(end.longest)}`),
      );

      // Hours only where minutes would run to large numbers.
      const axisKm = sameScale ? farthest : end.km;
      const axisMinutes = sameScale ? longestAny : end.longest;
      const hours = axisMinutes > 180;
      const unit = hours ? 60 : 1;
      const step = tickStep(axisMinutes / unit, 4);
      const top = Math.ceil(axisMinutes / unit / step) * step;
      const left = x0 + LEFT;
      const right = x0 + panelWidth - RIGHT;
      const baseline = y0 + HEAD + PLOT;
      const x = (km: number) => left + ((right - left) * km) / axisKm;
      const y = (minutes: number) => baseline - (PLOT * (minutes / unit)) / top;

      svg.append(text(x0, y0 + HEAD - 14, hours ? "Nominal time, hours" : "Nominal time, minutes"));
      for (const value of ticks(top, step)) {
        const at = y(value * unit);
        svg.append(
          svgElement("line", { class: "flight-grid", x1: left, x2: right, y1: at, y2: at }),
          text(left - 8, at + 5, number.format(value), { "text-anchor": "end" }),
        );
      }
      const distanceStep = tickStep(axisKm, panelWidth > 380 ? 5 : 3);
      for (const value of ticks(axisKm, distanceStep)) {
        svg.append(text(x(value), baseline + 22, number.format(value), { "text-anchor": "middle" }));
      }
      svg.append(text(right, baseline + 44, "Distance, km", { "text-anchor": "end" }));

      const { color } = CLASS_STYLES[band.classId];
      const slow = { x: x(end.km), y: y(end.longest) };
      const fast = { x: x(end.km), y: y(end.shortest) };
      const edge = { x1: left, y1: baseline, stroke: color, "stroke-width": 2.5 };
      svg.append(
        svgElement("path", {
          d: `M${left},${baseline}L${slow.x},${slow.y}L${fast.x},${fast.y}Z`,
          fill: classFill(band.classId),
          "fill-opacity": 0.55,
        }),
        // A solid edge for the slowest speed and a dashed one for the fastest.
        svgElement("line", { ...edge, x2: slow.x, y2: slow.y }),
        svgElement("line", { ...edge, x2: fast.x, y2: fast.y, "stroke-dasharray": "7 4" }),
      );
      // Kept a line apart where the two edges end close together.
      const slowLabel = Math.min(slow.y, fast.y - 18);
      svg.append(text(slow.x + 8, slowLabel + 5, "slowest"), text(fast.x + 8, fast.y + 5, "fastest"));

      own.forEach((row, at) => {
        const from = at ? (x(own[at - 1]!.km) + x(row.km)) / 2 : left;
        const to = at < own.length - 1 ? (x(row.km) + x(own[at + 1]!.km)) / 2 : x(row.km) + 8;
        const shape = svgElement("rect", {
          x: from,
          y: baseline - PLOT,
          width: to - from,
          height: PLOT,
          fill: "transparent",
        });
        const [high, low] = [y(row.longest), y(row.shortest)];
        const km = x(row.km);
        marks.set(shape, `M${km},${high}V${low}M${km - 5},${high}h10M${km - 5},${low}h10`);
        targets.push({ x: km, y: (high + low) / 2, rows: [row], shape });
      });
    });
    svg.append(...marks.keys(), highlight);

    return {
      element: svg,
      targets,
      mark(target) {
        const path = target?.shape && marks.get(target.shape);
        highlight.setAttribute("visibility", path ? "visible" : "hidden");
        if (path) highlight.setAttribute("d", path);
      },
    };
  };
}

export function timeChart(
  bands: readonly (ClassBand | NoBand)[],
  rows: readonly TimeRow[],
  sources: readonly WeaponSource[],
  coverage: Period,
): HTMLElement {
  const missing = bands.filter((band) => !hasBand(band));
  let sameScale = false;
  const spec = (): ChartSpec<TimeRow> => ({
    title: "Nominal time over distance, by weapon class",
    subtitle: WARNING_CAVEAT,
    howToRead:
      "These are nominal ranges for analysis and design. Real flight paths aren’t straight lines, and real warning " +
      "time also depends on detection and alert delays. " +
      "Each panel divides distances by two speeds: the slowest and the fastest published for any weapon in the class. " +
      "S-300 and S-400 speeds are left out because they’re published for air defense. " +
      "Distances run from zero to the longest published range in the class. The two speeds and that range may belong " +
      "to different weapons, so no single weapon need fit the whole band, and weapons with no cited speed aren’t in " +
      "it. " +
      (sameScale
        ? "All panels have the same distance and time scales, so lengths and slopes compare across them. A class " +
          "with a short range fills only the near part of its panel. "
        : "Each panel has its own scales: compare the numbers, not the slopes. ") +
      "A nominal time holds one speed for the whole distance. It isn’t a flight time. The sources mix cruise, " +
      "maximum and brief peak speeds, and holding a maximum or peak all the way gives a shorter time than reaching " +
      "it for only part of the way. " +
      `Speeds published as Mach numbers are converted at sea level, Mach 1 as ${number.format(MACH_KMH)} km/h, ` +
      "although the speed of sound changes with altitude.",
    description:
      "One panel for each weapon class, plotting nominal time against distance in kilometers. A band lies between " +
      "the times at the class’s slowest and fastest published speeds." +
      missing.map((band) => (hasBand(band) ? "" : ` ${classLabel(band.classId)}: ${band.reason}`)).join(""),
    columns: [
      { key: "classId", label: "Weapon class", type: "class" },
      { key: "km", label: "Distance (km)", type: "number", measure: "nominal_range" },
      {
        key: "shortest",
        label: "Nominal time at the fastest speed",
        type: "number",
        measure: "nominal_time",
        format: durationText,
      },
      {
        key: "longest",
        label: "Nominal time at the slowest speed",
        type: "number",
        measure: "nominal_time",
        format: durationText,
      },
      { key: "fastestFrom", label: "Fastest speed, with its weapon and source", type: "text", tableOnly: true },
      { key: "slowestFrom", label: "Slowest speed, with its weapon and source", type: "text", tableOnly: true },
    ],
    rows,
    coverage,
    pointer: "shape",
    sources: [weaponSource(sources)],
    draw: draw(bands, sameScale),
  });
  const option = chartOption(SAME_SCALE, "All panels use the same distance and time axes.", false, (checked) => {
    sameScale = checked;
    live.update(spec());
  });
  const live = liveChartFrame<TimeRow>({ ...spec(), controls: option.element });
  return live.element;
}
