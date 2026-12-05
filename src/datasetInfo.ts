// Size of the HSK dataset, for text shown to clients (server instructions,
// tool descriptions).
//
// `pnpm verify-dataset` checks the dataset files against these same numbers,
// so they cannot go stale without CI failing.

/** Different words. A word the syllabus lists more than once counts once. */
export const HEADWORD_COUNT = 10_896;
/** Syllabus entries. Each is stored as one form of its word. */
export const FORM_COUNT = 11_000;

/** Format a count the way it is written in descriptions, e.g. 10,896. */
export function formatCount(count: number): string {
  return count.toLocaleString("en-US");
}
