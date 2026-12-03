// Shared by build-seed.ts and verify-dataset.ts, so both scripts read the
// dataset and derive form keys in exactly the same way.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { type RawHskDataset, RawHskDatasetSchema } from "../../src/schemas/rawHsk.js";

export const DATASET_PATH = resolve(process.cwd(), "complete.json");

/**
 * Words with a frequency at or above this get no frequency rank and are
 * labelled `off_chart`. Most of them carry the dataset's placeholder value
 * of 1,000,000.
 */
export const FREQUENCY_SENTINEL_THRESHOLD = 100_000;

/**
 * Stable 12-character id for one pronunciation form.
 *
 * Uses the pinyin exactly as written in the dataset (tone marks and capitals
 * kept): with tones stripped, forms of the same word that differ only by tone
 * would get the same key.
 */
export function formKey(simplified: string, traditional: string, pinyin: string): string {
  return createHash("sha256")
    .update(`${simplified}|${traditional}|${pinyin}`)
    .digest("hex")
    .slice(0, 12);
}

/**
 * Read complete.json and validate it against the schema.
 * Returns the raw bytes as well, for hashing.
 */
export async function loadDataset(): Promise<{ raw: Buffer; dataset: RawHskDataset }> {
  const raw = await readFile(DATASET_PATH);
  const dataset = RawHskDatasetSchema.parse(JSON.parse(raw.toString("utf8")));
  return { raw, dataset };
}
