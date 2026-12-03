import { describe, expect, it } from "vitest";
import { resolvePos } from "../../src/pos.js";

describe("resolvePos", () => {
  it("returns the label for a known code", () => {
    expect(resolvePos("n")).toEqual({ code: "n", label: "common noun" });
    expect(resolvePos("v")).toEqual({ code: "v", label: "verb" });
  });

  it("resolves two-letter codes", () => {
    expect(resolvePos("vn")).toEqual({ code: "vn", label: "verb with nominal function" });
  });

  it("matches codes regardless of case, and keeps the code as given", () => {
    expect(resolvePos("N")).toEqual({ code: "N", label: "common noun" });
  });

  it("uses the code as the label when it is unknown", () => {
    expect(resolvePos("zz")).toEqual({ code: "zz", label: "zz" });
  });
});
