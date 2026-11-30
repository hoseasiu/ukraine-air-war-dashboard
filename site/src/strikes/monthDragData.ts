/**
 * Which months a drag across a monthly chart covers.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */

/** A pointer that moves less than this many pixels is a click or a tap, not a drag. */
export const MIN_DRAG = 6;

/** The month under `x`, on an axis of equal month slots from `left` to `right`. Past an end, the end month. */
export function monthAt(x: number, left: number, right: number, months: readonly string[]): string {
  const index = Math.floor(((x - left) / (right - left)) * months.length);
  return months[Math.max(0, Math.min(months.length - 1, index))]!;
}

/** The first and last months between two points, dragged in either direction. */
export function draggedMonths(
  start: number,
  end: number,
  left: number,
  right: number,
  months: readonly string[],
): { from: string; to: string } {
  return {
    from: monthAt(Math.min(start, end), left, right, months),
    to: monthAt(Math.max(start, end), left, right, months),
  };
}
