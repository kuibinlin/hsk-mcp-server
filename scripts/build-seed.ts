// Builds database/seed.sql from the CSV files in dataset/.
//
// Run with `pnpm build-seed`. The output is git-ignored; load it into D1
// after database/schema.sql (see the README).
//
// The script first runs the same checks as `pnpm verify-dataset`, and stops
// without writing anything if the files are not the expected dataset.
//
// How the statements are built is in lib/seed.ts.

import { stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Dataset } from "../src/schemas/datasetRow.js";
import { loadDataset, passed, REPO_ROOT, runChecks } from "./lib/dataset.js";
import { buildStatements, renderSeedFile } from "./lib/seed.js";

const OUTPUT_PATH = resolve(REPO_ROOT, "database/seed.sql");

/** Stop with an error if the dataset files are not the dataset this project expects. */
function assertExpectedDataset(raw: Buffer, dataset: Dataset): void {
  const failures = runChecks(raw, dataset).filter((check) => !passed(check));
  if (failures.length === 0) return;

  console.error("dataset/ is not the expected dataset. No seed file was written.");
  for (const { label, actual, expected } of failures) {
    console.error(`  - ${label}: got ${actual}, expected ${expected}`);
  }
  console.error("Run `pnpm verify-dataset` for the full report.");
  process.exit(1);
}

async function main(): Promise<void> {
  const { raw, dataset } = await loadDataset();
  assertExpectedDataset(raw, dataset);

  const statements = buildStatements(dataset);
  await writeFile(OUTPUT_PATH, renderSeedFile(statements), "utf8");

  const { size } = await stat(OUTPUT_PATH);
  console.log(`Wrote ${OUTPUT_PATH}`);
  console.log(`  headwords:  ${statements.headwords.length.toLocaleString()}`);
  console.log(`  forms:      ${statements.forms.length.toLocaleString()}`);
  console.log(`  fts rows:   ${statements.glossFts.length.toLocaleString()} per index × 3`);
  console.log(`  bytes:      ${size.toLocaleString()}`);
}

await main();
