// Size of the HSK dataset, for text shown to clients (server instructions,
// tool descriptions).
//
// `pnpm verify-dataset` checks complete.json against these same numbers, so
// they cannot go stale without CI failing.

export const HEADWORD_COUNT = 10_896;
export const FORM_COUNT = 11_978;

/** Format a count the way it is written in descriptions, e.g. 10,896. */
export function formatCount(count: number): string {
  return count.toLocaleString("en-US");
}
