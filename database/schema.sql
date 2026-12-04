-- HSK MCP Server — D1 schema
--
-- Defines the structure of the database only. The rows come from seed.sql,
-- which scripts/build-seed.ts generates from complete.json.
--
-- WARNING: applying this file drops every table, so it wipes all data.
-- Always load seed.sql straight after it:
--   pnpm build-seed
--   pnpm exec wrangler d1 execute DB --local --file=database/schema.sql
--   pnpm exec wrangler d1 execute DB --local --file=database/seed.sql
--
-- Idempotent: every apply drops and recreates.
-- Dataset: complete.json, based on drkameleon/complete-hsk-vocabulary and revised to the 2025 HSK syllabus
-- Invariants (see scripts/verify-dataset.ts): 11,085 headwords, 12,181 forms, 591 polyphones, 887 freq sentinels.
-- form_key derivation: sha256(simplified|traditional|pinyin)[:12] using the case-preserving tone-marked pinyin.
-- Verified zero collisions across 12,181 forms; tone-stripped variants collide on within-headword tone differences.

-- ── Drop existing tables ─────────────────────────────────────────────
-- forms must be dropped before headwords, because forms.headword_id
-- references headwords. The three search tables can go in any order.

DROP TABLE IF EXISTS forms;
DROP TABLE IF EXISTS headwords;
DROP TABLE IF EXISTS hanzi_fts;
DROP TABLE IF EXISTS pinyin_fts;
DROP TABLE IF EXISTS gloss_fts;

-- ── headwords: one row per word ──────────────────────────────────────
-- Holds what is true of the word however it is pronounced.
--
--   frequency         Raw value from the dataset. Lower means more common.
--                     100000 or above counts as off the chart.
--   frequency_rank    1 = most common. NULL when the word is off the chart.
--   frequency_rarity  common, or off_chart when frequency is 100000 or above.
--   pos_tags          JSON array of part-of-speech codes, e.g. ["n","v"].
--   level_tags        JSON array of every level tag, e.g. ["new-4","old-3"].
--   new_level         HSK 3.0 level, 1-7. Level 7 stands for the 7-9 band.
--                     NULL if the word is not in HSK 3.0.
--   old_level         HSK 2.0 level, 1-6. NULL if the word is not in HSK 2.0.

CREATE TABLE headwords (
  id               INTEGER PRIMARY KEY,
  simplified       TEXT    NOT NULL,
  radical          TEXT    NOT NULL,
  frequency        INTEGER NOT NULL,
  frequency_rank   INTEGER,
  frequency_rarity TEXT    NOT NULL CHECK (frequency_rarity IN ('common', 'off_chart')),
  pos_tags         TEXT    NOT NULL,
  level_tags       TEXT    NOT NULL,
  new_level        INTEGER CHECK (new_level IS NULL OR new_level BETWEEN 1 AND 7),
  old_level        INTEGER CHECK (old_level IS NULL OR old_level BETWEEN 1 AND 6)
);

-- The unique index also enforces one row per simplified word.
CREATE UNIQUE INDEX idx_headwords_simplified ON headwords(simplified);
CREATE INDEX idx_headwords_radical    ON headwords(radical);
CREATE INDEX idx_headwords_freq_rank  ON headwords(frequency_rank);
CREATE INDEX idx_headwords_new_level  ON headwords(new_level);
CREATE INDEX idx_headwords_old_level  ON headwords(old_level);

-- ── forms: one row per pronunciation of a word ───────────────────────
-- Most words have one form. Polyphones such as 好 (hǎo / hào) have several.
--
--   form_index        Position of this form within its headword, from 0.
--   form_key          Stable 12-character id for the form (see header).
--   pinyin            With tone marks, as shown to users, e.g. ā yí.
--   pinyin_plain      Letters a-z and spaces only: tones and tone numbers
--                     removed, ü written v, e.g. a yi (see src/pinyin.ts).
--   pinyin_concat     pinyin_plain without spaces, e.g. ayi. Used for
--                     pinyin lookup and copied into pinyin_fts. A query is
--                     put through the same function before it is compared.
--   numeric, wadegiles, bopomofo, romatzyh
--                     The same pronunciation in other transcription systems.
--   meanings_json     JSON array of English meanings, returned in responses.
--   classifiers_json  JSON array of measure words. Often an empty array.
--   gloss_en          All meanings joined into one string. Copied into
--                     gloss_fts for the English meaning search.
--   hanzi_concat      Simplified followed by traditional. Copied into
--                     hanzi_fts.

CREATE TABLE forms (
  id               INTEGER PRIMARY KEY,
  headword_id      INTEGER NOT NULL REFERENCES headwords(id),
  form_index       INTEGER NOT NULL,
  form_key         TEXT    NOT NULL UNIQUE,
  traditional      TEXT    NOT NULL,
  pinyin           TEXT    NOT NULL,
  pinyin_plain     TEXT    NOT NULL,
  pinyin_concat    TEXT    NOT NULL,
  numeric          TEXT    NOT NULL,
  wadegiles        TEXT    NOT NULL,
  bopomofo         TEXT    NOT NULL,
  romatzyh         TEXT    NOT NULL,
  meanings_json    TEXT    NOT NULL,
  classifiers_json TEXT    NOT NULL,
  gloss_en         TEXT    NOT NULL,
  hanzi_concat     TEXT    NOT NULL
);

CREATE INDEX idx_forms_headword      ON forms(headword_id);
CREATE INDEX idx_forms_traditional   ON forms(traditional);
CREATE INDEX idx_forms_pinyin_plain  ON forms(pinyin_plain);
CREATE INDEX idx_forms_pinyin_concat ON forms(pinyin_concat);

-- ── Full-text search tables (FTS5) ───────────────────────────────────
-- Each one holds its own copy of a single text column from forms, indexed
-- for text search. seed.sql fills them, using forms.id as the rowid, so a
-- search hit joins back to forms with: forms.id = <fts table>.rowid.
-- They are queried with MATCH instead of = or LIKE.

-- English meanings. unicode61 splits text into whole words, so a search
-- for aunt finds "maternal aunt" but not "taunt".
CREATE VIRTUAL TABLE gloss_fts USING fts5(
  gloss_en,
  tokenize = 'unicode61 remove_diacritics 2'
);

-- Pinyin without tones or spaces. trigram indexes every run of three
-- characters, which allows substring search but needs a query of at
-- least three characters.
CREATE VIRTUAL TABLE pinyin_fts USING fts5(
  pinyin_concat,
  tokenize = 'trigram'
);

-- Chinese characters, simplified and traditional together.
CREATE VIRTUAL TABLE hanzi_fts USING fts5(
  hanzi_concat,
  tokenize = 'trigram'
);
