import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "modern-javascript",
  title: "Modern JavaScript and modules",
  order: 8,
  summary:
    "Use the newer parts of the language with confidence: modules, iterators, regular expressions, Intl and custom errors.",
  outcomes: [
    "Split a program into modules with import and export",
    "Write safer code with optional chaining and nullish coalescing",
    "Build iterators, generators and protocol-aware objects",
    "Match text with regular expressions and format dates and numbers for any locale",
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
  projects: ["markdown-renderer", "expense-tracker"],
  draft: true,
});
