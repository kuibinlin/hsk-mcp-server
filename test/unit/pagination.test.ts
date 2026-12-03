import { describe, expect, it } from "vitest";
import { PAGE_SIZE } from "../../src/cursor.js";
import type { ToolResult } from "../../src/response.js";
import { paginate } from "../../src/tools/shared/pagination.js";

const CTX = { cursorSecret: "test-secret-key", meta: { dataset_version: "abc123" } };

/** A list of `total` numbered rows that records each fetch it receives. */
function fakeList(total: number) {
  const rows = Array.from({ length: total }, (_, i) => i);
  const fetches: { limit: number; offset: number }[] = [];
  const fetchRows = async (limit: number, offset: number) => {
    fetches.push({ limit, offset });
    return rows.slice(offset, offset + limit);
  };
  return { fetchRows, fetches };
}

function page(list: ReturnType<typeof fakeList>, scope: Record<string, string | number>) {
  return (cursor?: string) =>
    paginate({
      cursor,
      ctx: CTX,
      scope,
      fetchRows: list.fetchRows,
      toItems: (rows) => rows.map((n) => ({ n })),
    });
}

function parse(result: ToolResult): { results: { n: number }[]; next_cursor: string | null } {
  return JSON.parse(result.content[0]?.text ?? "");
}

describe("paginate", () => {
  it("returns the first page and a cursor when more rows exist", async () => {
    const list = fakeList(PAGE_SIZE * 2 + 5);
    const body = parse(await page(list, { level: 1 })());

    expect(body.results).toHaveLength(PAGE_SIZE);
    expect(body.results[0]).toEqual({ n: 0 });
    expect(body.next_cursor).toEqual(expect.any(String));
  });

  it("fetches one row more than a page, to detect the next page", async () => {
    const list = fakeList(100);
    await page(list, { level: 1 })();

    expect(list.fetches).toEqual([{ limit: PAGE_SIZE + 1, offset: 0 }]);
  });

  it("follows the cursor to the next page, without repeats or gaps", async () => {
    const list = fakeList(PAGE_SIZE * 2 + 5);
    const next = page(list, { level: 1 });

    const first = parse(await next());
    const second = parse(await next(first.next_cursor ?? undefined));
    const third = parse(await next(second.next_cursor ?? undefined));

    expect(second.results[0]).toEqual({ n: PAGE_SIZE });
    expect(third.results).toHaveLength(5);
    expect(third.next_cursor).toBeNull();

    const seen = [...first.results, ...second.results, ...third.results].map((r) => r.n);
    expect(seen).toEqual(Array.from({ length: PAGE_SIZE * 2 + 5 }, (_, i) => i));
  });

  it("returns no cursor when the list fits exactly on one page", async () => {
    const body = parse(await page(fakeList(PAGE_SIZE), { level: 1 })());

    expect(body.results).toHaveLength(PAGE_SIZE);
    expect(body.next_cursor).toBeNull();
  });

  it("attaches the response meta from the context", async () => {
    const result = await page(fakeList(3), { level: 1 })();

    expect(JSON.parse(result.content[0]?.text ?? "")._meta).toEqual({ dataset_version: "abc123" });
  });

  it("returns an empty page for an empty list", async () => {
    const body = parse(await page(fakeList(0), { level: 1 })());

    expect(body).toMatchObject({ results: [], next_cursor: null });
  });

  it("accepts an async toItems", async () => {
    const result = await paginate({
      cursor: undefined,
      ctx: CTX,
      scope: { level: 1 },
      fetchRows: fakeList(3).fetchRows,
      toItems: async (rows) => rows.map((n) => n * 10),
    });

    expect(JSON.parse(result.content[0]?.text ?? "").results).toEqual([0, 10, 20]);
  });

  it("rejects a cursor issued for a different scope", async () => {
    const list = fakeList(100);
    const first = parse(await page(list, { level: 1 })());

    const result = await page(list, { level: 2 })(first.next_cursor ?? undefined);

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("does not match");
  });

  it("rejects a malformed cursor without fetching any rows", async () => {
    const list = fakeList(100);
    const result = await page(list, { level: 1 })("garbage");

    expect(result.isError).toBe(true);
    expect(list.fetches).toHaveLength(0);
  });
});
