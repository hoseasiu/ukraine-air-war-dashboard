/**
 * Point and line styles for years, on the scatter of gaps before massive nights.
 * Neither the colors nor the pairing are a weapon class's (classStyles.ts). Each
 * year also has its own symbol and dash, so the chart doesn't rely on color.
 *
 * The six colors pass the dataviz skill's palette validator on a white surface
 * for all pairs. After changing one, rerun it:
 *
 *   node validate_palette.js "#0369a1,#d97706,#38a279,#a4397f,#3f6212,#7c3aed" --mode light --surface "#ffffff" --pairs all
 */
import type { SymbolName } from "./classStyles.ts";

export interface YearStyle {
  color: string;
  symbol: SymbolName;
  /** SVG stroke-dasharray; "none" is a solid line. */
  dash: string;
}

const STYLES: readonly YearStyle[] = [
  { color: "#0369a1", symbol: "circle", dash: "none" },
  { color: "#d97706", symbol: "square", dash: "10 4" },
  { color: "#38a279", symbol: "triangle", dash: "3 3" },
  { color: "#a4397f", symbol: "diamond", dash: "10 3 3 3" },
  { color: "#3f6212", symbol: "star", dash: "16 5" },
  { color: "#7c3aed", symbol: "cross", dash: "10 3 3 3 3 3" },
];

/** By the year's place among the data's years, so a year keeps its style whatever months are shown. */
export const yearStyle = (index: number): YearStyle => STYLES[index % STYLES.length]!;
