import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import {
  formsByHeadwordId,
  headwordBySimplified,
  headwordIdsByPinyinConcat,
  headwordIdsByTraditional,
  headwordsByIds,
} from "../db.js";
import { normalize } from "../pinyin.js";
import { listResult } from "../response.js";
import { shapeWord } from "../shape.js";
import type { ToolContext } from "./shared/context.js";
import { loadWords } from "./shared/words.js";

export function register(server: McpServer, { db, meta }: ToolContext): void {
  server.registerTool(
    "hsk_lookup",
    {
      title: "Look up HSK word",
      description:
        "Look up a Chinese word by simplified characters, traditional characters, or pinyin. " +
        "Returns every syllabus entry of the word (one per reading or part of speech) with meanings, " +
        "part of speech and HSK level, plus the word's frequency. " +
        "Pinyin input accepts tone marks (hǎo), tone numbers (hao3), or plain ASCII (hao). " +
        "Meanings are in English. " +
        "To show how a word is written by hand, use hsk_how_to_write.",
      inputSchema: z.object({
        word: z
          .string()
          .describe(
            "Chinese word to look up. Accepts simplified (好), traditional (國), or pinyin (hǎo / hao3 / hao).",
          ),
      }),
      annotations: READONLY,
    },
    async ({ word }) => {
      // 1. Simplified exact match (unique index)
      const hw = await headwordBySimplified(db, word);
      if (hw) {
        const forms = await formsByHeadwordId(db, hw.id);
        return listResult([shapeWord(hw, forms)], meta);
      }

      // 2. Traditional match
      const tradIds = await headwordIdsByTraditional(db, word);
      if (tradIds.length > 0) return listResult(await wordsByIds(db, tradIds), meta);

      // 3. Pinyin match (normalized concat form)
      const norm = normalize(word);
      if (norm.length > 0) {
        const pyIds = await headwordIdsByPinyinConcat(db, norm);
        if (pyIds.length > 0) return listResult(await wordsByIds(db, pyIds), meta);
      }

      return listResult([], meta);
    },
  );
}

async function wordsByIds(db: D1Database, ids: number[]) {
  return loadWords(db, await headwordsByIds(db, ids));
}
