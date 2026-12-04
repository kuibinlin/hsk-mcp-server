// Shared by build-seed.ts and verify-dataset.ts, so both scripts read the
// dataset, derive form keys and check the dataset in exactly the same way.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { FORM_COUNT, HEADWORD_COUNT } from "../../src/datasetInfo.js";
import { type RawHskDataset, RawHskDatasetSchema } from "../../src/schemas/rawHsk.js";

// Paths are resolved from this file's location, not the current directory,
// so the scripts work no matter where they are run from.
export const REPO_ROOT = resolve(import.meta.dirname, "../..");
export const DATASET_PATH = resolve(REPO_ROOT, "complete.json");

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

// ── Dataset checks ───────────────────────────────────────────────────
// The expected values below describe the exact complete.json this project
// was built for. If the dataset is updated on purpose, update them here.
// The headword and form counts live in src/datasetInfo.ts, because the
// server quotes them to clients.

/** One invariant: what was measured, and the value it must equal. */
export type Check = {
  label: string;
  actual: string | number;
  expected: string | number;
  /** How the value is defined, where the label alone is not enough. */
  note?: string;
};

export function passed(check: Check): boolean {
  return check.actual === check.expected;
}

/**
 * Measure the dataset and pair each measurement with its expected value.
 * This list is the only place a check is defined: to add one, add a line here.
 */
export function runChecks(raw: Buffer, dataset: RawHskDataset): Check[] {
  const radicals = new Set<string>();
  const posTags = new Set<string>();
  const formKeys = new Set<string>();
  let forms = 0;
  let multiFormHeadwords = 0;
  let polyphones = 0;
  let frequencySentinels = 0;
  let maxFormsPerHeadword = 0;
  let formKeyCollisions = 0;

  for (const entry of dataset) {
    radicals.add(entry.radical);
    for (const tag of entry.pos) posTags.add(tag);
    if (entry.frequency >= FREQUENCY_SENTINEL_THRESHOLD) frequencySentinels++;
    if (entry.forms.length > maxFormsPerHeadword) maxFormsPerHeadword = entry.forms.length;
    if (entry.forms.length > 1) multiFormHeadwords++;

    const distinctPinyin = new Set(entry.forms.map((f) => f.transcriptions.pinyin));
    if (distinctPinyin.size > 1) polyphones++;

    for (const form of entry.forms) {
      forms++;
      const key = formKey(entry.simplified, form.traditional, form.transcriptions.pinyin);
      if (formKeys.has(key)) formKeyCollisions++;
      formKeys.add(key);
    }
  }

  return [
    {
      label: "file sha256",
      actual: createHash("sha256").update(raw).digest("hex"),
      expected: "e6ff3ac919a838990ec84b258ca944d4523ecd588d8dc1eec4dc89aad18fe1f1",
    },
    { label: "headwords", actual: dataset.length, expected: HEADWORD_COUNT },
    { label: "forms", actual: forms, expected: FORM_COUNT },
    { label: "multi-form headwords", actual: multiFormHeadwords, expected: 825 },
    {
      label: "polyphones",
      actual: polyphones,
      expected: 583,
      note: "distinct raw pinyin within a headword",
    },
    {
      label: "frequency sentinels",
      actual: frequencySentinels,
      expected: 879,
      note: `frequency >= ${FREQUENCY_SENTINEL_THRESHOLD.toLocaleString()}`,
    },
    { label: "radicals", actual: radicals.size, expected: 236 },
    { label: "POS tags", actual: posTags.size, expected: 36 },
    { label: "max forms per headword", actual: maxFormsPerHeadword, expected: 8 },
    { label: "form_key collisions", actual: formKeyCollisions, expected: 0 },
  ];
}
