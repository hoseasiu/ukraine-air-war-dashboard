/**
 * The keys the site supports, for the shortcut sheet (#100), and when "?" opens
 * it. Change this list with the code that handles each key: guided/engine.ts,
 * chart/tooltips.ts, filters/disclosure.ts, filters/dateRange.ts (native
 * sliders), strikes/monthDrag.ts and glossary/popover.ts.
 */

export interface Shortcut {
  /** Keys that do the same thing, or that step in opposite directions. */
  keys: readonly string[];
  does: string;
}

export interface ShortcutGroup {
  heading: string;
  shortcuts: readonly Shortcut[];
}

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    heading: "Guided mode",
    shortcuts: [
      { keys: ["→", "Page Down"], does: "Next step" },
      { keys: ["←", "Page Up"], does: "Back a step" },
    ],
  },
  {
    heading: "Charts",
    shortcuts: [
      { keys: ["Tab"], does: "Move to a chart’s data points" },
      { keys: ["←", "→", "↑", "↓"], does: "With a data point focused, move to the previous or next point" },
      { keys: ["Home", "End"], does: "With a data point focused, move to the first or last point" },
      { keys: ["Enter", "Space"], does: "With a data point focused, show its tooltip again" },
      { keys: ["Escape"], does: "Hide a chart’s tooltip, or cancel a drag across months" },
    ],
  },
  {
    heading: "Filters",
    shortcuts: [
      { keys: ["←", "→", "↑", "↓"], does: "With a “Months shown” slider focused, move it a month" },
      { keys: ["Home", "End"], does: "With a “Months shown” slider focused, move it as far as it goes" },
      { keys: ["Escape"], does: "Close the filter panel, with focus in it" },
    ],
  },
  {
    heading: "Terms and badges",
    shortcuts: [
      { keys: ["Enter", "Space"], does: "Open the explanation of the focused term or badge" },
      { keys: ["Escape"], does: "Close it" },
    ],
  },
  {
    heading: "This list",
    shortcuts: [
      { keys: ["?"], does: "Open it" },
      { keys: ["Escape"], does: "Close it" },
    ],
  },
];

/** The parts of a key press that decide whether it opens the sheet. */
export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat: boolean;
  defaultPrevented: boolean;
}

/** The focused element's tag, input type and editability. */
export interface KeyTarget {
  tagName: string;
  type?: string;
  isContentEditable?: boolean;
}

/** Input types that take no typing, so "?" means nothing to them. */
const NOT_TEXT = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);

function takesText({ tagName, type, isContentEditable }: KeyTarget): boolean {
  if (isContentEditable) return true;
  const tag = tagName.toUpperCase();
  // A select takes typed characters to jump to an option.
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  return tag === "INPUT" && !NOT_TEXT.has(type ?? "text");
}

/** Shift is left out: most layouts need it to type "?". */
export function opensSheet(press: KeyPress, target: KeyTarget | null): boolean {
  if (press.key !== "?" || press.repeat || press.defaultPrevented) return false;
  if (press.ctrlKey || press.metaKey || press.altKey) return false;
  return !target || !takesText(target);
}
