import { describe, expect, it } from "vitest";
import { groupFormsByHeadword, shapeForm, shapeWord, shapeWordBrief } from "../../src/shape.js";
import { makeForm, makeHeadword } from "../helpers/fixtures.js";

const HW = makeHeadword();
const FORM_A = makeForm();
const FORM_B = makeForm({
  id: 2472,
  index_level: 472,
  level: 5,
  level_label: "5",
  pos_en: "verb",
  pos_zh: "动",
  pinyin: "hào",
  numeric: "hao4",
  wadegiles: "hao⁴",
  bopomofo: "ㄏㄠˋ",
  romatzyh: "haw",
  meanings_json: '["to like","to be fond of"]',
  classifiers_verb_json: '["次"]',
  gloss_en: "to like; to be fond of",
});

describe("shapeForm", () => {
  it("parses JSON columns and nests transcriptions", () => {
    const result = shapeForm(FORM_A);
    expect(result.pinyin).toBe("hǎo");
    expect(result.meanings).toEqual(["good", "well"]);
    expect(result.classifiers_noun).toEqual([]);
    expect(shapeForm(FORM_B).classifiers_verb).toEqual(["次"]);
    expect(result.transcriptions).toEqual({
      numeric: "hao3",
      wadegiles: "hao³",
      bopomofo: "ㄏㄠˇ",
      romatzyh: "hao",
    });
  });

  it("gives the syllabus position, level and part of speech of the entry", () => {
    expect(shapeForm(FORM_A)).toMatchObject({
      index: 71,
      index_level: 71,
      level: 1,
      level_label: "1(2)(4)",
      pos_en: "adjective/(adverb)/(verb)",
      pos_zh: "形、（副）、（动）",
    });
  });

  it("does not include raw DB fields", () => {
    const result = shapeForm(FORM_A);
    expect(result).not.toHaveProperty("id");
    expect(result).not.toHaveProperty("headword_id");
    expect(result).not.toHaveProperty("meanings_json");
    expect(result).not.toHaveProperty("classifiers_noun_json");
    expect(result).not.toHaveProperty("gloss_en");
    expect(result).not.toHaveProperty("hanzi_concat");
  });
});

describe("shapeWord", () => {
  it("merges headword and forms into a clean shape", () => {
    const result = shapeWord(HW, [FORM_A, FORM_B]);
    expect(result.simplified).toBe("好");
    expect(result.radical).toBe("女");
    expect(result.frequency_zipf).toBe(6.24);
    expect(result.frequency_rank).toBe(1);
    expect(result.levels).toEqual([1, 5]);
    expect(result.level).toBe(1);
    expect(result.forms).toHaveLength(2);
    expect(result.forms[0]?.pinyin).toBe("hǎo");
    expect(result.forms[1]?.pinyin).toBe("hào");
  });

  it("does not include raw DB fields", () => {
    const result = shapeWord(HW, [FORM_A]);
    expect(result).not.toHaveProperty("id");
  });

  it("handles empty forms array", () => {
    const result = shapeWord(HW, []);
    expect(result.forms).toEqual([]);
  });

  it("keeps null for a word without frequency data", () => {
    const unknown = makeHeadword({ frequency_zipf: null, frequency_rank: null });
    const result = shapeWord(unknown, [FORM_A]);
    expect(result.frequency_zipf).toBeNull();
    expect(result.frequency_rank).toBeNull();
  });
});

describe("shapeWordBrief", () => {
  it("returns primary form pinyin and meanings", () => {
    const result = shapeWordBrief(HW, [FORM_A, FORM_B]);
    expect(result.simplified).toBe("好");
    expect(result.pinyin).toBe("hǎo");
    expect(result.meanings).toEqual(["good", "well"]);
    expect(result.level).toBe(1);
  });

  it("handles empty forms gracefully", () => {
    const result = shapeWordBrief(HW, []);
    expect(result.pinyin).toBe("");
    expect(result.meanings).toEqual([]);
  });

  it("omits frequency and transcription detail", () => {
    const result = shapeWordBrief(HW, [FORM_A]);
    expect(result).not.toHaveProperty("frequency_zipf");
    expect(result).not.toHaveProperty("frequency_rank");
    expect(result).not.toHaveProperty("forms");
  });
});

describe("groupFormsByHeadword", () => {
  it("groups forms by headword_id", () => {
    const formC = makeForm({ id: 20, headword_id: 2 });
    const map = groupFormsByHeadword([FORM_A, FORM_B, formC]);
    expect(map.size).toBe(2);
    expect(map.get(1)).toHaveLength(2);
    expect(map.get(2)).toHaveLength(1);
  });

  it("preserves insertion order within groups", () => {
    const map = groupFormsByHeadword([FORM_A, FORM_B]);
    const group = map.get(1) ?? [];
    expect(group.map((form) => form.id)).toEqual([71, 2472]);
  });

  it("returns empty map for empty input", () => {
    const map = groupFormsByHeadword([]);
    expect(map.size).toBe(0);
  });
});
