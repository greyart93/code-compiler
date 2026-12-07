import { afterEach, describe, expect, it, vi } from "vitest";
import { appOriginFor, appOriginForHost, isSecureOrigin } from "../site";

const ENV_KEYS = ["APP_URL", "NEXT_PUBLIC_APP_URL", "APP_ORIGIN", "NEXT_PUBLIC_SITE_URL"] as const;
const PUBLIC = "https://codevit.example.com";

function stubOrigin(value: string | undefined) {
  for (const key of ENV_KEYS) vi.stubEnv(key, "");
  if (value !== undefined) vi.stubEnv("APP_URL", value);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("appOriginFor (OAuth redirect_uri, redirects)", () => {
  it("uses the configured origin in production even when request.url is the internal hop", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubOrigin(PUBLIC);
    expect(appOriginFor(new Request("http://localhost:3000/api/auth/oauth/google"))).toBe(PUBLIC);
  });

  it("normalises a configured value with a trailing slash", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubOrigin(`${PUBLIC}/`);
    expect(appOriginFor(new Request("http://127.0.0.1:3000/x"))).toBe(PUBLIC);
  });

  it("keeps local OAuth on the dev server even when APP_URL is the deployed site", () => {
    vi.stubEnv("NODE_ENV", "development");
    stubOrigin(PUBLIC);
    expect(appOriginFor(new Request("http://localhost:3000/api/auth/oauth/google"))).toBe(
      "http://localhost:3000"
    );
    expect(appOriginFor(new Request("http://127.0.0.1:3001/api/auth/oauth/google"))).toBe(
      "http://127.0.0.1:3001"
    );
  });

  it("still prefers the configured origin for a non-loopback request in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    stubOrigin(PUBLIC);
    expect(appOriginFor(new Request("http://192.168.1.20:3000/x"))).toBe(PUBLIC);
  });

  it("falls back to the request origin when nothing is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubOrigin(undefined);
    expect(appOriginFor(new Request("http://10.0.0.5:8080/api/x"))).toBe("http://10.0.0.5:8080");
  });

  it("treats a loopback APP_URL as no configuration", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubOrigin("http://localhost:3000");
    expect(appOriginFor(new Request("http://10.0.0.5:8080/api/x"))).toBe("http://10.0.0.5:8080");
  });

  it("ignores a malformed configured value", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubOrigin("not a url");
    expect(appOriginFor(new Request("http://10.0.0.5:8080/api/x"))).toBe("http://10.0.0.5:8080");
  });

  it("accepts NEXT_PUBLIC_APP_URL as a fallback for APP_URL", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubOrigin(undefined);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", PUBLIC);
    expect(appOriginFor(new Request("http://localhost:3000/x"))).toBe(PUBLIC);
  });
});

describe("appOriginForHost (session cookie flags)", () => {
  it("never marks a loopback cookie Secure, even with a public APP_URL", () => {
    stubOrigin(PUBLIC);
    expect(appOriginForHost("localhost:3000")).toBe("http://localhost:3000");
    expect(isSecureOrigin(appOriginForHost("localhost:3000"))).toBe(false);
    expect(isSecureOrigin(appOriginForHost("127.0.0.1:3000"))).toBe(false);
    expect(isSecureOrigin(appOriginForHost("[::1]:3000"))).toBe(false);
  });

  it("reads the configured origin for a public host, ignoring a rewritten one", () => {
    stubOrigin(PUBLIC);
    expect(appOriginForHost("internal:3000")).toBe(PUBLIC);
    expect(isSecureOrigin(appOriginForHost("internal:3000"))).toBe(true);
  });

  it("keeps a plain http public host working when nothing is configured in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    stubOrigin(undefined);
    expect(appOriginForHost("app.example.com")).toBe("http://app.example.com");
  });

  it("assumes https for a public host in production with no configuration", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubOrigin(undefined);
    expect(isSecureOrigin(appOriginForHost("app.example.com"))).toBe(true);
  });

  it("falls back to a usable origin when there is no Host header", () => {
    stubOrigin(undefined);
    expect(appOriginForHost(null)).toBe("http://localhost:3000");
  });
});
