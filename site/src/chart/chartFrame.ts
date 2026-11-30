/**
 * The wrapper every chart goes through. It adds a headline, a one-line subtitle, the
 * data-quality badges, a text description, tooltips that work with a mouse,
 * touch or keyboard, the "Show as table" toggle, the collapsed "How to read"
 * notes, the source chips and the folded source credits.
 *
 * Badges come from chartFlags(); a chart has no option to leave one out. That
 * only holds if the chart draws the figures its columns declare, so don't draw
 * a number that isn't in a column.
 */
import { formatDate, weaponClasses } from "../data.ts";
import { popover, withTerms } from "../glossary/popover.ts";
import { CLASS_IDS, CLASS_STYLES, type ClassId } from "../theme/classStyles.ts";
import { classKeyFill, classSymbolPath, svgElement } from "../theme/marks.ts";
import { primerHash } from "../weapons/weaponData.ts";
import { chartFlags, combinedFlags, FLAG_TEXT, rowFlags, type ColumnSpec, type FlagId, type FlagInput } from "./flags.ts";
import { sourceBlock } from "./sourceBlock.ts";
import { checkSources, type ChartSource } from "./sourceData.ts";
import { attachTooltips, type TooltipContent } from "./tooltips.ts";
import "./chart.css";

/** One place on the chart that has a tooltip. */
export interface Target<Row> {
  /** Pixels from the top left of the element draw() returned. */
  x: number;
  y: number;
  /** One row, or several that share a position, such as every class in a month. */
  rows: Row[];
  /** For "shape" pointing: the part of the drawing that picks this target. */
  shape?: Element;
  /** A second part that picks it, such as its row in a list beside the drawing. */
  otherShape?: Element;
}

export interface Drawing<Row> {
  /** An SVG exactly as wide as asked for, so target positions line up. */
  element: SVGSVGElement | HTMLElement;
  /** In keyboard order. */
  targets: Target<Row>[];
  /** Called with the target whose tooltip opens, and with null when it closes, so the drawing can mark it. */
  mark?(target: Target<Row> | null): void;
}

export interface ChartSpec<Row extends object> extends FlagInput<Row> {
  /** The chart's name. */
  title: string;
  /**
   * What the chart shows, as its heading, with the name under it (#69). It must
   * come from the chart's rows, so the badges cover its figures. Left out of
   * guided stops and where there's nothing to say.
   */
  headline?: string;
  /** One short line under the title, always visible. */
  subtitle: string;
  /** How to read the chart, in the collapsed notes under it. */
  howToRead: string;
  /** Text alternative: what kind of chart this is and what it plots. */
  description: string;
  /** These drive both the table and the tooltips. */
  columns: readonly ColumnSpec[];
  /** Weapon-class legend, shaped like the chart's marks. Needs a "class" column. */
  legend?: "bar" | "line" | "point";
  /** A key for a scale other than weapon classes, shown above the drawing. */
  scaleKey?: HTMLElement;
  /**
   * Where the figures come from. Each shows as a chip under both the chart and
   * the table, with its credit folded. Every kind the columns need must be here.
   */
  sources: readonly ChartSource[];
  /** A credit that must stay on screen, such as the map's boundaries. */
  shownCredit?: HTMLElement;
  /** Methods notes, collapsed with "How to read". */
  footnote?: HTMLElement;
  /** Says why there is nothing to draw, in place of "No data for this selection." */
  emptyText?: string;
  /**
   * Controls that change what the chart shows, such as a month slider. They stay
   * above the badges, so a badge that comes or goes doesn't move them.
   */
  controls?: HTMLElement;
  /**
   * Figures the frame draws besides its rows, such as a sparkline among the
   * controls. Their badges are worked out the same way and added to the chart's.
   */
  alsoDraws?: FlagInput<object>;
  /** How the pointer picks a target: the nearest column of the chart, the nearest point, or the shape under it. */
  pointer: "x" | "xy" | "shape";
  draw(rows: readonly Row[], width: number): Drawing<Row>;
}

/** Charts narrower than this scroll sideways instead of shrinking. */
const MIN_WIDTH = 480;

let frameCount = 0;

function create<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  // Always textContent: labels can come from data files.
  if (text) element.textContent = text;
  return element;
}

function classLabel(value: unknown): string {
  const found = weaponClasses.find((weaponClass) => weaponClass.id === value);
  if (!found) throw new Error(`Unknown weapon class in chart data: ${JSON.stringify(value)}`);
  return found.label;
}

function formatNumber(value: number, column: Extract<ColumnSpec, { type: "number" }>, row: object): string {
  if (column.format) return column.format(value, row);
  if (column.measure === "intercept_rate") {
    return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 }).format(value);
  }
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value);
}

export function formatMonth(month: string): string {
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${month}-01`),
  );
}

function formatValue(row: object, column: ColumnSpec): string {
  const value = (row as Record<string, unknown>)[column.key];
  if (value === null || value === undefined) return column.missing ?? "No data";
  switch (column.type) {
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error(`Column ${column.key} needs a number or null, got ${String(value)}`);
      }
      return formatNumber(value, column, row);
    case "class":
      return classLabel(value);
    case "date":
      return formatDate(String(value));
    case "month":
      return formatMonth(String(value));
    case "text":
      return String(value);
  }
}

/** Columns that name something go in headings; numbers are listed with their labels. */
function tooltipContent<Row extends object>(
  rows: Row[],
  columns: readonly ColumnSpec[],
  flags: readonly FlagId[],
): TooltipContent {
  const shown = columns.filter((column) => !column.tableOnly);
  const names = shown.filter((column) => column.type !== "number");
  const numbers = shown.filter((column) => column.type === "number");
  const shared = names.filter((column) => new Set(rows.map((row) => formatValue(row, column))).size === 1);
  const own = names.filter((column) => !shared.includes(column));
  const first = rows[0];
  if (!first) throw new Error("A chart target needs at least one row");

  return {
    heading: shared.map((column) => formatValue(first, column)).join(" · "),
    groups: rows.map((row) => ({
      heading: own.map((column) => formatValue(row, column)).join(" · "),
      values: numbers.map((column) => ({
        label: column.label,
        value: formatValue(row, column),
        missing: (row as Record<string, unknown>)[column.key] == null,
      })),
    })),
    // Notes for the flags set on these particular rows, such as a restricted night.
    notes: flags.filter((id) => rows.some((row) => rowFlags(row).includes(id))).map((id) => FLAG_TEXT[id].label),
  };
}

/**
 * The data-quality badges: each is its short label, which opens the caveat in
 * full. A figure outside a chart gets its flags from chartFlags() too.
 */
export function flagList(flags: readonly FlagId[]): HTMLUListElement {
  const list = create("ul", "chart-badges");
  list.setAttribute("aria-label", "Data-quality notes");
  for (const id of flags) {
    const item = create("li");
    item.dataset.flag = id;
    const { label, text } = FLAG_TEXT[id];
    item.append(...popover("chart-badge", label, label, withTerms(text)));
    list.append(item);
  }
  return list;
}

function legendKey(id: ClassId, mark: "bar" | "line" | "point"): SVGSVGElement {
  const { color, dash } = CLASS_STYLES[id];
  const svg = svgElement("svg", { width: 40, height: 18, "aria-hidden": "true", focusable: "false" });
  if (mark === "bar") {
    svg.append(svgElement("rect", { x: 8, y: 1, width: 24, height: 16, fill: classKeyFill(id) }));
  } else {
    if (mark === "line") {
      svg.append(
        svgElement("line", { x1: 0, x2: 40, y1: 9, y2: 9, stroke: color, "stroke-width": 2.5, "stroke-dasharray": dash }),
      );
    }
    // Line charts mark their points too, so their keys show both.
    svg.append(svgElement("path", { d: classSymbolPath(id, 80), transform: "translate(20,9)", fill: color }));
  }
  return svg;
}

function legend<Row extends object>(spec: ChartSpec<Row>, mark: "bar" | "line" | "point"): HTMLElement | null {
  const column = spec.columns.find((c) => c.type === "class");
  if (!column) throw new Error(`${spec.title}: a class legend needs a "class" column`);
  const present = new Set(spec.rows.map((row) => (row as Record<string, unknown>)[column.key]));
  // One series needs no legend, but it still has to be named somewhere: the title.
  if (present.size < 2) return null;
  const list = create("ul", "chart-legend");
  list.setAttribute("aria-label", "Legend");
  for (const id of CLASS_IDS.filter((candidate) => present.has(candidate))) {
    const item = create("li");
    // One span, so the legend's flex gap doesn't split the label.
    const label = create("span");
    label.append(...withTerms(classLabel(id)));
    item.append(legendKey(id, mark), label);
    list.append(item);
  }
  return list;
}

/**
 * Beside a class legend, not in it: legend labels hold glossary buttons, which
 * can't go inside a link. Guided mode hides it.
 */
function primerLink(): HTMLElement {
  const link = create("a", "", "What each weapon class includes");
  link.href = primerHash();
  const line = create("p", "primer-link");
  line.append(link);
  return line;
}

function table<Row extends object>(spec: ChartSpec<Row>): HTMLTableElement {
  const element = create("table");
  element.createCaption().textContent = spec.title;
  const head = element.createTHead().insertRow();
  for (const column of spec.columns) {
    const th = create("th", column.type === "number" ? "numeric" : "", column.label);
    th.scope = "col";
    head.append(th);
  }
  const body = element.createTBody();
  for (const row of spec.rows) {
    const tr = body.insertRow();
    spec.columns.forEach((column, index) => {
      // The first column names the row.
      const cell = create(index === 0 ? "th" : "td", column.type === "number" ? "numeric" : "", formatValue(row, column));
      if (index === 0) (cell as HTMLTableCellElement).scope = "row";
      tr.append(cell);
    });
  }
  return element;
}

export interface LiveChart<Row extends object> {
  element: HTMLElement;
  /**
   * Shows new figures in the same frame, keeping the table toggle and keyboard
   * focus. Badges are worked out again, and a "chart-flags" event bubbles up. The
   * controls, footnote, sources and pointer mode stay as they were first given.
   */
  update(spec: ChartSpec<Row>): void;
}

export function chartFrame<Row extends object>(spec: ChartSpec<Row>): HTMLElement {
  return liveChartFrame(spec).element;
}

/** chartFrame() for a chart that changes in place. */
export function liveChartFrame<Row extends object>(initial: ChartSpec<Row>): LiveChart<Row> {
  const id = `chart-${++frameCount}`;

  const figure = create("figure", "chart-frame");
  figure.setAttribute("aria-describedby", `${id}-description`);

  const title = create("h3");
  title.id = `${id}-title`;
  // The chart's name, under a headline that has taken its place as the heading.
  const name = create("p", "chart-name");
  name.id = `${id}-name`;
  const subtitle = create("p", "chart-subtitle");
  const description = create("p", "visually-hidden");
  description.id = `${id}-description`;
  // Badges sit above both views, so the table and any screenshot carry them too.
  const badgeSlot = create("div");
  const empty = create("p", "chart-empty");

  const toggle = create("button", "chart-toggle", "Show as table");
  toggle.type = "button";
  toggle.setAttribute("aria-pressed", "false");

  const chartView = create("div", "chart-view");
  const keySlot = create("div");
  const scroller = create("div", "chart-scroll");
  const stage = create("div", "chart-stage");
  scroller.append(stage);
  chartView.append(keySlot, scroller);

  const tableView = create("div", "chart-table table-scroll");
  tableView.id = `${id}-table`;
  tableView.hidden = true;
  // Focusable so keyboard users can scroll it.
  tableView.tabIndex = 0;
  tableView.setAttribute("role", "region");
  toggle.setAttribute("aria-controls", tableView.id);

  // One row, so the badges and the toggle take little height.
  const bar = create("div", "chart-bar");
  bar.append(badgeSlot, toggle);

  const notes = create("details", "chart-notes");
  const notesName = create("span", "visually-hidden");
  const summary = create("summary", "", "How to read this chart, and methods");
  summary.append(notesName);
  const howToRead = create("p", "chart-how-to-read");
  notes.append(summary, howToRead);
  if (initial.footnote) notes.append(initial.footnote);
  const { chips, credits } = sourceBlock(initial.sources, initial.title);
  const footer = create("div", "chart-footer");
  footer.append(chips, notes, credits);
  if (initial.shownCredit) {
    const shown = create("div", "chart-credit");
    shown.append(initial.shownCredit);
    footer.append(shown);
  }

  figure.append(title, name, subtitle, description);
  if (initial.controls) figure.append(initial.controls);
  figure.append(bar, empty, chartView, tableView, footer);

  let spec = initial;
  let flags: FlagId[] = [];
  let drawnWidth = 0;
  const showingTable = () => toggle.getAttribute("aria-pressed") === "true";

  toggle.addEventListener("click", () => {
    const showTable = !showingTable();
    toggle.setAttribute("aria-pressed", String(showTable));
    if (showTable && !tableView.firstChild) tableView.append(table(spec));
    tableView.hidden = !showTable;
    chartView.hidden = showTable;
  });

  const tooltips = attachTooltips(stage, initial.pointer);

  function redraw(): void {
    if (!drawnWidth || !spec.rows.length) return;
    const { element, targets, mark } = spec.draw(spec.rows, drawnWidth);
    // The description, the point labels and the table stand in for the drawing.
    element.setAttribute("aria-hidden", "true");
    tooltips.update(
      element,
      targets.map(({ rows, ...place }) => ({ ...place, content: tooltipContent(rows, spec.columns, flags) })),
      mark && ((index) => mark(index === null ? null : targets[index]!)),
    );
  }

  function update(next: ChartSpec<Row>): void {
    for (const field of ["title", "subtitle", "howToRead", "description"] as const) {
      if (!next[field].trim()) throw new Error(`A chart needs a ${field}`);
    }
    // Both checked first, so a chart that can't be sourced or flagged correctly never renders.
    checkSources(initial.sources, [...next.columns, ...(next.alsoDraws?.columns ?? [])]);
    flags = combinedFlags(chartFlags(next), next.alsoDraws ? chartFlags(next.alsoDraws) : []);
    spec = next;

    const headline = spec.rows.length ? spec.headline : undefined;
    title.textContent = headline ?? spec.title;
    name.textContent = headline ? spec.title : "";
    name.hidden = !headline;
    // The name comes first, so a chart is still found by it.
    const labelledBy = headline ? `${name.id} ${id}-title` : `${id}-title`;
    figure.setAttribute("aria-labelledby", labelledBy);
    tableView.setAttribute("aria-labelledby", labelledBy);
    subtitle.replaceChildren(...withTerms(spec.subtitle));
    howToRead.replaceChildren(...withTerms(spec.howToRead));
    // Read out after the summary, so one chart's notes can be told from another's.
    notesName.textContent = `: ${spec.title}`;
    empty.textContent = spec.emptyText ?? "No data for this selection.";
    description.textContent = spec.description;
    badgeSlot.replaceChildren(...(flags.length ? [flagList(flags)] : []));

    const hasRows = spec.rows.length > 0;
    empty.hidden = hasRows;
    toggle.hidden = !hasRows;
    chartView.hidden = !hasRows || showingTable();
    tableView.hidden = !hasRows || !showingTable();
    const key = hasRows && spec.legend ? legend(spec, spec.legend) : null;
    keySlot.replaceChildren(
      ...[key, key && primerLink(), hasRows ? spec.scaleKey : null].filter((part) => !!part),
    );
    // A hidden table is built when it's first shown.
    tableView.replaceChildren(...(hasRows && showingTable() ? [table(spec)] : []));
    redraw();
    figure.dispatchEvent(new CustomEvent("chart-flags", { bubbles: true }));
  }

  update(initial);

  // Fires once the frame is on the page, and again whenever its width changes.
  new ResizeObserver(([entry]) => {
    const available = Math.floor(entry?.contentRect.width ?? 0);
    // Zero means hidden, for example while the table is showing.
    if (!available) return;
    const width = Math.max(available, MIN_WIDTH);
    if (width === drawnWidth) return;
    drawnWidth = width;
    redraw();
  }).observe(scroller);

  return { element: figure, update };
}
