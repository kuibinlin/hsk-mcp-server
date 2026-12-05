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
        "Get how common a Chinese word is. " +
        "Returns frequency_zipf, the word's frequency on the Zipf scale (higher = more common: " +
        "7 is among the most common words, 3-4 is ordinary vocabulary, 1-2 is rare), " +
        "its rank among HSK vocabulary (1 = most frequent), and its HSK level. " +
        "A word with no frequency data has null for both; that means unknown, not rare.",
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
