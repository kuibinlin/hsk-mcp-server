// Turns the dataset into the INSERT statements of database/seed.sql.
//
// Pure functions only: nothing here reads or writes files. build-seed.ts
// writes the result to disk, and the integration tests load the same
// statements into an in-memory database.
//
// Each written word becomes one `headwords` row. Each dataset row (one
// syllabus entry) becomes one `forms` row, plus one row in each of the three
// search tables.

import { normalize, toPlain } from "../../src/pinyin.js";
import { type Dataset, type DatasetRow, levelNumber } from "../../src/schemas/datasetRow.js";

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
 * A written word and every syllabus entry that lists it. The radical and the
 * frequency are the same on all of a word's rows, so they are kept once.
 */
export type Word = {
  simplified: string;
  radical: string;
  frequencyZipf: number | null;
  rows: DatasetRow[];
};

/** Group the dataset rows by written word. Words and their rows keep syllabus order. */
export function groupByWord(dataset: Dataset): Word[] {
  const words = new Map<string, Word>();
  for (const row of dataset) {
    const word = words.get(row.simplified);
    if (word) {
      word.rows.push(row);
    } else {
      words.set(row.simplified, {
        simplified: row.simplified,
        radical: row.radical,
        frequencyZipf: row.frequency_zipf,
        rows: [row],
      });
    }
  }
  return [...words.values()];
}

/**
 * Rank every word by frequency: 1 is the most common (highest Zipf value).
 * Words that share a value keep their syllabus order, so every rank is
 * unique. Words without a frequency get null.
 * Returns one entry per word, in the order given.
 */
export function buildFrequencyRanks(words: Word[]): (number | null)[] {
  const ranked = words
    .map((word, position) => ({ position, zipf: word.frequencyZipf }))
    .filter((word): word is { position: number; zipf: number } => word.zipf !== null);
  ranked.sort((a, b) => b.zipf - a.zipf);

  const ranks: (number | null)[] = new Array(words.length).fill(null);
  for (const [place, word] of ranked.entries()) {
    ranks[word.position] = place + 1;
  }
  return ranks;
}

/**
 * Split a meaning cell into its meanings, which "; " separates.
 * A "; " inside brackets is part of one meaning and does not split it.
 */
export function splitMeanings(meaning: string): string[] {
  return meaning.split(/; (?![^(]*\))/);
}

/** Split a measure-word cell such as "朵/束/盆". An empty cell gives an empty list. */
function splitClassifiers(cell: string): string[] {
  return cell === "" ? [] : cell.split("/");
}

// ── Rows ─────────────────────────────────────────────────────────────
// The keys of each object are the column names in database/schema.sql.

function headwordRow(id: number, word: Word, rank: number | null) {
  const levels = [...new Set(word.rows.map((row) => levelNumber(row.level)))].sort((a, b) => a - b);
  return {
    id,
    simplified: word.simplified,
    radical: word.radical,
    frequency_zipf: word.frequencyZipf,
    frequency_rank: rank,
    levels: JSON.stringify(levels),
    level: Math.min(...levels),
  };
}

function formRow(headwordId: number, row: DatasetRow) {
  return {
    // The syllabus entry number, so forms sort in syllabus order by id.
    id: row.index,
    headword_id: headwordId,
    index_level: row.index_level,
    level: levelNumber(row.level),
    level_label: row.level,
    pos_en: row.pos_en,
    pos_zh: row.pos_zh,
    traditional: row.traditional,
    pinyin: row.pinyin,
    pinyin_plain: toPlain(row.pinyin),
    // The same function the tools apply to a pinyin query, so the two always match.
    pinyin_concat: normalize(row.pinyin),
    numeric: row.pinyin_numeric,
    wadegiles: row.wade_giles,
    bopomofo: row.bopomofo,
    romatzyh: row.gwoyeu_romatzyh,
    meanings_json: JSON.stringify(splitMeanings(row.meaning)),
    classifiers_noun_json: JSON.stringify(splitClassifiers(row.classifiers_noun)),
    classifiers_verb_json: JSON.stringify(splitClassifiers(row.classifiers_verb)),
    gloss_en: row.meaning,
    hanzi_concat: row.simplified + row.traditional,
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

export function buildStatements(dataset: Dataset): SeedStatements {
  const statements: SeedStatements = {
    headwords: [],
    forms: [],
    glossFts: [],
    pinyinFts: [],
    hanziFts: [],
  };

  const words = groupByWord(dataset);
  const ranks = buildFrequencyRanks(words);

  for (const [i, word] of words.entries()) {
    const headwordId = i + 1;
    const headword = headwordRow(headwordId, word, ranks[i] ?? null);
    statements.headwords.push(insertStatement("headwords", headword));

    for (const row of word.rows) {
      const form = formRow(headwordId, row);
      statements.forms.push(insertStatement("forms", form));

      // Each search table copies one text column and reuses the form id as
      // its rowid, so a search hit joins straight back to `forms`.
      statements.glossFts.push(
        insertStatement("gloss_fts", { rowid: form.id, gloss_en: form.gloss_en }),
      );
      statements.pinyinFts.push(
        insertStatement("pinyin_fts", { rowid: form.id, pinyin_concat: form.pinyin_concat }),
      );
      statements.hanziFts.push(
        insertStatement("hanzi_fts", { rowid: form.id, hanzi_concat: form.hanzi_concat }),
      );
    }
  }

  return statements;
}

/** Join the statements into the text of seed.sql: headwords first, then the rows that refer to them. */
export function renderSeedFile(statements: SeedStatements): string {
  const lines: string[] = [
    "-- HSK MCP Server seed data",
    "-- Generated by scripts/build-seed.ts from the CSV files in dataset/.",
    "-- Re-run after `wrangler d1 execute DB --local --file=database/schema.sql` to repopulate.",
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
