/**
 * Google Colab hand-off for ML lessons.
 *
 * Colab cannot be embedded: `colab.research.google.com` answers with
 * `X-Frame-Options: DENY` (and CSP `frame-ancestors`), so an `<iframe>` inside a
 * lesson — or in the playground — renders "refused to connect", and no header
 * our app sends can change that. There is no "publish to web" like Docs has.
 *
 * So a lesson *hands off* instead of embedding: it names the notebook and links
 * to it, which opens in a new tab with the learner's own Colab runtime (and GPU
 * when they ask for one). Reading, copying and small snippets stay in-page —
 * ```python fences keep their Run button and go through `/api/runCode`.
 *
 * A lesson can point at a notebook three ways, all resolved by `colabHref`:
 *   `:::colab https://github.com/<owner>/<repo>/blob/main/ml/iris.ipynb Iris`
 *   `:::colab https://colab.research.google.com/drive/<fileId>`  (already one)
 *   `:::colab ml/iris.ipynb`  (path inside NEXT_PUBLIC_COLAB_REPO)
 */

export const COLAB = "https://colab.research.google.com";

/**
 * Public GitHub repo the notebooks live in, e.g.
 * `NEXT_PUBLIC_COLAB_REPO=https://github.com/codevit-dev/notebooks`.
 * Optional: a lesson that spells out a full URL does not need it.
 */
const REPO = (process.env.NEXT_PUBLIC_COLAB_REPO ?? "").trim().replace(/\.git$/i, "").replace(/\/+$/, "");

export type ColabLink = { href: string; label: string };

function repoSlot(repo: string): { owner: string; name: string; ref: string } | null {
  if (!repo) return null;
  try {
    const url = new URL(repo);
    if (url.hostname.toLowerCase() !== "github.com") return null;
    const [owner, name] = url.pathname.split("/").filter(Boolean);
    if (!owner || !name) return null;
    return { owner, name, ref: url.searchParams.get("ref") || "main" };
  } catch {
    return null;
  }
}

/** A URL Colab can open, or null when the target is not usable. */
export function colabHref(input: string | null | undefined): string | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;

  // a path inside the configured notebook repo
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
    const slot = repoSlot(REPO);
    const path = raw.replace(/^\/+/, "");
    if (!slot || !/\.ipynb$/i.test(path)) return null;
    return `${COLAB}/github/${slot.owner}/${slot.name}/blob/${slot.ref}/${path}`;
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  // no javascript:/data: — only real http(s) targets
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();

  if (host === "colab.research.google.com") return url.href;

  if (host === "github.com") {
    const [owner, name, kind, ...rest] = url.pathname.split("/").filter(Boolean);
    // github.com/<owner>/<repo>/blob/<ref>/<path>.ipynb
    if (!owner || !name || (kind !== "blob" && kind !== "tree") || rest.length < 2) return null;
    return `${COLAB}/github/${owner}/${name}/blob/${rest.join("/")}`;
  }

  if (host === "gist.github.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const id = parts[parts.length - 1];
    if (!id) return null;
    const user = parts.length === 2 ? parts[0] : "";
    return `${COLAB}/gist/${user ? `${user}/` : ""}${id}`;
  }

  if (host === "drive.google.com") {
    const id = url.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ?? url.searchParams.get("id");
    return id ? `${COLAB}/drive/${id}` : null;
  }

  return null;
}

const DIRECTIVE = /^\s*:::\s*colab\b\s*(.*)$/i;

/** `:::colab <url-or-path> [Notebook name]` → a link, or null if unusable. */
export function parseColabDirective(line: string): ColabLink | null {
  const match = line.match(DIRECTIVE);
  if (!match) return null;
  const [target = "", ...label] = match[1].trim().split(/\s+/);
  const href = colabHref(target);
  if (!href) return null;
  return { href, label: label.join(" ").trim() || "Google Colab notebook" };
}

const escapeText = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const escapeAttr = (s: string) => escapeText(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * The in-lesson card. Plain HTML because lessons are rendered to HTML by
 * `MarkdownContent`; it is a normal anchor, so it works with no JavaScript.
 */
export function colabCardHtml(link: ColabLink): string {
  return [
    `<div class="colab-card">`,
    `<div class="colab-card-text">`,
    `<p class="colab-card-kicker">Google Colab notebook</p>`,
    `<p class="colab-card-title">${escapeText(link.label)}</p>`,
    `</div>`,
    `<a class="btn btn-outline colab-card-link" href="${escapeAttr(link.href)}" target="_blank" rel="noopener noreferrer">Open in Colab</a>`,
    `</div>`,
  ].join("");
}
