import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { headwordsByLevelPaged } from "../db.js";
import type { ToolContext } from "./shared/context.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema, HskLevelSchema, HskSchemeSchema } from "./shared/schemas.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, ctx: ToolContext): void {
  const { db } = ctx;

  server.registerTool(
    "hsk_build_study_set",
    {
      title: "Build study set",
      description:
        "Build a study set of HSK words for a given level, ordered by frequency (most common first). " +
        "Each word includes simplified/traditional characters, pinyin, part of speech, meanings, " +
        "radical, frequency rank, and HSK levels. Paginated (20 per page).",
      inputSchema: z.object({
        level: HskLevelSchema,
        scheme: HskSchemeSchema,
        cursor: CursorSchema,
      }),
      annotations: READONLY,
    },
    ({ level, scheme, cursor }) =>
      paginate({
        cursor,
        ctx,
        scope: { level, scheme },
        fetchRows: (limit, offset) => headwordsByLevelPaged(db, scheme, level, limit, offset),
        toItems: (headwords) => loadWords(db, headwords),
      }),
  );
}
