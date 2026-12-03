import { afterEach, describe, expect, it, vi } from "vitest";
import { withErrorWrap } from "../../../src/middleware/errorWrap.js";

const REQUEST = new Request("https://example.com/mcp", { method: "POST" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("withErrorWrap", () => {
  it("returns the handler's response when nothing is thrown", async () => {
    const expected = new Response("fine", { status: 200 });
    const wrapped = withErrorWrap(async () => expected);

    expect(await wrapped(REQUEST)).toBe(expected);
  });

  it("passes the request through to the handler", async () => {
    const handler = vi.fn(async () => new Response("ok"));
    await withErrorWrap(handler)(REQUEST);

    expect(handler).toHaveBeenCalledWith(REQUEST);
  });

  it("turns a thrown error into a JSON-RPC internal error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapped = withErrorWrap(async () => {
      throw new Error("D1_ERROR: no such table: headwords");
    });

    const response = await wrapped(REQUEST);

    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(await response.json()).toEqual({
      jsonrpc: "2.0",
      error: { code: -32603, message: "Dataset temporarily unavailable" },
      id: null,
    });
  });

  it("does not leak the original error message to the client", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapped = withErrorWrap(async () => {
      throw new Error("secret internal detail");
    });

    expect(await (await wrapped(REQUEST)).text()).not.toContain("secret internal detail");
  });

  it("logs the original error message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await withErrorWrap(async () => {
      throw new Error("boom");
    })(REQUEST);

    expect(log).toHaveBeenCalledWith("Unhandled error:", "boom");
  });

  it("handles a thrown value that is not an Error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapped = withErrorWrap(async () => {
      throw "plain string";
    });

    expect((await wrapped(REQUEST)).status).toBe(500);
    expect(log).toHaveBeenCalledWith("Unhandled error:", "plain string");
  });
});
