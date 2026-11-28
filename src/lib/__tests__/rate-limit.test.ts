import { describe, expect, it } from "vitest";
import { clientKey, rateLimit, resetRateLimits } from "../rate-limit";

describe("rateLimit", () => {
  it("allows up to the limit and then refuses with a retry hint", () => {
    resetRateLimits();
    for (let i = 0; i < 3; i += 1) {
      expect(rateLimit("a", 3, 60_000).ok).toBe(true);
    }
    const blocked = rateLimit("a", 3, 60_000);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.retryAfter).toBeGreaterThan(0);
  });

  it("counts each key separately", () => {
    resetRateLimits();
    expect(rateLimit("a", 1, 60_000).ok).toBe(true);
    expect(rateLimit("b", 1, 60_000).ok).toBe(true);
    expect(rateLimit("a", 1, 60_000).ok).toBe(false);
  });

  it("forgets the window once it expires", async () => {
    resetRateLimits();
    expect(rateLimit("a", 1, 5).ok).toBe(true);
    expect(rateLimit("a", 1, 5).ok).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 12));
    expect(rateLimit("a", 1, 5).ok).toBe(true);
  });
});

describe("clientKey", () => {
  it("uses the first forwarded hop and the lowercase extra key", () => {
    const request = new Request("https://codevit.test/api/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
    });
    expect(clientKey(request, "login", "Someone@Example.com")).toBe(
      "login:203.0.113.7:someone@example.com"
    );
  });
});
