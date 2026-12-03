import { describe, expect, it } from "vitest";
import { formKey, passed } from "../../../scripts/lib/dataset.js";

describe("formKey", () => {
  it("is 12 lowercase hex characters", () => {
    expect(formKey("好", "好", "hǎo")).toMatch(/^[0-9a-f]{12}$/);
  });

  it("is the same for the same input", () => {
    expect(formKey("好", "好", "hǎo")).toBe(formKey("好", "好", "hǎo"));
  });

  it("differs for forms that differ only by tone", () => {
    expect(formKey("好", "好", "hǎo")).not.toBe(formKey("好", "好", "hào"));
  });

  it("differs for forms that differ only by capitalisation", () => {
    expect(formKey("安", "安", "Ān")).not.toBe(formKey("安", "安", "ān"));
  });

  it("differs when only the traditional form differs", () => {
    expect(formKey("干", "乾", "gān")).not.toBe(formKey("干", "幹", "gān"));
  });
});

describe("passed", () => {
  it("is true when actual equals expected", () => {
    expect(passed({ label: "headwords", actual: 10, expected: 10 })).toBe(true);
    expect(passed({ label: "sha", actual: "abc", expected: "abc" })).toBe(true);
  });

  it("is false when they differ", () => {
    expect(passed({ label: "headwords", actual: 9, expected: 10 })).toBe(false);
  });

  it("does not treat a number and its string form as equal", () => {
    expect(passed({ label: "headwords", actual: "10", expected: 10 })).toBe(false);
  });
});
