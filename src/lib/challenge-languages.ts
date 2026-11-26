/**
 * Languages a learner can solve a coding challenge in.
 *
 * The DSA track authors its challenges in JavaScript, but the same problem can
 * be solved in Python, Java or C++. Each runnable language needs a starter that
 * reads the challenge input the same way (line 1: n, line 2: n values), because
 * the tests feed raw stdin and compare stdout.
 */

export const CHALLENGE_LANGUAGES = [
  { value: "javascript", label: "JavaScript", short: "JS" },
  { value: "python", label: "Python", short: "Py" },
  { value: "java", label: "Java", short: "Java" },
  { value: "c_cpp", label: "C++", short: "C++" },
] as const;

export type ChallengeLanguage = (typeof CHALLENGE_LANGUAGES)[number]["value"];

export function isChallengeLanguage(value: string): value is ChallengeLanguage {
  return CHALLENGE_LANGUAGES.some((l) => l.value === value);
}

const PYTHON_STARTER = `import sys

raw = sys.stdin.read().strip()
lines = raw.split("\\n")
n = int(lines[0])
nums = list(map(int, lines[1].split()))

# TODO: solve it, then print the answer
print(nums)
`;

const JAVA_STARTER = `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        StringTokenizer st = new StringTokenizer(in.readLine());
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = Integer.parseInt(st.nextToken());

        // TODO: solve it, then print the answer
    }
}
`;

const CPP_STARTER = `#include <iostream>
#include <vector>
#include <string>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> nums(n);
    for (int &x : nums) cin >> x;

    // TODO: solve it, then print the answer
    return 0;
}
`;

/** Starter code for a language: JS keeps the lesson's own starter. */
export function starterForLanguage(language: string, javascriptStarter: string): string {
  switch (language) {
    case "python":
      return PYTHON_STARTER;
    case "java":
      return JAVA_STARTER;
    case "c_cpp":
      return CPP_STARTER;
    default:
      return javascriptStarter;
  }
}
