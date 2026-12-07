import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { register, warnIfAppUrlUnusable } from "../../instrumentation";

const ENV_KEYS = ["APP_URL", "NEXT_PUBLIC_APP_URL", "APP_ORIGIN", "NEXT_PUBLIC_SITE_URL"] as const;

function setOrigin(value: string | undefined) {
  for (const key of ENV_KEYS) vi.stubEnv(key, "");
  if (value !== undefined) vi.stubEnv("APP_URL", value);
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
  vi.unstubAllEnvs();
});

const message = () => String(warn.mock.calls[0]?.[0] ?? "");

describe("warnIfAppUrlUnusable", () => {
  it("warns in production when the public origin is not configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    setOrigin(undefined);

    warnIfAppUrlUnusable();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(message()).toContain("APP_URL");
    expect(message()).toContain("redirect URIs");
  });

  it("stays quiet once APP_URL names the public site", () => {
    vi.stubEnv("NODE_ENV", "production");
    setOrigin("https://codevit.example.com");

    warnIfAppUrlUnusable();

    expect(warn).not.toHaveBeenCalled();
  });

  it("accepts the older variable as a configured origin", () => {
    vi.stubEnv("NODE_ENV", "production");
    setOrigin(undefined);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://codevit.example.com");

    warnIfAppUrlUnusable();

    expect(warn).not.toHaveBeenCalled();
  });

  it("treats a blank or malformed APP_URL as missing", () => {
    vi.stubEnv("NODE_ENV", "production");

    setOrigin("   ");
    warnIfAppUrlUnusable();
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockClear();
    setOrigin("not a url");
    warnIfAppUrlUnusable();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("warns when APP_URL points at localhost", () => {
    vi.stubEnv("NODE_ENV", "production");
    setOrigin("http://localhost:3000");

    warnIfAppUrlUnusable();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(message()).toContain("http://localhost:3000");
    expect(message()).toContain("only exists on this machine");
    expect(message()).toContain("redirect URIs");
    expect(message()).toContain("secure");
  });

  it("warns when APP_URL points at 127.0.0.1 or [::1], whatever the scheme", () => {
    vi.stubEnv("NODE_ENV", "production");

    for (const value of [
      "http://127.0.0.1:3000",
      "https://127.0.0.1",
      "http://[::1]:3000",
      "https://localhost",
    ]) {
      warn.mockClear();
      setOrigin(value);
      warnIfAppUrlUnusable();
      expect(warn, value).toHaveBeenCalledTimes(1);
    }
  });

  it("does not warn about a public host that merely contains 'local'", () => {
    vi.stubEnv("NODE_ENV", "production");
    setOrigin("https://localhost-tutorials.example.com");

    warnIfAppUrlUnusable();

    expect(warn).not.toHaveBeenCalled();
  });

  it("never warns outside production, where loopback is the right origin", () => {
    vi.stubEnv("NODE_ENV", "development");

    setOrigin(undefined);
    warnIfAppUrlUnusable();
    expect(warn).not.toHaveBeenCalled();

    setOrigin("http://localhost:3000");
    warnIfAppUrlUnusable();
    expect(warn).not.toHaveBeenCalled();
  });

  it("runs at boot, before the server accepts requests", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_RUNTIME", "edge"); // skips the Node-only database warm-up
    setOrigin("http://localhost:3000");

    await register();

    expect(warn).toHaveBeenCalledTimes(1);
  });
});
