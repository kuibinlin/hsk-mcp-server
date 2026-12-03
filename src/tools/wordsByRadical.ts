import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { headwordsByRadical } from "../db.js";
import type { ToolContext } from "./shared/context.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema } from "./shared/schemas.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, ctx: ToolContext): void {
  const { db } = ctx;

  server.registerTool(
    "hsk_words_by_radical",
    {
      title: "Words by radical",
      description:
        "Find all HSK words sharing a given radical (部首). " +
        "Each word includes simplified/traditional characters, pinyin, part of speech, meanings, " +
        "radical, frequency rank, and HSK levels. Ordered by frequency. Paginated (20 per page).",
      inputSchema: {
        radical: z.string().describe("Chinese radical character. Example: '女', '口', '心'."),
        cursor: CursorSchema,
      },
      annotations: READONLY,
    },
    ({ radical, cursor }) =>
      paginate({
        cursor,
        ctx,
        scope: { radical },
        fetchRows: (limit, offset) => headwordsByRadical(db, radical, limit, offset),
        toItems: (headwords) => loadWords(db, headwords),
      }),
  );
}
