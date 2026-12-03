// The two comparison tools.

import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { beforeAll, describe, expect, it } from "vitest";
import type { WordBrief, WordShape } from "../../../src/shape.js";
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

describe("hsk_compare", () => {
  type Compared = (WordShape & { found: true }) | { simplified: string; found: false };
  const compare = (words: string[]) =>
    callTool<ListBody<Compared>>(client, "hsk_compare", { words });

  it("returns the words in the order they were asked for", async () => {
    const { results } = await compare(["推荐", "聪明", "参考"]);

    expect(results.map((r) => r.simplified)).toEqual(["推荐", "聪明", "参考"]);
  });

  it("returns full details for each word found", async () => {
    const { results } = await compare(["聪明", "推荐"]);

    expect(results[0]).toMatchObject({
      simplified: "聪明",
      found: true,
      radical: "耳",
      frequency_rank: 1451,
    });
    expect((results[0] as WordShape).forms.length).toBeGreaterThan(0);
  });

  it("marks a word that is not in the dataset, without failing the rest", async () => {
    const { results } = await compare(["聪明", "zzz"]);

    expect(results[0]).toMatchObject({ simplified: "聪明", found: true });
    expect(results[1]).toEqual({ simplified: "zzz", found: false });
  });

  it("returns a repeated word once per mention", async () => {
    const { results } = await compare(["好", "好"]);

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual(results[1]);
  });

  it.each([
    ["fewer than 2 words", ["好"]],
    ["more than 5 words", ["好", "的", "了", "我", "是", "在"]],
  ])("rejects %s", async (_case, words) => {
    expect(await callToolError(client, "hsk_compare", { words })).toContain(
      "Input validation error",
    );
  });
});

describe("hsk_diff", () => {
  type Diff = {
    label_a: string;
    label_b: string;
    only_a: WordBrief[];
    only_b: WordBrief[];
    both: WordBrief[];
    counts: { only_a: number; only_b: number; both: number };
  };
  const diff = (args: Record<string, unknown>) => callTool<Diff>(client, "hsk_diff", args);
  const names = (list: WordBrief[]) => new Set(list.map((w) => w.simplified));

  it("splits two levels into words only in each and words in both", async () => {
    const result = await diff({ level_a: 1, scheme_a: "new", level_b: 1, scheme_b: "old" });

    expect(result.label_a).toBe("new-1");
    expect(result.label_b).toBe("old-1");
    expect(result.counts).toEqual({ only_a: 370, only_b: 14, both: 136 });
  });

  it("reports counts that match the lists and the level sizes", async () => {
    const result = await diff({ level_a: 1, level_b: 1, scheme_b: "old" });

    expect(result.only_a).toHaveLength(result.counts.only_a);
    expect(result.only_b).toHaveLength(result.counts.only_b);
    expect(result.both).toHaveLength(result.counts.both);
    expect(result.counts.only_a + result.counts.both).toBe(506); // HSK 3.0 level 1
    expect(result.counts.only_b + result.counts.both).toBe(150); // HSK 2.0 level 1
  });

  it("puts each word in exactly one of the three lists", async () => {
    const result = await diff({ level_a: 1, level_b: 1, scheme_b: "old" });
    const [onlyA, onlyB, both] = [names(result.only_a), names(result.only_b), names(result.both)];

    expect([...onlyA].some((w) => onlyB.has(w) || both.has(w))).toBe(false);
    expect([...onlyB].some((w) => both.has(w))).toBe(false);
  });

  it("gives each word in brief form", async () => {
    const result = await diff({ level_a: 1, level_b: 1, scheme_b: "old" });

    expect(Object.keys(result.both[0] ?? {}).sort()).toEqual(
      ["simplified", "pinyin", "meanings", "new_level", "old_level"].sort(),
    );
  });

  it("defaults both schemes to HSK 3.0, where levels never overlap", async () => {
    const result = await diff({ level_a: 1, level_b: 2 });

    expect(result.label_a).toBe("new-1");
    expect(result.label_b).toBe("new-2");
    expect(result.counts).toEqual({ only_a: 506, only_b: 750, both: 0 });
  });

  it("reports full overlap when a level is compared with itself", async () => {
    const result = await diff({ level_a: 1, level_b: 1 });

    expect(result.counts).toEqual({ only_a: 0, only_b: 0, both: 506 });
  });

  it("attaches the dataset version", async () => {
    expect(await diff({ level_a: 1, level_b: 2 })).toHaveProperty("_meta.dataset_version");
  });

  it("rejects a level outside 1-7", async () => {
    expect(await callToolError(client, "hsk_diff", { level_a: 1, level_b: 9 })).toContain(
      "Input validation error",
    );
  });
});
