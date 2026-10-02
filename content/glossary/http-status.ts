import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "http-status",
  title: "HTTP status code",
  definition:
    "A three-digit number in every response that says how the request went. 200 to 299 mean success (200 OK, 201 Created), 400 to 499 mean the request was wrong (400 Bad Request, 404 Not Found, 429 Too Many Requests), and 500 to 599 mean the server failed (500, 503 Service Unavailable). Read it as `response.status`.",
  example: {
    files: {
      "main.js":
        'import "hoist/api"; // switches on the practice data\n\nfor (const path of ["/stations", "/tides", "/tides?station=moon"]) {\n  const response = await fetch(path);\n  console.log(path, "->", response.status, response.ok ? "OK" : "not OK");\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Treating every response as a success. A 404 or 500 still fulfils the fetch promise.",
    "Retrying a 404 or 400. The same request will fail the same way; retries help with 503 and network failures.",
  ],
  lessons: ["async/fetching-data"],
});
