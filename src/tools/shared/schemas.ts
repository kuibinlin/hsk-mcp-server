// Input fields that several tools share.
//
// Use them as they are, or override the description for one tool with
// `.describe("...")`, which returns a copy and leaves the original untouched.

import { z } from "zod";
import { HSK_SCHEMES } from "../../db.js";

/** Cursor for the next page of a paginated tool. */
export const CursorSchema = z
  .string()
  .optional()
  .describe("Pagination cursor from a previous response.");

/** HSK level. Both schemes fit in 1-7; HSK 2.0 only has levels 1-6. */
export const HskLevelSchema = z.number().int().min(1).max(7).describe("HSK level. Range: 1-7.");

/** Which HSK standard a level belongs to. */
export const HskSchemeSchema = z
  .enum(HSK_SCHEMES)
  .default("new")
  .describe(
    "HSK scheme. 'new' = HSK 3.0 (levels 1-7), 'old' = HSK 2.0 (levels 1-6). Default: 'new'.",
  );
