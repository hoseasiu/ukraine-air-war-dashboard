/**
 * Numbers for one block's citations (#112): each page takes the next number the
 * first time it's cited, and keeps it. The list under the block is in the same
 * order, so a marker's number is its place in the list.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
export interface Numbered<S> {
  numberOf(source: S): number;
  /** Every source numbered so far, in number order. */
  list(): S[];
}

export function citationNumbers<S extends { id: string }>(): Numbered<S> {
  const found = new Map<string, { number: number; source: S }>();
  return {
    numberOf(source) {
      let entry = found.get(source.id);
      if (!entry) {
        entry = { number: found.size + 1, source };
        found.set(source.id, entry);
      }
      return entry.number;
    },
    list: () => [...found.values()].map((entry) => entry.source),
  };
}
