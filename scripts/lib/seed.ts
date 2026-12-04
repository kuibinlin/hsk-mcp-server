// Turns the dataset into the INSERT statements of database/seed.sql.
//
// Pure functions only: nothing here reads or writes files. build-seed.ts
// writes the result to disk, and the integration tests load the same
// statements into an in-memory database.
//
// Each dataset entry becomes one `headwords` row. Each of its pronunciations
// becomes one `forms` row, plus one row in each of the three search tables.

import { normalize, toPlain } from "../../src/pinyin.js";
import type { RawForm, RawHskDataset, RawHskEntry } from "../../src/schemas/rawHsk.js";
import { FREQUENCY_SENTINEL_THRESHOLD, formKey } from "./dataset.js";

// ── SQL helpers ──────────────────────────────────────────────────────

export type SqlValue = string | number | null;

function sqlLiteral(value: SqlValue): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${value.replace(/'/g, "''")}'`;
}

/**
 * Build one INSERT statement. Column names and values come from the same
 * object, so they cannot get out of step with each other.
 */
export function insertStatement(table: string, row: Record<string, SqlValue>): string {
  const columns = Object.keys(row).join(", ");
  const values = Object.values(row).map(sqlLiteral).join(", ");
  return `INSERT INTO ${table} (${columns}) VALUES (${values});`;
}

// ── Derived values ───────────────────────────────────────────────────

/**
 * Turn level tags such as ["new-4", "old-3"] into one level per scheme.
 * A few words carry two tags for the same scheme; they get the lowest level.
 */
export function deriveLevels(levels: readonly string[]): {
  newLevel: number | null;
  oldLevel: number | null;
} {
  let newLevel: number | null = null;
  let oldLevel: number | null = null;
  for (const lv of levels) {
    if (lv.startsWith("new-")) {
      const n = Number(lv.slice(4));
      if (newLevel === null || n < newLevel) newLevel = n;
    } else if (lv.startsWith("old-")) {
      const n = Number(lv.slice(4));
      if (oldLevel === null || n < oldLevel) oldLevel = n;
    }
  }
  return { newLevel, oldLevel };
}

/**
 * Rank every word by frequency: 1 is the most common (lowest frequency value).
 * Words that share a frequency keep their dataset order, so every rank is
 * unique. Off-chart words get null.
 * Returns one entry per dataset entry, in dataset order.
 */
export function buildFrequencyRanks(dataset: RawHskDataset): (number | null)[] {
  const eligible = dataset
    .map((entry, index) => ({ index, frequency: entry.frequency }))
    .filter((row) => row.frequency < FREQUENCY_SENTINEL_THRESHOLD);
  eligible.sort((a, b) => a.frequency - b.frequency);

  const ranks: (number | null)[] = new Array(dataset.length).fill(null);
  for (const [position, row] of eligible.entries()) {
    ranks[row.index] = position + 1;
  }
  return ranks;
}

// ── Rows ─────────────────────────────────────────────────────────────
// The keys of each object are the column names in database/schema.sql.

function headwordRow(id: number, entry: RawHskEntry, rank: number | null) {
  const { newLevel, oldLevel } = deriveLevels(entry.level);
  const isOffChart = entry.frequency >= FREQUENCY_SENTINEL_THRESHOLD;
  return {
    id,
    simplified: entry.simplified,
    radical: entry.radical,
    frequency: entry.frequency,
    frequency_rank: rank,
    frequency_rarity: isOffChart ? "off_chart" : "common",
    pos_tags: JSON.stringify(entry.pos),
    level_tags: JSON.stringify(entry.level),
    new_level: newLevel,
    old_level: oldLevel,
  };
}

function formRow(
  id: number,
  headwordId: number,
  formIndex: number,
  simplified: string,
  form: RawForm,
) {
  const { pinyin, numeric, wadegiles, bopomofo, romatzyh } = form.transcriptions;
  return {
    id,
    headword_id: headwordId,
    form_index: formIndex,
    form_key: formKey(simplified, form.traditional, pinyin),
    traditional: form.traditional,
    pinyin,
    pinyin_plain: toPlain(pinyin),
    // The same function the tools apply to a pinyin query, so the two always match.
    pinyin_concat: normalize(pinyin),
    numeric,
    wadegiles,
    bopomofo,
    romatzyh,
    meanings_json: JSON.stringify(form.meanings),
    classifiers_json: JSON.stringify(form.classifiers),
    gloss_en: form.meanings.join("; "),
    hanzi_concat: simplified + form.traditional,
  };
}

// ── Statements ───────────────────────────────────────────────────────

/** The INSERT statements for each table, in the order they must run. */
export type SeedStatements = {
  headwords: string[];
  forms: string[];
  glossFts: string[];
  pinyinFts: string[];
  hanziFts: string[];
};

export function buildStatements(dataset: RawHskDataset, ranks: (number | null)[]): SeedStatements {
  const statements: SeedStatements = {
    headwords: [],
    forms: [],
    glossFts: [],
    pinyinFts: [],
    hanziFts: [],
  };

  let formId = 0;

  for (const [i, entry] of dataset.entries()) {
    const headwordId = i + 1;
    const headword = headwordRow(headwordId, entry, ranks[i] ?? null);
    statements.headwords.push(insertStatement("headwords", headword));

    for (const [formIndex, rawForm] of entry.forms.entries()) {
      formId++;
      const form = formRow(formId, headwordId, formIndex, entry.simplified, rawForm);
      statements.forms.push(insertStatement("forms", form));

      // Each search table copies one text column and reuses the form id as
      // its rowid, so a search hit joins straight back to `forms`.
      statements.glossFts.push(
        insertStatement("gloss_fts", { rowid: formId, gloss_en: form.gloss_en }),
      );
      statements.pinyinFts.push(
        insertStatement("pinyin_fts", { rowid: formId, pinyin_concat: form.pinyin_concat }),
      );
      statements.hanziFts.push(
        insertStatement("hanzi_fts", { rowid: formId, hanzi_concat: form.hanzi_concat }),
      );
    }
  }

  return statements;
}

/** Join the statements into the text of seed.sql: headwords first, then forms. */
export function renderSeedFile(statements: SeedStatements): string {
  const lines: string[] = [
    "-- HSK MCP Server seed data",
    "-- Generated by scripts/build-seed.ts from complete.json.",
    "-- Re-run after `wrangler d1 execute DB --local --file=database/schema.sql` to repopulate.",
    "-- Dataset: complete.json, based on drkameleon/complete-hsk-vocabulary and revised to the 2025 HSK syllabus",
    "",
    "-- headwords",
    ...statements.headwords,
    "",
    "-- forms",
    ...statements.forms,
    "",
    "-- gloss_fts",
    ...statements.glossFts,
    "",
    "-- pinyin_fts",
    ...statements.pinyinFts,
    "",
    "-- hanzi_fts",
    ...statements.hanziFts,
    "",
  ];
  return lines.join("\n");
}
