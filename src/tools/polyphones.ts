import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { polyphoneHeadwords } from "../db.js";
import type { ToolContext } from "./shared/context.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema } from "./shared/schemas.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, ctx: ToolContext): void {
  const { db } = ctx;

  server.registerTool(
    "hsk_polyphones",
    {
      title: "Find polyphones",
      description:
        "List the words the HSK syllabus teaches with more than one pronunciation (多音字), " +
        "such as 好 hǎo / hào. " +
        "Each result includes every reading with its pinyin, meanings, part of speech and level. " +
        "Ordered by frequency. Paginated (20 per page).",
      inputSchema: z.object({
        cursor: CursorSchema,
      }),
      annotations: READONLY,
    },
    ({ cursor }) =>
      paginate({
        cursor,
        ctx,
        // The list takes no parameters, so the scope is just the tool itself.
        scope: { tool: "polyphones" },
        fetchRows: (limit, offset) => polyphoneHeadwords(db, limit, offset),
        toItems: (headwords) => loadWords(db, headwords),
      }),
  );
}
