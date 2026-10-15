import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "first-steps",
  title: "First steps",
  order: 1,
  summary:
    "Write your first lines of JavaScript, print results to the console and draw with the pen.",
  outcomes: [
    "Print text and numbers to the console with console.log",
    "Read a program as a list of statements that run from top to bottom",
    "Import functions from a helper library and call them with arguments",
    "Draw a picture on the canvas by putting function calls in the right order",
  ],
  lessons: [
    "what-is-a-program",
    "printing",
    "values-and-types",
    "variables",
    "numbers",
    "strings",
    "calling-functions",
    "reading-errors",
  ],
  projects: ["constellation-map", "recipe-card", "harbour-lighthouse"],
  // Milestone 5 added the other seven lessons, the recipe card project and 15 challenges; the
  // 2026-10-15 curriculum expansion added the harbour lighthouse project and 15 more challenges.
});
