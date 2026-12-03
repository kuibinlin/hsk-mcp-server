import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { headwordsBySimplifiedList } from "../db.js";
import { listResult } from "../response.js";
import type { ToolContext } from "./shared/context.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, { db, meta }: ToolContext): void {
  server.registerTool(
    "hsk_compare",
    {
      title: "Compare words",
      description:
        "Compare 2-5 Chinese words side by side. " +
        "Each word shows simplified/traditional characters, pinyin, part of speech, frequency rank, " +
        "HSK levels, radical, all transcription systems, and meanings.",
      inputSchema: {
        words: z
          .array(z.string())
          .min(2)
          .max(5)
          .describe("Simplified Chinese words to compare. Example: ['聪明', '推荐', '参考']."),
      },
      annotations: READONLY,
    },
    async ({ words }) => {
      const headwords = await headwordsBySimplifiedList(db, words);
      const found = new Map((await loadWords(db, headwords)).map((w) => [w.simplified, w]));

      // Preserve requested order; mark missing words
      const results = words.map((simplified) => {
        const word = found.get(simplified);
        return word ? { ...word, found: true as const } : { simplified, found: false as const };
      });

      return listResult(results, meta);
    },
  );
}
