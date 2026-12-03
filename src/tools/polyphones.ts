import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { READONLY } from "../annotations.js";
import { polyphoneHeadwords } from "../db.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema } from "./shared/schemas.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, db: D1Database, secret: string): void {
  server.registerTool(
    "hsk_polyphones",
    {
      title: "Find polyphones",
      description:
        "List Chinese characters with multiple pronunciations (多音字) in HSK vocabulary. " +
        "Each result includes all pronunciation forms with pinyin, meanings, and part of speech. " +
        "Ordered by frequency. Paginated (20 per page).",
      inputSchema: {
        cursor: CursorSchema,
      },
      annotations: READONLY,
    },
    ({ cursor }) =>
      paginate({
        cursor,
        secret,
        // The list takes no parameters, so the scope is just the tool itself.
        scope: { tool: "polyphones" },
        fetchRows: (limit, offset) => polyphoneHeadwords(db, limit, offset),
        toItems: (headwords) => loadWords(db, headwords),
      }),
  );
}
