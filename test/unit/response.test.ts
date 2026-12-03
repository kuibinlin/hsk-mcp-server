import { describe, expect, it } from "vitest";
import { errorResult, jsonResult, listResult, paginatedResult } from "../../src/response.js";

const META = { dataset_version: "abc123" };

function parse(result: ReturnType<typeof jsonResult>) {
  return JSON.parse(result.content[0]?.text ?? "");
}

describe("jsonResult", () => {
  it("wraps data as MCP text content", () => {
    const r = jsonResult({ foo: 1 }, META);
    expect(r.content).toHaveLength(1);
    expect(r.content[0]?.type).toBe("text");
    expect(parse(r).foo).toBe(1);
  });

  it("attaches the given meta as _meta", () => {
    const data = parse(jsonResult({ results: [] }, META));
    expect(data._meta).toEqual({ dataset_version: "abc123" });
  });

  it("keeps no state between calls", () => {
    jsonResult({}, { dataset_version: "first" });
    const data = parse(jsonResult({}, { dataset_version: "second" }));
    expect(data._meta.dataset_version).toBe("second");
  });

  it("does not set isError", () => {
    expect(jsonResult({}, META)).not.toHaveProperty("isError");
  });
});

describe("listResult", () => {
  it("wraps items under results, without a cursor", () => {
    const data = parse(listResult(["a", "b"], META));
    expect(data.results).toEqual(["a", "b"]);
    expect(data).not.toHaveProperty("next_cursor");
  });

  it("returns empty results when nothing matched", () => {
    const data = parse(listResult([], META));
    expect(data).toEqual({ results: [], _meta: META });
  });
});

describe("paginatedResult", () => {
  it("wraps items and next_cursor", () => {
    const data = parse(paginatedResult(["a", "b"], "cur_tok", META));
    expect(data.results).toEqual(["a", "b"]);
    expect(data.next_cursor).toBe("cur_tok");
  });

  it("includes _meta", () => {
    const data = parse(paginatedResult([], null, META));
    expect(data._meta.dataset_version).toBe("abc123");
  });
});

describe("errorResult", () => {
  it("sets isError and message", () => {
    const r = errorResult("bad cursor");
    expect(r.isError).toBe(true);
    expect(r.content[0]?.text).toBe("bad cursor");
  });
});
