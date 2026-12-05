import { describe, expect, it } from "vitest";
import {
  buildFrequencyRanks,
  buildStatements,
  groupByWord,
  insertStatement,
  renderSeedFile,
  splitMeanings,
} from "../../../scripts/lib/seed.js";
import { makeDatasetRow } from "../../helpers/fixtures.js";

// 好 has two syllabus entries, hǎo at level 1 and hào at level 5. 阿姨 is listed between them.
const HAO_3 = makeDatasetRow();
const AYI = makeDatasetRow({
  index: 501,
  index_level: 1,
  level: "3",
  simplified: "阿姨",
  traditional: "阿姨",
  pinyin: "ā yí",
  pos_en: "noun",
  pos_zh: "名",
  meaning: "maternal aunt; nursemaid",
  radical: "阝",
  frequency_zipf: 4.47,
  classifiers_noun: "个/位",
});
const HAO_4 = makeDatasetRow({
  index: 2472,
  index_level: 472,
  level: "5",
  pinyin: "hào",
  pos_en: "verb",
  pos_zh: "动",
  meaning: "to like",
  pinyin_numeric: "hao4",
});
const DATASET = [HAO_3, AYI, HAO_4];

/** One word per frequency value, each with a single row. */
const wordsWithFrequencies = (values: (number | null)[]) =>
  groupByWord(
    values.map((frequency_zipf, i) =>
      makeDatasetRow({ simplified: `word${i}`, frequency_zipf, index: i + 1 }),
    ),
  );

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

describe("groupByWord", () => {
  const words = groupByWord(DATASET);

  it("makes one word per written word, in order of first appearance", () => {
    expect(words.map((word) => word.simplified)).toEqual(["好", "阿姨"]);
  });

  it("collects every row of a word in syllabus order", () => {
    expect(words[0]?.rows.map((row) => row.pinyin)).toEqual(["hǎo", "hào"]);
    expect(words[1]?.rows).toEqual([AYI]);
  });

  it("takes the radical and frequency from the word's rows", () => {
    expect(words[1]).toMatchObject({ radical: "阝", frequencyZipf: 4.47 });
  });
});

describe("buildFrequencyRanks", () => {
  it("ranks the highest Zipf value first", () => {
    expect(buildFrequencyRanks(wordsWithFrequencies([3.5, 6.1, 4.2]))).toEqual([3, 1, 2]);
  });

  it("gives tied words consecutive ranks in dataset order", () => {
    expect(buildFrequencyRanks(wordsWithFrequencies([4.0, 5.0, 4.0]))).toEqual([2, 1, 3]);
  });

  it("gives words without a frequency no rank and skips them when counting", () => {
    expect(buildFrequencyRanks(wordsWithFrequencies([null, 3.0, 5.0]))).toEqual([null, 2, 1]);
  });
});

describe("splitMeanings", () => {
  it("splits the meanings at each semicolon", () => {
    expect(splitMeanings("good; well; proper")).toEqual(["good", "well", "proper"]);
  });

  it("returns a single meaning as it is", () => {
    expect(splitMeanings("to spend (money, time)")).toEqual(["to spend (money, time)"]);
  });

  it("does not split at a semicolon inside brackets", () => {
    expect(splitMeanings("door; (suffix) -gate (i.e. scandal; derived from Watergate)")).toEqual([
      "door",
      "(suffix) -gate (i.e. scandal; derived from Watergate)",
    ]);
  });
});

describe("buildStatements", () => {
  const statements = buildStatements(DATASET);

  it("emits one headword per word and one form per dataset row", () => {
    expect(statements.headwords).toHaveLength(2);
    expect(statements.forms).toHaveLength(3);
  });

  it("emits one row in each search table per form", () => {
    expect(statements.glossFts).toHaveLength(3);
    expect(statements.pinyinFts).toHaveLength(3);
    expect(statements.hanziFts).toHaveLength(3);
  });

  it("numbers headwords from 1 in order of first appearance", () => {
    expect(statements.headwords[0]).toContain("VALUES (1, '好'");
    expect(statements.headwords[1]).toContain("VALUES (2, '阿姨'");
  });

  it("stores the Zipf value, the rank, every level and the lowest level of a word", () => {
    // (id, simplified, radical, frequency_zipf, frequency_rank, levels, level)
    expect(statements.headwords[0]).toBe(
      "INSERT INTO headwords (id, simplified, radical, frequency_zipf, frequency_rank, levels, level) " +
        "VALUES (1, '好', '女', 6.24, 1, '[1,5]', 1);",
    );
    expect(statements.headwords[1]).toContain("4.47, 2, '[3]', 3);");
  });

  it("stores a word without a frequency with NULL for value and rank", () => {
    const { headwords } = buildStatements([makeDatasetRow({ frequency_zipf: null })]);

    expect(headwords[0]).toContain("'女', NULL, NULL,");
  });

  it("uses the syllabus index as the form id and links each form to its headword", () => {
    // Forms are grouped by word: (id, headword_id, index_level, level, level_label, ...)
    expect(statements.forms[0]).toContain("VALUES (71, 1, 71, 1, '1(2)(4)',");
    expect(statements.forms[1]).toContain("VALUES (2472, 1, 472, 5, '5',");
    expect(statements.forms[2]).toContain("VALUES (501, 2, 1, 3, '3',");
  });

  it("reads the 7-9 band as level 7 and keeps its label", () => {
    const { forms, headwords } = buildStatements([makeDatasetRow({ level: "7-9" })]);

    expect(forms[0]).toContain("VALUES (71, 1, 71, 7, '7-9',");
    expect(headwords[0]).toContain("'[7]', 7);");
  });

  it("reuses the form id as the rowid of its search rows", () => {
    expect(statements.glossFts[1]).toBe(
      "INSERT INTO gloss_fts (rowid, gloss_en) VALUES (2472, 'to like');",
    );
    expect(statements.pinyinFts[1]).toBe(
      "INSERT INTO pinyin_fts (rowid, pinyin_concat) VALUES (2472, 'hao');",
    );
  });

  it("stores derived columns: plain pinyin, meanings, joined gloss, both scripts", () => {
    expect(statements.forms[2]).toContain("'ā yí', 'a yi', 'ayi'");
    expect(statements.forms[2]).toContain(`'["maternal aunt","nursemaid"]'`);
    expect(statements.forms[2]).toContain("'maternal aunt; nursemaid'");
    expect(statements.forms[2]).toContain("'阿姨阿姨'");
  });

  it("stores noun and verb measure words as separate JSON lists", () => {
    // (..., meanings_json, classifiers_noun_json, classifiers_verb_json, ...)
    expect(statements.forms[2]).toContain(`'["个","位"]', '[]',`);

    const { forms } = buildStatements([makeDatasetRow({ classifiers_verb: "次" })]);
    expect(forms[0]).toContain(`'[]', '["次"]',`);
  });

  it("stores pinyin in the form the tools search for", () => {
    // ü is written v. (..., pinyin, pinyin_plain, pinyin_concat, ...)
    const { forms, pinyinFts } = buildStatements([
      makeDatasetRow({ simplified: "掠夺", pinyin: "lüè duó" }),
    ]);

    expect(forms[0]).toContain("'lüè duó', 'lve duo', 'lveduo'");
    expect(pinyinFts[0]).toContain("'lveduo'");
  });
});

describe("renderSeedFile", () => {
  const file = renderSeedFile(buildStatements(DATASET));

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
