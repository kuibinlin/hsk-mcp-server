// Vitest global setup for the integration tests.
//
// Builds one SQLite database file from database/schema.sql and the same
// INSERT statements `pnpm build-seed` writes, then tells the tests where it
// is. The file is created once per test run and deleted afterwards.

import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { TestProject } from "vitest/node";
import { loadDataset, REPO_ROOT } from "../../scripts/lib/dataset.js";
import { buildFrequencyRanks, buildStatements, renderSeedFile } from "../../scripts/lib/seed.js";

declare module "vitest" {
  export interface ProvidedContext {
    /** Path of the seeded SQLite file. Read it with `inject("testDatabasePath")`. */
    testDatabasePath: string;
  }
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const directory = await mkdtemp(join(tmpdir(), "hsk-mcp-test-"));
  const databasePath = join(directory, "hsk.sqlite");

  const schema = await readFile(join(REPO_ROOT, "database/schema.sql"), "utf8");
  const { dataset } = await loadDataset();
  const seed = renderSeedFile(buildStatements(dataset, buildFrequencyRanks(dataset)));

  const sqlite = new DatabaseSync(databasePath);
  sqlite.exec(schema);
  sqlite.exec(`BEGIN;\n${seed}\nCOMMIT;`);
  sqlite.close();

  project.provide("testDatabasePath", databasePath);

  return async () => {
    await rm(directory, { recursive: true, force: true });
  };
}
