import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "response-object",
  title: "Response object",
  definition:
    "What [`fetch`](/reference/fetch) gives you when the server answers. `status` is the [HTTP status code](/reference/http-status), `ok` is `true` for statuses 200 to 299, and the body is read once with `await response.json()` (parsed [JSON](/reference/json)) or `await response.text()` (plain text).",
  example: {
    files: {
      "main.js":
        'import "hoist/api"; // switches on the practice data\n\nconst response = await fetch("/tides?station=moon");\nconsole.log(response.ok, response.status);\nconst body = await response.json();\nconsole.log(body.error);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Reading the body twice. After `await response.json()`, a second read fails because the body has been used up.",
    "Reading `response.data` or `response.body` and expecting the parsed data. Call `response.json()`.",
  ],
  lessons: ["async/fetching-data"],
});
