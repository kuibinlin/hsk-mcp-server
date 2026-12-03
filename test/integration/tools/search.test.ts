// The four paginated search and filter tools.

import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { beforeAll, describe, expect, it } from "vitest";
import type { WordShape } from "../../../src/shape.js";
import type { FormMatch } from "../../../src/tools/shared/words.js";
import { openTestDatabase } from "../../helpers/d1.js";
import {
  callTool,
  callToolError,
  connectTestClient,
  type ListBody,
} from "../../helpers/mcpClient.js";

let client: Client;

beforeAll(async () => {
  client = await connectTestClient(openTestDatabase());
});

const ranks = (words: WordShape[]) =>
  words.map((w) => w.frequency_rank ?? Number.POSITIVE_INFINITY);
const isAscending = (values: number[]) =>
  values.every((v, i) => i === 0 || (values[i - 1] ?? 0) <= v);

describe("hsk_search_meaning", () => {
  const search = (query: string, cursor?: string) =>
    callTool<ListBody<FormMatch>>(client, "hsk_search_meaning", { query, cursor });

  it("finds words whose English meanings contain the query", async () => {
    const { results, next_cursor } = await search("recommend");

    expect(results.map((r) => r.simplified)).toContain("推荐");
    expect(results.every((r) => /recommend/i.test(r.form.meanings.join(" ")))).toBe(true);
    expect(next_cursor).toBeNull();
  });

  it("returns the matched form with the word's levels", async () => {
    const { results } = await search("recommend");
    const match = results.find((r) => r.simplified === "推荐");

    expect(match).toMatchObject({ simplified: "推荐", form: { pinyin: "tuī jiàn" } });
    expect(match).toHaveProperty("new_level");
    expect(match).toHaveProperty("old_level");
  });

  it("returns 20 results and a cursor when there are more", async () => {
    const { results, next_cursor } = await search("person");

    expect(results).toHaveLength(20);
    expect(next_cursor).toEqual(expect.any(String));
  });

  it("continues on the next page without repeating a form", async () => {
    const first = await search("person");
    const second = await search("person", first.next_cursor ?? undefined);

    const firstKeys = new Set(first.results.map((r) => r.form.form_key));
    expect(second.results.length).toBeGreaterThan(0);
    expect(second.results.some((r) => firstKeys.has(r.form.form_key))).toBe(false);
  });

  it("returns an empty page when nothing matches", async () => {
    expect(await search("zzzqq")).toMatchObject({ results: [], next_cursor: null });
  });

  it.each([
    "don't",
    "one's",
    "well-known",
    "eat, drink",
    "what?",
  ])("searches for %j, punctuation included", async (query) => {
    const { results } = await search(query);

    expect(results.length).toBeGreaterThan(0);
  });

  it("finds the same words with or without surrounding punctuation", async () => {
    expect((await search("(recommend)!")).results).toEqual((await search("recommend")).results);
  });

  it.each(["", "   ", "?!"])("returns an empty page for %j", async (query) => {
    expect(await search(query)).toMatchObject({ results: [], next_cursor: null });
  });

  it("rejects a cursor issued for a different query", async () => {
    const { next_cursor } = await search("person");

    const error = await callToolError(client, "hsk_search_meaning", {
      query: "people",
      cursor: next_cursor,
    });
    expect(error).toContain("does not match");
  });
});

describe("hsk_words_by_radical", () => {
  const byRadical = (radical: string, cursor?: string) =>
    callTool<ListBody<WordShape>>(client, "hsk_words_by_radical", { radical, cursor });

  it("returns words with that radical, most frequent first", async () => {
    const { results, next_cursor } = await byRadical("口");

    expect(results).toHaveLength(20);
    expect(results.every((w) => w.radical === "口")).toBe(true);
    expect(results[0]?.simplified).toBe("和");
    expect(isAscending(ranks(results))).toBe(true);
    expect(next_cursor).toEqual(expect.any(String));
  });

  it("continues on the next page with less frequent words", async () => {
    const first = await byRadical("口");
    const second = await byRadical("口", first.next_cursor ?? undefined);

    expect(isAscending(ranks([...first.results, ...second.results]))).toBe(true);
    expect(second.results[0]?.simplified).not.toBe(first.results[0]?.simplified);
  });

  it("returns full word entries", async () => {
    const { results } = await byRadical("口");

    expect(results[0]).toMatchObject({
      forms: expect.any(Array),
      pos: expect.any(Array),
      levels: expect.any(Array),
    });
    expect(results[0]?.forms.length).toBeGreaterThan(0);
  });

  it("returns an empty page for a radical no word has", async () => {
    expect(await byRadical("x")).toMatchObject({ results: [], next_cursor: null });
  });
});

describe("hsk_polyphones", () => {
  const polyphones = (cursor?: string) =>
    callTool<ListBody<WordShape>>(client, "hsk_polyphones", { cursor });

  it("returns words with more than one pronunciation", async () => {
    const { results } = await polyphones();

    expect(results).toHaveLength(20);
    for (const word of results) {
      expect(new Set(word.forms.map((f) => f.pinyin)).size, word.simplified).toBeGreaterThan(1);
    }
  });

  it("orders by frequency and pages without overlap", async () => {
    const first = await polyphones();
    const second = await polyphones(first.next_cursor ?? undefined);

    expect(isAscending(ranks([...first.results, ...second.results]))).toBe(true);
    const seen = new Set(first.results.map((w) => w.simplified));
    expect(second.results.some((w) => seen.has(w.simplified))).toBe(false);
  });
});

describe("hsk_homophones", () => {
  const homophones = (pinyin: string, cursor?: string) =>
    callTool<ListBody<FormMatch>>(client, "hsk_homophones", { pinyin, cursor });

  it("returns forms whose pinyin contains the query", async () => {
    const { results, next_cursor } = await homophones("shi");

    expect(results).toHaveLength(20);
    expect(results.every((r) => r.form.pinyin_plain.replaceAll(" ", "").includes("shi"))).toBe(
      true,
    );
    expect(next_cursor).toEqual(expect.any(String));
  });

  it.each(["shi4", "shì", "SHI", " shi "])("treats %j the same as plain shi", async (pinyin) => {
    expect((await homophones(pinyin)).results).toEqual((await homophones("shi")).results);
  });

  it("accepts a cursor issued for a differently written but equal query", async () => {
    const { next_cursor } = await homophones("shi4");
    const second = await homophones("shì", next_cursor ?? undefined);

    expect(second.results).toHaveLength(20);
  });

  it.each(["shi.", "shi,", "(shi)", "shi?"])("ignores the punctuation in %j", async (pinyin) => {
    expect((await homophones(pinyin)).results).toEqual((await homophones("shi")).results);
  });

  it("reads syllables separated by punctuation as one word", async () => {
    const { results } = await homophones("xie,xie");

    expect(results.map((r) => r.simplified)).toContain("谢谢");
  });

  it.each(["lüè", "lve", "lu:e4"])("finds 略 by pinyin written as %s", async (pinyin) => {
    const { results } = await homophones(pinyin);

    expect(results.map((r) => r.simplified)).toContain("略");
  });

  it.each(["", ",", "好"])("returns an empty page for %j, which has no pinyin", async (pinyin) => {
    expect(await homophones(pinyin)).toMatchObject({ results: [], next_cursor: null });
  });

  it("matches a short query as a whole syllable", async () => {
    const { results } = await homophones("ma");

    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.form.pinyin_plain.split(" ").includes("ma"))).toBe(true);
  });

  it("returns an empty page when nothing matches", async () => {
    expect(await homophones("zzzzz")).toMatchObject({ results: [], next_cursor: null });
  });
});
