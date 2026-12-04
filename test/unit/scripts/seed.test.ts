import { describe, expect, it } from "vitest";
import {
  buildFrequencyRanks,
  buildStatements,
  insertStatement,
  levelNumbers,
  renderSeedFile,
} from "../../../scripts/lib/seed.js";
import type { RawHskEntry } from "../../../src/schemas/rawHsk.js";

/** A valid dataset entry with one form; override what a test needs. */
function makeEntry(overrides: Partial<RawHskEntry> = {}): RawHskEntry {
  return {
    simplified: "好",
    radical: "女",
    level: ["new-1", "new-5"],
    frequency: 20,
    pos: ["a"],
    forms: [
      {
        traditional: "好",
        transcriptions: {
          pinyin: "hǎo",
          numeric: "hao3",
          wadegiles: "hao³",
          bopomofo: "ㄏㄠˇ",
          romatzyh: "hao",
        },
        meanings: ["good", "well"],
        classifiers: [],
      },
    ],
    ...overrides,
  };
}

const withFrequency = (frequency: number) => makeEntry({ frequency });

describe("insertStatement", () => {
  it("lists columns and values in the order of the object's keys", () => {
    expect(insertStatement("t", { id: 1, name: "a" })).toBe(
      "INSERT INTO t (id, name) VALUES (1, 'a');",
    );
  });

  it("writes null as NULL and numbers unquoted", () => {
    expect(insertStatement("t", { rank: null, level: 3 })).toBe(
      "INSERT INTO t (rank, level) VALUES (NULL, 3);",
    );
  });

  it("escapes single quotes in strings", () => {
    expect(insertStatement("t", { gloss: "one's own" })).toBe(
      "INSERT INTO t (gloss) VALUES ('one''s own');",
    );
  });
});

describe("levelNumbers", () => {
  it("reads the level from its tag", () => {
    expect(levelNumbers(["new-4"])).toEqual([4]);
    expect(levelNumbers(["new-7"])).toEqual([7]);
  });

  it("lists every level of a word, lowest first", () => {
    expect(levelNumbers(["new-5", "new-1"])).toEqual([1, 5]);
  });

  it("lists a level once when it is tagged twice", () => {
    expect(levelNumbers(["new-3", "new-3"])).toEqual([3]);
  });
});

describe("buildFrequencyRanks", () => {
  it("ranks the lowest frequency first", () => {
    const ranks = buildFrequencyRanks([50, 10, 30].map(withFrequency));
    expect(ranks).toEqual([3, 1, 2]);
  });

  it("gives tied words consecutive ranks in dataset order", () => {
    const ranks = buildFrequencyRanks([10, 5, 10].map(withFrequency));
    expect(ranks).toEqual([2, 1, 3]);
  });

  it("gives off-chart words no rank and skips them when counting", () => {
    const ranks = buildFrequencyRanks([1_000_000, 7, 3].map(withFrequency));
    expect(ranks).toEqual([null, 2, 1]);
  });

  it("treats the threshold itself as off the chart", () => {
    const ranks = buildFrequencyRanks([99_999, 100_000].map(withFrequency));
    expect(ranks).toEqual([1, null]);
  });
});

describe("buildStatements", () => {
  const polyphone = makeEntry({
    forms: [
      makeEntry().forms[0] as RawHskEntry["forms"][number],
      {
        traditional: "好",
        transcriptions: {
          pinyin: "hào",
          numeric: "hao4",
          wadegiles: "hao⁴",
          bopomofo: "ㄏㄠˋ",
          romatzyh: "haw",
        },
        meanings: ["to like"],
        classifiers: [],
      },
    ],
  });
  const dataset = [polyphone, makeEntry({ simplified: "阿姨", level: ["new-4"], frequency: 4355 })];
  const statements = buildStatements(dataset, buildFrequencyRanks(dataset));

  it("emits one headword per entry and one form per pronunciation", () => {
    expect(statements.headwords).toHaveLength(2);
    expect(statements.forms).toHaveLength(3);
  });

  it("emits one row in each search table per form", () => {
    expect(statements.glossFts).toHaveLength(3);
    expect(statements.pinyinFts).toHaveLength(3);
    expect(statements.hanziFts).toHaveLength(3);
  });

  it("numbers headwords from 1 in dataset order", () => {
    expect(statements.headwords[0]).toContain("VALUES (1, '好'");
    expect(statements.headwords[1]).toContain("VALUES (2, '阿姨'");
  });

  it("numbers forms across headwords and links each to its headword", () => {
    // (id, headword_id, form_index, ...)
    expect(statements.forms[0]).toContain("VALUES (1, 1, 0,");
    expect(statements.forms[1]).toContain("VALUES (2, 1, 1,");
    expect(statements.forms[2]).toContain("VALUES (3, 2, 0,");
  });

  it("reuses the form id as the rowid of its search rows", () => {
    expect(statements.glossFts[1]).toBe(
      "INSERT INTO gloss_fts (rowid, gloss_en) VALUES (2, 'to like');",
    );
    expect(statements.pinyinFts[1]).toBe(
      "INSERT INTO pinyin_fts (rowid, pinyin_concat) VALUES (2, 'hao');",
    );
  });

  it("stores derived columns: plain pinyin, joined gloss, both scripts", () => {
    expect(statements.forms[0]).toContain("'hǎo', 'hao', 'hao'");
    expect(statements.forms[0]).toContain("'good; well'");
    expect(statements.forms[0]).toContain("'好好'");
  });

  it("stores pinyin in the form the tools search for", () => {
    // ü may be written "u:" in a source list. (..., pinyin, pinyin_plain, pinyin_concat, ...)
    const entry = makeEntry({ simplified: "掠夺" });
    const form = entry.forms[0] as RawHskEntry["forms"][number];
    form.transcriptions.pinyin = "lu:è duó";
    const { forms, pinyinFts } = buildStatements([entry], [1]);

    expect(forms[0]).toContain("'lu:è duó', 'lve duo', 'lveduo'");
    expect(pinyinFts[0]).toContain("'lveduo'");
  });

  it("stores each word's lowest level in the last column", () => {
    // 好 is tagged new-1 and new-5, 阿姨 new-4: (..., level_tags, new_level)
    expect(statements.headwords[0]).toMatch(/, 1\);$/);
    expect(statements.headwords[1]).toMatch(/, 4\);$/);
  });

  it("emits one level row for every level a word is listed at", () => {
    expect(statements.headwordLevels).toEqual([
      "INSERT INTO headword_levels (level, headword_id) VALUES (1, 1);",
      "INSERT INTO headword_levels (level, headword_id) VALUES (5, 1);",
      "INSERT INTO headword_levels (level, headword_id) VALUES (4, 2);",
    ]);
  });
});

describe("renderSeedFile", () => {
  const dataset = [makeEntry()];
  const file = renderSeedFile(buildStatements(dataset, buildFrequencyRanks(dataset)));

  it("inserts headwords before the forms that reference them", () => {
    expect(file.indexOf("INSERT INTO headwords")).toBeLessThan(file.indexOf("INSERT INTO forms"));
  });

  it("inserts forms before the search rows", () => {
    expect(file.indexOf("INSERT INTO forms")).toBeLessThan(file.indexOf("INSERT INTO gloss_fts"));
  });

  it("ends with a newline", () => {
    expect(file.endsWith("\n")).toBe(true);
  });
});
