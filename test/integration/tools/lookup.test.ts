// The five single-word lookup tools, called through a real MCP client.

import type { Client } from "@modelcontextprotocol/client";
import { beforeAll, describe, expect, it } from "vitest";
import type { WordShape } from "../../../src/shape.js";
import { openTestDatabase } from "../../helpers/d1.js";
import {
  callTool,
  callToolError,
  connectTestClient,
  type ListBody,
  TEST_DATASET_VERSION,
} from "../../helpers/mcpClient.js";

const db = openTestDatabase();
let client: Client;

beforeAll(async () => {
  client = await connectTestClient(db);
});

const LOOKUP_TOOLS = [
  "hsk_lookup",
  "hsk_frequency",
  "hsk_convert_script",
  "hsk_classifier",
  "hsk_convert_characters",
];

describe("every lookup tool", () => {
  it.each(LOOKUP_TOOLS)("%s returns an empty list for an unknown word", async (tool) => {
    const body = await callTool(client, tool, { word: "zzzz" });

    expect(body.results).toEqual([]);
    expect(body).not.toHaveProperty("next_cursor");
  });

  it.each(LOOKUP_TOOLS)("%s attaches the dataset version", async (tool) => {
    const body = await callTool(client, tool, { word: "好" });

    expect(body._meta).toEqual({ dataset_version: TEST_DATASET_VERSION });
  });

  it.each(LOOKUP_TOOLS)("%s rejects a call without a word", async (tool) => {
    expect(await callToolError(client, tool, {})).toContain("word");
  });
});

describe("hsk_lookup", () => {
  const lookup = (word: string) => callTool<ListBody<WordShape>>(client, "hsk_lookup", { word });
  const simplified = (body: ListBody<WordShape>) => body.results.map((w) => w.simplified).sort();

  it("finds a word by simplified characters, with all its details", async () => {
    const { results } = await lookup("好");

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      simplified: "好",
      radical: "女",
      frequency_zipf: 6.24,
      frequency_rank: 53,
      levels: [1, 5],
      level: 1,
    });
  });

  it("returns every pronunciation of a polyphone", async () => {
    const { results } = await lookup("好");

    expect(results[0]?.forms.map((f) => f.pinyin)).toEqual(["hǎo", "hào"]);
  });

  it("gives each syllabus entry its number, level and part of speech", async () => {
    const { results } = await lookup("好");

    expect(results[0]?.forms).toMatchObject([
      {
        index: 71,
        index_level: 71,
        level: 1,
        level_label: "1(2)(4)",
        pos_en: "adjective/(adverb)/(verb)",
        pos_zh: "形、（副）、（动）",
      },
      { index: 2472, index_level: 472, level: 5, level_label: "5", pos_en: "verb", pos_zh: "动" },
    ]);
  });

  it("gives each syllabus entry its own meanings and measure words", async () => {
    // 花 is "to spend" and "flower", both at level 2.
    const { results } = await lookup("花");

    expect(results[0]?.forms).toMatchObject([
      { meanings: ["to spend (money, time)"], classifiers_noun: [], classifiers_verb: ["次"] },
      { pos_en: "noun/(adjective)", classifiers_noun: ["朵", "束", "盆"], classifiers_verb: [] },
    ]);
  });

  it("includes meanings and every transcription system for each form", async () => {
    const { results } = await lookup("阿姨");
    const form = results[0]?.forms[0];

    expect(form?.meanings).toEqual(expect.arrayContaining(["maternal aunt", "step-mother"]));
    expect(form).toMatchObject({
      traditional: "阿姨",
      pinyin: "ā yí",
      pinyin_plain: "a yi",
      transcriptions: { numeric: "a1 yi2", wadegiles: "a¹ i²", bopomofo: "ㄚ ㄧˊ" },
    });
  });

  it("finds a word by traditional characters", async () => {
    expect(simplified(await lookup("國"))).toEqual(["国"]);
  });

  it.each(["hao", "hao3", "hǎo", "HAO"])("finds words by pinyin written as %s", async (pinyin) => {
    expect(simplified(await lookup(pinyin))).toEqual(["号", "好", "耗"].sort());
  });

  // A query may write ü as "ü", "v" or "u:". The dataset writes erhua as a
  // separate "r", and a query may also run its syllables together. 嗯 is ǹg,
  // a syllable with no vowel.
  it.each([
    ["略", "lüè"],
    ["略", "lve"],
    ["略", "lu:e4"],
    ["略", "lu:è"],
    ["闺女", "guī nü"],
    ["嗯", "ǹg"],
    ["嗯", "ng4"],
    ["没法儿", "méifǎr"],
    ["离谱儿", "li2 pu3r"],
    ["电动车", "diàndòngchē"],
  ])("finds %s by pinyin written as %s", async (word, pinyin) => {
    expect(simplified(await lookup(pinyin))).toEqual([word]);
  });

  it("returns plain pinyin as letters and spaces only", async () => {
    const { results } = await lookup("略");

    expect(results[0]?.forms[0]).toMatchObject({ pinyin: "lüè", pinyin_plain: "lve" });
  });

  it("ignores punctuation around pinyin", async () => {
    expect(simplified(await lookup("hao3!"))).toEqual(["号", "好", "耗"].sort());
  });

  it.each(["?", "...", "123"])("returns an empty list for %j", async (word) => {
    expect((await lookup(word)).results).toEqual([]);
  });

  it("prefers an exact simplified match over a pinyin match", async () => {
    // 好 is also the pinyin "hao" of three words; looking up the character returns only itself.
    expect(simplified(await lookup("好"))).toEqual(["好"]);
  });
});

describe("hsk_frequency", () => {
  const frequency = (word: string) =>
    callTool<ListBody<WordShape>>(client, "hsk_frequency", { word });

  it("ranks the most common word first", async () => {
    const { results } = await frequency("的");

    expect(results[0]).toMatchObject({
      simplified: "的",
      frequency_zipf: 7.79,
      frequency_rank: 1,
    });
  });

  it("gives a rarer word a lower Zipf value and a later rank", async () => {
    const { results } = await frequency("聪明");

    expect(results[0]).toMatchObject({ frequency_zipf: 4.65, frequency_rank: 2225 });
  });

  it("gives a word without frequency data no value and no rank", async () => {
    const { results } = await frequency("不客气");

    expect(results[0]).toMatchObject({ frequency_zipf: null, frequency_rank: null });
  });
});

describe("hsk_convert_script", () => {
  type Conversion = { index: number; traditional: string; scripts: Record<string, string> };
  type Converted = { simplified: string; conversions: Conversion[] };

  it("returns all five transcription systems for each pronunciation", async () => {
    const { results } = await callTool<ListBody<Converted>>(client, "hsk_convert_script", {
      word: "好",
    });

    expect(results).toHaveLength(1);
    expect(results[0]?.simplified).toBe("好");
    expect(results[0]?.conversions.map((c) => c.scripts)).toEqual([
      { pinyin: "hǎo", numeric: "hao3", wadegiles: "hao³", bopomofo: "ㄏㄠˇ", romatzyh: "hao" },
      { pinyin: "hào", numeric: "hao4", wadegiles: "hao⁴", bopomofo: "ㄏㄠˋ", romatzyh: "haw" },
    ]);
  });

  it("identifies each entry by its syllabus index and traditional form", async () => {
    const { results } = await callTool<ListBody<Converted>>(client, "hsk_convert_script", {
      word: "好",
    });

    expect(results[0]?.conversions).toMatchObject([
      { index: 71, traditional: "好" },
      { index: 2472, traditional: "好" },
    ]);
  });
});

describe("hsk_classifier", () => {
  type Classified = { simplified: string; classifiers_noun: string[]; classifiers_verb: string[] };
  const classifier = (word: string) =>
    callTool<ListBody<Classified>>(client, "hsk_classifier", { word });

  it("returns the measure words of a noun", async () => {
    expect((await classifier("书")).results).toEqual([
      { simplified: "书", classifiers_noun: ["本", "册", "部"], classifiers_verb: [] },
    ]);
  });

  it("returns the measure words that count a verb's action", async () => {
    expect((await classifier("去")).results).toEqual([
      { simplified: "去", classifiers_noun: [], classifiers_verb: ["次", "趟", "回"] },
    ]);
  });

  it("joins the measure words of every syllabus entry of the word", async () => {
    // 花 is a verb (to spend) on one row and a noun (flower) on another.
    expect((await classifier("花")).results).toEqual([
      { simplified: "花", classifiers_noun: ["朵", "束", "盆"], classifiers_verb: ["次"] },
    ]);
  });

  it("returns empty lists for a known word that is not counted", async () => {
    expect((await classifier("今天")).results).toEqual([
      { simplified: "今天", classifiers_noun: [], classifiers_verb: [] },
    ]);
  });
});

describe("hsk_convert_characters", () => {
  type Converted = { simplified: string; traditional: string; pinyin: string; meanings: string[] };
  const convert = (word: string) =>
    callTool<ListBody<Converted>>(client, "hsk_convert_characters", { word });

  it("gives the traditional form of a simplified word", async () => {
    const { results } = await convert("国");

    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.simplified === "国" && r.traditional === "國")).toBe(true);
  });

  it("gives the simplified form of a traditional word", async () => {
    const { results } = await convert("國");

    expect(results.every((r) => r.simplified === "国" && r.traditional === "國")).toBe(true);
  });

  it("returns the same entries from either direction", async () => {
    expect((await convert("國")).results).toEqual((await convert("国")).results);
  });

  it("includes pinyin and meanings", async () => {
    const { results } = await convert("国");

    expect(results.map((r) => r.pinyin.toLowerCase())).toContain("guó");
    expect(results.every((r) => r.meanings.length > 0)).toBe(true);
  });
});
