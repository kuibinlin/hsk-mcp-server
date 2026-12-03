// Checks that complete.json is the exact dataset this project was built for.
//
// Run from the repo root with `pnpm verify-dataset` (CI runs it too). It
// compares the file's hash and a set of counts with the values recorded
// below, and exits with code 1 if any of them differ.
//
// If the dataset is updated on purpose, update the expected values here.

import { createHash } from "node:crypto";
import type { RawHskDataset } from "../src/schemas/rawHsk.js";
import { DATASET_PATH, FREQUENCY_SENTINEL_THRESHOLD, formKey, loadDataset } from "./lib/dataset.js";

/** One invariant: what was measured, and the value it must equal. */
type Check = {
  label: string;
  actual: string | number;
  expected: string | number;
  /** How the value is defined, where the label alone is not enough. */
  note?: string;
};

/**
 * Measure the dataset and pair each measurement with its expected value.
 * This list is the only place a check is defined: to add one, add a line here.
 */
function runChecks(raw: Buffer, dataset: RawHskDataset): Check[] {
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
      expected: "8568093e1bb55c990a43615be4bd49cdf0f581e127fa580bb8d9c057502c98b4",
    },
    { label: "headwords", actual: dataset.length, expected: 11_470 },
    { label: "forms", actual: forms, expected: 12_623 },
    { label: "multi-form headwords", actual: multiFormHeadwords, expected: 879 },
    {
      label: "polyphones",
      actual: polyphones,
      expected: 622,
      note: "distinct raw pinyin within a headword",
    },
    {
      label: "frequency sentinels",
      actual: frequencySentinels,
      expected: 105,
      note: `frequency >= ${FREQUENCY_SENTINEL_THRESHOLD.toLocaleString()}`,
    },
    { label: "radicals", actual: radicals.size, expected: 238 },
    { label: "POS tags", actual: posTags.size, expected: 36 },
    { label: "max forms per headword", actual: maxFormsPerHeadword, expected: 8 },
    { label: "form_key collisions", actual: formKeyCollisions, expected: 0 },
  ];
}

function passed(check: Check): boolean {
  return check.actual === check.expected;
}

function show(value: string | number): string {
  return typeof value === "number" ? value.toLocaleString() : value;
}

function printReport(checks: Check[], fileBytes: number): void {
  const labelWidth = Math.max(...checks.map((c) => c.label.length));

  console.log("HSK dataset verification");
  console.log("========================");
  console.log(`dataset path : ${DATASET_PATH}`);
  console.log(`file bytes   : ${fileBytes.toLocaleString()}`);
  console.log("");

  for (const check of checks) {
    const status = passed(check) ? "ok  " : "FAIL";
    const expected = passed(check) ? "" : `, expected ${show(check.expected)}`;
    const note = check.note ? ` (${check.note})` : "";
    const label = check.label.padEnd(labelWidth);
    console.log(`${status}  ${label} : ${show(check.actual)}${expected}${note}`);
  }

  const failures = checks.filter((c) => !passed(c));
  console.log("");
  console.log(
    failures.length === 0 ? "OK — all invariants hold" : `FAIL — ${failures.length} check(s)`,
  );
}

async function main(): Promise<void> {
  const { raw, dataset } = await loadDataset();
  const checks = runChecks(raw, dataset);
  printReport(checks, raw.byteLength);
  if (!checks.every(passed)) process.exit(1);
}

await main();
