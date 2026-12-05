import { describe, expect, it } from "vitest";
import { passed } from "../../../scripts/lib/dataset.js";

describe("passed", () => {
  it("is true when actual equals expected", () => {
    expect(passed({ label: "words", actual: 10, expected: 10 })).toBe(true);
    expect(passed({ label: "sha", actual: "abc", expected: "abc" })).toBe(true);
  });

  it("is false when they differ", () => {
    expect(passed({ label: "words", actual: 9, expected: 10 })).toBe(false);
  });

  it("does not treat a number and its string form as equal", () => {
    expect(passed({ label: "words", actual: "10", expected: 10 })).toBe(false);
  });
});
