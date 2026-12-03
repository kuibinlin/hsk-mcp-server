// Typed D1 query helpers for the HSK vocabulary database.
// Thin wrappers around prepared statements — no business logic.

// ── Row types (mirror database/schema.sql) ────────────────────────────────

export interface HeadwordRow {
  id: number;
  simplified: string;
  radical: string;
  frequency: number;
  frequency_rank: number | null;
  frequency_rarity: string;
  pos_tags: string;
  level_tags: string;
  new_level: number | null;
  old_level: number | null;
}

export interface FormRow {
  id: number;
  headword_id: number;
  form_index: number;
  form_key: string;
  traditional: string;
  pinyin: string;
  pinyin_plain: string;
  pinyin_concat: string;
  numeric: string;
  wadegiles: string;
  bopomofo: string;
  romatzyh: string;
  meanings_json: string;
  classifiers_json: string;
  gloss_en: string;
  hanzi_concat: string;
}

// ── Single-row lookups ───────────────────────────────────────────────

export function headwordById(db: D1Database, id: number): Promise<HeadwordRow | null> {
  return db.prepare("SELECT * FROM headwords WHERE id = ?").bind(id).first<HeadwordRow>();
}

export function headwordBySimplified(
  db: D1Database,
  simplified: string,
): Promise<HeadwordRow | null> {
  return db
    .prepare("SELECT * FROM headwords WHERE simplified = ?")
    .bind(simplified)
    .first<HeadwordRow>();
}

// ── Batch lookups ────────────────────────────────────────────────────

// D1 allows max 100 bound parameters per query.
const BATCH_SIZE = 80;

/** Split an array into chunks of at most `size` elements. */
function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export async function headwordsByIds(db: D1Database, ids: number[]): Promise<HeadwordRow[]> {
  if (ids.length === 0) return [];
  const batches = chunk(ids, BATCH_SIZE);
  const all = await Promise.all(
    batches.map(async (batch) => {
      const ph = batch.map(() => "?").join(",");
      const { results } = await db
        .prepare(`SELECT * FROM headwords WHERE id IN (${ph})`)
        .bind(...batch)
        .all<HeadwordRow>();
      return results;
    }),
  );
  return all.flat();
}

export async function formsByHeadwordId(db: D1Database, headwordId: number): Promise<FormRow[]> {
  const { results } = await db
    .prepare("SELECT * FROM forms WHERE headword_id = ? ORDER BY form_index")
    .bind(headwordId)
    .all<FormRow>();
  return results;
}

export async function formsByHeadwordIds(db: D1Database, ids: number[]): Promise<FormRow[]> {
  if (ids.length === 0) return [];
  const batches = chunk(ids, BATCH_SIZE);
  const all = await Promise.all(
    batches.map(async (batch) => {
      const ph = batch.map(() => "?").join(",");
      const { results } = await db
        .prepare(
          `SELECT * FROM forms WHERE headword_id IN (${ph}) ORDER BY headword_id, form_index`,
        )
        .bind(...batch)
        .all<FormRow>();
      return results;
    }),
  );
  return all.flat();
}

// ── Lookup via forms table ───────────────────────────────────────────

export async function headwordIdsByTraditional(
  db: D1Database,
  traditional: string,
): Promise<number[]> {
  const { results } = await db
    .prepare("SELECT DISTINCT headword_id FROM forms WHERE traditional = ?")
    .bind(traditional)
    .all<{ headword_id: number }>();
  return results.map((r) => r.headword_id);
}

export async function headwordIdsByPinyinConcat(
  db: D1Database,
  pinyinConcat: string,
): Promise<number[]> {
  const { results } = await db
    .prepare("SELECT DISTINCT headword_id FROM forms WHERE pinyin_concat = ?")
    .bind(pinyinConcat)
    .all<{ headword_id: number }>();
  return results.map((r) => r.headword_id);
}

// ── Filtered headword queries ────────────────────────────────────────

const FREQ_ORDER = "frequency_rank IS NULL, frequency_rank";

export async function headwordsByRadical(
  db: D1Database,
  radical: string,
  limit: number,
  offset: number,
): Promise<HeadwordRow[]> {
  const { results } = await db
    .prepare(`SELECT * FROM headwords WHERE radical = ? ORDER BY ${FREQ_ORDER} LIMIT ? OFFSET ?`)
    .bind(radical, limit, offset)
    .all<HeadwordRow>();
  return results;
}

export async function headwordsByLevel(
  db: D1Database,
  scheme: "new" | "old",
  level: number,
): Promise<HeadwordRow[]> {
  // Column name from literal union — safe to interpolate
  const col = scheme === "new" ? "new_level" : "old_level";
  const { results } = await db
    .prepare(`SELECT * FROM headwords WHERE ${col} = ? ORDER BY ${FREQ_ORDER}`)
    .bind(level)
    .all<HeadwordRow>();
  return results;
}

/** Fetch all forms for a given HSK level via JOIN (avoids large IN clauses). */
export async function formsByLevel(
  db: D1Database,
  scheme: "new" | "old",
  level: number,
): Promise<FormRow[]> {
  const col = scheme === "new" ? "new_level" : "old_level";
  const { results } = await db
    .prepare(
      `SELECT f.* FROM forms f
       JOIN headwords h ON h.id = f.headword_id
       WHERE h.${col} = ?
       ORDER BY h.frequency_rank IS NULL, h.frequency_rank, f.form_index`,
    )
    .bind(level)
    .all<FormRow>();
  return results;
}

// ── Level queries with pagination ────────────────────────────────────

export async function headwordsByLevelPaged(
  db: D1Database,
  scheme: "new" | "old",
  level: number,
  limit: number,
  offset: number,
): Promise<HeadwordRow[]> {
  const col = scheme === "new" ? "new_level" : "old_level";
  const { results } = await db
    .prepare(`SELECT * FROM headwords WHERE ${col} = ? ORDER BY ${FREQ_ORDER} LIMIT ? OFFSET ?`)
    .bind(level, limit, offset)
    .all<HeadwordRow>();
  return results;
}

export async function suggestWords(
  db: D1Database,
  scheme: "new" | "old",
  level: number,
  excludeSimplified: string[],
  limit: number,
  offset: number,
): Promise<HeadwordRow[]> {
  const col = scheme === "new" ? "new_level" : "old_level";
  if (excludeSimplified.length === 0) {
    const { results } = await db
      .prepare(`SELECT * FROM headwords WHERE ${col} = ? ORDER BY ${FREQ_ORDER} LIMIT ? OFFSET ?`)
      .bind(level, limit, offset)
      .all<HeadwordRow>();
    return results;
  }
  const ph = excludeSimplified.map(() => "?").join(",");
  const { results } = await db
    .prepare(
      `SELECT * FROM headwords WHERE ${col} = ? AND simplified NOT IN (${ph})
       ORDER BY ${FREQ_ORDER} LIMIT ? OFFSET ?`,
    )
    .bind(level, ...excludeSimplified, limit, offset)
    .all<HeadwordRow>();
  return results;
}

// ── Pinyin lookups (short-string safe) ──────────────────────────────

/** Exact match on pinyin_plain (space-separated syllables). */
export async function formsByPinyinPlain(
  db: D1Database,
  pinyinPlain: string,
  limit: number,
  offset: number,
): Promise<FormRow[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM forms WHERE pinyin_plain = ?
       OR pinyin_plain LIKE ? || ' %'
       OR pinyin_plain LIKE '% ' || ?
       OR pinyin_plain LIKE '% ' || ? || ' %'
       ORDER BY headword_id LIMIT ? OFFSET ?`,
    )
    .bind(pinyinPlain, pinyinPlain, pinyinPlain, pinyinPlain, limit, offset)
    .all<FormRow>();
  return results;
}

// ── Multiple headword lookup by simplified ──────────────────────────

export async function headwordsBySimplifiedList(
  db: D1Database,
  words: string[],
): Promise<HeadwordRow[]> {
  if (words.length === 0) return [];
  const ph = words.map(() => "?").join(",");
  const { results } = await db
    .prepare(`SELECT * FROM headwords WHERE simplified IN (${ph})`)
    .bind(...words)
    .all<HeadwordRow>();
  return results;
}

// ── Aggregate counts ────────────────────────────────────────────────

export async function countHeadwords(db: D1Database): Promise<number> {
  const row = await db.prepare("SELECT count(*) AS cnt FROM headwords").first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

export async function countForms(db: D1Database): Promise<number> {
  const row = await db.prepare("SELECT count(*) AS cnt FROM forms").first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

// ── Polyphones ───────────────────────────────────────────────────────

export async function polyphoneHeadwords(
  db: D1Database,
  limit: number,
  offset: number,
): Promise<HeadwordRow[]> {
  const { results } = await db
    .prepare(
      `SELECT h.* FROM headwords h
       WHERE h.id IN (
         SELECT headword_id FROM forms
         GROUP BY headword_id
         HAVING COUNT(DISTINCT pinyin) > 1
       )
       ORDER BY ${FREQ_ORDER.replace(/frequency_rank/g, "h.frequency_rank")}
       LIMIT ? OFFSET ?`,
    )
    .bind(limit, offset)
    .all<HeadwordRow>();
  return results;
}

// ── FTS searches ─────────────────────────────────────────────────────
// Return matched form rows; caller fetches headwords via headwordsByIds.

export async function searchGloss(
  db: D1Database,
  query: string,
  limit: number,
  offset: number,
): Promise<FormRow[]> {
  const { results } = await db
    .prepare(
      `SELECT f.* FROM gloss_fts g
       JOIN forms f ON f.id = g.rowid
       WHERE g.gloss_en MATCH ?
       ORDER BY g.rank
       LIMIT ? OFFSET ?`,
    )
    .bind(query, limit, offset)
    .all<FormRow>();
  return results;
}

export async function searchPinyin(
  db: D1Database,
  query: string,
  limit: number,
  offset: number,
): Promise<FormRow[]> {
  const { results } = await db
    .prepare(
      `SELECT f.* FROM pinyin_fts p
       JOIN forms f ON f.id = p.rowid
       WHERE p.pinyin_concat MATCH ?
       ORDER BY p.rank
       LIMIT ? OFFSET ?`,
    )
    .bind(query, limit, offset)
    .all<FormRow>();
  return results;
}

export async function searchHanzi(
  db: D1Database,
  query: string,
  limit: number,
  offset: number,
): Promise<FormRow[]> {
  const { results } = await db
    .prepare(
      `SELECT f.* FROM hanzi_fts hz
       JOIN forms f ON f.id = hz.rowid
       WHERE hz.hanzi_concat MATCH ?
       ORDER BY hz.rank
       LIMIT ? OFFSET ?`,
    )
    .bind(query, limit, offset)
    .all<FormRow>();
  return results;
}
