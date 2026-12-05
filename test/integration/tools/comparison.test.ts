// The comparison tool.

import type { Client } from "@modelcontextprotocol/client";
import { beforeAll, describe, expect, it } from "vitest";
import type { WordShape } from "../../../src/shape.js";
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
      frequency_rank: 2225,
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
