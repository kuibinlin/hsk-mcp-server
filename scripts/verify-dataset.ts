// Checks that the files in dataset/ are the exact dataset this project was built for.
//
// Run with `pnpm verify-dataset` (CI runs it too). It prints a report of the
// files' hash and a set of counts against their expected values, and exits
// with code 1 if any of them differ.
//
// The checks themselves live in lib/dataset.ts, because build-seed.ts runs
// the same ones before it writes anything.

import { type Check, DATASET_DIR, loadDataset, passed, runChecks } from "./lib/dataset.js";

function show(value: string | number): string {
  return typeof value === "number" ? value.toLocaleString() : value;
}

function printReport(checks: Check[], fileBytes: number): void {
  const labelWidth = Math.max(...checks.map((c) => c.label.length));

  console.log("HSK dataset verification");
  console.log("========================");
  console.log(`dataset dir  : ${DATASET_DIR}`);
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
