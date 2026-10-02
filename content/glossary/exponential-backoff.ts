import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "exponential-backoff",
  title: "Exponential backoff",
  definition:
    "A way of spacing out [retries](/reference/retry): wait a little before the second attempt, then double the wait each time, for example 100 ms, 200 ms, 400 ms. A struggling server gets more and more breathing room.",
  example: {
    files: {
      "main.js":
        "let delay = 100;\nfor (let attempt = 1; attempt <= 4; attempt++) {\n  console.log(`Before attempt ${attempt + 1}, wait ${delay} ms`);\n  delay = delay * 2;\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Adding a fixed amount instead of multiplying, so the waits grow too slowly to help.",
    "Letting the wait grow without limit. Cap the number of attempts, or the largest wait.",
  ],
  lessons: ["async/loading-retries-cancellation"],
});
