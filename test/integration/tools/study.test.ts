// The two paginated study tools, and cursor handling end to end.

import type { Client } from "@modelcontextprotocol/client";
import { beforeAll, describe, expect, it } from "vitest";
import { HEADWORD_COUNT } from "../../../src/datasetInfo.js";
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

type Args = Record<string, unknown>;
const words = (body: ListBody<WordShape>) => body.results.map((w) => w.simplified);

/** Follow next_cursor until the list ends, and return every word seen. */
async function collectAllPages(tool: string, args: Args): Promise<string[]> {
  const seen: string[] = [];
  let cursor: string | undefined;
  do {
    const body = await callTool<ListBody<WordShape>>(client, tool, { ...args, cursor });
    seen.push(...words(body));
    cursor = body.next_cursor ?? undefined;
  } while (cursor);
  return seen;
}

describe("hsk_build_study_set", () => {
  const studySet = (args: Args) =>
    callTool<ListBody<WordShape>>(client, "hsk_build_study_set", args);

  it("returns the level's most frequent words first", async () => {
    const { results, next_cursor } = await studySet({ level: 1 });

    expect(results).toHaveLength(20);
    expect(words({ results } as ListBody<WordShape>).slice(0, 3)).toEqual(["的", "是", "在"]);
    expect(results.every((w) => w.level === 1)).toBe(true);
    expect(next_cursor).toEqual(expect.any(String));
  });

  it("returns the words in syllabus order when asked", async () => {
    const { results } = await studySet({ level: 1, order: "syllabus" });

    expect(results).toHaveLength(20);
    expect(words({ results } as ListBody<WordShape>).slice(0, 3)).toEqual(["爱", "八", "爸爸"]);
  });

  it("orders by frequency unless told otherwise", async () => {
    expect(await studySet({ level: 1, order: "frequency" })).toEqual(await studySet({ level: 1 }));
  });

  it("pages through a whole level in syllabus order, each word exactly once", async () => {
    const all = await collectAllPages("hsk_build_study_set", { level: 2, order: "syllabus" });

    expect(all).toHaveLength(198);
    expect(new Set(all).size).toBe(198);
  });

  it("rejects a cursor made for the other order", async () => {
    const { next_cursor } = await studySet({ level: 1 });

    const error = await callToolError(client, "hsk_build_study_set", {
      level: 1,
      order: "syllabus",
      cursor: next_cursor,
    });
    expect(error).toBe("cursor does not match current query");
  });

  it("includes a word at each level the syllabus lists it at", async () => {
    // 好 is hǎo (good) at level 1 and hào (to like) at level 5.
    const level5 = await collectAllPages("hsk_build_study_set", { level: 5 });

    expect(level5).toContain("好");
    expect(level5).toHaveLength(1595);
  });

  it("ignores the scheme argument that older clients may still send", async () => {
    // The tool once took scheme: "new" | "old". Only HSK 3.0 is left.
    expect(await studySet({ level: 2, scheme: "old" })).toEqual(await studySet({ level: 2 }));
  });

  it("pages through a whole level, each word exactly once", async () => {
    const all = await collectAllPages("hsk_build_study_set", { level: 1 });

    expect(all).toHaveLength(300);
    expect(new Set(all).size).toBe(300);
  });

  it("pages through the longest level without stopping early", async () => {
    // HSK 3.0 level 7 is 5,585 words: 280 pages.
    const all = await collectAllPages("hsk_build_study_set", { level: 7 });

    expect(all).toHaveLength(5585);
    expect(new Set(all).size).toBe(5585);
  });

  it.each([
    ["a level above 7", { level: 8 }],
    ["a level below 1", { level: 0 }],
    ["a fractional level", { level: 1.5 }],
    ["a missing level", {}],
    ["an unknown order", { level: 1, order: "random" }],
  ])("rejects %s", async (_case, args) => {
    expect(await callToolError(client, "hsk_build_study_set", args)).toContain(
      "Input validation error",
    );
  });
});

describe("cursors", () => {
  const firstCursor = async (tool: string, args: Args) =>
    (await callTool(client, tool, args)).next_cursor ?? "";

  it("rejects a cursor that is not a cursor", async () => {
    const error = await callToolError(client, "hsk_build_study_set", {
      level: 1,
      cursor: "garbage",
    });

    expect(error).toBe("malformed cursor");
  });

  it("rejects a cursor that is not valid base64", async () => {
    const error = await callToolError(client, "hsk_build_study_set", {
      level: 1,
      cursor: "not base64!.sig",
    });

    expect(error).toBe("malformed cursor");
  });

  it("rejects a cursor whose signature was altered", async () => {
    const cursor = await firstCursor("hsk_build_study_set", { level: 1 });
    const tampered = `${cursor.slice(0, -4)}AAAA`;

    const error = await callToolError(client, "hsk_build_study_set", {
      level: 1,
      cursor: tampered,
    });
    expect(error).toBe("invalid cursor signature");
  });

  it("rejects a cursor from the same tool with different arguments", async () => {
    const cursor = await firstCursor("hsk_build_study_set", { level: 1 });

    const error = await callToolError(client, "hsk_build_study_set", { level: 2, cursor });
    expect(error).toBe("cursor does not match current query");
  });

  it("rejects a cursor from a different tool", async () => {
    const cursor = await firstCursor("hsk_words_by_radical", { radical: "口" });

    const error = await callToolError(client, "hsk_build_study_set", { level: 1, cursor });
    expect(error).toBe("cursor does not match current query");
  });
});

describe("hsk_suggest_next", () => {
  const suggest = (args: Args) => callTool<ListBody<WordShape>>(client, "hsk_suggest_next", args);

  it("matches the study set when no words are known", async () => {
    const suggested = await suggest({ level: 1 });
    const studySet = await callTool<ListBody<WordShape>>(client, "hsk_build_study_set", {
      level: 1,
    });

    expect(suggested.results).toEqual(studySet.results);
  });

  it("leaves out the words the learner already knows", async () => {
    const known = ["的", "了", "我"];
    const { results } = await suggest({ level: 1, known });

    expect(results).toHaveLength(20);
    for (const word of known) expect(words({ results } as ListBody<WordShape>)).not.toContain(word);
  });

  it("never returns a known word on any page", async () => {
    const known = ["的", "了", "我"];
    const all = await collectAllPages("hsk_suggest_next", { level: 1, known });

    expect(all).toHaveLength(300 - known.length);
    expect(all.filter((w) => known.includes(w))).toEqual([]);
  });

  it("ignores known words that are not at the level", async () => {
    expect((await suggest({ level: 1, known: ["zzz"] })).results).toEqual(
      (await suggest({ level: 1 })).results,
    );
  });

  it("accepts more known words than D1 allows bound parameters", async () => {
    const level = await collectAllPages("hsk_build_study_set", { level: 1 });
    const known = level.slice(0, 300);

    const { results } = await suggest({ level: 1, known });

    expect(words({ results } as ListBody<WordShape>)).toEqual(level.slice(300, 320));
  });

  it("pages through the rest of a level when many words are known", async () => {
    const level = await collectAllPages("hsk_build_study_set", { level: 1 });
    const known = level.slice(0, 300);

    expect(await collectAllPages("hsk_suggest_next", { level: 1, known })).toEqual(
      level.slice(300),
    );
  });

  it("keeps the cursor short however many words are known", async () => {
    const few = await suggest({ level: 1, known: ["爱"] });
    const many = await suggest({
      level: 1,
      known: Array.from({ length: 1000 }, (_, i) => `词${i}`),
    });

    expect(many.next_cursor).toHaveLength(few.next_cursor?.length ?? 0);
  });

  it("rejects more known words than the dataset holds", async () => {
    const known = Array.from({ length: HEADWORD_COUNT + 1 }, (_, i) => `词${i}`);

    expect(await callToolError(client, "hsk_suggest_next", { level: 1, known })).toContain(
      "Input validation error",
    );
  });

  it("accepts a cursor when a known word is repeated", async () => {
    const { next_cursor } = await suggest({ level: 1, known: ["爱", "八"] });

    const second = await suggest({ level: 1, known: ["爱", "八", "爱"], cursor: next_cursor });
    expect(second.results).toHaveLength(20);
  });

  it("accepts a cursor when the same known words come in a different order", async () => {
    const { next_cursor } = await suggest({ level: 1, known: ["爱", "八", "爸爸"] });

    const second = await suggest({ level: 1, known: ["爸爸", "爱", "八"], cursor: next_cursor });
    expect(second.results).toHaveLength(20);
  });

  it("rejects a cursor when the known words changed", async () => {
    const { next_cursor } = await suggest({ level: 1, known: ["爱"] });

    const error = await callToolError(client, "hsk_suggest_next", {
      level: 1,
      known: ["爱", "八"],
      cursor: next_cursor,
    });
    expect(error).toBe("cursor does not match current query");
  });
});
