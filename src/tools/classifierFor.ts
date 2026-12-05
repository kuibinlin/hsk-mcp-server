import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { formsByHeadwordId, headwordBySimplified } from "../db.js";
import { listResult } from "../response.js";
import type { ToolContext } from "./shared/context.js";

export function register(server: McpServer, { db, meta }: ToolContext): void {
  server.registerTool(
    "hsk_classifier",
    {
      title: "Classifier for word",
      description:
        "Find the measure words (classifiers / 量词) for a Chinese word. " +
        "Returns classifiers_noun, the measure words that count the noun (一本书), and " +
        "classifiers_verb, the measure words that count the action (去一次). " +
        "A list is empty when the word is not normally counted that way.",
      inputSchema: z.object({
        word: z.string().describe("Simplified Chinese word. Example: '书', '航班', '去'."),
      }),
      annotations: READONLY,
    },
    async ({ word }) => {
      const hw = await headwordBySimplified(db, word);
      if (!hw) return listResult([], meta);

      const forms = await formsByHeadwordId(db, hw.id);
      // A word with several syllabus entries gets the measure words of all of them, each once.
      const nounClassifiers = new Set<string>();
      const verbClassifiers = new Set<string>();
      for (const f of forms) {
        for (const c of JSON.parse(f.classifiers_noun_json) as string[]) nounClassifiers.add(c);
        for (const c of JSON.parse(f.classifiers_verb_json) as string[]) verbClassifiers.add(c);
      }

      return listResult(
        [
          {
            simplified: hw.simplified,
            classifiers_noun: [...nounClassifiers],
            classifiers_verb: [...verbClassifiers],
          },
        ],
        meta,
      );
    },
  );
}
