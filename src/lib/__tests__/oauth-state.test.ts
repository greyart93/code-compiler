import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOAuthState, verifyOAuthState } from "../oauth";

const START = new Date("2026-12-05T12:00:00Z");
const TTL_MS = 10 * 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  vi.stubEnv("AUTH_SECRET", "state-secret-for-tests");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("OAuth state", () => {
  it("round-trips a state it just minted", () => {
    const state = createOAuthState();
    expect(state.split(".")).toHaveLength(3);
    expect(verifyOAuthState(state)).toBe(true);
  });

  it("mints a different state every time", () => {
    expect(createOAuthState()).not.toBe(createOAuthState());
  });

  it("rejects a tampered nonce", () => {
    const [issued, nonce, signature] = createOAuthState().split(".");
    // The nonce is hex, so its first digit is already "f" about one run in
    // sixteen: replacing it with "f" then left the nonce untouched and this
    // test asserted on a state it had never tampered with. Swap in a digit
    // that is guaranteed to differ instead.
    const tampered = `${nonce[0] === "f" ? "0" : "f"}${nonce.slice(1)}`;
    expect(tampered).not.toBe(nonce);
    expect(verifyOAuthState(`${issued}.${tampered}.${signature}`)).toBe(false);
  });

  it("rejects a tampered issued-at", () => {
    const [issued, nonce, signature] = createOAuthState().split(".");
    const shifted = (parseInt(issued, 36) + 1000).toString(36);
    expect(verifyOAuthState(`${shifted}.${nonce}.${signature}`)).toBe(false);
  });

  it("rejects a tampered signature", () => {
    const [issued, nonce, signature] = createOAuthState().split(".");
    const flipped = signature.replace(/^./, (c) => (c === "A" ? "B" : "A"));
    expect(verifyOAuthState(`${issued}.${nonce}.${flipped}`)).toBe(false);
  });

  it("rejects truncated, empty and malformed states", () => {
    const state = createOAuthState();
    expect(verifyOAuthState(state.slice(0, state.length - 1))).toBe(false);
    expect(verifyOAuthState(state.split(".").slice(0, 2).join("."))).toBe(false);
    expect(verifyOAuthState("")).toBe(false);
    expect(verifyOAuthState(null)).toBe(false);
    expect(verifyOAuthState(undefined)).toBe(false);
    expect(verifyOAuthState("not-a-state")).toBe(false);
    expect(verifyOAuthState("x.y.z")).toBe(false);
  });

  it("accepts a state for the whole ten-minute window and no longer", () => {
    const state = createOAuthState();

    vi.setSystemTime(new Date(START.getTime() + TTL_MS));
    expect(verifyOAuthState(state)).toBe(true);

    vi.setSystemTime(new Date(START.getTime() + TTL_MS + 1));
    expect(verifyOAuthState(state)).toBe(false);
  });

  it("is only valid under the secret that signed it", () => {
    const state = createOAuthState();
    vi.stubEnv("AUTH_SECRET", "a-different-secret");
    expect(verifyOAuthState(state)).toBe(false);

    vi.stubEnv("AUTH_SECRET", "state-secret-for-tests");
    expect(verifyOAuthState(state)).toBe(true);
  });
});
