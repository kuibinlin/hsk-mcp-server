// Builds database/seed.sql from complete.json.
//
// Run with `pnpm build-seed`. The output is git-ignored; load it into D1
// after database/schema.sql (see the README).
//
// The script first runs the same checks as `pnpm verify-dataset`, and stops
// without writing anything if complete.json is not the expected dataset.
//
// Each dataset entry becomes one `headwords` row. Each of its pronunciations
// becomes one `forms` row, plus one row in each of the three search tables.

import { stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { stripTones, toConcat } from "../src/pinyin.js";
import type { RawForm, RawHskDataset, RawHskEntry } from "../src/schemas/rawHsk.js";
import {
  FREQUENCY_SENTINEL_THRESHOLD,
  formKey,
  loadDataset,
  passed,
  REPO_ROOT,
  runChecks,
} from "./lib/dataset.js";

const OUTPUT_PATH = resolve(REPO_ROOT, "database/seed.sql");

// ── SQL helpers ──────────────────────────────────────────────────────

type SqlValue = string | number | null;

function sqlLiteral(value: SqlValue): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${value.replace(/'/g, "''")}'`;
}

/**
 * Build one INSERT statement. Column names and values come from the same
 * object, so they cannot get out of step with each other.
 */
function insertStatement(table: string, row: Record<string, SqlValue>): string {
  const columns = Object.keys(row).join(", ");
  const values = Object.values(row).map(sqlLiteral).join(", ");
  return `INSERT INTO ${table} (${columns}) VALUES (${values});`;
}

// ── Derived values ───────────────────────────────────────────────────

/**
 * Turn level tags such as ["new-4", "old-3"] into one level per scheme.
 * A few words carry two tags for the same scheme; they get the lowest level.
 */
function deriveLevels(levels: readonly string[]): {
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
function buildFrequencyRanks(dataset: RawHskDataset): (number | null)[] {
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
    pinyin_plain: stripTones(pinyin),
    pinyin_concat: toConcat(pinyin),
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
type SeedStatements = {
  headwords: string[];
  forms: string[];
  glossFts: string[];
  pinyinFts: string[];
  hanziFts: string[];
};

function buildStatements(dataset: RawHskDataset, ranks: (number | null)[]): SeedStatements {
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
function renderSeedFile(statements: SeedStatements): string {
  const lines: string[] = [
    "-- HSK MCP Server seed data",
    "-- Generated by scripts/build-seed.ts from complete.json.",
    "-- Re-run after `wrangler d1 execute DB --local --file=database/schema.sql` to repopulate.",
    "-- Dataset: complete.json from drkameleon/complete-hsk-vocabulary",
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

// ── Entry point ──────────────────────────────────────────────────────

/** Stop with an error if complete.json is not the dataset this project expects. */
function assertExpectedDataset(raw: Buffer, dataset: RawHskDataset): void {
  const failures = runChecks(raw, dataset).filter((check) => !passed(check));
  if (failures.length === 0) return;

  console.error("complete.json is not the expected dataset. No seed file was written.");
  for (const { label, actual, expected } of failures) {
    console.error(`  - ${label}: got ${actual}, expected ${expected}`);
  }
  console.error("Run `pnpm verify-dataset` for the full report.");
  process.exit(1);
}

async function main(): Promise<void> {
  const { raw, dataset } = await loadDataset();
  assertExpectedDataset(raw, dataset);

  const ranks = buildFrequencyRanks(dataset);
  const statements = buildStatements(dataset, ranks);
  await writeFile(OUTPUT_PATH, renderSeedFile(statements), "utf8");

  const { size } = await stat(OUTPUT_PATH);
  console.log(`Wrote ${OUTPUT_PATH}`);
  console.log(`  headwords:  ${statements.headwords.length.toLocaleString()}`);
  console.log(`  forms:      ${statements.forms.length.toLocaleString()}`);
  console.log(`  fts rows:   ${statements.glossFts.length.toLocaleString()} per index × 3`);
  console.log(`  bytes:      ${size.toLocaleString()}`);
}

await main();
