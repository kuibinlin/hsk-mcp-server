// Cursor pagination shared by every paginated tool.
//
// A tool describes its list with three things: the parameters that identify
// it, how to fetch a slice of rows, and how to turn rows into response items.
// paginate() does the rest: cursor checks, page slicing and the next cursor.

import { encodeCursor, fingerprint, PAGE_SIZE, resolveOffset } from "../../cursor.js";
import { errorResult, paginatedResult, type ToolResult } from "../../response.js";
import type { ToolContext } from "./context.js";

export interface PaginateOptions<Row, Item> {
  /** The cursor the client sent, if any. Absent on the first page. */
  cursor: string | undefined;
  /** Supplies the cursor secret and the response meta. */
  ctx: Pick<ToolContext, "cursorSecret" | "meta">;
  /**
   * The parameters that identify this list. A cursor only works with the
   * scope that issued it, so a client cannot reuse it on a different query.
   */
  scope: Record<string, string | number>;
  /** Fetch up to `limit` rows, starting at `offset`. */
  fetchRows: (limit: number, offset: number) => Promise<Row[]>;
  /** Turn one page of rows into the items returned to the client. */
  toItems: (rows: Row[]) => Item[] | Promise<Item[]>;
}

/** Run one page of a paginated tool and return its MCP response. */
export async function paginate<Row, Item>(
  options: PaginateOptions<Row, Item>,
): Promise<ToolResult> {
  const { cursor, ctx, scope, fetchRows, toItems } = options;

  const scopeKey = fingerprint(scope);
  const offset = await resolveOffset(cursor, scopeKey, ctx.cursorSecret);
  if (typeof offset !== "number") return errorResult(offset.error);

  // Ask for one row more than a page holds: if it comes back, there is a next page.
  const rows = await fetchRows(PAGE_SIZE + 1, offset);
  const hasMore = rows.length > PAGE_SIZE;
  const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;

  const items = await toItems(page);
  const nextCursor = hasMore
    ? await encodeCursor(offset + PAGE_SIZE, scopeKey, ctx.cursorSecret)
    : null;
  return paginatedResult(items, nextCursor, ctx.meta);
}
