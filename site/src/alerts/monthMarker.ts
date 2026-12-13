import * as Plot from "@observablehq/plot";

/** A dashed line before a month, labeled to its left, where the room usually is. */
export function monthMarker(months: readonly string[], month: string, text: string, plotWidth: number): Plot.Markish[] {
  const index = months.indexOf(month);
  if (index < 0) return [];
  // Near the left edge there's no room on that side.
  const labelRight = (index / months.length) * plotWidth < text.length * 8;
  const step = plotWidth / months.length;
  // The line sits on the month's left edge, not through its bar.
  const dx = -step / 2;
  return [
    Plot.ruleX([month], { dx, stroke: "var(--ink)", strokeWidth: 1.5, strokeDasharray: "5 4" }),
    Plot.text([month], {
      x: (d: string) => d,
      text: () => text,
      frameAnchor: "top",
      textAnchor: labelRight ? "start" : "end",
      dx: dx + (labelRight ? 6 : -6),
      dy: -18,
      fontSize: 14,
    }),
  ];
}
