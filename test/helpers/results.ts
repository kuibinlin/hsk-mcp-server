import type { ToolResult } from "../../src/response.js";

/** Parse the JSON body of a tool result built by the response helpers. */
// biome-ignore lint/suspicious/noExplicitAny: test bodies have many shapes; each test asserts its own.
export function parseResult(result: ToolResult): any {
  return JSON.parse(result.content[0]?.text ?? "");
}
