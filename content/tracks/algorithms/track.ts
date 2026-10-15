import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "algorithms",
  title: "Algorithms and data structures",
  order: 10,
  summary:
    "Solve unfamiliar problems with a method, then make the answers fast with the patterns behind them, from two pointers and hash maps to trees and graphs.",
  outcomes: [
    "Break a problem down with a repeatable method: restate it, list edge cases, start with brute force, then optimise",
    "Replace nested loops with two pointers, sliding windows, prefix sums and hash map lookups",
    "Build and use stacks, queues, linked lists, trees and graphs",
    "Implement and compare sorting algorithms, binary search and backtracking",
  ],
  lessons: [
    "problem-solving-method",
    "string-and-array-patterns",
    "two-pointers-and-sliding-windows",
    "hash-maps",
    "stacks-and-queues",
    "linked-lists",
    "backtracking",
    "sorting-algorithms",
    "binary-search",
    "trees-and-graphs",
  ],
  projects: ["sorting-visualizer", "maze-solver", "map-colouring"],
});
