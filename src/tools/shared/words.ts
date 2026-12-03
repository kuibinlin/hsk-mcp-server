// Builders for the two result shapes that several tools return.
// Each takes rows from one table, loads the matching rows from the other,
// and returns response-ready objects in the same order as its input.

import { type FormRow, formsByHeadwordIds, type HeadwordRow, headwordsByIds } from "../../db.js";
import {
  type FormShape,
  groupFormsByHeadword,
  shapeForm,
  shapeWord,
  type WordShape,
} from "../../shape.js";

/** A single matched pronunciation, with the word it belongs to. */
export interface FormMatch {
  simplified: string;
  new_level: number | null;
  old_level: number | null;
  form: FormShape;
}

/**
 * Full word entries for the given headwords.
 * Used by tools that list words: each entry carries all of its forms.
 */
export async function loadWords(db: D1Database, headwords: HeadwordRow[]): Promise<WordShape[]> {
  const forms = await formsByHeadwordIds(
    db,
    headwords.map((h) => h.id),
  );
  const formsByHeadword = groupFormsByHeadword(forms);
  return headwords.map((h) => shapeWord(h, formsByHeadword.get(h.id) ?? []));
}

/**
 * One result per matched form.
 * Used by tools that search the forms table (by meaning or by pinyin), where
 * only the matching pronunciation of a word is relevant.
 */
export async function loadFormMatches(db: D1Database, forms: FormRow[]): Promise<FormMatch[]> {
  const headwordIds = [...new Set(forms.map((f) => f.headword_id))];
  const headwords = await headwordsByIds(db, headwordIds);
  const headwordById = new Map(headwords.map((h) => [h.id, h]));

  return forms.map((f) => {
    const headword = headwordById.get(f.headword_id);
    return {
      simplified: headword?.simplified ?? "",
      new_level: headword?.new_level ?? null,
      old_level: headword?.old_level ?? null,
      form: shapeForm(f),
    };
  });
}
