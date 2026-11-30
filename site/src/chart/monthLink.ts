/**
 * Linked hovering: pointing at a month on one chart, with a pointer or the
 * keyboard, marks it on the page's other charts of months. The mark draws no
 * figure and each chart's table already has the month's, so it adds nothing
 * for a screen reader and no badge.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */

/** The part of a drawing that's needed: whether it's still on the page. */
export interface Drawn {
  readonly isConnected: boolean;
}

export type ShowMonth = (month: string | null) => void;

interface Listener {
  show: ShowMonth;
  /** Whether it has been seen on the page, so that being off it means it was replaced. */
  seen: boolean;
}

export function monthLinks() {
  const listeners = new Map<Drawn, Listener>();

  /** Marks the month, or with null no month, on every drawing, and forgets any that were replaced. */
  function show(month: string | null): void {
    for (const [drawing, listener] of listeners) {
      if (drawing.isConnected) {
        listener.seen = true;
        listener.show(month);
      } else if (listener.seen) listeners.delete(drawing);
    }
  }

  return {
    show,
    /** A chart registers each drawing as it makes it, which is before it's on the page. */
    add(drawing: Drawn, listener: ShowMonth): void {
      // A redraw leaves earlier drawings behind.
      for (const [old, { seen }] of listeners) if (seen && !old.isConnected) listeners.delete(old);
      listeners.set(drawing, { show: listener, seen: false });
    },
    get size(): number {
      return listeners.size;
    },
  };
}

/** The one set of links on the page: only one page shows at a time. */
export const linkedMonths = monthLinks();

export interface Cell {
  x: number;
  y: number;
}

/** The outline around a set of equal square cells: every side with no neighbor in the set. */
export function cellOutline(cells: readonly Cell[], size: number): string {
  const key = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`;
  const taken = new Set(cells.map((cell) => key(cell.x, cell.y)));
  return cells
    .flatMap(({ x, y }) => [
      taken.has(key(x, y - size)) ? "" : `M${x},${y}h${size}`,
      taken.has(key(x, y + size)) ? "" : `M${x},${y + size}h${size}`,
      taken.has(key(x - size, y)) ? "" : `M${x},${y}v${size}`,
      taken.has(key(x + size, y)) ? "" : `M${x + size},${y}v${size}`,
    ])
    .join("");
}
