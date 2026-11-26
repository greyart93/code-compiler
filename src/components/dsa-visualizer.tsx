"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Animated, step-through visualizer used by the DSA track.
 *
 * Two render modes share one player:
 * - array frames (values, highlights, pointers) for lists, sorts, stacks, DP
 * - graph frames (nodes, edges, visited set) for trees, heaps and graphs
 *
 * Every kind is a list of frames, so the learner can watch an algorithm run,
 * then step back and replay it at their own pace.
 */

type Pointer = { label: string; index: number };

type Frame = {
  values: number[];
  active?: number[];
  done?: number[];
  pointers?: Pointer[];
  caption: string;
};

type TipNode = { id: string; label: string; x: number; y: number };

type TipFrame = {
  nodes: TipNode[];
  edges: [string, string][];
  active?: string[];
  done?: string[];
  labels?: Record<string, string>;
  caption: string;
};

const upTo = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i);

// ─── frame builders: arrays ────────────────────────────────────────────────

function arrayScan(): Frame[] {
  const values = [4, 8, 15, 16, 23, 42];
  const frames: Frame[] = [
    { values, caption: "One pass means touching every element exactly once." },
  ];
  for (let i = 0; i < values.length; i++) {
    frames.push({
      values,
      active: [i],
      done: upTo(i),
      caption: `Step ${i + 1}: read values[${i}] = ${values[i]}.`,
    });
  }
  frames.push({
    values,
    done: upTo(values.length),
    caption: "6 elements, 6 steps. Double the array and you double the steps — that is O(n).",
  });
  return frames;
}

function linearSearch(): Frame[] {
  const values = [4, 8, 15, 16, 23, 42];
  const target = 23;
  const frames: Frame[] = [
    { values, caption: `Find ${target}. We have no idea where it is, so we check from the start.` },
  ];
  for (let i = 0; i < values.length; i++) {
    const hit = values[i] === target;
    frames.push({
      values,
      active: [i],
      done: upTo(i),
      caption: `Is values[${i}] = ${values[i]} the target ${target}? ${hit ? "Yes — done." : "No, move right."}`,
    });
    if (hit) break;
  }
  return frames;
}

function binarySearch(): Frame[] {
  const values = [4, 8, 15, 16, 23, 42];
  const target = 23;
  const frames: Frame[] = [
    {
      values,
      caption: `The array is sorted, so we can throw away half of it at every step. Looking for ${target}.`,
    },
  ];
  let lo = 0;
  let hi = values.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const hit = values[mid] === target;
    frames.push({
      values,
      active: [mid],
      done: [...upTo(lo), ...Array.from({ length: values.length - 1 - hi }, (_, i) => hi + 1 + i)],
      pointers: [
        { label: "lo", index: lo },
        { label: "mid", index: mid },
        { label: "hi", index: hi },
      ],
      caption: `mid = (${lo} + ${hi}) / 2 = ${mid}, values[${mid}] = ${values[mid]}. ${
        hit ? "Found it." : values[mid] < target ? "Too small — search the right half." : "Too big — search the left half."
      }`,
    });
    if (hit) break;
    if (values[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return frames;
}

function bubbleSort(): Frame[] {
  const values = [5, 1, 4, 2, 8];
  const a = [...values];
  const frames: Frame[] = [
    { values: [...a], caption: "Compare neighbours and swap when they are out of order. Repeat until nothing swaps." },
  ];
  let sortedFrom = a.length;
  for (let pass = 0; pass < a.length - 1; pass++) {
    let swapped = false;
    for (let j = 0; j < sortedFrom - 1; j++) {
      frames.push({
        values: [...a],
        active: [j, j + 1],
        caption: `Compare ${a[j]} and ${a[j + 1]} — ${a[j] > a[j + 1] ? "swap." : "already in order."}`,
      });
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swapped = true;
        frames.push({
          values: [...a],
          active: [j, j + 1],
          caption: `Swapped → ${a[j]} then ${a[j + 1]}.`,
        });
      }
    }
    sortedFrom--;
    frames.push({
      values: [...a],
      done: Array.from({ length: a.length - sortedFrom }, (_, i) => sortedFrom + i),
      caption: `Pass ${pass + 1} finished — the largest remaining value is parked at the end.`,
    });
    if (!swapped) break;
  }
  frames.push({
    values: [...a],
    done: upTo(a.length),
    caption: "Sorted. Worst case n² comparisons, best case n when the array is already sorted.",
  });
  return frames;
}

function insertionSort(): Frame[] {
  const values = [5, 2, 4, 6, 1];
  const a = [...values];
  const frames: Frame[] = [
    { values: [...a], caption: "Grow a sorted region on the left; insert each new value where it belongs." },
  ];
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    frames.push({
      values: [...a],
      active: [i],
      done: upTo(i),
      caption: `key = ${key}. Walk left while the value is bigger than the key.`,
    });
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      frames.push({
        values: [...a],
        active: [j, j + 1],
        done: upTo(i),
        caption: `${a[j + 1]} > ${key}, shift it one slot right.`,
      });
      j--;
    }
    a[j + 1] = key;
    frames.push({
      values: [...a],
      done: upTo(i + 1),
      caption: `Drop ${key} at index ${j + 1}. Left side stays sorted.`,
    });
  }
  frames.push({
    values: [...a],
    done: upTo(a.length),
    caption: "Sorted. Fast on nearly-sorted data, O(n²) on reversed data.",
  });
  return frames;
}

function mergeSort(): Frame[] {
  const start = [38, 27, 43, 3, 9, 82];
  const frames: Frame[] = [
    { values: [...start], caption: "Split until the pieces are single values, then merge them back in order." },
  ];
  const work = [...start];
  const merge = (lo: number, mid: number, hi: number) => {
    const left = work.slice(lo, mid + 1);
    const right = work.slice(mid + 1, hi + 1);
    let i = 0;
    let j = 0;
    let k = lo;
    while (i < left.length && j < right.length) {
      work[k++] = left[i] <= right[j] ? left[i++] : right[j++];
    }
    while (i < left.length) work[k++] = left[i++];
    while (j < right.length) work[k++] = right[j++];
    frames.push({
      values: [...work],
      active: Array.from({ length: hi - lo + 1 }, (_, n) => lo + n),
      caption: `Merged [${left.join(", ")}] with [${right.join(", ")}] → [${work.slice(lo, hi + 1).join(", ")}].`,
    });
  };
  const sort = (lo: number, hi: number) => {
    if (lo >= hi) return;
    const mid = Math.floor((lo + hi) / 2);
    sort(lo, mid);
    sort(mid + 1, hi);
    merge(lo, mid, hi);
  };
  sort(0, work.length - 1);
  frames.push({
    values: [...work],
    done: upTo(work.length),
    caption: "Sorted in O(n log n) — halving the work at every level is what buys the log n.",
  });
  return frames;
}

function twoPointers(): Frame[] {
  const values = [1, 2, 4, 7, 11];
  const target = 9;
  const frames: Frame[] = [
    { values, caption: `Sorted array, target ${target}. One pointer at each end, then close in.` },
  ];
  let lo = 0;
  let hi = values.length - 1;
  while (lo < hi) {
    const sum = values[lo] + values[hi];
    frames.push({
      values,
      active: [lo, hi],
      pointers: [
        { label: "lo", index: lo },
        { label: "hi", index: hi },
      ],
      caption: `${values[lo]} + ${values[hi]} = ${sum}. ${sum === target ? "That is the target." : sum < target ? "Too small — move lo right." : "Too big — move hi left."}`,
    });
    if (sum === target) break;
    if (sum < target) lo++;
    else hi--;
  }
  frames.push({
    values,
    done: upTo(values.length),
    caption: "Each step removes a whole row of possibilities — one pass, O(n).",
  });
  return frames;
}

function stackFrames(): Frame[] {
  const frames: Frame[] = [{ values: [], caption: "A stack is last-in, first-out. Nothing inside yet." }];
  const s: number[] = [];
  const push = (v: number) => {
    s.push(v);
    frames.push({ values: [...s], active: [s.length - 1], pointers: [{ label: "top", index: s.length - 1 }], caption: `push(${v}) → ${v} sits on top.` });
  };
  const pop = () => {
    const v = s[s.length - 1];
    frames.push({ values: [...s], active: [s.length - 1], pointers: [{ label: "top", index: s.length - 1 }], caption: `pop() removes ${v} — the value added last.` });
    s.pop();
    frames.push({ values: [...s], caption: s.length ? `Top is now ${s[s.length - 1]}.` : "Empty again." });
  };
  push(3);
  push(7);
  push(12);
  pop();
  push(20);
  frames.push({ values: [...s], pointers: [{ label: "top", index: s.length - 1 }], caption: "peek() reads the top without removing it. Every op is O(1)." });
  return frames;
}

function queueFrames(): Frame[] {
  const frames: Frame[] = [{ values: [], caption: "A queue is first-in, first-out — a line, not a pile." }];
  const q: number[] = [];
  const enqueue = (v: number) => {
    q.push(v);
    frames.push({ values: [...q], active: [q.length - 1], pointers: [{ label: "back", index: q.length - 1 }], caption: `enqueue(${v}) joins the back.` });
  };
  enqueue(3);
  enqueue(7);
  enqueue(12);
  const front = q.shift();
  frames.push({ values: [front!, ...q], active: [0], pointers: [{ label: "front", index: 0 }], caption: `dequeue() takes ${front} from the front.` });
  frames.push({ values: [...q], pointers: [{ label: "front", index: 0 }, { label: "back", index: q.length - 1 }], caption: "Front and back move independently — that is what makes a queue fair." });
  enqueue(20);
  return frames;
}

function linkedListFrames(): Frame[] {
  const values = [3, 7, 12, 20];
  const frames: Frame[] = [
    { values, caption: "Each node stores a value and a pointer to the next node. There is no index." },
  ];
  for (let i = 0; i < values.length; i++) {
    frames.push({
      values,
      active: [i],
      done: upTo(i),
      pointers: [{ label: "curr", index: i }],
      caption: `curr = ${values[i]}. To reach the next node you follow .next — there is no jump ahead.`,
    });
  }
  frames.push({
    values,
    done: upTo(values.length),
    caption: "Walking is O(n); inserting at a known node is O(1) because only pointers change.",
  });
  return frames;
}

function hashMapFrames(): Frame[] {
  const keys = [12, 7, 20];
  const frames: Frame[] = [
    { values: keys, caption: "A hash map turns a key into a bucket with a hash, so lookups skip the search." },
  ];
  const buckets = new Map<number, number[]>();
  for (const key of keys) {
    const bucket = key % 5;
    const list = buckets.get(bucket) ?? [];
    list.push(key);
    buckets.set(bucket, list);
    frames.push({
      values: keys,
      active: [keys.indexOf(key)],
      pointers: [{ label: `bucket ${bucket}`, index: keys.indexOf(key) }],
      caption: `hash(${key}) = ${key} % 5 = ${bucket} → bucket ${bucket} holds [${list.join(", ")}].`,
    });
  }
  frames.push({
    values: keys,
    done: upTo(keys.length),
    caption: "Lookups are O(1) on average; a bad hash turns every bucket into a linked list.",
  });
  return frames;
}

function dpFib(): Frame[] {
  const n = 7;
  const table: number[] = [0, 1];
  const frames: Frame[] = [
    { values: [0, 1], caption: "fib(0) = 0, fib(1) = 1. Every later value is the sum of the two before it." },
  ];
  for (let i = 2; i <= n; i++) {
    table.push(table[i - 1] + table[i - 2]);
    frames.push({
      values: [...table],
      active: [i],
      done: upTo(i),
      pointers: [
        { label: "n-2", index: i - 2 },
        { label: "n-1", index: i - 1 },
      ],
      caption: `fib(${i}) = fib(${i - 1}) + fib(${i - 2}) = ${table[i - 1]} + ${table[i - 2]} = ${table[i]}.`,
    });
  }
  frames.push({
    values: [...table],
    done: upTo(table.length),
    caption: "Each value is computed once and reused — exponential recursion becomes O(n).",
  });
  return frames;
}

function heapTopK(): Frame[] {
  const stream = [5, 1, 9, 3, 7, 2];
  const k = 3;
  const frames: Frame[] = [
    { values: [], caption: `Keep the ${k} largest values. A min-heap of size ${k} holds them, with the weakest on top.` },
  ];
  const heap: number[] = [];
  for (const value of stream) {
    if (heap.length < k) {
      heap.push(value);
      heap.sort((a, b) => a - b);
      frames.push({
        values: [...heap],
        active: [heap.indexOf(value)],
        caption: `push ${value} — heap has ${heap.length}/${k} slots used.`,
      });
    } else if (value > heap[0]) {
      frames.push({
        values: [...heap],
        active: [0],
        caption: `${value} beats the smallest kept value (${heap[0]}), so it replaces it.`,
      });
      heap[0] = value;
      heap.sort((a, b) => a - b);
      frames.push({
        values: [...heap],
        done: upTo(heap.length),
        caption: `Replaced → heap is now [${heap.join(", ")}].`,
      });
    } else {
      frames.push({
        values: [...heap],
        caption: `${value} is smaller than ${heap[0]} — ignore it. One comparison, no memory.`,
      });
    }
  }
  frames.push({
    values: [...heap],
    done: upTo(heap.length),
    caption: `Done: the ${k} largest are ${[...heap].sort((a, b) => b - a).join(", ")}. O(n log k), not O(n log n).`,
  });
  return frames;
}

const GENERATORS: Record<string, () => Frame[]> = {
  "array-scan": arrayScan,
  "linear-search": linearSearch,
  "binary-search": binarySearch,
  "bubble-sort": bubbleSort,
  "insertion-sort": insertionSort,
  "merge-sort": mergeSort,
  "two-pointers": twoPointers,
  stack: stackFrames,
  queue: queueFrames,
  "linked-list": linkedListFrames,
  "hash-map": hashMapFrames,
  "dp-fib": dpFib,
  "heap-topk": heapTopK,
};

// ─── frame builders: trees, heaps & graphs ─────────────────────────────────

const TREE_POS = [
  { x: 160, y: 34 },
  { x: 78, y: 100 },
  { x: 242, y: 100 },
  { x: 38, y: 166 },
  { x: 118, y: 166 },
  { x: 202, y: 166 },
  { x: 282, y: 166 },
];

/** A heap/complete tree drawn from its array: index i has children 2i+1, 2i+2. */
function heapNodes(values: number[]): TipNode[] {
  return values.map((value, i) => ({
    id: String(i),
    label: String(value),
    x: TREE_POS[i]?.x ?? 160,
    y: TREE_POS[i]?.y ?? 100,
  }));
}

function heapEdges(size: number): [string, string][] {
  const edges: [string, string][] = [];
  for (let i = 1; i < size; i++) edges.push([String(Math.floor((i - 1) / 2)), String(i)]);
  return edges;
}

function treeTraversal(): TipFrame[] {
  const values = [4, 2, 6, 1, 3, 5, 7];
  const order = [0, 1, 3, 4, 2, 5, 6]; // pre-order: root, left subtree, right subtree
  const nodes = heapNodes(values);
  const edges = heapEdges(values.length);
  const visited: string[] = [];
  const frames: TipFrame[] = [
    {
      nodes,
      edges,
      caption: "A tree has a root, and every node has at most a left and a right child. No cycles, ever.",
    },
  ];
  for (const i of order) {
    visited.push(String(i));
    frames.push({
      nodes,
      edges,
      active: [String(i)],
      done: [...visited],
      labels: { [String(i)]: "visit" },
      caption: `Visit ${values[i]}: handle the node, then recurse left, then right. (pre-order)`,
    });
  }
  frames.push({
    nodes,
    edges,
    done: visited,
    caption: "Pre-order: the parent comes before its children. In-order gives sorted output for a BST; post-order frees children first.",
  });
  return frames;
}

function bstSearch(): TipFrame[] {
  const values = [8, 3, 10, 1, 6, 14];
  const nodes: TipNode[] = [
    { id: "0", label: "8", x: 160, y: 34 },
    { id: "1", label: "3", x: 84, y: 100 },
    { id: "2", label: "10", x: 240, y: 100 },
    { id: "3", label: "1", x: 44, y: 166 },
    { id: "4", label: "6", x: 124, y: 166 },
    { id: "5", label: "14", x: 280, y: 166 },
  ];
  const edges: [string, string][] = [
    ["0", "1"],
    ["0", "2"],
    ["1", "3"],
    ["1", "4"],
    ["2", "5"],
  ];
  const path = ["0", "1", "4"];
  const frames: TipFrame[] = [
    {
      nodes,
      edges,
      caption: "Left subtree holds smaller values, right subtree holds bigger ones. Searching 6.",
    },
  ];
  const labels = ["8 > 6, go left", "3 < 6, go right", "6 = 6, found"];
  path.forEach((id, i) => {
    frames.push({
      nodes,
      edges,
      active: [id],
      done: path.slice(0, i),
      labels: { [id]: labels[i] },
      caption: `${labels[i]}. That comparison is why a BST search costs O(height), not O(n).`,
    });
  });
  frames.push({
    nodes,
    edges,
    done: path,
    caption: "Three comparisons for six values. A balanced tree gives O(log n); a degenerate chain gives O(n).",
  });
  return frames;
}

function treeLevels(): TipFrame[] {
  const values = [8, 3, 10, 1, 6, 14, 4];
  const nodes = heapNodes(values);
  const edges = heapEdges(values.length);
  const levels = [
    [0],
    [1, 2],
    [3, 4, 5],
    [6],
  ];
  const frames: TipFrame[] = [
    { nodes, edges, caption: "Level order visits everything at depth 0, then depth 1, then depth 2 — a queue, not recursion." },
  ];
  const seen: string[] = [];
  levels.forEach((level, d) => {
    const ids = level.map(String);
    seen.push(...ids);
    frames.push({
      nodes,
      edges,
      active: ids,
      done: seen.filter((id) => !ids.includes(id)),
      labels: Object.fromEntries(ids.map((id) => [id, `d${d}`])),
      caption: `Depth ${d}: [${level.map((i) => values[i]).join(", ")}]. Push children to the back of the queue as you go.`,
    });
  });
  frames.push({
    nodes,
    edges,
    done: seen,
    caption: "Level order is breadth-first search on a tree. It also gives the height: the last depth you visit.",
  });
  return frames;
}

function heapSiftUp(): TipFrame[] {
  const values: number[] = [];
  const frames: TipFrame[] = [
    {
      nodes: [],
      edges: [],
      caption: "A min-heap keeps every parent smaller than its children. Insertions sift up until that holds.",
    },
  ];
  const push = (value: number) => {
    values.push(value);
    frames.push({
      nodes: heapNodes(values),
      edges: heapEdges(values.length),
      active: [String(values.length - 1)],
      caption: `Insert ${value} at the next free slot (index ${values.length - 1}).`,
    });
    let i = values.length - 1;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (values[parent] <= values[i]) break;
      frames.push({
        nodes: heapNodes(values),
        edges: heapEdges(values.length),
        active: [String(i), String(parent)],
        caption: `${values[i]} < ${values[parent]} — the heap property is broken, swap with the parent.`,
      });
      [values[parent], values[i]] = [values[i], values[parent]];
      i = parent;
      frames.push({
        nodes: heapNodes(values),
        edges: heapEdges(values.length),
        active: [String(i)],
        caption: `Now ${values[i]} sits at index ${i}. Array: [${values.join(", ")}].`,
      });
    }
  };
  push(5);
  push(9);
  push(3);
  push(1);
  frames.push({
    nodes: heapNodes(values),
    edges: heapEdges(values.length),
    done: values.map((_, i) => String(i)),
    caption: `Heap: [${values.join(", ")}]. The minimum is always at index 0, and sift-up costs O(log n).`,
  });
  return frames;
}

function heapSiftDown(): TipFrame[] {
  const values = [1, 3, 5, 9];
  const frames: TipFrame[] = [
    {
      nodes: heapNodes(values),
      edges: heapEdges(values.length),
      caption: `Extract-min from [${values.join(", ")}]: the root leaves, so the last value moves up and sifts down.`,
    },
  ];
  frames.push({
    nodes: heapNodes(values),
    edges: heapEdges(values.length),
    active: ["0"],
    caption: "Remove index 0 (the minimum), then move the last value into the root.",
  });
  values[0] = values.pop()!;
  let i = 0;
  frames.push({
    nodes: heapNodes(values),
    edges: heapEdges(values.length),
    active: ["0"],
    caption: `Root is now ${values[0]} — too big. Compare with its children.`,
  });
  while (true) {
    const left = 2 * i + 1;
    const right = 2 * i + 2;
    let smallest = i;
    if (left < values.length && values[left] < values[smallest]) smallest = left;
    if (right < values.length && values[right] < values[smallest]) smallest = right;
    if (smallest === i) break;
    frames.push({
      nodes: heapNodes(values),
      edges: heapEdges(values.length),
      active: [String(i), String(smallest)],
      caption: `Child ${values[smallest]} is smaller than ${values[i]} — swap down.`,
    });
    [values[i], values[smallest]] = [values[smallest], values[i]];
    i = smallest;
    frames.push({
      nodes: heapNodes(values),
      edges: heapEdges(values.length),
      active: [String(i)],
      caption: `Continue from index ${i}. Array: [${values.join(", ")}].`,
    });
  }
  frames.push({
    nodes: heapNodes(values),
    edges: heapEdges(values.length),
    done: values.map((_, n) => String(n)),
    caption: `Heap restored: [${values.join(", ")}]. Sift-down is O(log n) — the tree is balanced by construction.`,
  });
  return frames;
}

const GRAPH_NODES: TipNode[] = [
  { id: "0", label: "0", x: 160, y: 30 },
  { id: "1", label: "1", x: 78, y: 96 },
  { id: "2", label: "2", x: 242, y: 96 },
  { id: "3", label: "3", x: 160, y: 150 },
  { id: "4", label: "4", x: 246, y: 160 },
];

const GRAPH_EDGES: [string, string][] = [
  ["0", "1"],
  ["0", "2"],
  ["1", "3"],
  ["2", "3"],
  ["3", "4"],
];

const GRAPH_ADJ: Record<string, string[]> = {
  "0": ["1", "2"],
  "1": ["0", "3"],
  "2": ["0", "3"],
  "3": ["1", "2", "4"],
  "4": ["3"],
};

function graphBfs(): TipFrame[] {
  const frames: TipFrame[] = [
    {
      nodes: GRAPH_NODES,
      edges: GRAPH_EDGES,
      caption: "BFS explores in rings: the start, then its neighbours, then their neighbours. A queue does the ordering.",
    },
  ];
  const seen = new Set(["0"]);
  const visited: string[] = [];
  const queue = ["0"];
  frames.push({
    nodes: GRAPH_NODES,
    edges: GRAPH_EDGES,
    active: ["0"],
    labels: { "0": "queue" },
    caption: "Start: put node 0 in the queue and mark it seen.",
  });
  while (queue.length) {
    const node = queue.shift()!;
    visited.push(node);
    const fresh = GRAPH_ADJ[node].filter((n) => !seen.has(n));
    fresh.forEach((n) => {
      seen.add(n);
      queue.push(n);
    });
    frames.push({
      nodes: GRAPH_NODES,
      edges: GRAPH_EDGES,
      active: [node],
      done: [...visited],
      labels: Object.fromEntries(queue.map((n, i) => [n, i === 0 ? "front" : "queue"])),
      caption: `Visit ${node}${fresh.length ? `, enqueue ${fresh.join(" and ")}` : ", nothing new to enqueue"}. Queue: [${queue.join(", ")}].`,
    });
  }
  frames.push({
    nodes: GRAPH_NODES,
    edges: GRAPH_EDGES,
    done: visited,
    caption: "Every node once, every edge once: O(V + E). The visited set is what stops the loop.",
  });
  return frames;
}

function graphDfs(): TipFrame[] {
  const frames: TipFrame[] = [
    {
      nodes: GRAPH_NODES,
      edges: GRAPH_EDGES,
      caption: "DFS follows one path as far as it goes, then backs up. A stack (or recursion) does the ordering.",
    },
  ];
  const seen = new Set<string>();
  const visited: string[] = [];
  const walk = (node: string) => {
    seen.add(node);
    visited.push(node);
    frames.push({
      nodes: GRAPH_NODES,
      edges: GRAPH_EDGES,
      active: [node],
      done: [...visited],
      caption: `Visit ${node}, then recurse into its first unvisited neighbour.`,
    });
    for (const next of GRAPH_ADJ[node]) {
      if (!seen.has(next)) walk(next);
    }
    frames.push({
      nodes: GRAPH_NODES,
      edges: GRAPH_EDGES,
      done: [...visited],
      labels: { [node]: "back up" },
      caption: `${node} has no unvisited neighbours left — return to the caller.`,
    });
  };
  walk("0");
  frames.push({
    nodes: GRAPH_NODES,
    edges: GRAPH_EDGES,
    done: visited,
    caption: `DFS order: ${visited.join(" → ")}. Same O(V + E) cost as BFS, very different order.`,
  });
  return frames;
}

function gridBfs(): TipFrame[] {
  const cells: TipNode[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (r === 1 && c === 1) continue; // wall
      cells.push({ id: `${r}${c}`, label: "", x: 70 + c * 90, y: 36 + r * 58 });
    }
  }
  const open = new Set(cells.map((c) => c.id));
  const edges: [string, string][] = [];
  for (const cell of cells) {
    const r = Number(cell.id[0]);
    const c = Number(cell.id[1]);
    const down = `${r + 1}${c}`;
    const right = `${r}${c + 1}`;
    if (open.has(down)) edges.push([cell.id, down]);
    if (open.has(right)) edges.push([cell.id, right]);
  }
  const dist: Record<string, number> = { "00": 0 };
  const frames: TipFrame[] = [
    {
      nodes: cells,
      edges,
      active: ["00"],
      labels: { "00": "0" },
      caption: "Shortest path on an unweighted grid is BFS: each wave adds exactly one step.",
    },
  ];
  const queue = ["00"];
  while (queue.length) {
    const id = queue.shift()!;
    const r = Number(id[0]);
    const c = Number(id[1]);
    const neighbours = [
      `${r + 1}${c}`,
      `${r}${c + 1}`,
    ].filter((n) => open.has(n));
    for (const n of neighbours) {
      if (dist[n] === undefined) {
        dist[n] = dist[id] + 1;
        queue.push(n);
      }
    }
    frames.push({
      nodes: cells,
      edges,
      active: [id],
      done: Object.keys(dist).filter((k) => (dist[k] ?? 0) <= dist[id]),
      labels: Object.fromEntries(Object.entries(dist).map(([k, v]) => [k, String(v)])),
      caption: `Cell ${id} is ${dist[id]} step(s) from the start. Its unvisited neighbours join the next wave.`,
    });
    if (id === "22") break;
  }
  frames.push({
    nodes: cells,
    edges,
    done: Object.keys(dist),
    labels: Object.fromEntries(Object.entries(dist).map(([k, v]) => [k, String(v)])),
    caption: `Every number is the shortest distance from the start. O(cells) with a queue, no diagonal shortcuts.`,
  });
  return frames;
}

const GRAPH_GENERATORS: Record<string, () => TipFrame[]> = {
  "tree-traversal": treeTraversal,
  "bst-search": bstSearch,
  "tree-levels": treeLevels,
  "heap-sift-up": heapSiftUp,
  "heap-sift-down": heapSiftDown,
  "graph-bfs": graphBfs,
  "graph-dfs": graphDfs,
  "grid-bfs": gridBfs,
};

const SPEEDS = [
  { label: "0.5×", ms: 1200 },
  { label: "1×", ms: 700 },
  { label: "2×", ms: 320 },
];

// ─── component ─────────────────────────────────────────────────────────────

export function DsaVisualizer({ kind, title }: { kind: string; title?: string }) {
  const frames = useMemo(() => GENERATORS[kind]?.() ?? [], [kind]);
  const graphFrames = useMemo(() => GRAPH_GENERATORS[kind]?.() ?? [], [kind]);
  const isGraph = graphFrames.length > 0;
  const total = isGraph ? graphFrames.length : frames.length;

  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(700);

  useEffect(() => {
    setStep(0);
    setPlaying(true);
  }, [kind]);

  useEffect(() => {
    if (!playing || total < 2) return;
    if (step >= total - 1) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setStep((s) => Math.min(s + 1, total - 1)), speed);
    return () => window.clearTimeout(id);
  }, [playing, step, total, speed]);

  if (!total) return null;

  const frame = frames[step];
  const gFrame = graphFrames[step];
  const bars = !isGraph && kind.includes("sort");
  const max = frame ? Math.max(...frame.values, 1) : 1;
  const labelAt = (i: number) =>
    frame?.pointers?.filter((p) => p.index === i).map((p) => p.label) ?? [];
  const caption = isGraph ? gFrame.caption : frame?.caption;

  return (
    <div className="mb-8 mt-6 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="mono-label !text-[9px]">Visualizer</span>
          <p className="text-[13px] font-semibold">{title ?? "Watch the algorithm run"}</p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          {SPEEDS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setSpeed(s.ms)}
              className={cn(
                "rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors",
                speed === s.ms ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-[168px] px-4 py-5">
        {isGraph && gFrame ? (
          <GraphView frame={gFrame} />
        ) : (
          <div className="flex flex-wrap items-end gap-1.5">
            {frame?.values.map((v, i) => {
              const active = frame.active?.includes(i) ?? false;
              const done = frame.done?.includes(i) ?? false;
              const labels = labelAt(i);
              return (
                <motion.div
                  key={`${kind}-${i}`}
                  layout
                  transition={{ type: "spring", stiffness: 320, damping: 26 }}
                  className="flex flex-col items-center gap-1"
                >
                  {bars ? (
                    <div className="flex h-[118px] items-end">
                      <div
                        style={{ height: 22 + (v / max) * 92 }}
                        className={cn(
                          "w-7 rounded-t-md border transition-[height,background-color,border-color] duration-300 sm:w-9",
                          active
                            ? "border-primary bg-primary"
                            : done
                              ? "border-emerald-500/40 bg-emerald-500"
                              : "border-border bg-muted"
                        )}
                      />
                    </div>
                  ) : (
                    <motion.div
                      layout
                      className={cn(
                        "grid size-8 place-items-center rounded-lg border font-mono text-[12px] tabular-nums sm:size-11 sm:text-[13px]",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : done
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "border-border bg-muted/40"
                      )}
                    >
                      {v}
                    </motion.div>
                  )}
                  <span className="font-mono text-[9.5px] text-muted-foreground">{i}</span>
                  <span className="h-3 font-mono text-[9px] leading-none text-primary">
                    {labels.join(" ")}
                  </span>
                </motion.div>
              );
            })}
            {(frame?.values.length ?? 0) === 0 && (
              <p className="font-mono text-[13px] text-muted-foreground">(empty)</p>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-border px-4 py-3">
        <p className="min-h-[61px] text-[12.5px] leading-relaxed text-muted-foreground sm:min-h-[38px]">{caption}</p>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStep(0);
            }}
            aria-label="Restart"
            className="grid size-7 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStep((s) => Math.max(0, s - 1));
            }}
            aria-label="Previous step"
            className="grid size-7 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground"
          >
            <SkipBack className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause" : "Play"}
            className="grid size-8 place-items-center rounded-full bg-[var(--ink)] text-[var(--paper)] transition-transform hover:scale-105"
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStep((s) => Math.min(total - 1, s + 1));
            }}
            aria-label="Next step"
            className="grid size-7 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground"
          >
            <SkipForward className="size-3.5" />
          </button>
          <div className="ml-2 h-1 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${((step + 1) / total) * 100}%` }}
            />
          </div>
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            {step + 1} / {total}
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── tree / graph rendering ────────────────────────────────────────────────

function GraphView({ frame }: { frame: TipFrame }) {
  const pos = new Map(frame.nodes.map((n) => [n.id, n]));
  return (
    <div className="mx-auto max-w-[380px]">
      <svg viewBox="0 0 320 200" className="h-[200px] w-full" role="img" aria-label={frame.caption}>
        {frame.edges.map(([a, b]) => {
          const from = pos.get(a);
          const to = pos.get(b);
          if (!from || !to) return null;
          return (
            <line
              key={`${a}-${b}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              className="transition-all duration-300"
              style={{ stroke: "hsl(var(--border))", strokeWidth: 1.5 }}
            />
          );
        })}
        {frame.nodes.map((n) => {
          const active = frame.active?.includes(n.id) ?? false;
          const done = frame.done?.includes(n.id) ?? false;
          return (
            <g key={n.id}>
              <circle
                cx={n.x}
                cy={n.y}
                r={15}
                className="transition-all duration-300"
                style={{
                  fill: active
                    ? "hsl(var(--primary))"
                    : done
                      ? "hsl(160 84% 39% / 0.22)"
                      : "hsl(var(--muted))",
                  stroke: active
                    ? "hsl(var(--primary))"
                    : done
                      ? "hsl(160 84% 39% / 0.55)"
                      : "hsl(var(--border))",
                  strokeWidth: 1.5,
                }}
              />
              <text
                x={n.x}
                y={n.y + 4}
                textAnchor="middle"
                className="font-mono text-[11px] transition-all duration-300"
                style={{
                  fill: active ? "hsl(var(--primary-foreground))" : "hsl(var(--foreground))",
                }}
              >
                {n.label}
              </text>
              {frame.labels?.[n.id] && (
                <text
                  x={n.x}
                  y={n.y + 26}
                  textAnchor="middle"
                  className="font-mono text-[8.5px]"
                  style={{ fill: "hsl(var(--primary))" }}
                >
                  {frame.labels[n.id]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
