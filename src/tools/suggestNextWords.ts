import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { HEADWORD_COUNT } from "../datasetInfo.js";
import { suggestWords } from "../db.js";
import type { ToolContext } from "./shared/context.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema, HskLevelSchema, HskSchemeSchema } from "./shared/schemas.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, ctx: ToolContext): void {
  const { db } = ctx;

  server.registerTool(
    "hsk_suggest_next",
    {
      title: "Suggest next words",
      description:
        "Suggest the next words to learn at a given HSK level, excluding words already known. " +
        "Each word includes simplified/traditional characters, pinyin, part of speech, meanings, " +
        "radical, frequency rank, and HSK levels. Ordered by frequency (most useful first). " +
        "Paginated (20 per page).",
      inputSchema: {
        level: HskLevelSchema.describe("Target HSK level. Range: 1-7."),
        scheme: HskSchemeSchema,
        known: z
          .array(z.string())
          // Nobody can know more words than the dataset holds.
          .max(HEADWORD_COUNT)
          .default([])
          .describe(
            "Simplified Chinese words the learner already knows. Example: ['你好', '谢谢', '外卖'].",
          ),
        cursor: CursorSchema,
      },
      annotations: READONLY,
    },
    ({ level, scheme, known, cursor }) => {
      // Sort and de-duplicate the known list, so the same words in a
      // different order (or repeated) share a cursor.
      const sortedKnown = [...new Set(known)].sort();

      return paginate({
        cursor,
        ctx,
        scope: { level, scheme, known: sortedKnown.join(",") },
        fetchRows: (limit, offset) => suggestWords(db, scheme, level, sortedKnown, limit, offset),
        toItems: (headwords) => loadWords(db, headwords),
      });
    },
  );
}
