import { describe, expect, it } from "vitest";
import { RawHskLevelsSchema } from "../../src/schemas/rawHsk.js";

const accepts = (levels: unknown) => RawHskLevelsSchema.safeParse(levels).success;

describe("RawHskLevelsSchema", () => {
  it("accepts one level", () => {
    expect(accepts([3])).toBe(true);
  });

  it("accepts several levels, lowest first", () => {
    expect(accepts([1, 5])).toBe(true);
    expect(accepts([3, 4, 5])).toBe(true);
  });

  it("accepts 7, the 7-9 band, and nothing above it", () => {
    expect(accepts([7])).toBe(true);
    expect(accepts([8])).toBe(false);
  });

  it.each([
    ["no level", []],
    ["level 0", [0]],
    ["a fractional level", [1.5]],
    ["the old text label", ["new-3"]],
    ["levels out of order", [5, 1]],
    ["a repeated level", [3, 3]],
  ])("rejects %s", (_case, levels) => {
    expect(accepts(levels)).toBe(false);
  });
});
