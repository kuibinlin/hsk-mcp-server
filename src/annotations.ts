// Tool annotation constants for MCP clients.
// Every tool is read-only: it queries the D1 database or works on its input alone.

export const READONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;
