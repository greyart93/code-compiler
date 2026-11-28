import { describe, expect, it } from "vitest";
import {
  WEB_STARTER,
  parseWeb,
  serializeWeb,
  webDocument,
  webLineCount,
} from "../web-playground";

describe("web project serialisation", () => {
  it("round-trips the three files through the store", () => {
    const files = { html: "<h1>hi</h1>", css: "h1 { color: red }", js: "console.log(1)" };
    expect(parseWeb(serializeWeb(files))).toEqual(files);
  });

  it("ignores code that is not a web project", () => {
    expect(parseWeb("print('hello')")).toBeNull();
    expect(parseWeb("")).toBeNull();
    expect(parseWeb(null)).toBeNull();
    expect(parseWeb(JSON.stringify({ format: "other", html: "", css: "", js: "" }))).toBeNull();
  });

  it("counts lines across all three files", () => {
    expect(webLineCount({ html: "a\nb", css: "c", js: "d\ne" })).toBe(5);
  });
});

describe("preview document", () => {
  it("wraps a fragment with its css and js", () => {
    const doc = webDocument({ html: "<h1>hi</h1>", css: "h1{color:red}", js: "alert(1)" });
    expect(doc.startsWith("<!doctype html>")).toBe(true);
    expect(doc).toContain("<h1>hi</h1>");
    expect(doc).toContain("<style>\nh1{color:red}\n</style>");
    expect(doc).toContain("<script>\nalert(1)\n</script>");
  });

  it("slots into a full document's head and body", () => {
    const doc = webDocument({
      html: "<html><head><title>t</title></head><body><p>x</p></body></html>",
      css: "p{color:red}",
      js: "void 0",
    });
    expect(doc.indexOf("p{color:red}")).toBeLessThan(doc.indexOf("</head>"));
    expect(doc.indexOf("void 0")).toBeLessThan(doc.indexOf("</body>"));
    expect(doc).not.toContain("<!doctype html>\n<html lang=\"en\">");
  });

  it("cannot be closed early by a script tag in user code", () => {
    const doc = webDocument({ html: "", css: "", js: 'const s = "</script>";' });
    expect(doc.match(/<\/script>/g)).toHaveLength(1);
  });

  it("ships a starter that is valid for every file", () => {
    expect(WEB_STARTER.html.length).toBeGreaterThan(0);
    expect(WEB_STARTER.css).toContain("body");
    expect(WEB_STARTER.js).toContain("getElementById");
    expect(parseWeb(serializeWeb(WEB_STARTER))).toEqual(WEB_STARTER);
  });
});
