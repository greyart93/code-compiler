import { describe, expect, it } from "vitest";
import { isRunnableSnippet, LANGUAGES, resolveLanguage } from "../language";
import { hljs, HIGHLIGHT_LANGS, lowlight } from "../highlight";

describe("resolveLanguage", () => {
  it("maps aliases to playground keys", () => {
    expect(resolveLanguage("js")).toBe("javascript");
    expect(resolveLanguage("cpp")).toBe("c_cpp");
    expect(resolveLanguage("nextjs")).toBe("typescript");
    expect(resolveLanguage("nope")).toBeNull();
  });

  it("offers the web mode but no Run button for a single fence", () => {
    expect(resolveLanguage("web")).toBe("web");
    expect(isRunnableSnippet("web", "<h1>hi</h1>")).toBe(false);
  });
});

describe("isRunnableSnippet", () => {
  it("allows read-only SQL and refuses writes", () => {
    expect(isRunnableSnippet("sql", "SELECT * FROM orders")).toBe(true);
    expect(isRunnableSnippet("sql", "DELETE FROM orders")).toBe(false);
    expect(isRunnableSnippet("sql", "DROP TABLE orders")).toBe(false);
  });

  it("refuses server-only JS imports", () => {
    expect(isRunnableSnippet("javascript", "import { PrismaClient } from '@prisma/client'")).toBe(
      false
    );
    expect(isRunnableSnippet("javascript", "console.log(1)")).toBe(true);
  });
});

describe("language catalogue", () => {
  it("has no duplicate keys", () => {
    const keys = LANGUAGES.map((language) => language.value);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("highlighting", () => {
  it("knows dockerfile in both highlighters, so guide code blocks get colour", () => {
    expect(hljs.getLanguage("dockerfile")).toBeTruthy();
    expect(lowlight.registered("dockerfile")).toBe(true);
  });

  it("offers every menu language to highlight.js", () => {
    const unknown = HIGHLIGHT_LANGS.filter(
      (lang) => lang !== "plaintext" && !hljs.getLanguage(lang)
    );
    expect(unknown).toEqual([]);
  });
});
