// Row → MCP response shaping.
// Transforms raw D1 rows into clean nested objects for tool responses.

import type { FormRow, HeadwordRow } from "./db.js";

// ── Output types ─────────────────────────────────────────────────────

/** One syllabus entry of a word. */
export interface FormShape {
  /** The entry's number in the syllabus, 1 to 11,000. */
  index: number;
  /** The entry's number within its own level. */
  index_level: number;
  /** The entry's HSK level. 7 is the 7-9 band. */
  level: number;
  /** The level as the syllabus prints it: "1(4)" is level 1, with a further part of speech from level 4. */
  level_label: string;
  traditional: string;
  pinyin: string;
  pinyin_plain: string;
  /** Part of speech in English, e.g. "noun/(adjective)". Empty when the syllabus gives none. */
  pos_en: string;
  /** Part of speech as the syllabus prints it, e.g. "名、（形）". */
  pos_zh: string;
  transcriptions: {
    numeric: string;
    wadegiles: string;
    bopomofo: string;
    romatzyh: string;
  };
  meanings: string[];
  /** Measure words that count the noun: 一本书. */
  classifiers_noun: string[];
  /** Measure words that count the action: 去一次. */
  classifiers_verb: string[];
}

export interface WordShape {
  simplified: string;
  radical: string;
  /** Zipf scale: higher means more common. Null when there is no data. */
  frequency_zipf: number | null;
  /** 1 is the most common word. Null when there is no frequency data. */
  frequency_rank: number | null;
  /** Every HSK 3.0 level the word has an entry at, lowest first. 7 is the 7-9 band. */
  levels: number[];
  /** The lowest of `levels`. */
  level: number;
  forms: FormShape[];
}

export interface WordBrief {
  simplified: string;
  pinyin: string;
  meanings: string[];
  /** The lowest HSK 3.0 level the word is listed at. */
  level: number;
}

// ── Shaping functions ────────────────────────────────────────────────

export function shapeForm(row: FormRow): FormShape {
  return {
    index: row.id,
    index_level: row.index_level,
    level: row.level,
    level_label: row.level_label,
    traditional: row.traditional,
    pinyin: row.pinyin,
    pinyin_plain: row.pinyin_plain,
    pos_en: row.pos_en,
    pos_zh: row.pos_zh,
    transcriptions: {
      numeric: row.numeric,
      wadegiles: row.wadegiles,
      bopomofo: row.bopomofo,
      romatzyh: row.romatzyh,
    },
    meanings: JSON.parse(row.meanings_json) as string[],
    classifiers_noun: JSON.parse(row.classifiers_noun_json) as string[],
    classifiers_verb: JSON.parse(row.classifiers_verb_json) as string[],
  };
}

export function shapeWord(hw: HeadwordRow, forms: FormRow[]): WordShape {
  return {
    simplified: hw.simplified,
    radical: hw.radical,
    frequency_zipf: hw.frequency_zipf,
    frequency_rank: hw.frequency_rank,
    levels: JSON.parse(hw.levels) as number[],
    level: hw.level,
    forms: forms.map(shapeForm),
  };
}

export function shapeWordBrief(hw: HeadwordRow, forms: FormRow[]): WordBrief {
  const primary = forms[0];
  return {
    simplified: hw.simplified,
    pinyin: primary?.pinyin ?? "",
    meanings: primary ? (JSON.parse(primary.meanings_json) as string[]) : [],
    level: hw.level,
  };
}

// ── Grouping utility ─────────────────────────────────────────────────

/** Group form rows by headword_id. Rows keep their order within each group. */
export function groupFormsByHeadword(forms: FormRow[]): Map<number, FormRow[]> {
  const map = new Map<number, FormRow[]>();
  for (const f of forms) {
    let group = map.get(f.headword_id);
    if (!group) {
      group = [];
      map.set(f.headword_id, group);
    }
    group.push(f);
  }
  return map;
}
