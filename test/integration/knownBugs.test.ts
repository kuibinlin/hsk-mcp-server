// Bugs the server has today, written down as the behaviour it should have.
//
// Every test here is marked `.fails`: it states what is correct, and passes
// only while the server still gets it wrong. When a bug is fixed, its test
// starts to fail with "expected to fail". Then remove `.fails` and move the
// test next to the other tests for that tool.
//
// (Two more known bugs, in pure functions, are recorded the same way in
// test/unit/cursor.test.ts and test/unit/pinyin.test.ts.)

import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { beforeAll, describe, expect, it } from "vitest";
import { encodeCursor, fingerprint } from "../../src/cursor.js";
import type { WordShape } from "../../src/shape.js";
import { openTestDatabase } from "../helpers/d1.js";
import {
  callTool,
  callToolError,
  connectTestClient,
  type ListBody,
  TEST_CURSOR_SECRET,
} from "../helpers/mcpClient.js";

let client: Client;

beforeAll(async () => {
  client = await connectTestClient(openTestDatabase());
});

describe("known bugs: search input is passed to FTS5 unescaped", () => {
  // Punctuation is FTS5 query syntax, so ordinary searches fail with a raw
  // "fts5: syntax error" instead of returning matches.
  it.fails.each([
    "don't",
    "one's",
    "well-known",
    "e-mail",
    "U.S.",
    "eat, drink",
    "what?",
  ])("hsk_search_meaning accepts %j", async (query) => {
    await callTool(client, "hsk_search_meaning", { query });
  });

  it.fails.each(["ni,hao", "shi."])("hsk_homophones accepts %j", async (pinyin) => {
    await callTool(client, "hsk_homophones", { pinyin });
  });
});

describe("known bugs: some words cannot be found by pinyin", () => {
  // The dataset writes 略 as "lu:è". It is stored as "lu:e", but every way of
  // typing it is normalized to "lve", so the lookup never matches.
  it.fails.each(["lüè", "lve", "lu:e4"])("hsk_lookup finds 略 by pinyin %j", async (word) => {
    const { results } = await callTool<ListBody<WordShape>>(client, "hsk_lookup", { word });

    expect(results.map((w) => w.simplified)).toContain("略");
  });
});

describe("known bugs: limits", () => {
  // Every known word is a bound parameter, and D1 allows 100 per query.
  it.fails("hsk_suggest_next accepts more than 100 known words", async () => {
    const known = Array.from({ length: 150 }, (_, i) => `词${i}`);

    await callTool(client, "hsk_suggest_next", { level: 1, known });
  });

  // No cursor is issued past offset 2,000, so a long list ends early with
  // next_cursor: null. HSK 3.0 level 7 has 5,606 words.
  it.fails("hsk_build_study_set pages past 2,020 words", async () => {
    const scope = fingerprint({ level: 7, scheme: "new" });
    const cursor = await encodeCursor(2000, scope, TEST_CURSOR_SECRET);

    const body = await callTool(client, "hsk_build_study_set", { level: 7, cursor });

    expect(body.next_cursor).not.toBeNull();
  });
});

describe("known bugs: error messages", () => {
  // A cursor that is not valid base64 produces "Invalid character" instead
  // of a message that mentions the cursor.
  it.fails("a badly encoded cursor gets a clear error", async () => {
    const error = await callToolError(client, "hsk_build_study_set", {
      level: 1,
      cursor: "not base64!.sig",
    });

    expect(error).toMatch(/cursor/i);
  });
});
