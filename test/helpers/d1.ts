// A stand-in for Cloudflare D1, backed by Node's built-in SQLite.
//
// D1 is SQLite, so the same schema, FTS5 indexes and queries run here. Only
// the part of the D1 API that src/db.ts uses is implemented: prepare(),
// bind(), first() and all().

import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { inject } from "vitest";

/**
 * D1 rejects a query with more bound parameters than this. Node's SQLite
 * allows far more, so the stand-in enforces the limit itself.
 */
const D1_MAX_BOUND_PARAMETERS = 100;

function statement(sqlite: DatabaseSync, sql: string, params: SQLInputValue[]) {
  const checkLimit = () => {
    if (params.length > D1_MAX_BOUND_PARAMETERS) {
      throw new Error(`D1_ERROR: too many SQL variables (${params.length})`);
    }
  };

  return {
    bind: (...values: SQLInputValue[]) => statement(sqlite, sql, values),

    first: async () => {
      checkLimit();
      const row = sqlite.prepare(sql).get(...params);
      return row ? { ...row } : null;
    },

    all: async () => {
      checkLimit();
      const rows = sqlite.prepare(sql).all(...params);
      return { results: rows.map((row) => ({ ...row })) };
    },
  };
}

/** Wrap a SQLite connection in the subset of the D1 API the server uses. */
export function asD1(sqlite: DatabaseSync): D1Database {
  return { prepare: (sql: string) => statement(sqlite, sql, []) } as unknown as D1Database;
}

/**
 * Open the seeded test database (see test/setup/buildTestDatabase.ts).
 * Read-only, so tests cannot affect each other through it.
 */
export function openTestDatabase(): D1Database {
  const sqlite = new DatabaseSync(inject("testDatabasePath"), { readOnly: true });
  return asD1(sqlite);
}
