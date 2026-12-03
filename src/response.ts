// Shared MCP tool response helpers.
// Every tool returns through one of these to keep formatting consistent.
//
// Successful responses carry `_meta` (the dataset version). The caller passes
// it in, so these helpers hold no state of their own.

type TextContent = { type: "text"; text: string };
export type ToolResult = { content: TextContent[]; isError?: boolean };

/** Attached to every successful response as `_meta`. */
export interface ResponseMeta {
  dataset_version: string;
}

/** Wrap any data object as a successful MCP tool response. */
export function jsonResult(data: unknown, meta: ResponseMeta): ToolResult {
  const body = typeof data === "object" && data !== null ? { ...data, _meta: meta } : data;
  return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }] };
}

/**
 * A complete list, for tools that are not paginated.
 * Zero matches is a valid answer, not an error: `results` is then empty.
 */
export function listResult(items: unknown[], meta: ResponseMeta): ToolResult {
  return jsonResult({ results: items }, meta);
}

/** One page of a list. `nextCursor` is null on the last page. */
export function paginatedResult(
  items: unknown[],
  nextCursor: string | null,
  meta: ResponseMeta,
): ToolResult {
  return jsonResult({ results: items, next_cursor: nextCursor }, meta);
}

/** Error response shown to the LLM. */
export function errorResult(message: string): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}
