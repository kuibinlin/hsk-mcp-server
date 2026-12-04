import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { formsByHeadwordId, headwordBySimplified } from "../db.js";
import { listResult } from "../response.js";
import { shapeWord } from "../shape.js";
import type { ToolContext } from "./shared/context.js";

export function register(server: McpServer, { db, meta }: ToolContext): void {
  server.registerTool(
    "hsk_frequency",
    {
      title: "Frequency rank",
      description:
        "Get the frequency ranking and usage statistics for a Chinese word. " +
        "Returns the word's rank among HSK vocabulary (1 = most frequent), " +
        "raw frequency score (lower = more common), rarity class, and HSK level. " +
        "The ranking is approximate. A word with no frequency data has a null rank " +
        "and the rarity class off_chart; that means unknown, not rare.",
      inputSchema: z.object({
        word: z.string().describe("Simplified Chinese word. Example: '的', '好', '准备'."),
      }),
      annotations: READONLY,
    },
    async ({ word }) => {
      const hw = await headwordBySimplified(db, word);
      if (!hw) return listResult([], meta);

      const forms = await formsByHeadwordId(db, hw.id);
      return listResult([shapeWord(hw, forms)], meta);
    },
  );
}
