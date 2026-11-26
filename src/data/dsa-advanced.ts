import type { SectionSeed } from "./course-types";

/**
 * DSA level 2: trees, heaps and graphs.
 *
 * Same shape as the first DSA sections — idea, code, complexity, an animated
 * visualizer and a challenge graded by visible tests. Exercises run JavaScript
 * through /api/runCode (see `exerciseLanguage` on the course in courses.ts).
 */

const md = (raw: string) =>
  raw
    // Only whole-line markers are fences, so code that contains @@ stays intact.
    .replace(/^@@([a-z0-9+#.-]*)[ \t]*$/gm, (_, lang: string) => "```" + lang)
    .replace(/~~([^~\n]+)~~/g, "`$1`");

const READ = `const raw = require("fs").readFileSync(0, "utf8").trim();
const lines = raw.split("\\n");`;

// ────────────────────────────────── trees ──────────────────────────────────

export const DSA_TREES: SectionSeed = {
  id: "dsa-trees",
  title: "Trees: hierarchy & search trees",
  lessons: [
    {
      id: "dsa-binary-trees",
      title: "Binary trees & the three DFS traversals",
      minutes: 10,
      visualizer: "tree-traversal",
      md: md(String.raw`# Hierarchy instead of a line

An array is flat. A tree adds structure: one **root**, and every node points to
children. In a **binary tree** each node has at most two: ~~left~~ and ~~right~~.

@@js
const node = { value: 4, left: null, right: null };
@@

That is the whole data type. The algorithms are recursion, because "a tree" is
"a node plus two smaller trees".

## The vocabulary

| Term | Meaning |
|---|---|
| root | the top node, no parent |
| leaf | a node with no children |
| depth | edges from the root down to a node |
| height | the longest path from the root to a leaf |
| subtree | any node plus everything under it |

A node with one child is still a valid binary tree. A **balanced** tree keeps both
sides roughly the same shape; a **degenerate** tree is a linked list in disguise.

## The three depth-first orders

@@js
function preOrder(node, out = []) {
  if (!node) return out;
  out.push(node.value);      // node
  preOrder(node.left, out);  // left
  preOrder(node.right, out); // right
  return out;
}

function inOrder(node, out = []) {
  if (!node) return out;
  inOrder(node.left, out);
  out.push(node.value);
  inOrder(node.right, out);
  return out;
}

function postOrder(node, out = []) {
  if (!node) return out;
  postOrder(node.left, out);
  postOrder(node.right, out);
  out.push(node.value);
  return out;
}
@@

Same recursion, three places to touch the node:

- **pre-order** — copy a tree, serialise it, list folders before contents.
- **in-order** — on a search tree, this prints values in ascending order.
- **post-order** — delete a tree safely (children before parent).

## Height, in four lines

@@js
function height(node) {
  if (!node) return -1;                 // empty tree
  return 1 + Math.max(height(node.left), height(node.right));
}
@@

Every node is visited once, so all four traversals are O(n). The recursion stack
costs O(height) memory.

> **Careful:** ~~if (!node) return~~ is the base case. Forget it and you recurse
> into ~~null~~ forever.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Which traversal of a binary search tree prints values in ascending order?",
          answers: ["in-order", "inorder", "in order", "in-order traversal"],
          placeholder: "which order?",
          hint: "Left subtree, then node, then right subtree.",
          explanation:
            "In-order visits left subtree → node → right subtree, which visits sorted values in order on a BST.",
        },
        {
          type: "challenge",
          problem:
            "**Tree height** — the tree is given as a parent list: ~~parent[i]~~ is the parent of node i, or ~~-1~~ for the root. Print the tree's height in edges (a single node has height 0).\n\n**Input** — line 1: n; line 2: n parents.\n**Output** — the height.\n\nExample: `4` then `-1 0 1 2` (a chain) → `3`",
          starterCode: `${READ}
const n = Number(lines[0]);
const parents = lines[1].split(/\\s+/).map(Number);

// TODO: find the root, walk to the deepest node, print the height
`,
          tests: [
            { input: "4\n-1 0 1 2", expected: "3", label: "chain 0-1-2-3 → 3" },
            { input: "3\n-1 0 0", expected: "1", label: "root with two children → 1" },
            { input: "5\n-1 0 0 1 1", expected: "2", label: "two levels below root → 2" },
          ],
          hint: "Build a children list, then recurse: height = 1 + max(children heights), with leaves at 0.",
        },
      ],
    },
    {
      id: "dsa-bst",
      title: "Binary search trees: search, insert, and their weakness",
      minutes: 10,
      visualizer: "bst-search",
      md: md(String.raw`# A tree that behaves like binary search

A **BST** adds one rule to a binary tree:

> everything left of a node is smaller, everything right is larger.

With that rule, every comparison discards a whole subtree — exactly like binary
search on an array, but the structure stays editable.

## Search

@@js
function search(node, target) {
  while (node) {
    if (node.value === target) return node;
    node = target < node.value ? node.left : node.right;
  }
  return null;
}
@@

Cost is O(height), not O(n). A balanced tree with n nodes has height about
log₂ n, so a million values take ~20 comparisons.

## Insert

Walk down exactly as if you were searching; when you fall off the tree, put the
new node there.

@@js
function insert(root, value) {
  if (!root) return { value, left: null, right: null };

  if (value < root.value) root.left = insert(root.left, value);
  else if (value > root.value) root.right = insert(root.right, value);
  // equal values: ignore duplicates, or count them

  return root;
}
@@

In-order traversal after these inserts prints sorted values — that is a useful
test, and it is how you check a BST is valid.

## The weakness you must know

@@text
insert 1, 2, 3, 4, 5

1
 \
  2
   \
    3
     \
      4   ← a linked list with extra steps
@@

Sorted input builds a **degenerate** tree: height n, so search is O(n). Real
libraries fix this with a balancing rule — AVL trees or red-black trees rotate
nodes to keep the height near log n. The interface stays the same; only the
insert does extra work.

> **Rule:** a BST is fast only if it is roughly balanced. If your data arrives
> sorted, shuffle it or use a balanced tree.`),
      exercises: [
        {
          type: "quiz",
          prompt: "A BST search costs O(?) of the tree's ___ — fill the missing word.",
          answers: ["height", "h", "the height", "depth"],
          placeholder: "one word",
          hint: "Not the number of nodes — the length of the longest path.",
          explanation:
            "Search follows one path from root to leaf, so the cost is the tree's height: O(h) — O(log n) balanced, O(n) degenerate.",
        },
        {
          type: "challenge",
          problem:
            "**BST depth** — insert the values into an empty BST in the given order, then print the depth of the target (root has depth 0), or `-1` if it is not in the tree.\n\n**Input** — line 1: n; line 2: n distinct values; line 3: target.\n**Output** — the depth, or `-1`.\n\nExample: `5`, `8 3 10 1 6`, `6` → `2`",
          starterCode: `${READ}
const n = Number(lines[0]);
const values = lines[1].split(/\\s+/).map(Number);
const target = Number(lines[2]);

// TODO: build the BST, walk down to the target counting steps
`,
          tests: [
            { input: "5\n8 3 10 1 6\n6", expected: "2", label: "8 → 3 → 6" },
            { input: "5\n8 3 10 1 6\n10", expected: "1", label: "child of the root" },
            { input: "5\n8 3 10 1 6\n7", expected: "-1", label: "missing → -1" },
          ],
          hint: "Walk down: if the target is smaller go left, otherwise go right, adding 1 to a depth counter each step.",
        },
      ],
    },
    {
      id: "dsa-tree-levels",
      title: "Level order: breadth-first on a tree",
      minutes: 8,
      visualizer: "tree-levels",
      md: md(String.raw`# Depth-first is not the only way down

Recursion dives. Level order walks sideways: everything at depth 0, then depth 1,
then depth 2. That is breadth-first search applied to a tree.

## A queue does the work

@@js
function levelOrder(root) {
  if (!root) return [];

  const out = [];
  const queue = [root];

  while (queue.length) {
    const node = queue.shift();
    out.push(node.value);

    if (node.left) queue.push(node.left);
    if (node.right) queue.push(node.right);
  }

  return out;
}
@@

Because the queue is first-in first-out, children are always processed after
every node already waiting — and that is exactly "one level at a time".

## Levels as separate rows

Keep the queue length at the start of each round:

@@js
function levels(root) {
  const rows = [];
  let queue = root ? [root] : [];

  while (queue.length) {
    const row = [];
    const next = [];

    for (const node of queue) {
      row.push(node.value);
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }

    rows.push(row);
    queue = next;
  }

  return rows;
}
@@

~~levels()~~ on the lesson tree gives three rows: root, then its children, then
the next level.

## What it is good for

- Printing a tree the way you would draw it.
- Finding the **minimum depth** (the first leaf you meet is the shallowest).
- Any "nearest" question: level order reaches near nodes before far ones.

## Cost

Every node once, O(n) time. The queue holds the widest level, so the space is
O(width) — for a full tree that is O(n), the price of going sideways.

> **Compare:** DFS uses O(height) memory and dives; BFS uses O(width) memory and
> spreads. On a deep narrow tree, DFS is cheaper. On a wide shallow one, BFS is
> the natural fit.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Which data structure drives level-order traversal?",
          answers: ["queue", "a queue", "fifo", "the queue"],
          placeholder: "structure",
          hint: "First in, first out.",
          explanation:
            "A queue keeps the children in order behind the current level, which is what makes the walk level by level.",
        },
        {
          type: "challenge",
          problem:
            "**Level order** — insert the values into an empty BST in order, then print the tree level by level.\n\n**Input** — line 1: n; line 2: n distinct values.\n**Output** — values in level order, space separated.\n\nExample: `5` then `5 3 8 1 4` → `5 3 8 1 4`",
          starterCode: `${READ}
const n = Number(lines[0]);
const values = lines[1].split(/\\s+/).map(Number);

// TODO: build the BST, then walk it with a queue and print the order
`,
          tests: [
            { input: "5\n5 3 8 1 4", expected: "5 3 8 1 4", label: "balanced-ish tree" },
            { input: "3\n2 1 3", expected: "2 1 3", label: "root with two children" },
            { input: "4\n1 2 3 4", expected: "1 2 3 4", label: "degenerate chain" },
          ],
          hint: "Push the root, then loop: shift a node, push its left and right if they exist.",
        },
      ],
    },
  ],
};

// ────────────────────────────────── heaps ──────────────────────────────────

export const DSA_HEAPS: SectionSeed = {
  id: "dsa-heaps",
  title: "Heaps & priority queues",
  lessons: [
    {
      id: "dsa-heap",
      title: "Heaps: a tree that lives in an array",
      minutes: 10,
      visualizer: "heap-sift-up",
      md: md(String.raw`# The smallest value, always on top

A **min-heap** is a complete binary tree where every parent is smaller than its
children. That single rule guarantees the minimum is at the root — no sorting
needed.

"Complete" means every level is full except possibly the last, which fills left
to right. That is what lets us store it in a plain array with no pointers.

## The index arithmetic

For a node at index ~~i~~:

@@text
parent      → Math.floor((i - 1) / 2)
left child  → 2 * i + 1
right child → 2 * i + 2
@@

@@js
const heap = [1, 3, 5, 9]; // a valid min-heap

// children of index 0 are at 1 and 2
console.log(heap[1], heap[2]); // 3 5
@@

No node objects, no recursion for storage — just an array and two formulas.

## Sift up: the insert

Put the new value at the end, then walk it up while it is smaller than its parent.

@@js
function push(heap, value) {
  heap.push(value);
  let i = heap.length - 1;

  while (i > 0) {
    const parent = Math.floor((i - 1) / 2);
    if (heap[parent] <= heap[i]) break;

    [heap[parent], heap[i]] = [heap[i], heap[parent]];
    i = parent;
  }
}
@@

Inserting walks one root-to-leaf path, so it is O(log n).

## Why not just sort

| Need | Sorted array | Heap |
|---|---|---|
| find minimum | O(1) | O(1) |
| insert | O(n) (shift) | O(log n) |
| remove minimum | O(n) (shift) | O(log n) |
| find a random value | O(log n) | O(n) |

A heap wins when values keep arriving and you keep needing the smallest.

> **Sanity check:** for every index i, the parent must be ≤ both children. If
> that holds, the heap is valid — it says nothing about left versus right order.`),
      exercises: [
        {
          type: "quiz",
          prompt: "For a heap node at index i, what expression gives its parent index?",
          answers: ["(i - 1) / 2", "(i-1)/2", "math.floor((i - 1) / 2)", "floor((i-1)/2)", "(i - 1) / 2 floored"],
          placeholder: "expression",
          hint: "Integer division rounds down.",
          explanation:
            "Parent = ⌊(i − 1) / 2⌋. Children are 2i + 1 and 2i + 2, so the mapping is exact both ways.",
        },
        {
          type: "challenge",
          problem:
            "**Build a min-heap** — insert the numbers one by one, sifting up after each insert, then print the heap as an array.\n\n**Input** — line 1: n; line 2: n numbers.\n**Output** — the heap array, space separated.\n\nExample: `5` then `5 3 8 1 4` → `1 3 8 5 4`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);

const heap = [];

// TODO: push each value, sift up while it is smaller than its parent
`,
          tests: [
            { input: "5\n5 3 8 1 4", expected: "1 3 8 5 4", label: "5 3 8 1 4" },
            { input: "3\n3 2 1", expected: "1 3 2", label: "reverse order" },
            { input: "1\n7", expected: "7", label: "single value" },
          ],
          hint: "Push the value, then swap with the parent while the parent is larger.",
        },
      ],
    },
    {
      id: "dsa-heap-extract",
      title: "Extract-min and the priority queue",
      minutes: 9,
      visualizer: "heap-sift-down",
      md: md(String.raw`# Removing the minimum without breaking the heap

The minimum is at index 0. Removing it leaves a hole at the root, and filling
that hole with an arbitrary value would break the order.

The trick: move the **last** element into the root, shrink the array, then let it
**sift down** to where it belongs.

@@js
function pop(heap) {
  if (heap.length === 0) return undefined;

  const min = heap[0];
  const last = heap.pop();
  if (heap.length === 0) return min;

  heap[0] = last;
  let i = 0;

  while (true) {
    const left = 2 * i + 1;
    const right = 2 * i + 2;
    let smallest = i;

    if (left < heap.length && heap[left] < heap[smallest]) smallest = left;
    if (right < heap.length && heap[right] < heap[smallest]) smallest = right;
    if (smallest === i) break;

    [heap[i], heap[smallest]] = [heap[smallest], heap[i]];
    i = smallest;
  }

  return min;
}
@@

Two things to notice:

1. Only the **smallest child** is a valid swap partner. Swapping with the larger
   child can break the other subtree.
2. The loop stops the moment neither child is smaller — not at the bottom of the
   tree.

O(log n) time: at most one swap per level.

## The priority queue

A heap with a name from the outside world: "give me the most urgent thing next".

@@js
// Using the heap above as a priority queue of tasks
const tasks = [];
push(tasks, 5); // priority 5 (lower = more urgent)
push(tasks, 1);
push(tasks, 3);

console.log(pop(tasks)); // 1
console.log(pop(tasks)); // 3
@@

JavaScript has no built-in heap, which is why interviewers ask you to write one.
The two functions in this lesson are the whole implementation.

Where priority queues show up: task schedulers, Dijkstra's algorithm, A* search,
event simulation, rate limiting, merging k sorted lists.

> **Bug to avoid:** forgetting the empty case. ~~pop~~ on an empty heap must
> return ~~undefined~~, not read index 0.`),
      exercises: [
        {
          type: "quiz",
          prompt: "What is the time complexity of removing the minimum from a heap of n values?",
          answers: ["o(log n)", "o(logn)", "log n", "o(log(n))"],
          placeholder: "e.g. O(1)",
          hint: "Sift-down touches one node per level.",
          explanation: "Sift-down walks a single path of height log n, so extract-min is O(log n).",
        },
        {
          type: "challenge",
          problem:
            "**Extract the minimum** — build a min-heap from the numbers, remove the smallest value once, then print what you removed and the heap that remains.\n\n**Input** — line 1: n; line 2: n numbers.\n**Output** — line 1: the extracted value; line 2: the heap array (omit the line if it is empty).\n\nExample: `5` then `5 3 8 1 4` → `1` then `3 4 8 5`",
          starterCode: `${READ}
const n = Number(lines[0]);
const nums = lines[1].split(/\\s+/).map(Number);

const heap = [];

// TODO: build the heap, pop the root, print the value then the remaining array
`,
          tests: [
            { input: "5\n5 3 8 1 4", expected: "1\n3 4 8 5", label: "build then extract once" },
            { input: "3\n2 1 3", expected: "1\n2 3", label: "small heap" },
            { input: "1\n9", expected: "9", label: "single value leaves an empty heap" },
          ],
          hint: "After removing the root, move the last value to index 0 and swap with the smallest child until neither child is smaller.",
        },
      ],
    },
    {
      id: "dsa-heap-topk",
      title: "Top-k and heap sort",
      minutes: 9,
      visualizer: "heap-topk",
      md: md(String.raw`# Two jobs one heap does better than sorting

## Top-k without sorting everything

"Give me the 3 largest values" in a stream of a million. Sorting is O(n log n)
and keeps every element. A **min-heap of size k** keeps only k candidates, and
the weakest one is always on top — ready to be replaced.

@@js
function topK(nums, k) {
  const heap = []; // min-heap of the k largest seen so far

  for (const value of nums) {
    if (heap.length < k) {
      push(heap, value);
    } else if (value > heap[0]) {
      pop(heap);          // throw away the weakest
      push(heap, value);  // keep the newcomer
    }
  }

  return heap.sort((a, b) => b - a);
}

console.log(topK([5, 1, 9, 3, 7, 2], 3)); // [9, 7, 5]
@@

Each element costs at most O(log k), so the total is **O(n log k)** and the memory
is O(k). For k = 10 in a million values, that is a small heap instead of a full
copy of the data.

## Heap sort

Build the heap, then repeatedly take the minimum out:

@@js
function heapSort(nums) {
  const heap = [];
  for (const value of nums) push(heap, value);

  const out = [];
  while (heap.length) out.push(pop(heap));
  return out;
}

console.log(heapSort([5, 1, 4, 2, 8])); // [1, 2, 4, 5, 8]
@@

- Time: O(n log n) — n extractions of O(log n).
- Space: O(n) here because we build a second array; the in-place version is O(1)
  and swaps within the same array.
- Not stable, and slower in practice than a good quicksort, but its worst case is
  guaranteed — which is why it is used in real-time systems.

## Choosing between them

| Task | Use |
|---|---|
| k largest / smallest | heap of size k |
| repeated "next most urgent" | priority queue |
| full order, one time | sort |
| guaranteed worst case | heap sort |

> **Interview tell:** when the problem says "k" and the input is huge, they are
> usually waiting for a heap of size k.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Finding the k largest values in n items with a heap of size k costs what?",
          answers: ["o(n log k)", "o(nlogk)", "n log k", "o(n log(k))"],
          placeholder: "e.g. O(n log n)",
          hint: "Each item costs at most one heap operation.",
          explanation: "n items, each at most O(log k) work on a heap of k elements: O(n log k).",
        },
        {
          type: "challenge",
          problem:
            "**Top k** — read n, k, then n numbers. Print the k largest values in descending order.\n\n**Input** — line 1: `n k`; line 2: n numbers.\n**Output** — the k largest, space separated.\n\nExample: `6 3` then `5 1 9 3 7 2` → `9 7 5`",
          starterCode: `${READ}
const [n, k] = lines[0].split(/\\s+/).map(Number);
const nums = lines[1].split(/\\s+/).map(Number);

// TODO: keep a min-heap of size k, then print the k largest descending
`,
          tests: [
            { input: "6 3\n5 1 9 3 7 2", expected: "9 7 5", label: "top 3 of 6" },
            { input: "5 5\n4 4 2 1 3", expected: "4 4 3 2 1", label: "k = n, duplicates kept" },
            { input: "4 1\n-5 -1 -9 -3", expected: "-1", label: "negatives, k = 1" },
          ],
          hint: "A min-heap of size k: push until full, then replace the top whenever a bigger value arrives.",
        },
      ],
    },
  ],
};

// ────────────────────────────────── graphs ─────────────────────────────────

export const DSA_GRAPHS: SectionSeed = {
  id: "dsa-graphs",
  title: "Graphs: BFS, DFS & shortest paths",
  lessons: [
    {
      id: "dsa-graph-bfs",
      title: "Graphs and breadth-first search",
      minutes: 10,
      visualizer: "graph-bfs",
      md: md(String.raw`# Nodes that can point anywhere

A graph is a set of vertices and edges. Trees are graphs with strict rules; real
graphs have cycles, multiple paths, and disconnected pieces.

## Represent it as a list of neighbours

@@js
// Undirected graph: every edge is added both ways
const graph = {
  0: [1, 2],
  1: [0, 3],
  2: [0, 3],
  3: [1, 2, 4],
  4: [3],
};
@@

That is an **adjacency list**: O(V + E) memory, and "who is next to me?" is one
lookup. An adjacency matrix (V × V booleans) is simpler to read but costs O(V²)
and is only worth it for very dense graphs.

## BFS: one ring at a time

@@js
function bfs(graph, start) {
  const visited = new Set([start]);
  const queue = [start];
  const order = [];

  while (queue.length) {
    const node = queue.shift();
    order.push(node);

    for (const next of graph[node] ?? []) {
      if (!visited.has(next)) {
        visited.add(next);   // mark on discovery, not on visit
        queue.push(next);
      }
    }
  }

  return order;
}
@@

Two details decide whether the algorithm is correct:

1. **Mark when you enqueue**, not when you dequeue. Otherwise the same node can
   enter the queue twice and the "one visit each" guarantee is gone.
2. **Keep a visited set.** Without it, a cycle makes the loop run forever.

## Cost

Every vertex is dequeued once, and every edge is examined once per endpoint, so
O(V + E) time and O(V) space. This is the fastest possible — you cannot answer a
question about a graph without looking at its edges.

## What BFS is good for

- Shortest path in an **unweighted** graph (the next lesson).
- "Is there any path at all?" / connected components.
- Flood fill, spreading simulations, social "friends of friends".

> **Disconnected graphs:** BFS reaches only one component. To cover everything,
> loop over all vertices and start a new BFS wherever the vertex is unvisited.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Which data structure gives breadth-first order?",
          answers: ["queue", "a queue", "fifo"],
          placeholder: "structure",
          hint: "First discovered, first explored.",
          explanation:
            "A queue explores nodes in the order they were discovered, which produces level-by-level (breadth-first) order.",
        },
        {
          type: "challenge",
          problem:
            "**BFS order** — read an undirected graph as an edge list, then print the vertices reachable from the source in BFS order (neighbours in the order they were given).\n\n**Input** — line 1: `n m`; next m lines: `u v`; last line: source.\n**Output** — BFS visit order, space separated.\n\nExample: `5 5` with edges `0 1`, `0 2`, `1 3`, `2 3`, `3 4`, source `0` → `0 1 2 3 4`",
          starterCode: `${READ}
const [n, m] = lines[0].split(/\\s+/).map(Number);
const edges = lines.slice(1, 1 + m).map((l) => l.split(/\\s+/).map(Number));
const source = Number(lines[1 + m]);

// TODO: build an adjacency list, BFS from source, print the order
`,
          tests: [
            { input: "5 5\n0 1\n0 2\n1 3\n2 3\n3 4\n0", expected: "0 1 2 3 4", label: "connected graph" },
            { input: "3 2\n0 1\n1 2\n0", expected: "0 1 2", label: "a simple path" },
            { input: "4 2\n0 1\n2 3\n0", expected: "0 1", label: "stops at the disconnected part" },
          ],
          hint: "Mark visited when you enqueue, and iterate the neighbours in insertion order.",
        },
      ],
    },
    {
      id: "dsa-graph-dfs",
      title: "Depth-first search, components & cycles",
      minutes: 10,
      visualizer: "graph-dfs",
      md: md(String.raw`# Go as deep as you can, then back up

DFS explores one path until it dead-ends, then returns and tries the next branch.
The call stack *is* the data structure — write it recursively and you get it free.

@@js
function dfs(graph, node, visited = new Set(), order = []) {
  if (visited.has(node)) return order;

  visited.add(node);
  order.push(node);

  for (const next of graph[node] ?? []) {
    dfs(graph, next, visited, order);
  }

  return order;
}
@@

Same cost as BFS — O(V + E) — but a completely different order.

## Iterative version

Recursion can overflow on a long path, so the stack version matters:

@@js
function dfsIterative(graph, start) {
  const visited = new Set();
  const stack = [start];
  const order = [];

  while (stack.length) {
    const node = stack.pop();
    if (visited.has(node)) continue;

    visited.add(node);
    order.push(node);

    // reverse, so the first neighbour is explored first
    for (const next of [...(graph[node] ?? [])].reverse()) {
      if (!visited.has(next)) stack.push(next);
    }
  }

  return order;
}
@@

## Three questions DFS answers naturally

**Connected components** — count how many times you have to restart:

@@js
function components(graph) {
  const visited = new Set();
  let count = 0;

  for (const node of Object.keys(graph)) {
    if (!visited.has(node)) {
      count++;
      dfs(graph, node, visited);
    }
  }

  return count;
}
@@

**Cycle detection** — if you reach a node that is already on the current path
(not merely visited), you have a cycle.

**Ordering** — a topological sort is a post-order DFS on a DAG, reversed: finish
children before parents.

## BFS or DFS?

| Question | Use |
|---|---|
| shortest path, unweighted | BFS |
| closest / nearest anything | BFS |
| any path, connectivity, components | DFS |
| cycles, topological order | DFS |
| deep graph, limited memory | DFS (O(height) stack) |

> **Both need the visited set.** The only difference is where new nodes go:
> front of a queue, or top of a stack.`),
      exercises: [
        {
          type: "quiz",
          prompt: "DFS is recursion, or an explicit ___.",
          answers: ["stack", "a stack", "lifo"],
          placeholder: "one word",
          hint: "Last in, first out.",
          explanation: "The call stack or an explicit LIFO stack supplies depth-first order.",
        },
        {
          type: "challenge",
          problem:
            "**DFS order** — read an undirected graph and print the vertices reachable from the source in depth-first pre-order (neighbours in the order given).\n\n**Input** — line 1: `n m`; next m lines: `u v`; last line: source.\n**Output** — the DFS order, space separated.\n\nExample: `5 5` with edges `0 1`, `0 2`, `1 3`, `2 3`, `3 4`, source `0` → `0 1 3 2 4`",
          starterCode: `${READ}
const [n, m] = lines[0].split(/\\s+/).map(Number);
const edges = lines.slice(1, 1 + m).map((l) => l.split(/\\s+/).map(Number));
const source = Number(lines[1 + m]);

// TODO: build the adjacency list, recurse (or use a stack) and print the order
`,
          tests: [
            { input: "5 5\n0 1\n0 2\n1 3\n2 3\n3 4\n0", expected: "0 1 3 2 4", label: "dive first, then backtrack" },
            { input: "3 2\n0 1\n1 2\n0", expected: "0 1 2", label: "a path" },
            { input: "4 2\n0 1\n2 3\n0", expected: "0 1", label: "reachable part only" },
          ],
          hint: "Recursive: mark visited, push the node, then recurse into each neighbour in order.",
        },
      ],
    },
    {
      id: "dsa-shortest-path",
      title: "Shortest paths on unweighted graphs",
      minutes: 10,
      visualizer: "grid-bfs",
      md: md(String.raw`# BFS already knows the distance

In an unweighted graph every edge costs the same, so the first time BFS reaches a
node is by the shortest path. No extra algorithm needed — record the distance as
you discover each node.

@@js
function distances(graph, start) {
  const dist = new Map([[start, 0]]);
  const queue = [start];

  while (queue.length) {
    const node = queue.shift();

    for (const next of graph[node] ?? []) {
      if (!dist.has(next)) {
        dist.set(next, dist.get(node) + 1);
        queue.push(next);
      }
    }
  }

  return dist;
}
@@

Replace the visited set with a distance map and BFS becomes a shortest-path
solver. O(V + E).

## On a grid

A grid is a graph where each cell is a vertex and up/down/left/right are edges.
Flood fill, maze solving and "minimum steps to reach the exit" are all this one
algorithm:

@@js
function shortestPath(grid, start, goal) {
  const rows = grid.length;
  const cols = grid[0].length;
  const queue = [[start[0], start[1], 0]];
  const seen = new Set([start.join(",")]);

  const moves = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length) {
    const [r, c, d] = queue.shift();
    if (r === goal[0] && c === goal[1]) return d;

    for (const [dr, dc] of moves) {
      const nr = r + dr;
      const nc = c + dc;
      const key = nr + "," + nc;

      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
      if (grid[nr][nc] === "#" || seen.has(key)) continue;

      seen.add(key);
      queue.push([nr, nc, d + 1]);
    }
  }

  return -1;
}
@@

Each cell enters the queue once, so the cost is O(rows × cols).

## When BFS is not enough

BFS assumes every edge costs 1. With weights (minutes, money, distance) the same
idea needs a **priority queue** instead of a queue — that is **Dijkstra's
algorithm**, and it is the natural continuation of the heap lesson.

| Graph | Algorithm |
|---|---|
| unweighted | BFS |
| non-negative weights | Dijkstra (heap) |
| negative weights | Bellman-Ford |
| all pairs | Floyd-Warshall |

> **One rule:** mark a node when you discover it, not after exploring it. That is
> what guarantees the first distance you record is the shortest.`),
      exercises: [
        {
          type: "quiz",
          prompt: "Why does BFS give shortest paths on unweighted graphs?",
          answers: [
            "it explores in order of distance",
            "it explores by distance",
            "nodes are discovered in increasing distance order",
            "it explores level by level",
            "because it visits nodes in increasing distance order",
          ],
          placeholder: "explain in a few words",
          hint: "Think about the order nodes leave the queue.",
          explanation:
            "Nodes leave the queue in non-decreasing distance order, so the first time a node is discovered it is via a shortest path.",
        },
        {
          type: "challenge",
          problem:
            "**Shortest distance** — read an undirected unweighted graph, then print the number of edges on the shortest path from s to t, or `-1` if t is unreachable.\n\n**Input** — line 1: `n m`; next m lines: `u v`; last line: `s t`.\n**Output** — the distance, or `-1`.\n\nExample: `5 5` with edges `0 1`, `0 2`, `1 3`, `2 3`, `3 4`, then `0 4` → `3`",
          starterCode: `${READ}
const [n, m] = lines[0].split(/\\s+/).map(Number);
const edges = lines.slice(1, 1 + m).map((l) => l.split(/\\s+/).map(Number));
const [s, t] = lines[1 + m].split(/\\s+/).map(Number);

// TODO: BFS from s, record a distance per node, print dist[t] or -1
`,
          tests: [
            { input: "5 5\n0 1\n0 2\n1 3\n2 3\n3 4\n0 4", expected: "3", label: "three edges to node 4" },
            { input: "3 1\n0 1\n0 2", expected: "-1", label: "unreachable → -1" },
            { input: "4 3\n0 1\n1 2\n2 3\n0 3", expected: "3", label: "a straight path" },
          ],
          hint: "Seed a distance map with the source at 0; set distance on first discovery.",
        },
      ],
    },
  ],
};
