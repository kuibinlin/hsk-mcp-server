// The dataset checks shared by `pnpm verify-dataset` and `pnpm build-seed`,
// run against the real complete.json.

import { beforeAll, describe, expect, it } from "vitest";
import { type Check, loadDataset, passed, runChecks } from "../../scripts/lib/dataset.js";
import type { RawHskDataset } from "../../src/schemas/rawHsk.js";

let raw: Buffer;
let dataset: RawHskDataset;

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

    expect(failed).toContain("headwords");
    expect(failed).toContain("forms");
  });

  it("detects changed file contents through the hash", () => {
    const altered = Buffer.concat([raw, Buffer.from(" ")]);

    expect(failedLabels(runChecks(altered, dataset))).toEqual(["file sha256"]);
  });

  it("detects two forms that would share a form key", () => {
    const first = dataset[0];
    if (!first) throw new Error("dataset is empty");
    const duplicated = [{ ...first, forms: [...first.forms, ...first.forms] }, ...dataset.slice(1)];

    expect(failedLabels(runChecks(raw, duplicated))).toContain("form_key collisions");
  });
});
