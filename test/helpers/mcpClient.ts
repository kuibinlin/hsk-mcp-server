// Talks to the real MCP server over an in-memory connection.
//
// Tests call tools the way a client does, so input validation, defaults and
// error handling in the MCP SDK are exercised along with the tool itself.

import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { buildServer } from "../../src/server.js";
import type { Env } from "../../src/types.js";

export const TEST_DATASET_VERSION = "test-dataset";
export const TEST_CURSOR_SECRET = "test-cursor-secret";
/** The address the test server is told it is reached at. */
export const TEST_ORIGIN = "https://hsk.test";

/** A Worker environment for tests, with rate limiting always allowing. */
export function testEnv(db: D1Database): Env {
  return {
    DB: db,
    RL: { limit: async () => ({ success: true }) },
    DATASET_VERSION: TEST_DATASET_VERSION,
    ENVIRONMENT: "test",
    CURSOR_SECRET: TEST_CURSOR_SECRET,
  };
}

/** Build the server for `db` and return a client connected to it. */
export async function connectTestClient(db: D1Database): Promise<Client> {
  const server = buildServer(testEnv(db), TEST_ORIGIN);
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

/** The body of a list-style tool response. */
export interface ListBody<Item> {
  results: Item[];
  next_cursor?: string | null;
  _meta: { dataset_version: string };
}

type ToolArguments = Record<string, unknown>;

async function rawCall(client: Client, name: string, args: ToolArguments) {
  const result = await client.callTool({ name, arguments: args });
  const content = result.content as { type: string; text: string }[];
  return { isError: result.isError === true, text: content[0]?.text ?? "" };
}

/** Call a tool that is expected to succeed, and return its parsed JSON body. */
export async function callTool<Body = ListBody<unknown>>(
  client: Client,
  name: string,
  args: ToolArguments = {},
): Promise<Body> {
  const { isError, text } = await rawCall(client, name, args);
  if (isError) throw new Error(`Tool ${name} returned an error: ${text}`);
  return JSON.parse(text) as Body;
}

/** Call a tool that is expected to fail, and return its error message. */
export async function callToolError(
  client: Client,
  name: string,
  args: ToolArguments = {},
): Promise<string> {
  const { isError, text } = await rawCall(client, name, args);
  if (!isError) throw new Error(`Tool ${name} was expected to fail but succeeded`);
  return text;
}
