/**
 * The ranked bars beside the alert map: the map month's areas in order of alert
 * hours. A map makes large areas stand out; bars give the exact order. It draws
 * the map's own rows, so the map's badges and table cover it.
 */
import { svgElement } from "../theme/marks.ts";
import { rankAreas, type MapRow } from "./alertData.ts";

export const RANK_ROW = 20;
const HEADING = 24;
/** A rank number, then the longest area name at this text size. */
const NUMBER = 22;
const NAME = 108;
const VALUE = 60;

/** An oblast without the word, to fit the column. Kyiv oblast keeps it, so it can't be read as Kyiv city. */
const shortName = (name: string) => (name === "Kyiv oblast" ? name : name.replace(/ oblast$/, ""));

export const rankedHeight = (rows: readonly MapRow[]): number => HEADING + rows.length * RANK_ROW;

function text(x: number, y: number, content: string, attributes: Record<string, string | number> = {}): SVGTextElement {
  const element = svgElement("text", { x, y, class: "alert-rank-text", ...attributes });
  element.textContent = content;
  return element;
}

/**
 * One group for each area, to draw at (`left`, 0) in a box `width` wide.
 * `longest` is the hours a full bar stands for, the same in every month, as the
 * map's colors are. `value` writes an area's figure as the map's label does.
 */
export function rankedList(
  rows: readonly MapRow[],
  { left, width, longest }: { left: number; width: number; longest: number },
  style: {
    fill(row: MapRow): string;
    value(row: MapRow): string;
    highlight: readonly string[];
  },
): { heading: SVGTextElement; entries: Map<string, SVGGElement> } {
  const track = width - NUMBER - NAME - VALUE;
  const start = left + NUMBER + NAME;
  const heading = text(left, 14, "Most to fewest alert hours", { "font-weight": 700 });

  const entries = new Map<string, SVGGElement>();
  rankAreas(rows).forEach(({ rank, row }, index) => {
    const top = HEADING + index * RANK_ROW;
    const middle = top + RANK_ROW / 2 + 4.5;
    const entry = svgElement("g", { class: "alert-rank" });
    const chosen = style.highlight.includes(row.oblast);
    entry.append(
      // The whole row picks the area, and is outlined while it's in use.
      svgElement("rect", { x: left, y: top, width, height: RANK_ROW, class: "alert-rank-row" }),
      // An excluded area has no place in the order.
      text(left + NUMBER - 6, middle, rank === null ? "–" : String(rank), { "text-anchor": "end" }),
      text(left + NUMBER, middle, shortName(row.name), chosen ? { "font-weight": 700, "text-decoration": "underline" } : {}),
    );
    if (row.hours === null) {
      // Hatched across the whole track, so it can't be read as a bar of any length.
      entry.append(
        svgElement("rect", { x: start, y: top + 4, width: track, height: RANK_ROW - 8, fill: style.fill(row) }),
        text(start + track + 6, middle, "Excluded"),
      );
    } else {
      entry.append(
        svgElement("rect", {
          x: start,
          y: top + 4,
          width: (track * row.hours) / longest,
          height: RANK_ROW - 8,
          class: "alert-rank-bar",
        }),
        text(start + track + 6, middle, style.value(row)),
      );
    }
    entries.set(row.oblast, entry);
  });
  return { heading, entries };
}
