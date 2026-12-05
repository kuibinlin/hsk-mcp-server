import { describe, expect, it } from "vitest";
import { DatasetRowSchema, levelNumber } from "../../src/schemas/datasetRow.js";

/** A row as the CSV reader gives it: every cell is text. */
function csvRow(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    index: "358",
    index_level: "58",
    level: "2(6)",
    simplified: "花",
    traditional: "花",
    pinyin: "huā",
    pos_en: "noun/(adjective)",
    pos_zh: "名、（形）",
    meaning: "flower; blossom",
    radical: "艹",
    frequency_zipf: "5.16",
    pinyin_numeric: "hua1",
    wade_giles: "hua¹",
    bopomofo: "ㄏㄨㄚ",
    gwoyeu_romatzyh: "hua",
    classifiers_noun: "朵/束/盆",
    classifiers_verb: "",
    ...overrides,
  };
}

const accepts = (row: Record<string, string>) => DatasetRowSchema.safeParse(row).success;

describe("DatasetRowSchema", () => {
  it("turns the number cells into numbers", () => {
    const row = DatasetRowSchema.parse(csvRow());

    expect(row.index).toBe(358);
    expect(row.index_level).toBe(58);
    expect(row.frequency_zipf).toBe(5.16);
  });

  it("reads an empty frequency as null", () => {
    expect(DatasetRowSchema.parse(csvRow({ frequency_zipf: "" })).frequency_zipf).toBeNull();
  });

  it("allows an empty part of speech and empty measure words", () => {
    expect(accepts(csvRow({ pos_en: "", pos_zh: "", classifiers_noun: "" }))).toBe(true);
  });

  it.each(["1", "6", "7-9", "1(4)", "1(2)(4)", "6(7-9)"])("accepts the level %s", (level) => {
    expect(accepts(csvRow({ level }))).toBe(true);
  });

  it.each([
    ["no level", { level: "" }],
    ["level 0", { level: "0" }],
    ["level 7 written without the band", { level: "7" }],
    ["full-width brackets", { level: "1（4）" }],
    ["an index of 0", { index: "0" }],
    ["an index that is not a number", { index: "a" }],
    ["a frequency with one decimal", { frequency_zipf: "5.1" }],
    ["an empty word", { simplified: "" }],
    ["an empty meaning", { meaning: "" }],
    ["a column the dataset does not have", { classifiers: "朵" }],
  ])("rejects %s", (_case, overrides) => {
    expect(accepts(csvRow(overrides))).toBe(false);
  });
});

describe("levelNumber", () => {
  it("reads a plain level", () => {
    expect(levelNumber("3")).toBe(3);
  });

  it("reads the level before the brackets", () => {
    expect(levelNumber("1(2)(4)")).toBe(1);
  });

  it("reads the 7-9 band as 7", () => {
    expect(levelNumber("7-9")).toBe(7);
  });
});
