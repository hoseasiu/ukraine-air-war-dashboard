/**
 * The warning lead-time budget (#96): a bar for the nominal time at each of a
 * class's two band speeds, with the delays the reader sets laid along it. It's
 * for thinking about a design, with no places and no particular flight
 * (AGENTS.md rule 7).
 *
 * The owner approved its placement, wording and starting distance on Nov 29, 2026
 * (#96); changing any of them needs their review again.
 */
import { liveChartFrame, type ChartSpec, type Drawing, type Target } from "../chart/chartFrame.ts";
import type { Period } from "../chart/flags.ts";
import { weaponClasses } from "../data.ts";
import { CLASS_STYLES } from "../theme/classStyles.ts";
import { classFill, classKeyFill, svgElement } from "../theme/marks.ts";
import type { PrimerClassId, WeaponSource } from "../weapons/weaponData.ts";
import {
  budgetRows,
  budgetSummary,
  delayEntry,
  delayText,
  distanceEntry,
  leftText,
  timeText,
  type BudgetRow,
  type Entry,
} from "./budgetData.ts";
import { hasBand, type ClassBand, type NoBand } from "./flightData.ts";
import { WARNING_CAVEAT, weaponSource } from "./notes.ts";
import { drawingRoot, text, tickStep, ticks } from "./svgText.ts";

/** Where the distance box starts. It's only an example, and the reader changes it. */
const START_KM = 500;

const ROW = 144;
const BAR = 34;
const AXIS = 56;
/** Room for the last tick's number. */
const RIGHT = 24;

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

const classLabel = (id: PrimerClassId) => weaponClasses.find((entry) => entry.id === id)!.label;

type Segment = "detection" | "alert" | "left";

const STRIPES = "budget-stripes";

/** The delays are drawn in grays, plain and striped, so they differ without color. */
function segment(kind: Segment, classId: PrimerClassId, x: number, y: number, width: number, height: number) {
  const fill = kind === "detection" ? "var(--ink-secondary)" : kind === "alert" ? `url(#${STRIPES})` : classFill(classId);
  return svgElement("rect", {
    class: "budget-segment",
    x,
    y,
    width,
    height,
    fill,
    stroke: kind === "left" ? CLASS_STYLES[classId].color : "var(--ink)",
  });
}

function stripes(): SVGDefsElement {
  const pattern = svgElement("pattern", {
    id: STRIPES,
    width: 6,
    height: 6,
    patternUnits: "userSpaceOnUse",
    patternTransform: "rotate(45)",
  });
  pattern.append(
    svgElement("rect", { width: 6, height: 6, fill: "var(--surface)" }),
    svgElement("rect", { width: 2.5, height: 6, fill: "var(--ink-secondary)" }),
  );
  const defs = svgElement("defs", {});
  defs.append(pattern);
  return defs;
}

function draw(rows: readonly BudgetRow[], width: number): Drawing<BudgetRow> {
  const svg = drawingRoot(width, rows.length * ROW + AXIS);
  const end = Math.max(...rows.map((row) => Math.max(row.nominal, (row.detection ?? 0) + (row.alert ?? 0))));
  // Hours only where minutes would run to large numbers.
  const hours = end > 180;
  const unit = hours ? 60 : 1;
  const step = tickStep(end / unit, 5);
  const top = Math.ceil(end / unit / step) * step;
  const x = (minutes: number) => ((width - RIGHT) * (minutes / unit)) / top;
  const baseline = rows.length * ROW;

  svg.append(stripes());
  for (const value of ticks(top, step)) {
    const at = x(value * unit);
    svg.append(
      svgElement("line", { class: "flight-grid", x1: at, x2: at, y1: 0, y2: baseline }),
      text(at, baseline + 22, number.format(value), { "text-anchor": value ? "middle" : "start" }),
    );
  }
  svg.append(
    text(0, baseline + 46, `${hours ? "Hours" : "Minutes"} from the start of the nominal time`),
  );

  const targets: Target<BudgetRow>[] = [];
  rows.forEach((row, index) => {
    const y = index * ROW + 48;
    const set = row.left !== null;
    // Short lines, so none is cut off when a reader widens the text spacing.
    svg.append(
      text(0, y - 30, `${row.speed}, ${row.kmh}:`, { "font-weight": 700 }),
      text(0, y - 10, `nominal time ${timeText(row.nominal)}`, { "font-weight": 700 }),
    );
    if (set) {
      const detection = row.detection!;
      const delays = detection + row.alert!;
      if (row.left! > 0) svg.append(segment("left", row.classId, x(delays), y, x(row.nominal) - x(delays), BAR));
      svg.append(
        segment("detection", row.classId, 0, y, x(detection), BAR),
        segment("alert", row.classId, x(detection), y, x(row.alert!), BAR),
      );
    } else {
      svg.append(segment("left", row.classId, 0, y, x(row.nominal), BAR));
    }
    // Drawn over the delays, so it shows when they run past it.
    const at = x(row.nominal);
    const mark = { x1: at, x2: at, y1: y - 6, y2: y + BAR + 6 };
    svg.append(
      // A pale edge, so the marker shows against the dark delay too.
      svgElement("line", { class: "budget-end-edge", ...mark }),
      svgElement("line", { class: "budget-end", ...mark }),
      text(0, y + BAR + 22, set ? "Left after the delays:" : "Delays not both set"),
      text(0, y + BAR + 42, set ? leftText(row.left!) : ""),
    );
    const shape = svgElement("rect", { x: 0, y, width: width - RIGHT, height: BAR, fill: "transparent" });
    svg.append(shape);
    targets.push({ x: at, y: y + BAR / 2, rows: [row], shape });
  });

  const highlight = svgElement("rect", { class: "flight-highlight", x: 1, height: BAR + 16, width: width - 2 });
  highlight.setAttribute("visibility", "hidden");
  svg.append(highlight);

  return {
    element: svg,
    targets,
    mark(target) {
      highlight.setAttribute("visibility", target ? "visible" : "hidden");
      if (target) highlight.setAttribute("y", String(target.y - BAR / 2 - 8));
    },
  };
}

/** What each part of a bar is. */
function barKey(classId: PrimerClassId): HTMLElement {
  const swatch = (content: SVGElement) => {
    const svg = svgElement("svg", { width: 24, height: 16, "aria-hidden": "true", focusable: "false" });
    svg.append(content);
    return svg;
  };
  const box = (fill: string) => swatch(svgElement("rect", { class: "budget-segment", width: 24, height: 16, fill, stroke: "var(--ink)" }));
  const items: [SVGElement, string][] = [
    [box("var(--ink-secondary)"), "Detection delay"],
    [box(`url(#${STRIPES})`), "Decision and alert delay"],
    [box(classKeyFill(classId)), "Nominal time, less any delays set"],
    [swatch(svgElement("line", { class: "budget-end", x1: 12, x2: 12, y1: 0, y2: 16 })), "End of the nominal time"],
  ];
  const list = document.createElement("ul");
  list.className = "chart-legend";
  list.setAttribute("aria-label", "Key");
  for (const [mark, label] of items) {
    const item = document.createElement("li");
    item.append(mark, label);
    list.append(item);
  }
  return list;
}

interface Field<Control extends HTMLInputElement | HTMLSelectElement> {
  element: HTMLElement;
  control: Control;
  /** Shows why the box can't be used, or clears it. */
  setError(message: string): void;
}

function field<Control extends HTMLInputElement | HTMLSelectElement>(
  id: string,
  labelText: string,
  control: Control,
): Field<Control> {
  const element = document.createElement("div");
  element.className = "budget-field";
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = labelText;
  control.id = id;
  const error = document.createElement("p");
  error.id = `${id}-error`;
  error.className = "budget-error";
  error.hidden = true;
  element.append(label, control, error);
  return {
    element,
    control,
    setError(message) {
      error.textContent = message;
      error.hidden = !message;
      control.setAttribute("aria-invalid", String(Boolean(message)));
      if (message) control.setAttribute("aria-describedby", error.id);
      else control.removeAttribute("aria-describedby");
    },
  };
}

function numberBox(value: string): HTMLInputElement {
  // A text box, so that what can't be read as a number is still there to correct.
  const input = document.createElement("input");
  input.type = "text";
  input.inputMode = "decimal";
  input.autocomplete = "off";
  input.size = 8;
  input.value = value;
  return input;
}

export function budgetChart(
  bands: readonly (ClassBand | NoBand)[],
  sources: readonly WeaponSource[],
  coverage: Period,
): HTMLElement {
  const select = document.createElement("select");
  for (const band of bands) select.add(new Option(classLabel(band.classId), band.classId));

  const classField = field("budget-class", "Weapon class", select);
  const distanceField = field("budget-distance", "Distance, km", numberBox(String(START_KM)));
  const detectionField = field("budget-detection", "Detection delay, minutes", numberBox(""));
  const alertField = field("budget-alert", "Decision and alert delay, minutes", numberBox(""));

  const intro = document.createElement("p");
  intro.textContent =
    "Before anyone can head for shelter, a warning system has to detect a threat, decide what to do and send an " +
    "alert. Set a delay for each part to see how much of a nominal time they use up. The delays are your own " +
    "assumptions for a design. They aren’t measurements of any real system, and this page suggests no values.";

  const fields = document.createElement("div");
  fields.className = "budget-fields";
  fields.append(classField.element, distanceField.element, detectionField.element, alertField.element);

  // Read out as it changes, since the drawing is hidden from screen readers.
  const result = document.createElement("p");
  result.className = "budget-result";
  result.setAttribute("role", "status");

  const controls = document.createElement("div");
  controls.className = "budget-controls";
  controls.append(intro, fields, result);

  function spec(): ChartSpec<BudgetRow> {
    const band = bands.find((entry) => entry.classId === select.value)!;
    const distance: Entry = hasBand(band)
      ? distanceEntry(distanceField.control.value, band.longest.value)
      : { value: null, error: "" };
    const detection = delayEntry(detectionField.control.value);
    const alert = delayEntry(alertField.control.value);
    distanceField.setError(distance.error);
    detectionField.setError(detection.error);
    alertField.setError(alert.error);

    // A delay that can't be read holds the whole result back, so it isn't taken as not set.
    const usable = hasBand(band) && distance.value !== null && !detection.error && !alert.error;
    const rows = usable ? budgetRows(band, distance.value!, detection.value, alert.value) : [];
    const emptyText = !hasBand(band)
      ? band.reason
      : distance.error || detection.error || alert.error
        ? "Correct the marked box to see the result."
        : "Enter a distance to see the result.";
    const summary = rows.length ? budgetSummary(rows) : emptyText;
    if (result.textContent !== summary) result.textContent = summary;

    return {
      title: "Warning lead-time budget",
      subtitle: WARNING_CAVEAT,
      howToRead:
        "Each bar is a nominal time: the distance you enter divided by one of two speeds, the slowest and the fastest " +
        "published for any weapon in the class, as in the chart above. It isn’t a flight time. The delays are laid " +
        "along it from the start, one after the other. What’s left is what a design would leave for people to reach " +
        "shelter; it says nothing about how long that takes. Where the delays reach past the end of the nominal " +
        "time, nothing is left. A real system’s delays may overlap or vary, and this simple sum leaves that out. " +
        "This is a design exercise, not advice on when to take shelter or about any alert.",
      description:
        "Two bars, one at the class’s fastest published speed and one at its slowest. Each shows the nominal time " +
        "over the chosen distance, the delays set along it and what’s left. The result is also given in words above.",
      columns: [
        { key: "speed", label: "Speed used", type: "text" },
        { key: "kmh", label: "Speed", type: "text" },
        { key: "classId", label: "Weapon class", type: "class" },
        { key: "km", label: "Distance (km)", type: "number", measure: "nominal_range" },
        { key: "nominal", label: "Nominal time", type: "number", measure: "nominal_time", format: timeText },
        {
          key: "detection",
          label: "Detection delay you set",
          type: "number",
          measure: "assumed_delay",
          format: delayText,
          missing: "Not set",
        },
        {
          key: "alert",
          label: "Decision and alert delay you set",
          type: "number",
          measure: "assumed_delay",
          format: delayText,
          missing: "Not set",
        },
        {
          key: "left",
          label: "Left after the delays",
          type: "number",
          measure: "nominal_time",
          format: leftText,
          missing: "Set both delays",
        },
        { key: "speedFrom", label: "The speed, with its weapon and source", type: "text", tableOnly: true },
      ],
      rows,
      coverage,
      pointer: "shape",
      scaleKey: barKey(band.classId),
      controls,
      emptyText,
      sources: [weaponSource(sources)],
      draw,
    };
  }

  const chart = liveChartFrame(spec());
  chart.element.classList.add("budget-chart");
  // A select fires "input" too.
  controls.addEventListener("input", () => chart.update(spec()));
  return chart.element;
}
