import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { searchGloss } from "../db.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema } from "./shared/schemas.js";
import { loadFormMatches } from "./shared/words.js";

export function register(server: McpServer, db: D1Database, secret: string): void {
  server.registerTool(
    "hsk_search_meaning",
    {
      title: "Search by English meaning",
      description:
        "Search for HSK words by English meaning using full-text search. " +
        "Each result includes simplified characters, pinyin, all transcription systems, meanings, " +
        "classifiers, and HSK levels. Ordered by relevance. Paginated (20 per page).",
      inputSchema: {
        query: z
          .string()
          .describe("English meaning to search for. Example: 'recommend', 'beautiful', 'to eat'."),
        cursor: CursorSchema,
      },
      annotations: READONLY,
    },
    ({ query, cursor }) =>
      paginate({
        cursor,
        secret,
        scope: { query },
        fetchRows: (limit, offset) => searchGloss(db, query, limit, offset),
        toItems: (forms) => loadFormMatches(db, forms),
      }),
  );
}
