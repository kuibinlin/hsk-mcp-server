// Input fields that several tools share.
//
// Use them as they are, or override the description for one tool with
// `.describe("...")`, which returns a copy and leaves the original untouched.

import { z } from "zod";

/** Cursor for the next page of a paginated tool. */
export const CursorSchema = z
  .string()
  .optional()
  .describe("Pagination cursor from a previous response.");

/** HSK 3.0 level. Level 7 stands for the 7-9 band. */
export const HskLevelSchema = z
  .number()
  .int()
  .min(1)
  .max(7)
  .describe("HSK level. Range: 1-7 (7 is the 7-9 band).");
