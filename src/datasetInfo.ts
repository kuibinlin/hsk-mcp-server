// Size of the HSK dataset, for text shown to clients (server instructions,
// tool descriptions).
//
// `pnpm verify-dataset` checks complete.json against these same numbers, so
// they cannot go stale without CI failing.

export const HEADWORD_COUNT = 11_470;
export const FORM_COUNT = 12_623;

/** Format a count the way it is written in descriptions, e.g. 11,470. */
export function formatCount(count: number): string {
  return count.toLocaleString("en-US");
}
