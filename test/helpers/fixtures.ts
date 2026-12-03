// Row factories. Each returns a complete, valid row; pass only the fields a
// test cares about.

import type { FormRow, HeadwordRow } from "../../src/db.js";

export function makeHeadword(overrides: Partial<HeadwordRow> = {}): HeadwordRow {
  return {
    id: 1,
    simplified: "好",
    radical: "女",
    frequency: 12,
    frequency_rank: 1,
    frequency_rarity: "common",
    pos_tags: '["a","v"]',
    level_tags: '["new-1","old-1"]',
    new_level: 1,
    old_level: 1,
    ...overrides,
  };
}

export function makeForm(overrides: Partial<FormRow> = {}): FormRow {
  return {
    id: 10,
    headword_id: 1,
    form_index: 0,
    form_key: "abc123def456",
    traditional: "好",
    pinyin: "hǎo",
    pinyin_plain: "hao",
    pinyin_concat: "hao",
    numeric: "hao3",
    wadegiles: "hao³",
    bopomofo: "ㄏㄠˇ",
    romatzyh: "hao",
    meanings_json: '["good","well"]',
    classifiers_json: "[]",
    gloss_en: "good; well",
    hanzi_concat: "好好",
    ...overrides,
  };
}
