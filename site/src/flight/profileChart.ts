/**
 * Reported flight profiles of Shahed-type drones by period (#153): a side view
 * of altitude against distance before impact, at true aspect, so an angle is
 * drawn as it is. It draws only what weapon_profile_periods.csv reports:
 * altitude spans and "up to" figures, and a dive only where a page gives an
 * angle. Everything else is "not reported".
 *
 * Types of weapon only: no places, no particular flights and no flight times
 * (AGENTS.md rule 7). The owner approved the altitude figures, these sources
 * with the note beside the drawing, and the drawing and its wording (#153).
 */
import { chartFrame, type Drawing, type Target } from "../chart/chartFrame.ts";
import type { Period } from "../chart/flags.ts";
import { CLASS_STYLES } from "../theme/classStyles.ts";
import { classFill, svgElement } from "../theme/marks.ts";
import { WARNING_CAVEAT, weaponSource } from "./notes.ts";
import {
  pages,
  panelFigures,
  PROFILE_MEASURES,
  PROFILE_PANELS,
  profileSources,
  spanText,
  valueText,
  type PanelFigures,
  type ProfileMeasure,
  type ProfileRow,
} from "./profilePeriods.ts";
import { drawingRoot, text, wrap } from "./svgText.ts";

const CLASS_ID = "shahed_drone";
const LINE = 20;
const GAP = 24;
/** Room for the altitude labels, and on the right for the last distance label. */
const AXIS_LEFT = 44;
const AXIS_RIGHT = 12;
/** Kilometers before impact that each panel spans. Altitude spans the highest figure and a little more. */
const ACROSS_KM = 10;
const MAX_PLOT_HEIGHT = 300;
const TICK_KM = 2;

/** One line of the table, and what a tooltip shows. */
export interface ProfileTableRow {
  panel: string;
  period: string;
  weapon: string;
  measure: string;
  low: number | null;
  high: number | null;
  unit: ProfileMeasure;
  asPublished: string;
  source: string;
  note: string;
}

function tableRow(row: ProfileRow): ProfileTableRow {
  return {
    panel: PROFILE_PANELS.find((panel) => panel.id === row.panel)!.label,
    period: row.period || "Not reported",
    weapon: row.weapon || "Not reported",
    measure: PROFILE_MEASURES[row.measure].label,
    low: row.low,
    high: row.high,
    unit: row.measure,
    asPublished: row.asPublished || "Not reported",
    source: row.source ? `${row.source.publisher}: ${row.source.title}` : "None",
    note: row.note,
  };
}

const format = (value: number, row: object) => valueText(value, (row as ProfileTableRow).unit);

/** The words under a panel's plot about its dive. */
function diveLines(panel: PanelFigures): string[] {
  const lines: string[] = [];
  if (panel.steepest) {
    lines.push(
      `Dive: up to ${valueText(panel.steepest.degrees, "dive_angle")}, the steepest angle given ` +
        `(${pages(panel.steepest.rows)}). The line shows that angle, not where a dive starts.`,
    );
  }
  for (const row of panel.described) {
    lines.push(`Also described as “${row.asPublished}”, with no angle (${pages([row])}).`);
  }
  if (panel.unknown.some((row) => row.measure === "dive_angle")) lines.push("Dive angle: not reported.");
  if (panel.unknown.some((row) => row.measure === "altitude")) lines.push("Altitude: not reported.");
  return lines;
}

/** A label for an "up to" line: the weapon if it's a narrower one than the panel's others, or else the period. */
function ceilingLabel(rows: readonly ProfileRow[], panelRows: readonly ProfileRow[]): string {
  const weapons = new Set(rows.map((row) => row.weapon));
  const [weapon] = weapons;
  const narrower = weapons.size === 1 && rows[0]!.member && panelRows.some((row) => row.weapon !== weapon);
  return narrower ? weapon! : rows[0]!.period;
}

function draw(profileRows: readonly ProfileRow[], byRow: ReadonlyMap<ProfileRow, ProfileTableRow>) {
  const figures = panelFigures(profileRows);
  return (_rows: readonly ProfileTableRow[], width: number): Drawing<ProfileTableRow> => {
    const columns = width >= 900 ? 3 : 1;
    const panelWidth = Math.floor((width - GAP * (columns - 1)) / columns);
    const perLine = Math.floor(panelWidth / 8.6);
    const highest = Math.max(...profileRows.flatMap((row) => (row.measure === "altitude" && row.high ? [row.high] : [])));
    const upKm = Math.ceil(highest) + 1;
    // One kilometer is as long across as up, so angles are true.
    const scale = Math.min((panelWidth - AXIS_LEFT - AXIS_RIGHT) / ACROSS_KM, MAX_PLOT_HEIGHT / upKm);
    const plotWidth = ACROSS_KM * scale;
    const plotHeight = upKm * scale;

    // Bold titles run wider than the notes.
    const titles = figures.map((panel) => wrap(panel.label, Math.floor(panelWidth / 10)));
    const notes = figures.map((panel) => diveLines(panel).flatMap((line) => wrap(line, perLine)));
    const rowsOf = (from: number) => figures.slice(from, from + columns).map((_, index) => from + index);
    const blocks: number[] = [];
    for (let first = 0; first < figures.length; first += columns) {
      const members = rowsOf(first);
      const titleHeight = Math.max(...members.map((index) => titles[index]!.length)) * LINE;
      const noteHeight = Math.max(...members.map((index) => notes[index]!.length)) * LINE;
      blocks.push(titleHeight, noteHeight);
    }
    const blockHeight = (block: number) => blocks[block * 2]! + 28 + plotHeight + 52 + blocks[block * 2 + 1]! + GAP;
    const blockCount = Math.ceil(figures.length / columns);
    const tops = Array.from({ length: blockCount }, (_, block) =>
      Array.from({ length: block }, (__, before) => blockHeight(before)).reduce((a, b) => a + b, 0),
    );
    const svg = drawingRoot(width, tops.at(-1)! + blockHeight(blockCount - 1));
    const { color } = CLASS_STYLES[CLASS_ID];
    const targets: Target<ProfileTableRow>[] = [];
    const boxes = new Map<Element, { x: number; y: number; width: number; height: number }>();
    const hits: Element[] = [];
    const highlight = svgElement("rect", { class: "flight-highlight", visibility: "hidden" });

    const target = (rowsHere: readonly ProfileRow[], box: { x: number; y: number; width: number; height: number }) => {
      const shape = svgElement("rect", { ...box, fill: "transparent" });
      boxes.set(shape, box);
      hits.push(shape);
      targets.push({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        rows: rowsHere.map((row) => byRow.get(row)!),
        shape,
      });
    };

    figures.forEach((panel, index) => {
      const block = Math.floor(index / columns);
      const x0 = (index % columns) * (panelWidth + GAP);
      const y0 = tops[block]!;
      titles[index]!.forEach((line, at) => svg.append(text(x0, y0 + 16 + at * LINE, line, { "font-weight": 700 })));
      const top = y0 + blocks[block * 2]! + 28;
      const left = x0 + AXIS_LEFT;
      const ground = top + plotHeight;
      const impact = left + plotWidth;
      const x = (km: number) => impact - km * scale;
      const y = (km: number) => ground - km * scale;

      for (let km = 0; km <= upKm; km += TICK_KM) {
        svg.append(
          svgElement("line", { class: "flight-grid", x1: left, x2: impact, y1: y(km), y2: y(km) }),
          text(left - 6, y(km) + 5, `${km}`, { "text-anchor": "end" }),
        );
      }
      for (let km = 0; km <= ACROSS_KM; km += TICK_KM) {
        svg.append(
          svgElement("line", { class: "flight-grid", x1: x(km), x2: x(km), y1: top, y2: ground }),
          text(x(km), ground + 20, `${km}`, { "text-anchor": "middle" }),
        );
      }
      svg.append(
        text(x0, top - 4, "Altitude, km"),
        text(impact, ground + 42, "Distance before impact, km", { "text-anchor": "end" }),
        svgElement("line", { x1: left, x2: impact, y1: ground, y2: ground, stroke: "currentColor", "stroke-width": 1.5 }),
      );

      const panelRows = profileRows.filter((row) => row.panel === panel.id && row.measure === "altitude");
      for (const band of panel.bands) {
        const box = { x: left, y: y(band.high), width: plotWidth, height: Math.max(3, (band.high - band.low) * scale) };
        svg.append(
          svgElement("rect", { ...box, fill: classFill(CLASS_ID), stroke: color, "stroke-width": 1.5 }),
          text(left + 4, box.y - 5, `${spanText(band.low, band.high, "altitude")}, ${band.period}`),
        );
        target(band.rows, { x: left, y: box.y - 20, width: plotWidth, height: box.height + 22 });
      }
      for (const ceiling of panel.ceilings) {
        const at = y(ceiling.high);
        svg.append(
          svgElement("line", {
            x1: left,
            x2: impact,
            y1: at,
            y2: at,
            stroke: color,
            "stroke-width": 2,
            "stroke-dasharray": "6 4",
          }),
          text(left + 4, at - 5, `${spanText(null, ceiling.high, "altitude")}, ${ceilingLabel(ceiling.rows, panelRows)}`),
        );
        target(ceiling.rows, { x: left, y: at - 20, width: plotWidth, height: 26 });
      }
      if (panel.steepest) {
        const radians = (panel.steepest.degrees * Math.PI) / 180;
        // From the impact point up to the top of the plot, at the steepest angle given.
        const across = Math.min(upKm / Math.tan(radians), ACROSS_KM);
        const up = across * Math.tan(radians);
        const r = 40;
        svg.append(
          svgElement("line", { x1: impact, y1: ground, x2: x(across), y2: y(up), stroke: color, "stroke-width": 2.5 }),
          svgElement("path", {
            d: `M ${impact - r} ${ground} A ${r} ${r} 0 0 1 ${impact - r * Math.cos(radians)} ${ground - r * Math.sin(radians)}`,
            fill: "none",
            stroke: "currentColor",
            "stroke-width": 1.5,
          }),
          text(impact - r - 6, ground - 8, `up to ${valueText(panel.steepest.degrees, "dive_angle")}`, {
            "text-anchor": "end",
          }),
        );
        const box = { x: x(across) - 6, y: y(up), width: impact - x(across) + 6, height: ground - y(up) };
        target(panel.steepest.rows, box);
      }

      const noteTop = ground + 52;
      notes[index]!.forEach((line, at) => svg.append(text(x0, noteTop + 16 + at * LINE, line)));
      const unreported = [...panel.described, ...panel.unknown];
      if (unreported.length) {
        target(unreported, { x: x0, y: noteTop, width: panelWidth, height: notes[index]!.length * LINE + 6 });
      }
    });
    svg.append(...hits, highlight);

    return {
      element: svg,
      targets,
      mark(chosen) {
        const box = chosen?.shape && boxes.get(chosen.shape);
        highlight.setAttribute("visibility", box ? "visible" : "hidden");
        if (!box) return;
        for (const [key, value] of Object.entries(box)) highlight.setAttribute(key, String(value));
      },
    };
  };
}

/** What the sources are, kept on screen beside the drawing (owner, #153). */
export const SOURCE_NOTE =
  "About these sources: they are news and analysis reports, most of them quoting Ukrainian officers, and several " +
  "give figures from the same officer. They aren’t independent measurements.";

function sourceNote(): HTMLElement {
  const element = document.createElement("p");
  element.textContent = SOURCE_NOTE;
  return element;
}

export function profileChart(profileRows: readonly ProfileRow[], coverage: Period): HTMLElement {
  const byRow = new Map(profileRows.map((row) => [row, tableRow(row)]));
  return chartFrame<ProfileTableRow>({
    title: "Reported Shahed-type flight profiles by period",
    subtitle: WARNING_CAVEAT,
    howToRead:
      "A side view, at true scale: a kilometer across is as long as a kilometer up, so an angle looks as it is. " +
      "Each panel holds the reports from one period. A shaded band runs from the lowest to the highest altitude " +
      "cited for the period it names, whether the reports differ or agree; a dashed line is an “up to” figure. " +
      "A dive line is drawn only where a page gives an angle. “Up to 60°” is the steepest angle given, so the line " +
      "marks an upper figure, not a typical dive, and no page gives where a dive starts. Where no figure was found " +
      "in the pages read, the panel says “not reported”, which doesn’t mean that none is published. These describe " +
      "types of drone in general, not any particular flight. Most come from news reports quoting Ukrainian " +
      "officers, several of them the same person; the table gives each page’s own words and who it quotes.",
    description:
      "Three side-view panels, one for each period of reports, each plotting altitude in kilometers against " +
      "distance before impact in kilometers at the same scale. Shaded bands and dashed lines show reported " +
      "altitudes. The mid-2025 panel adds a line at the steepest reported dive angle; the other two panels say " +
      "no dive angle was reported.",
    columns: [
      { key: "panel", label: "Panel", type: "text" },
      { key: "period", label: "Period as reported", type: "text" },
      { key: "weapon", label: "Weapon as named", type: "text" },
      { key: "measure", label: "Figure", type: "text" },
      { key: "low", label: "Low", type: "number", measure: "published_profile", missing: "Not given", format },
      { key: "high", label: "High", type: "number", measure: "published_profile", missing: "Not given", format },
      { key: "asPublished", label: "Page’s own words", type: "text" },
      { key: "source", label: "Page", type: "text", tableOnly: true },
      { key: "note", label: "Who gives it, or why it’s unknown", type: "text", tableOnly: true },
    ],
    rows: [...byRow.values()],
    coverage,
    pointer: "shape",
    sources: [weaponSource(profileSources(profileRows))],
    shownCredit: sourceNote(),
    draw: draw(profileRows, byRow),
  });
}
