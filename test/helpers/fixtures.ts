// Row factories. Each returns a complete, valid row; pass only the fields a
// test cares about.

import type { FormRow, HeadwordRow } from "../../src/db.js";
import type { DatasetRow } from "../../src/schemas/datasetRow.js";

/** A dataset row as the loader returns it: 好 hǎo, the first of its two syllabus entries. */
export function makeDatasetRow(overrides: Partial<DatasetRow> = {}): DatasetRow {
  return {
    index: 71,
    index_level: 71,
    level: "1(2)(4)",
    simplified: "好",
    traditional: "好",
    pinyin: "hǎo",
    pos_en: "adjective/(adverb)/(verb)",
    pos_zh: "形、（副）、（动）",
    meaning: "good; well",
    radical: "女",
    frequency_zipf: 6.24,
    pinyin_numeric: "hao3",
    wade_giles: "hao³",
    bopomofo: "ㄏㄠˇ",
    gwoyeu_romatzyh: "hao",
    classifiers_noun: "",
    classifiers_verb: "",
    ...overrides,
  };
}

export function makeHeadword(overrides: Partial<HeadwordRow> = {}): HeadwordRow {
  return {
    id: 1,
    simplified: "好",
    radical: "女",
    frequency_zipf: 6.24,
    frequency_rank: 1,
    levels: "[1,5]",
    level: 1,
    ...overrides,
  };
}

export function makeForm(overrides: Partial<FormRow> = {}): FormRow {
  return {
    id: 71,
    headword_id: 1,
    index_level: 71,
    level: 1,
    level_label: "1(2)(4)",
    pos_en: "adjective/(adverb)/(verb)",
    pos_zh: "形、（副）、（动）",
    traditional: "好",
    pinyin: "hǎo",
    pinyin_plain: "hao",
    pinyin_concat: "hao",
    numeric: "hao3",
    wadegiles: "hao³",
    bopomofo: "ㄏㄠˇ",
    romatzyh: "hao",
    meanings_json: '["good","well"]',
    classifiers_noun_json: "[]",
    classifiers_verb_json: "[]",
    gloss_en: "good; well",
    hanzi_concat: "好好",
    ...overrides,
  };
}
