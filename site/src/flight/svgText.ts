/** Small SVG helpers the two charts on this page share. */
import { svgElement } from "../theme/marks.ts";

export function text(
  x: number,
  y: number,
  content: string,
  attributes: Record<string, string | number> = {},
): SVGTextElement {
  const element = svgElement("text", { x, y, fill: "currentColor", ...attributes });
  element.textContent = content;
  return element;
}

export function drawingRoot(width: number, height: number): SVGSVGElement {
  const svg = svgElement("svg", { width, height, viewBox: `0 0 ${width} ${height}` });
  svg.classList.add("flight-plot");
  return svg;
}

/** A round tick step that gives at most `most` steps from 0 to `max`. */
export function tickStep(max: number, most: number): number {
  const rough = max / most;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((factor) => factor * power).find((step) => step >= rough)!;
}

export function ticks(max: number, step: number): number[] {
  return Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, index) => index * step);
}

/** Lines of at most `length` characters, broken between words. */
export function wrap(content: string, length: number): string[] {
  const lines: string[] = [];
  for (const word of content.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length + 1 <= length) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
