import { defineChallenge } from "@/lib/content/define";

const SERVER = `// A pretend server and a stand-in for fetch. Leave everything below as it is.
const SERVER = {
  "/trains/next": { status: 200, body: '{"to":"Harbour","in":4}' },
  "/trains/all": { status: 200, body: '[{"to":"Harbour"},{"to":"Hills"}]' },
  "/trains/night": { status: 404, body: '{"message":"Not found"}' },
  "/trains/busy": { status: 503, body: "" },
  "/trains/broken": { status: 200, body: "<h1>Maintenance</h1>" },
};

// Like fetch: rejects when the server cannot be reached at all,
// otherwise fulfils with a response object.
async function fakeFetch(url) {
  await null;
  const entry = SERVER[url];
  if (entry === undefined) {
    throw new TypeError("Failed to fetch");
  }
  return {
    ok: entry.status >= 200 && entry.status <= 299,
    status: entry.status,
    json: async () => JSON.parse(entry.body),
  };
}
`;

export default defineChallenge({
  id: "safe-json-fetch",
  track: "async",
  title: "Fetch JSON safely",
  difficulty: "medium",
  access: "pro",
  concepts: ["fetch", "async-await", "error-handling", "json"],
  statement: `Loading JSON from a server can go wrong in three different ways, and a page should say which:

1. The server cannot be reached: \`fetch\` itself rejects.
2. The server answers with an error status such as 404. \`fetch\` does **not** reject for that. Its response has \`ok: false\` and a \`status\`.
3. The answer is not valid JSON: \`response.json()\` rejects.

Write the async function \`safeJsonFetch(url)\`. Use the starter's \`fakeFetch(url)\`, which behaves like \`fetch\` against a pretend server. Return one of these objects, and never reject:

| What happened | Return |
| --- | --- |
| everything worked | \`{ ok: true, data }\`, where \`data\` is the parsed JSON |
| the server could not be reached | \`{ ok: false, error: "network" }\` |
| the status was not ok | \`{ ok: false, error: "HTTP <status>" }\`, such as \`"HTTP 404"\` |
| the body was not valid JSON | \`{ ok: false, error: "bad JSON" }\` |

| Call | Fulfils with |
| --- | --- |
| \`safeJsonFetch("/trains/next")\` | \`{ ok: true, data: { to: "Harbour", in: 4 } }\` |
| \`safeJsonFetch("/trains/night")\` | \`{ ok: false, error: "HTTP 404" }\` |
| \`safeJsonFetch("/buses/next")\` | \`{ ok: false, error: "network" }\` |`,
  functionName: "safeJsonFetch",
  starter: `async function safeJsonFetch(url) {
  const response = await fakeFetch(url);
  const data = await response.json();
  return { ok: true, data };
}

${SERVER}`,
  visibleTests: [
    { args: ["/trains/next"], expected: { ok: true, data: { to: "Harbour", in: 4 } } },
    { args: ["/trains/night"], expected: { ok: false, error: "HTTP 404" } },
    { args: ["/buses/next"], expected: { ok: false, error: "network" } },
  ],
  hiddenTests: [
    {
      args: ["/trains/all"],
      expected: { ok: true, data: [{ to: "Harbour" }, { to: "Hills" }] },
      label: "JSON that is an array",
    },
    {
      args: ["/trains/busy"],
      expected: { ok: false, error: "HTTP 503" },
      label: "a server that is too busy, with an empty body",
    },
    {
      args: ["/trains/broken"],
      expected: { ok: false, error: "bad JSON" },
      label: "status 200 but the body is HTML",
    },
    {
      args: [""],
      expected: { ok: false, error: "network" },
      label: "an empty address",
    },
  ],
  solution: `async function safeJsonFetch(url) {
  let response;
  try {
    response = await fakeFetch(url);
  } catch (error) {
    return { ok: false, error: "network" };
  }
  if (!response.ok) {
    return { ok: false, error: \`HTTP \${response.status}\` };
  }
  try {
    const data = await response.json();
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: "bad JSON" };
  }
}

${SERVER}`,
  explanation: `The solution checks each way of failing in the order it can happen, and returns as soon as one does:

1. A \`try\`/\`catch\` around the \`await fakeFetch(url)\` catches a network failure. \`response\` is declared with \`let\` **before** the \`try\`, so the code after the block can use it.
2. \`response.ok\` is \`true\` only for statuses from 200 to 299. Check it yourself: a 404 or a 503 is a perfectly good answer as far as \`fetch\` is concerned, so nothing throws.
3. A second \`try\`/\`catch\` around \`await response.json()\` catches a body that is not JSON.

Why not one big \`try\` around everything? You could, but then every failure lands in the same \`catch\`, and you would need to look at the error to work out what went wrong. Small \`try\` blocks put each \`catch\` right next to the one thing that can fail there.

The starter shows the usual beginner version. It works on a good day, but a 404 page turns into \`{ ok: true }\` with the error body as data, and the other two failures reject.

With the real \`fetch\`, the code is the same apart from the name. Returning a result object instead of throwing makes the caller's job easy: \`if (result.ok) { show(result.data) } else { showError(result.error) }\`.`,
  alternative: {
    code: `function safeJsonFetch(url) {
  return fakeFetch(url).then(
    (response) => {
      if (!response.ok) {
        return { ok: false, error: \`HTTP \${response.status}\` };
      }
      return response.json().then(
        (data) => ({ ok: true, data }),
        () => ({ ok: false, error: "bad JSON" }),
      );
    },
    () => ({ ok: false, error: "network" }),
  );
}

${SERVER}`,
    note: "The same three checks with then(onFulfilled, onRejected). Giving then two callbacks matters here: the network callback only handles a failed fakeFetch, and a bad body is handled by the inner then. A single .catch at the end would treat every failure the same way.",
  },
});
