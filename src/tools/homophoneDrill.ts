import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { formsByPinyinPlain, searchPinyin } from "../db.js";
import { normalize } from "../pinyin.js";
import type { ToolContext } from "./shared/context.js";
import { paginate } from "./shared/pagination.js";
import { CursorSchema } from "./shared/schemas.js";
import { loadFormMatches } from "./shared/words.js";

export function register(server: McpServer, ctx: ToolContext): void {
  const { db } = ctx;

  server.registerTool(
    "hsk_homophones",
    {
      title: "Homophone drill",
      description:
        "Find HSK words sharing the same pinyin pronunciation (homophones). " +
        "Useful for drilling tone-pair distinctions. Each result includes simplified characters, " +
        "pinyin, all transcription systems, meanings, and HSK levels. Paginated (20 per page).",
      inputSchema: {
        pinyin: z
          .string()
          .describe(
            "Pinyin to search for. Accepts tone marks (yì), tone numbers (yi4), or plain (yi).",
          ),
        cursor: CursorSchema,
      },
      annotations: READONLY,
    },
    ({ pinyin, cursor }) => {
      const normalized = normalize(pinyin);

      return paginate({
        cursor,
        ctx,
        scope: { pinyin: normalized },
        // The trigram search needs at least 3 characters, so shorter queries
        // match on pinyin_plain instead.
        fetchRows: (limit, offset) =>
          normalized.length >= 3
            ? searchPinyin(db, normalized, limit, offset)
            : formsByPinyinPlain(db, normalized, limit, offset),
        toItems: (forms) => loadFormMatches(db, forms),
      });
    },
  );
}
