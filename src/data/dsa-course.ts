import type { LessonSeed, SectionSeed } from "./course-types";

/**
 * Data structures & algorithms, from zero.
 *
 * Ordering matters: each lesson only uses ideas from earlier lessons, and every
 * lesson follows the same shape — plain-language idea, worked code, complexity,
 * an animated visualizer, then a challenge graded by visible tests.
 *
 * Exercises run JavaScript through /api/runCode (see `exerciseLanguage` on the
 * course in courses.ts), so every sample here is executable JS.
 */

const md = (raw: string) =>
  raw
    // Only whole-line markers are fences, so code that contains @@ stays intact.
    .replace(/^@@([a-z0-9+#.-]*)[ \t]*$/gm, (_, lang: string) => "```" + lang)
    .replace(/~~([^~\n]+)~~/g, "`$1`");

const READ = `const raw = require("fs").readFileSync(0, "utf8").trim();
const lines = raw.split("\\n");`;

// ───────────────────────────── 01 · getting started ─────────────────────────

export const DSA_START: SectionSeed = {
  id: "dsa-start",
  title: "Start here: ideas & searching",
  lessons: [
    {
      id: "dsa-mental-model",
      title: "What DSA is, and what O(n) actually means",
      minutes: 8,
      visualizer: "array-scan",
      md: md(String.raw`# Two ideas, one course

A **data structure** is how you keep the data: a list, a stack, a table.
An **algorithm** is the steps you take on it: search, sort, count.

Neither is hard alone. The skill is picking the pair that fits the problem, and
the only honest way to compare two options is to count the work they do.

## Start with something you already write

@@js
// Count how many numbers are even — one pass over the array.
function countEven(nums) {
  let count = 0;
  for (const n of nums) {
    if (n % 2 === 0) count++;
  }
  return count;
}
@@

Five numbers, five checks. Fifty numbers, fifty checks. The loop touches every
element once, so we say the time grows **linearly** with the input: O(n).

Now compare it with this:

@@js
// Every pair of numbers — two nested loops.
function allPairs(nums) {
  const pairs = [];
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < nums.length; j++) {
      pairs.push([nums[i], nums[j]]);
    }
  }
  return pairs;
}
@@

The inner loop runs n times for each of the n outer steps, so the work is n × n.

| n (elements) | one pass (n) | every pair (n²) |
|---|---|---|
| 10 | 10 | 100 |
| 100 | 100 | 10,000 |
| 1,000 | 1,000 | 1,000,000 |
| 10,000 | 10,000 | 100,000,000 |

At n = 10,000 the second one does a hundred million steps for a problem the
first solves in ten thousand. That gap is the whole reason this subject exists.

## Reading Big-O without the maths

Big-O describes **how the work grows**, not how many milliseconds it takes.

- Drop constants: O(2n) and O(n) are the same shape — both double when n doubles.
- Keep the biggest term: O(n² + n) is O(n²), because n² dominates.
- Nested loops over the same data usually multiply: n × n = n².
- Halving the input each step gives a log: n → n/2 → n/4 … takes log₂ n steps.

| Growth | Name | Feels like |
|---|---|---|
| O(1) | constant | instant, whatever n is |
| O(log n) | logarithmic | 1,000,000 items in ~20 steps |
| O(n) | linear | one look per item |
| O(n log n) | linearithmic | a good sort |
| O(n²) | quadratic | fine at 100, painful at 10,000 |
| O(2ⁿ) | exponential | only for tiny n |

Space works the same way: an extra array of n numbers costs O(n) memory.

## The loop you will write most

@@js
function countEven(nums) {
  let count = 0;
  for (const n of nums) {
    if (n % 2 === 0) count++;
  }
  return count;
}

console.log(countEven([1, 2, 4, 7, 8])); // 3
@@

> **Habit:** before you write a loop, say out loud what it costs. "This is one
> pass, so O(n)" or "this is a loop inside a loop, so O(n²)". Naming it early is
> how you notice a slow solution before it ships.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Two nested loops, each running over all n elements. What is the time complexity?",
          answers: ["o(n^2)", "o(n²)", "n^2", "n²", "quadratic", "o(n*n)"],
          placeholder: "e.g. O(n)",
          hint: "The inner loop runs n times for every one of the n outer steps.",
          explanation:
            "n × n = n². That is why the same problem can take 10 steps or 100,000,000 steps depending on the approach.",
        },
        {
          type: "challenge",
          problem:
            "**Sum a list** — read n, then n numbers, and print their sum in a single pass.\n\n**Input** — line 1: n; line 2: n numbers separated by spaces.\n**Output** — their sum.\n\nExample: `5` then `3 1 4 1 5` → `14`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);

// TODO: one loop, add every number, print the total
`,
          tests: [
            { input: "5\n3 1 4 1 5", expected: "14", label: "5 numbers → 14" },
            { input: "1\n7", expected: "7", label: "single number → 7" },
            { input: "4\n-2 10 0 3", expected: "11", label: "negatives allowed → 11" },
          ],
          hint: "`let total = 0; for (const x of nums) total += x; console.log(total);`",
        },
      ],
    },
    {
      id: "dsa-arrays",
      title: "Arrays: the container everything else is built on",
      minutes: 8,
      visualizer: "array-scan",
      md: md(String.raw`# One block of memory, numbered

An array stores elements back to back, so ~~values[i]~~ is a calculation, not a
search: the machine jumps straight to the slot. That is why reading by index is
O(1) while finding a value is O(n).

## What costs what

| Operation | Cost | Why |
|---|---|---|
| read ~~a[i]~~ | O(1) | address arithmetic |
| write ~~a[i] = x~~ | O(1) | same slot |
| find a value | O(n) | you have to look |
| push at the end | O(1)* | *amortised growth |
| insert/remove in the middle | O(n) | everything after it shifts |
| loop over all | O(n) | one visit each |

Inserting at position 0 in a 10,000-element array moves 10,000 elements. Appending
to the end usually moves none. That single fact explains a lot of API design.

## A full example: min and max in one pass

@@js
function minMax(nums) {
  let min = nums[0];
  let max = nums[0];

  for (const n of nums) {
    if (n < min) min = n;
    if (n > max) max = n;
  }

  return { min, max };
}

console.log(minMax([3, 1, 4, 1, 5])); // { min: 1, max: 5 }
@@

Two comparisons per element, still one pass: O(n) time, O(1) extra space.

## The three mistakes beginners make

1. **Off by one.** The last index is ~~nums.length - 1~~, never ~~nums.length~~.
2. **Mutating while looping.** Removing items during a ~~for~~ loop skips elements.
3. **Copying when you meant to read.** ~~slice~~ copies; ~~a[i]~~ does not.

@@js
const values = [10, 20, 30];

console.log(values.length);      // 3
console.log(values[0]);          // 10
console.log(values[values.length - 1]); // 30

// A copy, sorted — the original is untouched.
const sorted = [...values].sort((a, b) => a - b);
console.log(sorted, values);
@@

> **Rule:** reach for an array first. It is the fastest thing to read, the
> simplest to reason about, and every other structure in this course exists
> because an array is genuinely bad at one specific job.`),
      exercises: [
        {
          type: "quiz",
          prompt: "For an array of length 5, what is the index of the last element?",
          answers: ["4"],
          snippet: "const a = [10, 20, 30, 40, 50];",
          placeholder: "the index",
          hint: "Indices start at 0, so the last one is length - 1.",
          explanation: "Indices run 0…4, so the last element is at `length - 1` = 4.",
        },
        {
          type: "challenge",
          problem:
            "**Min and max** — read n, then n numbers. Print the smallest and the largest, separated by a space, in a single pass.\n\n**Input** — line 1: n; line 2: n numbers.\n**Output** — `min max`.\n\nExample: `5` then `3 1 4 1 5` → `1 5`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);

// TODO: one pass, track the smallest and largest, print "min max"
`,
          tests: [
            { input: "5\n3 1 4 1 5", expected: "1 5", label: "3 1 4 1 5 → 1 5" },
            { input: "1\n7", expected: "7 7", label: "one value → 7 7" },
            { input: "4\n-2 0 9 4", expected: "-2 9", label: "negatives → -2 9" },
          ],
          hint: "Start both at `nums[0]`, then update each in the same loop.",
        },
      ],
    },
    {
      id: "dsa-linear-search",
      title: "Linear search: the honest baseline",
      minutes: 6,
      visualizer: "linear-search",
      md: md(String.raw`# Look at every element until you find it

Linear search is the algorithm you already know. Say it out loud properly and it
becomes the reference point you compare every clever algorithm against.

@@js
function linearSearch(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    if (nums[i] === target) return i;
  }
  return -1;
}

console.log(linearSearch([4, 8, 15, 16, 23, 42], 23)); // 4
console.log(linearSearch([4, 8, 15], 99));             // -1
@@

**Returning ~~-1~~ for "not found"** is a convention, not a law. What matters is
that the caller can tell the difference between index 0 and "missing" — so never
return ~~0~~ for a miss.

## Cost

- Best case: O(1) — the target is first.
- Worst case: O(n) — the target is last or absent.
- No sorting required, no extra memory, works on any list including a linked list.

That last point is why linear search is not obsolete: if the data is a stream, a
linked list, or a one-off lookup in 30 items, scanning is the right answer.

## When it is the wrong tool

@@text
10 items      → up to 10 checks      → fine
1,000 items   → up to 1,000 checks   → fine
1,000,000     → up to 1,000,000      → too slow, and it gets run constantly
@@

If the data is sorted, the next lesson turns a million checks into twenty. If it
is not sorted, the fix is either sort it once, or keep an index in a hash map.

> **Debug habit:** log the index and the value inside the loop when a search
> "fails". Nine times out of ten the bug is a strict ~~!==~~ versus ~~!=~~ or a
> target that is a string when the array holds numbers.`),
      exercises: [
        {
          type: "quiz",
          prompt: "What is the worst-case time complexity of linear search?",
          answers: ["o(n)", "linear", "o(n) time", "on"],
          placeholder: "e.g. O(n)",
          hint: "In the worst case you touch every element once.",
          explanation: "One pass over n elements, so the worst case is O(n).",
        },
        {
          type: "challenge",
          problem:
            "**Index or -1** — read n, then n numbers, then a target. Print the index of the first occurrence of the target, or `-1` if it is missing.\n\n**Input** — line 1: n; line 2: numbers; line 3: target.\n**Output** — the index, or `-1`.\n\nExample: `5`, `3 1 4 1 5`, `4` → `2`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);
const target = Number(lines[2]);

// TODO: return the first index of target, otherwise print -1
`,
          tests: [
            { input: "5\n3 1 4 1 5\n4", expected: "2", label: "target 4 → index 2" },
            { input: "5\n3 1 4 1 5\n9", expected: "-1", label: "missing → -1" },
            { input: "3\n3 1 4\n3", expected: "0", label: "index 0 must not look like 'missing'" },
          ],
          hint: "Loop with the index, `return i` on a match, and print -1 after the loop.",
        },
      ],
    },
    {
      id: "dsa-binary-search",
      title: "Binary search: cut the problem in half",
      minutes: 10,
      visualizer: "binary-search",
      md: md(String.raw`# The sorted array is the superpower

If the data is sorted, you do not have to look at everything. Compare with the
middle element: if it is too small, the answer cannot be anywhere to the left.

Twenty steps search a million items, because 2²⁰ is about a million.

## The algorithm

@@js
function binarySearch(sorted, target) {
  let lo = 0;
  let hi = sorted.length - 1;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);

    if (sorted[mid] === target) return mid;
    if (sorted[mid] < target) lo = mid + 1; // answer is to the right
    else hi = mid - 1;                      // answer is to the left
  }

  return -1;
}

console.log(binarySearch([4, 8, 15, 16, 23, 42], 23)); // 4
console.log(binarySearch([4, 8, 15, 16, 23, 42], 6));  // -1
@@

Four details do all the work:

1. ~~lo <= hi~~ (not ~~lo < hi~~), or a one-element range is never checked.
2. ~~mid~~ from ~~lo + hi~~, so the window really shrinks.
3. ~~mid + 1~~ and ~~mid - 1~~, or the loop spins forever when the window is 2 wide.
4. The array **must be sorted**. On unsorted data binary search returns confident
   nonsense.

## Cost

| | Linear search | Binary search |
|---|---|---|
| 10 items | 10 checks | 4 checks |
| 1,000 | 1,000 | 10 |
| 1,000,000 | 1,000,000 | 20 |

O(log n) time, O(1) space. Sorting first costs O(n log n), which is worth it only
if you then search many times.

## Off-by-one, live

@@js
// The window [lo, hi] is inclusive. Shrink it by exactly the part you ruled out.
while (lo <= hi) {
  const mid = Math.floor((lo + hi) / 2);
  if (sorted[mid] < target) lo = mid + 1;
  else hi = mid - 1;
}
@@

> **Testing habit:** always try a target that is smaller than everything, one that
> is larger than everything, and one that is missing from the middle. Those three
> cases catch nearly every binary search bug.`),
      exercises: [
        {
          type: "quiz",
          prompt: "About how many steps does binary search need for 1,000,000 sorted items?",
          answers: ["20", "about 20", "~20", "log2(1000000)", "20 steps"],
          placeholder: "a number",
          hint: "2¹⁰ ≈ 1,000, so count the doublings to a million.",
          explanation: "log₂(1,000,000) ≈ 20. Halving a million items twenty times leaves one.",
        },
        {
          type: "challenge",
          problem:
            "**Binary search** — read n, then n sorted numbers, then a target. Print the target's index or `-1`.\n\n**Input** — line 1: n; line 2: sorted numbers; line 3: target.\n**Output** — the index, or `-1`.\n\nExample: `6`, `1 3 5 7 9 11`, `7` → `3`",
          starterCode: `${READ}
const n = Number(lines[0]);
const sorted = lines[1].split(/\\s+/).map(Number);
const target = Number(lines[2]);

// TODO: lo/hi window, halve it each step, print the index or -1
`,
          tests: [
            { input: "6\n1 3 5 7 9 11\n7", expected: "3", label: "7 is at index 3" },
            { input: "6\n1 3 5 7 9 11\n1", expected: "0", label: "first element → 0" },
            { input: "6\n1 3 5 7 9 11\n6", expected: "-1", label: "missing → -1" },
          ],
          hint: "`while (lo <= hi)`, compare `sorted[mid]` with the target, move `lo`/`hi` past `mid`.",
        },
      ],
    },
  ],
};

// ───────────────────────────────── sorting ─────────────────────────────────

export const DSA_SORTING: SectionSeed = {
  id: "dsa-sorting",
  title: "Sorting: from n² to n log n",
  lessons: [
    {
      id: "dsa-bubble-sort",
      title: "Bubble sort: the first sort everyone writes",
      minutes: 8,
      visualizer: "bubble-sort",
      md: md(String.raw`# Compare neighbours, swap, repeat

Bubble sort walks the array comparing each pair of neighbours. The biggest value
"sinks" to the end on every pass, so each pass can stop one element earlier.

It is slow. It is also the clearest sort to read, which makes it a good first one.

## The code

@@js
function bubbleSort(nums) {
  const a = [...nums]; // never surprise the caller

  for (let pass = 0; pass < a.length - 1; pass++) {
    let swapped = false;

    for (let j = 0; j < a.length - 1 - pass; j++) {
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swapped = true;
      }
    }

    if (!swapped) break; // already sorted — stop early
  }

  return a;
}

console.log(bubbleSort([5, 1, 4, 2, 8])); // [1, 2, 4, 5, 8]
@@

## Why each pass works

After one full pass the largest value has been compared with everything and
swapped to the last position. After two passes the last two positions are final.
So pass ~~p~~ can ignore the last ~~p~~ elements.

@@text
[5, 1, 4, 2, 8]
[1, 4, 2, 5, 8]   ← 8 is final
[1, 2, 4, 5, 8]   ← 5 is final
[1, 2, 4, 5, 8]   ← nothing swapped, stop
@@

## Cost

- Time: O(n²) comparisons in the worst and average case, O(n) if already sorted
  (thanks to the ~~swapped~~ flag).
- Space: O(1) — it sorts in place.
- Stable: equal values keep their original order.

## When to use it

Almost never in production — ~~Array.prototype.sort~~ beats it. Use it to learn
the shape of a sort: pass, compare, swap, shrink the window.

> **Watch out:** the inner bound is ~~a.length - 1 - pass~~. Forget the
> ~~- pass~~ and the sort still works, just with pointless comparisons. Forget
> the ~~- 1~~ and ~~a[j + 1]~~ walks off the end.`),
      exercises: [
        {
          type: "quiz",
          prompt: "What is bubble sort's worst-case time complexity?",
          answers: ["o(n^2)", "o(n²)", "n^2", "quadratic", "o(n2)"],
          placeholder: "e.g. O(n log n)",
          hint: "Two nested loops over the array.",
          explanation: "About n passes with about n comparisons each: O(n²).",
        },
        {
          type: "challenge",
          problem:
            "**Sort it** — read n, then n numbers, and print them in ascending order separated by spaces.\n\nAny correct sort is accepted. Bubble sort is the one this lesson taught.\n\n**Input** — line 1: n; line 2: n numbers.\n**Output** — sorted numbers, space separated.\n\nExample: `5` then `5 1 4 2 8` → `1 2 4 5 8`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);

// TODO: sort ascending, print space separated
`,
          tests: [
            { input: "5\n5 1 4 2 8", expected: "1 2 4 5 8", label: "5 1 4 2 8" },
            { input: "3\n3 2 1", expected: "1 2 3", label: "reversed" },
            { input: "4\n-1 5 -3 0", expected: "-3 -1 0 5", label: "negatives" },
          ],
          hint: "`nums.sort((a, b) => a - b).join(\" \")` — or write the two loops yourself.",
        },
      ],
    },
    {
      id: "dsa-insertion-sort",
      title: "Insertion sort: sorting the way you sort cards",
      minutes: 9,
      visualizer: "insertion-sort",
      md: md(String.raw`# Keep the left side sorted

Hold the first card. Take the next card and slide it left until it fits. Repeat.
At every moment the left part of the array is sorted and the right part is not.

This is the sort people actually use by hand, and it is genuinely good on
nearly-sorted data.

## The code

@@js
function insertionSort(nums) {
  const a = [...nums];

  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;

    // shift bigger values right, making a hole for key
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j--;
    }

    a[j + 1] = key;
  }

  return a;
}

console.log(insertionSort([5, 2, 4, 6, 1])); // [1, 2, 4, 5, 6]
@@

Read the inner loop carefully: it does not swap. It **shifts** values one slot
right and leaves a gap, then writes the key once. That is why insertion sort
moves data less than bubble sort.

## Counting the work

The number of shifts equals the number of **inversions** — pairs that are out of
order. Sorted input → 0 shifts, O(n). Reversed input → n(n-1)/2 shifts, O(n²).

@@text
[5, 2, 4, 6, 1]

i=1  key=2   shift 5         → [2, 5, 4, 6, 1]
i=2  key=4   shift 5         → [2, 4, 5, 6, 1]
i=3  key=6   nothing to move → [2, 4, 5, 6, 1]
i=4  key=1   shift 6,5,4,2   → [1, 2, 4, 5, 6]
@@

## Cost and character

- Time: O(n²) worst and average, O(n) best (already sorted).
- Space: O(1), stable, and fast for small arrays — real libraries switch to it
  for tiny slices inside quicksort.

> **Rule of thumb:** insertion sort is the right choice when n is small or the
> data is nearly sorted. Otherwise reach for merge sort or the built-in sort.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Insertion sort on an array that is already sorted runs in what time?",
          answers: ["o(n)", "linear", "o(n) time", "on"],
          placeholder: "e.g. O(n²)",
          hint: "The inner loop never shifts anything.",
          explanation: "One comparison per element and zero shifts, so a single pass: O(n).",
        },
        {
          type: "challenge",
          problem:
            "**Sort and count shifts** — sort the numbers with insertion sort, then report how many shifts it took.\n\n**Input** — line 1: n; line 2: n numbers.\n**Output** — line 1: sorted numbers separated by spaces; line 2: the number of shifts.\n\nExample: `3` then `3 2 1` → `1 2 3` then `3`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);

let shifts = 0;

// TODO: insertion sort, counting every shift, then print the array and shifts
`,
          tests: [
            { input: "5\n5 2 4 6 1", expected: "1 2 4 5 6\n6", label: "5 2 4 6 1 → 6 shifts" },
            { input: "3\n1 2 3", expected: "1 2 3\n0", label: "already sorted → 0 shifts" },
            { input: "4\n2 1 4 3", expected: "1 2 3 4\n2", label: "two swaps → 2 shifts" },
          ],
          hint: "Inside `while (j >= 0 && a[j] > key)`, add `shifts++` each time you shift.",
        },
      ],
    },
    {
      id: "dsa-merge-sort",
      title: "Merge sort: divide, then combine",
      minutes: 11,
      visualizer: "merge-sort",
      md: md(String.raw`# Sorting by splitting the problem

Merge sort does not try to sort n elements. It splits them in half, sorts each
half the same way, then merges two sorted halves into one sorted run.

Splitting until single elements is trivial, so the real work is the merge.

## The merge step

Two sorted lists, one output list: repeatedly take the smaller front element.

@@js
function merge(left, right) {
  const out = [];
  let i = 0;
  let j = 0;

  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) out.push(left[i++]);
    else out.push(right[j++]);
  }

  // one side is exhausted; the rest is already sorted
  while (i < left.length) out.push(left[i++]);
  while (j < right.length) out.push(right[j++]);

  return out;
}

console.log(merge([3, 27], [9, 38])); // [3, 9, 27, 38]
@@

Merging is O(n) because each element is copied exactly once.

## The recursion

@@js
function mergeSort(nums) {
  if (nums.length <= 1) return nums; // base case

  const mid = Math.floor(nums.length / 2);
  const left = mergeSort(nums.slice(0, mid));
  const right = mergeSort(nums.slice(mid));

  return merge(left, right);
}

console.log(mergeSort([38, 27, 43, 3, 9, 82])); // [3, 9, 27, 38, 43, 82]
@@

Two lines of recursion, one base case, one merge. The whole algorithm.

## Where n log n comes from

@@text
level 0:  1 array  of n      → merge cost n
level 1:  2 arrays of n/2    → merge cost n
level 2:  4 arrays of n/4    → merge cost n
...
level log n: n arrays of 1   → stop
@@

Each level costs O(n) and there are log₂ n levels, so O(n log n) — at 10,000
elements that is about 130,000 operations instead of 100,000,000.

## Cost and trade-offs

- Time: O(n log n) always — best, average and worst.
- Space: O(n) for the merged copies. That is the price; quicksort avoids it but
  can degrade to O(n²).
- Stable: yes, if the merge uses ~~<=~~ (as above).

> **Practical note:** ~~Array.prototype.sort~~ in modern engines is Timsort,
> which is a merge sort with an insertion-sort fast path. Writing your own is for
> understanding, not for shipping.`),
      exercises: [
        {
          type: "quiz",
          prompt: "What is merge sort's time complexity in the worst case?",
          answers: ["o(n log n)", "n log n", "o(nlogn)", "o(n log(n))"],
          placeholder: "e.g. O(n²)",
          hint: "log n levels, each costing n.",
          explanation: "Every level merges n elements and there are log₂ n levels: O(n log n).",
        },
        {
          type: "challenge",
          problem:
            "**Sort a bigger list** — read n, then n numbers (up to 100,000), and print them ascending.\n\nUse a divide-and-conquer sort, or the built-in one.\n\n**Input** — line 1: n; line 2: n numbers.\n**Output** — sorted, space separated.\n\nExample: `6` then `38 27 43 3 9 82` → `3 9 27 38 43 82`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);

// TODO: divide and merge (or a built-in sort), then print
`,
          tests: [
            { input: "6\n38 27 43 3 9 82", expected: "3 9 27 38 43 82", label: "mixed values" },
            { input: "8\n8 7 6 5 4 3 2 1", expected: "1 2 3 4 5 6 7 8", label: "reversed, 8 items" },
            { input: "5\n5 5 1 5 1", expected: "1 1 5 5 5", label: "duplicates" },
          ],
          hint: "Merge sort: split at `mid`, sort each half recursively, merge the two sorted halves.",
        },
      ],
    },
    {
      id: "dsa-two-pointers",
      title: "Two pointers: one pass instead of a nested loop",
      minutes: 9,
      visualizer: "two-pointers",
      md: md(String.raw`# Two indices, one walk

Many "find a pair" problems start as two nested loops: for each element, look for
a partner. That is O(n²). When the array is sorted, two pointers make it O(n).

## The pattern

One pointer at the start, one at the end. Move exactly one of them per step,
based on the comparison. Every move eliminates a whole row of possibilities.

@@js
function hasPairSum(sorted, target) {
  let lo = 0;
  let hi = sorted.length - 1;

  while (lo < hi) {
    const sum = sorted[lo] + sorted[hi];

    if (sum === target) return true;
    if (sum < target) lo++; // too small: increase the smaller side
    else hi--;              // too big: decrease the larger side
  }

  return false;
}

console.log(hasPairSum([1, 2, 4, 7, 11], 9));  // true  (2 + 7)
console.log(hasPairSum([1, 2, 4, 7, 11], 20)); // false
@@

Why it works: if the largest possible partner still gives a sum that is too
small, the current ~~lo~~ cannot be part of any answer, so it can be dropped.

## The other two-pointer shapes

| Shape | Pointers | Typical problem |
|---|---|---|
| Opposing ends | ~~lo 0, hi n-1~~ | pair sums, palindromes, reverse |
| Fast and slow | both from 0 | cycle detection, middle of a list |
| Two arrays | one each | merge, intersection, subsequence |

## Removing duplicates in place

Same idea, writing forward while reading forward:

@@js
function dedupe(sorted) {
  let write = 0;

  for (let read = 1; read < sorted.length; read++) {
    if (sorted[read] !== sorted[write]) {
      write++;
      sorted[write] = sorted[read];
    }
  }

  return sorted.slice(0, write + 1);
}

console.log(dedupe([1, 1, 2, 3, 3, 3])); // [1, 2, 3]
@@

## Cost

O(n) time, O(1) space — no hash map, no copy. The only requirement is order.

> **Ask early:** "is this array sorted?" It is the difference between O(n²) and
> O(n), and sorting costs O(n log n) once.`),
      exercises: [
        {
          type: "quiz",
          prompt: "The opposing-ends two-pointer scan over a sorted array runs in what time?",
          answers: ["o(n)", "linear", "o(n) time", "on"],
          placeholder: "e.g. O(n²)",
          hint: "The pointers move toward each other and never go back.",
          explanation: "Each step moves one pointer inward, so at most n steps total: O(n).",
        },
        {
          type: "challenge",
          problem:
            "**Pair sum** — read n, then n sorted numbers, then a target. Print `yes` if any two numbers add up to the target, otherwise `no`.\n\nUse two pointers, not a nested loop.\n\n**Input** — line 1: n; line 2: sorted numbers; line 3: target.\n**Output** — `yes` or `no`.\n\nExample: `5`, `1 2 4 7 11`, `9` → `yes`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);
const target = Number(lines[2]);

// TODO: lo/hi pointers, print "yes" or "no"
`,
          tests: [
            { input: "5\n1 2 4 7 11\n9", expected: "yes", label: "2 + 7 = 9" },
            { input: "5\n1 2 4 7 11\n20", expected: "no", label: "no pair → no" },
            { input: "4\n0 0 3 4\n0", expected: "yes", label: "duplicate zeros count" },
          ],
          hint: "`while (lo < hi)` with `lo++` / `hi--` based on the sum — print the answer after the loop.",
        },
      ],
    },
  ],
};

// ──────────────────────────── structures & graphs ──────────────────────────

export const DSA_STRUCTURES: SectionSeed = {
  id: "dsa-structures",
  title: "Structures: stacks, queues, maps & DP",
  lessons: [
    {
      id: "dsa-stack",
      title: "Stacks: last in, first out",
      minutes: 8,
      visualizer: "stack",
      md: md(String.raw`# A pile, not a line

A stack only lets you touch the **top**: push adds, pop removes the most recent
item, peek looks without removing. Last in, first out.

That one restriction makes a stack the right tool for anything nested: brackets,
undo history, the call stack, browser back.

## The code

@@js
const stack = [];

stack.push(3);
stack.push(7);
stack.push(12);

console.log(stack.pop());  // 12 — the last one added
console.log(stack.at(-1)); // 7 — peek
console.log(stack.length); // 2
@@

Every operation is O(1). An array is already a perfect stack — push and pop work
on the end, where nothing has to shift.

## Balanced brackets

The classic interview problem, and the cleanest use of a stack:

@@js
function isBalanced(text) {
  const pairs = { ")": "(", "]": "[", "}": "{" };
  const open = [];

  for (const ch of text) {
    if (ch === "(" || ch === "[" || ch === "{") {
      open.push(ch);
    } else if (ch in pairs) {
      if (open.pop() !== pairs[ch]) return false;
    }
  }

  return open.length === 0;
}

console.log(isBalanced("{[()]}")); // true
console.log(isBalanced("([)]"));   // false — crossed, not nested
console.log(isBalanced("{[]"));    // false — never closed
@@

Three checks matter: a closer with the wrong opener, a closer with nothing open,
and leftovers at the end.

## Where stacks show up

| Stack | Real use |
|---|---|
| Call stack | function calls, recursion depth |
| Undo stack | editor history |
| Monotonic stack | "next greater element" in O(n) |
| Expression stack | parsing maths and code |

> **Overflow warning:** recursion has no special power — a recursive function uses
> the same call stack. One million levels deep is a stack overflow, not a big-O
> win.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Which end of a stack do push and pop use?",
          answers: ["top", "the top", "top of the stack"],
          placeholder: "one word",
          hint: "That is what makes it last-in, first-out.",
          explanation: "Both act on the top: the newest element is the first one removed.",
        },
        {
          type: "challenge",
          problem:
            "**Balanced brackets** — read one line and print `yes` if every bracket is closed in the right order, otherwise `no`.\n\nBrackets are `()`, `[]` and `{}`. Other characters are ignored.\n\n**Input** — one line of text.\n**Output** — `yes` or `no`.\n\nExample: `{[()]}` → `yes`",
          starterCode: `const text = require("fs").readFileSync(0, "utf8").trim();

// TODO: push openers, pop on closers, check the pairing and the leftovers
`,
          tests: [
            { input: "{[()]}", expected: "yes", label: "nested correctly" },
            { input: "([)]", expected: "no", label: "crossed brackets" },
            { input: "{[]", expected: "no", label: "one left open" },
          ],
          hint: "Map each closer to its opener, then `open.pop() !== pairs[ch]` fails fast.",
        },
      ],
    },
    {
      id: "dsa-queue",
      title: "Queues: first in, first out",
      minutes: 9,
      visualizer: "queue",
      md: md(String.raw`# A line of people

A queue adds at the **back** and removes from the **front**. Oldest first. It is
the structure behind task schedulers, print spoolers, rate limiters and breadth-
first search.

## The code

@@js
const queue = [];

queue.push(3);      // enqueue
queue.push(7);
queue.push(12);

console.log(queue.shift()); // 3 — the first one added

queue.push(20);
console.log(queue);         // [7, 12, 20]
@@

~~push~~ and ~~shift~~ give you the behaviour for free. One caveat: ~~shift~~ on a
large array is O(n) because everything moves left. For big queues use a **head
index** instead, or a linked list.

@@js
// O(1) dequeue with a head index
class Queue {
  constructor() {
    this.items = [];
    this.head = 0;
  }

  enqueue(value) {
    this.items.push(value);
  }

  dequeue() {
    if (this.head >= this.items.length) return undefined;
    const value = this.items[this.head];
    this.head++;
    return value;
  }

  get size() {
    return this.items.length - this.head;
  }
}
@@

## Breadth-first search, in one idea

BFS explores a graph level by level: put the start in a queue, then repeatedly
take the front node and push its unvisited neighbours to the back.

@@js
function bfs(start, graph) {
  const queue = [start];
  const seen = new Set([start]);

  while (queue.length) {
    const node = queue.shift();
    for (const next of graph[node] ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next); // discovered now, explored later
      }
    }
  }

  return [...seen];
}
@@

A stack here would give depth-first order, a queue gives level order. One data
structure, two algorithms.

> **Pick by behaviour:** newest first → stack. Oldest first → queue. You will
> use both these answers far more than you expect.`),
      exercises: [
        {
          type: "quiz",
          prompt: "A queue removes which element first?",
          answers: ["the first one added", "first", "the oldest", "first in", "first one"],
          placeholder: "describe the order",
          hint: "First in, first out.",
          explanation: "A queue is FIFO: the oldest element leaves first, like a real line.",
        },
        {
          type: "challenge",
          problem:
            "**Counting-out game** — n people stand in a circle numbered 1…n. Starting at person 1, count k people, remove that person, and continue from the next one. Print the removal order.\n\nA queue models the circle exactly: rotate k-1 times, then remove the front.\n\n**Input** — one line: `n k`.\n**Output** — the removal order, space separated.\n\nExample: `5 2` → `2 4 1 5 3`",
          starterCode: `const [n, k] = require("fs").readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);

const queue = Array.from({ length: n }, (_, i) => i + 1);
const order = [];

// TODO: rotate k-1 times, remove the front into order, repeat
`,
          tests: [
            { input: "5 2", expected: "2 4 1 5 3", label: "5 people, count 2" },
            { input: "1 1", expected: "1", label: "one person" },
            { input: "6 1", expected: "1 2 3 4 5 6", label: "count 1 removes in order" },
          ],
          hint: "For each removal: shift k-1 times (`queue.push(queue.shift())`), then push `queue.shift()` to `order`.",
        },
      ],
    },
    {
      id: "dsa-hash-maps",
      title: "Hash maps: O(1) lookups by key",
      minutes: 10,
      visualizer: "hash-map",
      md: md(String.raw`# Trade memory for speed

Searching an array is O(n). A hash map turns a key into a bucket number with a
hash function, so the value is where the key says it is — O(1) on average.

In JavaScript you already have two:

@@js
const counts = new Map();   // key → value, any key type
const seen = new Set();     // membership only

counts.set("a", 1);
counts.set("a", counts.get("a") + 1);

console.log(counts.get("a"));    // 2
console.log(counts.has("b"));    // false
console.log(seen.has(3));        // false
@@

A plain object works too, but ~~Map~~ is safer for keys like ~~"constructor"~~ and
keeps insertion order for iteration.

## The pattern that solves a hundred problems

@@js
function firstDuplicate(nums) {
  const seen = new Set();

  for (const n of nums) {
    if (seen.has(n)) return n; // second time we see it
    seen.add(n);
  }

  return -1;
}

console.log(firstDuplicate([2, 1, 2, 3, 1])); // 2
console.log(firstDuplicate([1, 2, 3, 4]));    // -1
@@

One pass, O(n) time and O(n) space. The nested-loop version is O(n²) with no
extra memory. That is the whole trade.

## Collisions, honestly

Two keys can hash to the same bucket. Real implementations keep a small list per
bucket and compare keys inside it, so lookup is O(1) **on average** and degrades
to O(n) if the hash is bad or the table is full. That is why engines resize.

| Operation | Average | Worst |
|---|---|---|
| insert | O(1) | O(n) |
| lookup | O(1) | O(n) |
| delete | O(1) | O(n) |

## Where they earn their keep

- Counting: frequencies of words, characters, votes.
- Deduplication: have I seen this id before?
- Caching: memo tables, request dedupe.
- Grouping: build buckets, then process each.

> **Remember:** a hash map has no order. If you need sorted keys, you need a
> sorted structure, not a map.`),
      exercises: [
        {
          type: "quiz",
          prompt: "What is the average lookup time in a hash map?",
          answers: ["o(1)", "constant", "constant time", "o(1) time"],
          placeholder: "e.g. O(log n)",
          hint: "The key computes its own location.",
          explanation: "Average O(1): the hash points at the bucket, and only collisions add work.",
        },
        {
          type: "challenge",
          problem:
            "**First duplicate** — read n, then n numbers. Print the first value that appears twice, or `-1` if every value is unique.\n\nDo it in one pass with a Set.\n\n**Input** — line 1: n; line 2: n numbers.\n**Output** — the repeated value, or `-1`.\n\nExample: `5` then `2 1 2 3 1` → `2`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);

// TODO: one pass with a Set, print the first repeat or -1
`,
          tests: [
            { input: "5\n2 1 2 3 1", expected: "2", label: "2 repeats first" },
            { input: "4\n1 2 3 4", expected: "-1", label: "all unique" },
            { input: "3\n7 7 7", expected: "7", label: "same value three times" },
          ],
          hint: "`if (seen.has(x)) { console.log(x); return; }` then `seen.add(x)`.",
        },
      ],
    },
    {
      id: "dsa-recursion-dp",
      title: "Recursion & memoization: the last level",
      minutes: 11,
      visualizer: "dp-fib",
      md: md(String.raw`# A function that calls itself

Recursion is not advanced. It is a loop written as "solve the smaller version of
the same problem, then combine". Two things must be true:

1. A **base case** that returns without recursing.
2. Every call moves **closer** to that base case.

@@js
function factorial(n) {
  if (n <= 1) return 1;        // base case
  return n * factorial(n - 1); // smaller problem
}

console.log(factorial(5)); // 120
@@

## The cost you cannot see

@@js
function fib(n) {
  if (n <= 1) return n;
  return fib(n - 1) + fib(n - 2);
}

console.log(fib(30)); // 832040 — but it did ~2.7 million calls
@@

Each call branches into two more. The work doubles per level: O(2ⁿ). ~~fib(50)~~
would run longer than you are willing to wait.

## Memoization: compute each value once

@@js
function fibFast(n, memo = new Map()) {
  if (n <= 1) return n;
  if (memo.has(n)) return memo.get(n);

  const value = fibFast(n - 1, memo) + fibFast(n - 2, memo);
  memo.set(n, value);
  return value;
}

console.log(fibFast(50)); // 12586269025, instantly
@@

Same recursion, one cache. Exponential becomes O(n).

## Bottom-up instead of top-down

@@js
function fibTable(n) {
  const table = [0, 1];

  for (let i = 2; i <= n; i++) {
    table[i] = table[i - 1] + table[i - 2];
  }

  return table[n];
}

console.log(fibTable(50)); // 12586269025
@@

No recursion, no stack overflow, and only two values actually matter:

@@js
function fibO1(n) {
  let a = 0;
  let b = 1;
  for (let i = 0; i < n; i++) {
    [a, b] = [b, a + b];
  }
  return a;
}
@@

## When DP is the answer

- The problem asks for a count, a minimum, a maximum, or "how many ways".
- The same subproblem is solved many times.
- A choice today affects the choices tomorrow.

Define the state, write the recurrence, then pick memoised recursion or a table.
That is the whole method — everything else is practice.

> **You made it:** arrays, searching, sorting, pointers, stacks, queues, maps and
> recursion are the working vocabulary of every later problem. Keep solving; the
> patterns repeat far more than they surprise.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Plain recursive fib is O(2ⁿ). With memoization, what does it become?",
          answers: ["o(n)", "linear", "o(n) time", "on"],
          placeholder: "e.g. O(n²)",
          hint: "Each n is computed exactly once.",
          explanation: "Every value is computed once and cached, so the work is O(n) (O(n) memory for the table).",
        },
        {
          type: "challenge",
          problem:
            "**Fibonacci, fast** — read n and print the n-th Fibonacci number using fib(0) = 0, fib(1) = 1.\n\nUse memoization or a table — the plain recursion is too slow for large n.\n\n**Input** — one line: n.\n**Output** — fib(n).\n\nExample: `10` → `55`",
          starterCode: `const n = Number(require("fs").readFileSync(0, "utf8").trim());

// TODO: memoized recursion or a bottom-up table, then print fib(n)
`,
          tests: [
            { input: "10", expected: "55", label: "fib(10) = 55" },
            { input: "1", expected: "1", label: "fib(1) = 1" },
            { input: "30", expected: "832040", label: "fib(30) = 832040" },
          ],
          hint: "`const t = [0, 1]; for (let i = 2; i <= n; i++) t[i] = t[i-1] + t[i-2];`",
        },
      ],
    },
  ],
};
