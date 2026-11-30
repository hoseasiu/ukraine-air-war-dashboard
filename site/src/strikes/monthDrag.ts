/**
 * Dragging across a monthly plot to choose months. It's a shortcut for a mouse
 * or pen: touch keeps scrolling the page, and the keyboard has “Months shown”
 * in the filters.
 */
import { svgElement } from "../theme/marks.ts";
import { draggedMonths, MIN_DRAG } from "./monthDragData.ts";

export interface MonthDragArea {
  /** The plot's data area, in its own pixels. */
  left: number;
  right: number;
  top: number;
  bottom: number;
  months: readonly string[];
  onSelect(from: string, to: string): void;
}

/** Lays an area over the plot that can be dragged across. */
export function monthDrag(plot: SVGElement, { left, right, top, bottom, months, onSelect }: MonthDragArea): void {
  const box = (className: string, x: number, width: number) =>
    svgElement("rect", { x, y: top, width, height: bottom - top, class: className });
  const selection = box("month-drag-selection", left, 0);
  selection.setAttribute("visibility", "hidden");
  const area = box("month-drag-area", left, right - left);
  plot.append(selection, area);

  let start: number | null = null;
  const at = (event: PointerEvent) =>
    Math.max(left, Math.min(right, event.clientX - plot.getBoundingClientRect().left));

  function end(): void {
    start = null;
    selection.setAttribute("visibility", "hidden");
    document.removeEventListener("keydown", cancel, true);
  }
  /** Escape gives up a drag part way. */
  function cancel(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    end();
  }

  area.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" || event.button !== 0) return;
    // Stops the drag from selecting the page's text.
    event.preventDefault();
    start = at(event);
    area.setPointerCapture(event.pointerId);
    document.addEventListener("keydown", cancel, true);
  });
  area.addEventListener("pointermove", (event) => {
    if (start === null) return;
    const now = at(event);
    if (Math.abs(now - start) < MIN_DRAG) return selection.setAttribute("visibility", "hidden");
    selection.setAttribute("x", String(Math.min(start, now)));
    selection.setAttribute("width", String(Math.abs(now - start)));
    selection.setAttribute("visibility", "visible");
  });
  area.addEventListener("pointerup", (event) => {
    if (start === null) return;
    const [from, to] = [start, at(event)];
    end();
    if (Math.abs(to - from) < MIN_DRAG) return;
    const chosen = draggedMonths(from, to, left, right, months);
    onSelect(chosen.from, chosen.to);
  });
  area.addEventListener("pointercancel", end);
}
