import { describe, expect, it } from "vitest";
import { colabCardHtml, colabHref, parseColabDirective } from "@/lib/colab";

const COLAB = "https://colab.research.google.com";

describe("colabHref", () => {
  it("leaves a Colab URL alone", () => {
    expect(colabHref(`${COLAB}/drive/abc123`)).toBe(`${COLAB}/drive/abc123`);
  });

  it("turns a GitHub notebook link into the Colab GitHub form", () => {
    expect(
      colabHref("https://github.com/codevit-dev/notebooks/blob/main/ml/iris.ipynb")
    ).toBe(`${COLAB}/github/codevit-dev/notebooks/blob/main/ml/iris.ipynb`);
  });

  it("keeps the ref when the notebook link name a branch", () => {
    expect(
      colabHref("https://github.com/o/r/blob/release/2026/n/train.ipynb")
    ).toBe(`${COLAB}/github/o/r/blob/release/2026/n/train.ipynb`);
  });

  it("maps a gist link", () => {
    expect(colabHref("https://gist.github.com/saud/9f8e7d6c")).toBe(
      `${COLAB}/gist/saud/9f8e7d6c`
    );
    expect(colabHref("https://gist.github.com/9f8e7d6c")).toBe(`${COLAB}/gist/9f8e7d6c`);
  });

  it("maps a Drive file link to its Colab Drive form", () => {
    expect(colabHref("https://drive.google.com/file/d/FILE_ID_123/view?usp=sharing")).toBe(
      `${COLAB}/drive/FILE_ID_123`
    );
  });

  it("refuses anything Colab cannot open", () => {
    expect(colabHref("javascript:alert(1)")).toBeNull();
    expect(colabHref("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(colabHref("https://example.com/notebook.ipynb")).toBeNull();
    // a repo link without a path to the file is not a notebook
    expect(colabHref("https://github.com/o/r")).toBeNull();
    expect(colabHref("")).toBeNull();
    expect(colabHref(null)).toBeNull();
  });

  it("needs NEXT_PUBLIC_COLAB_REPO before a bare path can resolve", () => {
    // the repo is not configured in the test environment
    expect(colabHref("ml/iris.ipynb")).toBeNull();
  });
});

describe("parseColabDirective", () => {
  it("reads the target and the notebook name", () => {
    expect(
      parseColabDirective(
        ":::colab https://github.com/o/r/blob/main/ml/iris.ipynb Iris — fit and predict"
      )
    ).toEqual({
      href: `${COLAB}/github/o/r/blob/main/ml/iris.ipynb`,
      label: "Iris — fit and predict",
    });
  });

  it("falls back to a generic label", () => {
    expect(
      parseColabDirective(":::colab   https://colab.research.google.com/drive/xyz")?.label
    ).toBe("Google Colab notebook");
  });

  it("ignores other lines and unusable targets", () => {
    expect(parseColabDirective(":::video https://youtu.be/x")).toBeNull();
    expect(parseColabDirective(":::colab https://example.com/x.ipynb")).toBeNull();
    expect(parseColabDirective("just a sentence")).toBeNull();
  });
});

describe("colabCardHtml", () => {
  it("renders a new-tab link and escapes the label", () => {
    const html = colabCardHtml({
      href: `${COLAB}/github/o/r/blob/main/x.ipynb`,
      label: 'Train <model> "fast"',
    });
    expect(html).toContain(`href="${COLAB}/github/o/r/blob/main/x.ipynb"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    // text context: tags and ampersands escaped, the quotes stay quotes
    expect(html).toContain('Train &lt;model&gt; "fast"');
    expect(html).not.toContain("<model>");
  });
});
