-- HSK MCP Server — D1 schema
--
-- Defines the structure of the database only. The rows come from seed.sql,
-- which scripts/build-seed.ts generates from the CSV files in dataset/.
--
-- WARNING: applying this file drops every table, so it wipes all data.
-- Always load it together with seed.sql, as one file:
--   pnpm build-seed
--   cat database/schema.sql database/seed.sql > database/reload.sql
--   pnpm exec wrangler d1 execute DB --local --file=database/reload.sql
-- For the production database, see "Updating the production database" in
-- the README: pushing code does not reload it.
--
-- Idempotent: every apply drops and recreates.
-- Dataset: dataset/hsk1.csv to hsk7-9.csv, the vocabulary table of the
-- official HSK syllabus (2025), one row per syllabus entry.
-- Invariants (see scripts/verify-dataset.ts): 10,896 headwords, 11,000 forms.

-- ── Drop existing tables ─────────────────────────────────────────────
-- forms must be dropped before headwords, because it references it.
-- headword_levels is a table of earlier versions. The three search tables
-- can go in any order.

DROP TABLE IF EXISTS forms;
DROP TABLE IF EXISTS headword_levels;
DROP TABLE IF EXISTS headwords;
DROP TABLE IF EXISTS hanzi_fts;
DROP TABLE IF EXISTS pinyin_fts;
DROP TABLE IF EXISTS gloss_fts;

-- ── headwords: one row per written word ──────────────────────────────
-- Holds what is true of the word wherever the syllabus lists it.
--
--   frequency_zipf    How common the word is, on the Zipf scale: higher
--                     means more common. NULL when there is no data.
--   frequency_rank    1 = most common. NULL when frequency_zipf is NULL.
--   levels            JSON array of every HSK level the word has an entry
--                     at, lowest first, e.g. [1,5]. Level 7 stands for the
--                     7-9 band.
--   level             The lowest of levels, shown as the word's level.
--                     To find the words of a level, use forms.level.

CREATE TABLE headwords (
  id               INTEGER PRIMARY KEY,
  simplified       TEXT    NOT NULL,
  radical          TEXT    NOT NULL,
  frequency_zipf   REAL,
  frequency_rank   INTEGER,
  levels           TEXT    NOT NULL,
  level            INTEGER NOT NULL CHECK (level BETWEEN 1 AND 7)
);

-- The unique index also enforces one row per simplified word.
CREATE UNIQUE INDEX idx_headwords_simplified ON headwords(simplified);
CREATE INDEX idx_headwords_radical    ON headwords(radical);
CREATE INDEX idx_headwords_freq_rank  ON headwords(frequency_rank);

-- ── forms: one row per syllabus entry ────────────────────────────────
-- Most words have one entry. The syllabus lists some words more than once,
-- with another reading or part of speech and sometimes at another level:
-- 好 is hǎo (good) at level 1 and hào (to like) at level 5.
--
--   id                The entry's number in the syllabus, 1 to 11000, so
--                     ORDER BY id is syllabus order.
--   index_level       The entry's number within its own level, from 1.
--   level             The entry's HSK level, 1 to 7. Level 7 stands for
--                     the 7-9 band.
--   level_label       The level as the syllabus prints it. '1(4)' means
--                     level 1, with a further part of speech from level 4.
--   pos_en, pos_zh    Part of speech in English and as the syllabus prints
--                     it, e.g. noun/(adjective) and 名、（形）. Empty when
--                     the syllabus gives none.
--   pinyin            With tone marks, as shown to users, e.g. ā yí.
--   pinyin_plain      Letters a-z and spaces only: tones and tone numbers
--                     removed, ü written v, e.g. a yi (see src/pinyin.ts).
--   pinyin_concat     pinyin_plain without spaces, e.g. ayi. Used for
--                     pinyin lookup and copied into pinyin_fts. A query is
--                     put through the same function before it is compared.
--   numeric, wadegiles, bopomofo, romatzyh
--                     The same pronunciation in other transcription systems.
--   meanings_json     JSON array of English meanings, returned in responses.
--   classifiers_noun_json, classifiers_verb_json
--                     JSON arrays of the measure words that count the noun
--                     (一本书) and the action (去一次). Often empty.
--   gloss_en          All meanings joined into one string. Copied into
--                     gloss_fts for the English meaning search.
--   hanzi_concat      Simplified followed by traditional. Copied into
--                     hanzi_fts.

CREATE TABLE forms (
  id                    INTEGER PRIMARY KEY,
  headword_id           INTEGER NOT NULL REFERENCES headwords(id),
  index_level           INTEGER NOT NULL,
  level                 INTEGER NOT NULL CHECK (level BETWEEN 1 AND 7),
  level_label           TEXT    NOT NULL,
  pos_en                TEXT    NOT NULL,
  pos_zh                TEXT    NOT NULL,
  traditional           TEXT    NOT NULL,
  pinyin                TEXT    NOT NULL,
  pinyin_plain          TEXT    NOT NULL,
  pinyin_concat         TEXT    NOT NULL,
  numeric               TEXT    NOT NULL,
  wadegiles             TEXT    NOT NULL,
  bopomofo              TEXT    NOT NULL,
  romatzyh              TEXT    NOT NULL,
  meanings_json         TEXT    NOT NULL,
  classifiers_noun_json TEXT    NOT NULL,
  classifiers_verb_json TEXT    NOT NULL,
  gloss_en              TEXT    NOT NULL,
  hanzi_concat          TEXT    NOT NULL
);

CREATE INDEX idx_forms_headword      ON forms(headword_id);
CREATE INDEX idx_forms_level         ON forms(level, headword_id);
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
