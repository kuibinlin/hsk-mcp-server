// Shared by build-seed.ts and verify-dataset.ts, so both scripts read and
// check the dataset in exactly the same way.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { FORM_COUNT, HEADWORD_COUNT } from "../../src/datasetInfo.js";
import { type Dataset, DatasetSchema, levelNumber } from "../../src/schemas/datasetRow.js";
import { parseCsv } from "./csv.js";

// Paths are resolved from this file's location, not the current directory,
// so the scripts work no matter where they are run from.
export const REPO_ROOT = resolve(import.meta.dirname, "../..");
export const DATASET_DIR = resolve(REPO_ROOT, "dataset");

/** One file per level, in syllabus order. hsk7-9.csv is the 7-9 band. */
export const DATASET_FILES = [
  "hsk1.csv",
  "hsk2.csv",
  "hsk3.csv",
  "hsk4.csv",
  "hsk5.csv",
  "hsk6.csv",
  "hsk7-9.csv",
];

/**
 * Read the dataset files and validate every row against the schema.
 * Returns the rows of all levels in syllabus order, and the bytes of the
 * files joined in the same order, for hashing.
 */
export async function loadDataset(): Promise<{ raw: Buffer; dataset: Dataset }> {
  const files = await Promise.all(
    DATASET_FILES.map((name) => readFile(resolve(DATASET_DIR, name))),
  );
  const rows = files.flatMap((file) => parseCsv(file.toString("utf8")));
  return { raw: Buffer.concat(files), dataset: DatasetSchema.parse(rows) };
}

// ── Dataset checks ───────────────────────────────────────────────────
// The expected values below describe the exact dataset files this project
// was built for. If the dataset is updated on purpose, update them here.
// The word and entry counts live in src/datasetInfo.ts, because the server
// quotes them to clients.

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
export function runChecks(raw: Buffer, dataset: Dataset): Check[] {
  const pinyinByWord = new Map<string, Set<string>>();
  const radicals = new Set<string>();
  const wordsWithoutFrequency = new Set<string>();
  const entriesPerLevel = new Map<number, number>();
  let numberedInOrder = 0;

  for (const [position, row] of dataset.entries()) {
    const level = levelNumber(row.level);
    const countInLevel = (entriesPerLevel.get(level) ?? 0) + 1;
    entriesPerLevel.set(level, countInLevel);
    if (row.index === position + 1 && row.index_level === countInLevel) numberedInOrder++;

    radicals.add(row.radical);
    if (row.frequency_zipf === null) wordsWithoutFrequency.add(row.simplified);

    const readings = pinyinByWord.get(row.simplified) ?? new Set();
    pinyinByWord.set(row.simplified, readings.add(row.pinyin));
  }

  const polyphones = [...pinyinByWord.values()].filter((readings) => readings.size > 1).length;

  return [
    {
      label: "files sha256",
      actual: createHash("sha256").update(raw).digest("hex"),
      expected: "e0c3fe1cec3319a3e333db64af5ac046a534b822c62273513fa448d702c44fce",
      note: "the dataset files joined in level order",
    },
    { label: "words", actual: pinyinByWord.size, expected: HEADWORD_COUNT },
    { label: "entries", actual: dataset.length, expected: FORM_COUNT },
    {
      label: "entries numbered in order",
      actual: numberedInOrder,
      expected: FORM_COUNT,
      note: "index counts up from 1, index_level from 1 within each level",
    },
    {
      label: "entries per level",
      actual: [...entriesPerLevel.values()].join(" / "),
      expected: "300 / 200 / 500 / 1000 / 1600 / 1800 / 5600",
    },
    {
      label: "polyphones",
      actual: polyphones,
      expected: 61,
      note: "words listed with more than one pinyin reading",
    },
    { label: "words without frequency", actual: wordsWithoutFrequency.size, expected: 26 },
    { label: "radicals", actual: radicals.size, expected: 236 },
  ];
}
