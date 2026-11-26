/**
 * Shared runner for lesson coding challenges.
 *
 * Both the inline challenge card and the full-screen workspace grade the same
 *way: run the learner's code once per visible test case and compare stdout with
 * the expected output.
 */

export type ChallengeTest = { input?: string; expected: string; label?: string };

export type ChallengeResult = {
  label: string;
  expected: string;
  actual: string;
  pass: boolean;
};

/** trailing whitespace and line endings should never fail a correct answer */
export const normalizeOutput = (s: string) =>
  s
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();

export async function runCode(code: string, language: string, input: string): Promise<string> {
  const res = await fetch("/api/runCode", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, language, input }),
  });
  const data = await res.json();
  const stdout: string = data?.data?.stdout ?? "";
  const stderr: string = data?.data?.stderr ?? "";
  if (stderr) throw new Error(stderr);
  return stdout;
}

export async function runChallengeTests(
  code: string,
  language: string,
  tests: ChallengeTest[]
): Promise<ChallengeResult[]> {
  const out: ChallengeResult[] = [];
  for (const t of tests) {
    try {
      const actual = await runCode(code, language, t.input ?? "");
      out.push({
        label: t.label ?? t.input ?? "",
        expected: t.expected,
        actual,
        pass: normalizeOutput(actual) === normalizeOutput(t.expected),
      });
    } catch (e) {
      out.push({
        label: t.label ?? t.input ?? "",
        expected: t.expected,
        actual: e instanceof Error ? e.message : "Run failed",
        pass: false,
      });
    }
  }
  return out;
}
