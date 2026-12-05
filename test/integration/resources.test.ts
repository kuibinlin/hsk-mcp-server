import type { Client } from "@modelcontextprotocol/client";
import { beforeAll, describe, expect, it } from "vitest";
import { FORM_COUNT, HEADWORD_COUNT } from "../../src/datasetInfo.js";
import { STROKE_ORDER_VIEW_URI } from "../../src/resources/strokeOrderView.js";
import type { WordBrief } from "../../src/shape.js";
import { openTestDatabase } from "../helpers/d1.js";
import { connectTestClient, TEST_DATASET_VERSION } from "../helpers/mcpClient.js";

/**
 * Number of words at each HSK 3.0 level in the dataset. A word the syllabus
 * lists at two levels counts at both, and one it lists twice at the same
 * level (two readings) counts once.
 */
const LEVEL_SIZES = [
  [1, 300],
  [2, 198],
  [3, 499],
  [4, 997],
  [5, 1595],
  [6, 1794],
  [7, 5585],
] as const;

let client: Client;

beforeAll(async () => {
  client = await connectTestClient(openTestDatabase());
});

async function readJson<Body>(uri: string): Promise<Body> {
  const { contents } = await client.readResource({ uri });
  const first = contents[0] as { uri: string; mimeType?: string; text: string };
  expect(first.uri).toBe(uri);
  expect(first.mimeType).toBe("application/json");
  return JSON.parse(first.text) as Body;
}

describe("resource list", () => {
  it("lists the meta resource, one resource per HSK 3.0 level, and the stroke-order view", async () => {
    const { resources } = await client.listResources();

    expect(resources.map((r) => r.uri).sort()).toEqual(
      [
        "hsk://meta",
        ...LEVEL_SIZES.map(([level]) => `hsk://level/${level}`),
        STROKE_ORDER_VIEW_URI,
      ].sort(),
    );
  });

  it("describes every resource", async () => {
    const { resources } = await client.listResources();

    for (const resource of resources) expect(resource.description, resource.uri).toBeTruthy();
  });
});

describe("hsk://meta", () => {
  it("reports the dataset version and live counts", async () => {
    expect(await readJson("hsk://meta")).toEqual({
      dataset_version: TEST_DATASET_VERSION,
      tool_count: (await client.listTools()).tools.length,
      headword_count: HEADWORD_COUNT,
      form_count: FORM_COUNT,
    });
  });
});

describe("hsk://level/{n}", () => {
  type LevelList = { level: number; words: WordBrief[] };

  it.each(LEVEL_SIZES)("level %i lists its %i words", async (level, size) => {
    const list = await readJson<LevelList>(`hsk://level/${level}`);

    expect(list.level).toBe(level);
    expect(list.words).toHaveLength(size);
    // A word's level is its lowest one, so it is never above the list's level.
    expect(list.words.every((w) => w.level <= level)).toBe(true);
  });

  it("starts with the most frequent word", async () => {
    const list = await readJson<LevelList>("hsk://level/1");

    expect(list.words[0]?.simplified).toBe("的");
  });

  it("gives each word in brief form: characters, pinyin, meanings, level", async () => {
    const list = await readJson<LevelList>("hsk://level/1");
    const word = list.words.find((w) => w.simplified === "好");

    expect(word).toEqual({
      simplified: "好",
      pinyin: "hǎo",
      meanings: expect.arrayContaining(["good"]),
      level: 1,
    });
  });

  it("shows a word with its entry at that level", async () => {
    // 好 is hǎo (good) at level 1 and hào (to like) at level 5.
    const list = await readJson<LevelList>("hsk://level/5");
    const word = list.words.find((w) => w.simplified === "好");

    expect(word).toMatchObject({
      pinyin: "hào",
      meanings: expect.arrayContaining(["to be fond of"]),
    });
  });

  it("covers every word of the dataset", async () => {
    const lists = await Promise.all(
      LEVEL_SIZES.map(([level]) => readJson<LevelList>(`hsk://level/${level}`)),
    );
    const words = lists.flatMap((l) => l.words.map((w) => w.simplified));

    expect(new Set(words).size).toBe(HEADWORD_COUNT);
  });

  it("lists a word at every level the syllabus has it at", async () => {
    // 好 is hǎo (good) at level 1 and hào (to like) at level 5.
    const [level1, level5] = await Promise.all([
      readJson<LevelList>("hsk://level/1"),
      readJson<LevelList>("hsk://level/5"),
    ]);

    expect(level1.words.map((w) => w.simplified)).toContain("好");
    expect(level5.words.map((w) => w.simplified)).toContain("好");
  });
});

describe("unknown resources", () => {
  it.each(["hsk://level/8", "hsk://level/0", "hsk://nope"])("rejects %s", async (uri) => {
    await expect(client.readResource({ uri })).rejects.toThrow();
  });
});
