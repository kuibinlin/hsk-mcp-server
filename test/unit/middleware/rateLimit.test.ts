import { describe, expect, it, vi } from "vitest";
import { checkRateLimit } from "../../../src/middleware/rateLimit.js";
import type { Env } from "../../../src/types.js";

/** An Env whose rate limiter always answers `success`, and records its calls. */
function envWithLimiter(success: boolean) {
  const limit = vi.fn(async (_options: { key: string }) => ({ success }));
  return { env: { RL: { limit } } as unknown as Env, limit };
}

function requestFrom(ip?: string): Request {
  const headers: Record<string, string> = ip ? { "cf-connecting-ip": ip } : {};
  return new Request("https://example.com/mcp", { method: "POST", headers });
}

describe("checkRateLimit", () => {
  it("returns null when the request is within the limit", async () => {
    const { env } = envWithLimiter(true);
    expect(await checkRateLimit(requestFrom("203.0.113.7"), env)).toBeNull();
  });

  it("counts requests per client IP", async () => {
    const { env, limit } = envWithLimiter(true);
    await checkRateLimit(requestFrom("203.0.113.7"), env);

    expect(limit).toHaveBeenCalledWith({ key: "203.0.113.7" });
  });

  it("uses a shared key when the client IP header is missing", async () => {
    const { env, limit } = envWithLimiter(true);
    await checkRateLimit(requestFrom(), env);

    expect(limit).toHaveBeenCalledWith({ key: "unknown" });
  });

  it("returns a 429 with retry-after when over the limit", async () => {
    const { env } = envWithLimiter(false);

    const response = await checkRateLimit(requestFrom("203.0.113.7"), env);

    expect(response?.status).toBe(429);
    expect(response?.headers.get("retry-after")).toBe("60");
    expect(response?.headers.get("content-type")).toBe("application/json");
    expect(await response?.json()).toEqual({ error: "Rate limit exceeded" });
  });
});
