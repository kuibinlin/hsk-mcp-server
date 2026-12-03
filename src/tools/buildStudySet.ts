import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { READONLY } from "../annotations.js";
import { headwordsByLevelPaged } from "../db.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema, HskLevelSchema, HskSchemeSchema } from "./shared/schemas.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, db: D1Database, secret: string): void {
  server.registerTool(
    "hsk_build_study_set",
    {
      title: "Build study set",
      description:
        "Build a study set of HSK words for a given level, ordered by frequency (most common first). " +
        "Each word includes simplified/traditional characters, pinyin, part of speech, meanings, " +
        "radical, frequency rank, and HSK levels. Paginated (20 per page).",
      inputSchema: {
        level: HskLevelSchema,
        scheme: HskSchemeSchema,
        cursor: CursorSchema,
      },
      annotations: READONLY,
    },
    ({ level, scheme, cursor }) =>
      paginate({
        cursor,
        secret,
        scope: { level, scheme },
        fetchRows: (limit, offset) => headwordsByLevelPaged(db, scheme, level, limit, offset),
        toItems: (headwords) => loadWords(db, headwords),
      }),
  );
}
