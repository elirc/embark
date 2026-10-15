import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "modern-javascript",
  title: "Modern JavaScript and modules",
  order: 8,
  summary:
    "Use the newer parts of the language with confidence: modules, optional chaining, generators, symbols, regular expressions, Intl and custom errors.",
  outcomes: [
    "Split a program into modules, one per concern, that share code with import and export",
    "Read incomplete data safely with optional chaining and nullish coalescing",
    "Build iterators, generators and objects that plug into the language's protocols",
    "Match, parse and rewrite text with regular expressions",
    "Format dates and numbers for any locale and report problems with custom error types",
  ],
  lessons: [
    "import-and-export",
    "optional-chaining-and-nullish",
    "iterators-and-generators",
    "symbols-and-protocols",
    "regular-expressions",
    "dates-numbers-intl",
    "error-types",
    "tagged-templates",
    "structuring-programs",
  ],
  projects: ["markdown-renderer", "expense-tracker", "departure-board"],
});
