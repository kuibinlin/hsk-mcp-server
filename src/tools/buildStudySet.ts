import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { headwordsByLevelInSyllabusOrder, headwordsByLevelPaged } from "../db.js";
import type { ToolContext } from "./shared/context.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema, HskLevelSchema } from "./shared/schemas.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, ctx: ToolContext): void {
  const { db } = ctx;

  server.registerTool(
    "hsk_build_study_set",
    {
      title: "Build study set",
      description:
        "Build a study set of HSK words for a given level, ordered by frequency (most common first) " +
        "or in the order of the official syllabus. " +
        "Each word includes simplified/traditional characters, pinyin, part of speech, meanings, " +
        "radical, frequency rank, and HSK levels. A word the syllabus teaches at several levels " +
        "is in the set of each one. Paginated (20 per page).",
      inputSchema: z.object({
        level: HskLevelSchema,
        order: z
          .enum(["frequency", "syllabus"])
          .default("frequency")
          .describe(
            "'frequency': most common words first. 'syllabus': the order the official syllabus lists them.",
          ),
        cursor: CursorSchema,
      }),
      annotations: READONLY,
    },
    ({ level, order, cursor }) =>
      paginate({
        cursor,
        ctx,
        scope: { level, order },
        fetchRows: (limit, offset) =>
          order === "syllabus"
            ? headwordsByLevelInSyllabusOrder(db, level, limit, offset)
            : headwordsByLevelPaged(db, level, limit, offset),
        toItems: (headwords) => loadWords(db, headwords),
      }),
  );
}
