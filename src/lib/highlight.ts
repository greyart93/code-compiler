import hljsCommon from "highlight.js/lib/common";
import cpp from "highlight.js/lib/languages/cpp";
import dart from "highlight.js/lib/languages/dart";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import nginx from "highlight.js/lib/languages/nginx";
import scala from "highlight.js/lib/languages/scala";
import typescript from "highlight.js/lib/languages/typescript";
import { common, createLowlight } from "lowlight";

/**
 * One highlight.js instance for the whole app.
 *
 * `common` covers the playground languages but not the ones our own guides are
 * written in — a ```dockerfile fence used to render as flat text. Register the
 * extras once here instead of per component, so the editor and the reader agree.
 */
export const hljs = hljsCommon;
hljs.registerLanguage("dockerfile", dockerfile);
hljs.registerLanguage("nginx", nginx);
hljs.registerLanguage("dart", dart);
hljs.registerLanguage("scala", scala);
// our language keys are not all hljs names: playground uses `c_cpp` for C++,
// and TSX has no grammar of its own (typescript is the closest match).
hljs.registerLanguage("c_cpp", cpp);
hljs.registerLanguage("tsx", typescript);

export const lowlight = createLowlight(common);
lowlight.register({ dockerfile, nginx, dart, scala, c_cpp: cpp });

/** Languages we can highlight, in menu order. `plaintext` means "no colour". */
export const HIGHLIGHT_LANGS = [
  "plaintext",
  "javascript",
  "typescript",
  "jsx",
  "html",
  "css",
  "json",
  "yaml",
  "sql",
  "bash",
  "shell",
  "dockerfile",
  "nginx",
  "python",
  "java",
  "go",
  "rust",
  "c",
  "cpp",
  "csharp",
  "php",
  "ruby",
  "lua",
  "kotlin",
  "dart",
  "swift",
  "r",
  "scala",
  "perl",
  "markdown",
  "xml",
] as const;
