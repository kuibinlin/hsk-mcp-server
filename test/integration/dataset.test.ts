// The dataset checks shared by `pnpm verify-dataset` and `pnpm build-seed`,
// run against the real files in dataset/.

import { beforeAll, describe, expect, it } from "vitest";
import { type Check, loadDataset, passed, runChecks } from "../../scripts/lib/dataset.js";
import type { Dataset } from "../../src/schemas/datasetRow.js";

let raw: Buffer;
let dataset: Dataset;

beforeAll(async () => {
  ({ raw, dataset } = await loadDataset());
});

const failedLabels = (checks: Check[]) => checks.filter((c) => !passed(c)).map((c) => c.label);

describe("runChecks", () => {
  it("passes every check for the committed dataset", () => {
    expect(failedLabels(runChecks(raw, dataset))).toEqual([]);
  });

  it("detects a missing entry", () => {
    const failed = failedLabels(runChecks(raw, dataset.slice(1)));

    expect(failed).toContain("words");
    expect(failed).toContain("entries");
    expect(failed).toContain("entries numbered in order");
    expect(failed).toContain("entries per level");
  });

  it("detects changed file contents through the hash", () => {
    const altered = Buffer.concat([raw, Buffer.from(" ")]);

    expect(failedLabels(runChecks(altered, dataset))).toEqual(["files sha256"]);
  });

  it("detects two entries that have swapped places", () => {
    const [first, second, ...rest] = dataset;
    if (!first || !second) throw new Error("dataset is too short");

    expect(failedLabels(runChecks(raw, [second, first, ...rest]))).toEqual([
      "entries numbered in order",
    ]);
  });

  it("detects a changed frequency or radical", () => {
    const [first, ...rest] = dataset;
    if (!first) throw new Error("dataset is empty");
    const changed = { ...first, frequency_zipf: null, radical: "?" };
    const failed = failedLabels(runChecks(raw, [changed, ...rest]));

    expect(failed).toEqual(["words without frequency", "radicals"]);
  });
});
