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
  const label = create("p", "tile-label");
  label.append(...withTerms(tile.label));
  const note = create("p", "tile-note");
  note.append(...withTerms(tile.note));
  // A screen reader reads the number at the start of its label's line. NVDA splits lines at any
  // change of layout, so the large number is hidden from it and a copy of no size is read instead.
  const value = create("p", "tile-value", tile.value);
  value.setAttribute("aria-hidden", "true");
  label.prepend(create("span", "tile-spoken", `${tile.value} `));
  item.append(value, label);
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
