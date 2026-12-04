import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { READONLY } from "../annotations.js";
import { STROKE_ORDER_VIEW_URI } from "../resources/strokeOrderView.js";
import { errorResult } from "../response.js";
import {
  MAX_STROKE_CHARACTERS,
  type StrokeOrderPayload,
  toStrokeOrderPayload,
} from "../strokeOrderContract.js";

/** The longest `text` accepted. Far more than the character limit, to leave room for punctuation. */
const MAX_TEXT_LENGTH = 500;

/**
 * What the model reads to decide whether to call the tool. It opens with
 * when to use it, in the words learners use, because a model otherwise
 * answers "how do I write 你好?" in text and never opens the view.
 */
const DESCRIPTION = [
  "Show how to write Chinese characters by hand, in an interactive view. " +
    "Each character is drawn stroke by stroke, and the user can practise drawing it " +
    "and see whether each stroke is right.",

  "Use this when the user asks how to write a Chinese character or word, wants to practise " +
    "writing one, or asks about strokes or stroke order. The user does not need to say " +
    '"stroke": "How do I write 你好?", "Show me how to write 谢", "怎么写", "I want to practise ' +
    'writing 学习" and "What is the stroke order of 我?" are all requests for this tool. ' +
    "A text answer cannot show how a character is drawn; this view can.",

  'If the user names the word in another language ("how do I write thank you in Chinese?"), ' +
    "find the Chinese word first, then pass its characters.",

  "Not for composing or translating text (a sentence, a message, an essay), and not for " +
    "meaning or pronunciation alone; the other tools cover those.",

  "Works for simplified and traditional characters, including ones outside the HSK lists. " +
    "The strokes are shown in the view only; the text result does not describe them.",
].join("\n\n");

/**
 * Unlike the other tools, this one reads nothing from the database. It picks
 * the Chinese characters out of the text and hands them to the view
 * (view/strokes/), which loads the stroke data itself, from this server's
 * static files, and draws them.
 */
export function register(server: McpServer): void {
  registerAppTool(
    server,
    "hsk_how_to_write",
    {
      title: "How to write Chinese characters",
      description: DESCRIPTION,
      inputSchema: z.object({
        text: z
          .string()
          .min(1)
          .max(MAX_TEXT_LENGTH)
          .describe(
            "The Chinese characters to show, simplified or traditional. One or more; " +
              `anything that is not a Chinese character is ignored, and at most ${MAX_STROKE_CHARACTERS} are shown. ` +
              "Example: '你好'.",
          ),
      }),
      outputSchema: z.object({
        characters: z.array(z.string()).describe("The characters shown, in order."),
        omitted: z
          .number()
          .int()
          .min(0)
          .describe("How many more were left out because of the limit."),
      }),
      annotations: READONLY,
      _meta: { ui: { resourceUri: STROKE_ORDER_VIEW_URI } },
    },
    async ({ text }) => {
      const payload = toStrokeOrderPayload(text);
      if (payload.characters.length === 0) {
        return errorResult(
          "No Chinese characters found in the text. Pass the characters to show, for example 你好.",
        );
      }

      return {
        content: [{ type: "text", text: describe(payload) }],
        structuredContent: { ...payload },
      };
    },
  );
}

/** What the model reads. The strokes themselves are only in the view. */
function describe({ characters, omitted }: StrokeOrderPayload): string {
  const count = characters.length === 1 ? "1 character" : `${characters.length} characters`;
  const lines = [
    `Stroke order for ${characters.join("")} (${count}).`,
    "An interactive view is attached to this result. It draws the characters one by one, " +
      "and the user can pause, replay, or practise writing them. " +
      "The view appears only in clients that support MCP Apps.",
  ];
  if (omitted > 0) {
    lines.push(
      `Only the first ${characters.length} characters are shown; ${omitted} more were left out. ` +
        "Call the tool again with the rest to show them.",
    );
  }
  return lines.join("\n");
}
