/** Draws a tab's summary tiles. They aren't a chart, but carry the same badges and source chips. */
import { flagList } from "../chart/chartFrame.ts";
import { sourceBlock } from "../chart/sourceBlock.ts";
import type { ChartSource } from "../chart/sourceData.ts";
import { withTerms } from "../glossary/popover.ts";
import { create } from "../strikes/shared.ts";
import { day } from "./format.ts";
import type { Tile } from "./tileData.ts";
import "./tiles.css";

function card(tile: Tile): HTMLLIElement {
  const item = create("li", "tile");
  item.dataset.tile = tile.id;
  const label = create("span", "tile-label");
  label.append(...withTerms(tile.label));
  const note = create("p", "tile-note");
  note.append(...withTerms(tile.note));
  // One paragraph, so a screen reader moving by element reads the number with what it counts.
  const figure = create("p", "tile-figure");
  figure.append(create("span", "tile-value", tile.value), " ", label);
  item.append(figure);
  if (tile.period) item.append(create("p", "tile-dates", `${day(tile.period.from)} to ${day(tile.period.to)}`));
  if (tile.earlier) {
    const { value, period, caveat } = tile.earlier;
    const line = create("p", "tile-earlier");
    line.append(
      "A year earlier: ",
      create("strong", "", value),
      ` (${day(period.from)} to ${day(period.to)})`,
      caveat ? `. ${caveat}` : "",
    );
    item.append(line);
  }
  // The caveats come before the notes, so they're on screen with the number.
  if (tile.flags.length) item.append(flagList(tile.flags));
  item.append(note);
  return item;
}

/** The row of tiles and their sources, or nothing when there are none to show. */
export function summaryTiles(
  tiles: readonly Tile[],
  sources: readonly ChartSource[],
  /** Why no tile has a year-earlier figure, if none can. */
  comparison = "",
): HTMLElement[] {
  if (!tiles.length) return [];
  const wrapper = create("div", "summary-tiles");
  const heading = create("h3", "visually-hidden", "Summary of the months shown");
  const list = create("ul", "tiles");
  list.append(...tiles.map(card));
  const { chips, credits } = sourceBlock(sources, "summary figures");
  const footer = create("div", "chart-footer");
  footer.append(chips, credits);
  wrapper.append(heading, list);
  if (comparison) wrapper.append(create("p", "tiles-comparison", comparison));
  wrapper.append(footer);
  return [wrapper];
}
