/** How a drawing marks the month in use elsewhere on the page. */
import type { Plot } from "@observablehq/plot";
import { svgElement } from "../theme/marks.ts";
import type { ShowMonth } from "./monthLink.ts";

/**
 * A faint column across a plot, over one month of a band or point scale
 * of months. A month off the axis gets none.
 */
export function monthHighlight(plot: (SVGSVGElement | HTMLElement) & Plot, months: readonly string[]): ShowMonth {
  const x = plot.scale("x")!;
  const range = plot.scale("y")!.range as number[];
  const width = x.bandwidth ?? 0;
  // A whole month's slot, which on a point scale is the step between points.
  const slot = Math.max(x.step ?? width, 3);
  const column = svgElement("rect", {
    y: Math.min(...range),
    height: Math.max(...range) - Math.min(...range),
    width: slot,
    class: "month-link",
    visibility: "hidden",
  });
  // Over the marks: a period band is opaque, so a column behind it wouldn't show.
  plot.append(column);
  return (month) => {
    const shown = month !== null && months.includes(month);
    column.setAttribute("visibility", shown ? "visible" : "hidden");
    if (shown) column.setAttribute("x", String(Number(x.apply(month)) + width / 2 - slot / 2));
  };
}
