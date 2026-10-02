import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call tryConfig. Leave it as it is.
function tryConfig(json) {
  try {
    return { ok: true, config: parseConfig(json) };
  } catch (error) {
    return {
      ok: false,
      name: error.name,
      message: error.message,
      isConfigError: error instanceof ConfigError,
      cause: error.cause instanceof Error ? error.cause.name : null,
    };
  }
}
`;

const bad = (message: string, cause: string | null = null) => ({
  ok: false,
  name: "ConfigError",
  message,
  isConfigError: true,
  cause,
});

const NEEDS_NAME = 'Config needs a "name"';
const NOT_OBJECT = "Config must be an object";
const BAD_PORT = "Port must be a whole number from 1 to 65535";

export default defineChallenge({
  id: "parse-config",
  track: "modern-javascript",
  title: "A config error of your own",
  difficulty: "medium",
  access: "pro",
  concepts: ["custom-errors", "error-cause", "classes", "inheritance", "try-catch", "json"],
  statement: `A server reads its settings from JSON text. When the text is wrong, the server should stop with one clear kind of error, so the code that starts it can catch **config** problems and let every other error through.

1. Finish the class \`ConfigError\`. It extends \`Error\`, and its \`name\` is \`"ConfigError"\`.
2. Write \`parseConfig(json)\`. It returns \`{ name, port }\`, or throws a \`ConfigError\` with one of these exact messages:

| Problem | Message |
| --- | --- |
| \`JSON.parse\` throws | \`Config is not valid JSON\` |
| the JSON is not a plain object (\`null\`, an array, a number...) | \`${NOT_OBJECT}\` |
| \`name\` is missing, not a string, or empty | \`${NEEDS_NAME}\` |
| \`port\` is given but is not a whole number from 1 to 65535 | \`${BAD_PORT}\` |

When \`port\` is not given, use \`3000\`. Any other properties in the JSON are ignored.

For the first problem, keep the original error: pass it as the **cause**. \`new ConfigError(message, { cause: error })\` stores it on \`error.cause\`, so whoever debugs it later can still see what \`JSON.parse\` complained about. \`Error\` handles the \`{ cause }\` option for you if your constructor passes it on to \`super\`.

The starter includes \`tryConfig(json)\`, which calls \`parseConfig\` and returns either \`{ ok: true, config }\` or the facts of the error it caught: its \`name\`, \`message\`, whether it is a \`ConfigError\`, and the \`name\` of its \`cause\` (or \`null\`). The tests call \`tryConfig\`. Leave it as it is.

\`\`\`js
tryConfig('{"name":"shop","port":8080}');
// { ok: true, config: { name: "shop", port: 8080 } }

tryConfig('{"name":"shop"');
// { ok: false, name: "ConfigError", message: "Config is not valid JSON",
//   isConfigError: true, cause: "SyntaxError" }
\`\`\``,
  functionName: "tryConfig",
  starter: `class ConfigError extends Error {}

function parseConfig(json) {
  const data = JSON.parse(json);
  if (!data.name) {
    throw new Error('Config needs a "name"');
  }
  return { name: data.name, port: data.port || 3000 };
}
${DRIVER}`,
  visibleTests: [
    {
      args: ['{"name":"shop","port":8080}'],
      expected: { ok: true, config: { name: "shop", port: 8080 } },
    },
    { args: ['{"name":"shop"'], expected: bad("Config is not valid JSON", "SyntaxError") },
    { args: ['{"port":80}'], expected: bad(NEEDS_NAME) },
  ],
  hiddenTests: [
    {
      args: ['{"name":"blog","debug":true}'],
      expected: { ok: true, config: { name: "blog", port: 3000 } },
      label: "the default port, extra keys ignored",
    },
    { args: ["[]"], expected: bad(NOT_OBJECT), label: "an array is not a config" },
    { args: ["null"], expected: bad(NOT_OBJECT), label: "null is not a config" },
    { args: ['{"name":"api","port":"80"}'], expected: bad(BAD_PORT), label: "a port in quotes" },
    { args: ['{"name":"api","port":0}'], expected: bad(BAD_PORT), label: "port 0 is not allowed" },
    { args: ['{"name":""}'], expected: bad(NEEDS_NAME), label: "an empty name" },
  ],
  solution: `class ConfigError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "ConfigError";
  }
}

function parseConfig(json) {
  let data;
  try {
    data = JSON.parse(json);
  } catch (error) {
    throw new ConfigError("Config is not valid JSON", { cause: error });
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new ConfigError("${NOT_OBJECT}");
  }
  if (typeof data.name !== "string" || data.name === "") {
    throw new ConfigError('${NEEDS_NAME}');
  }
  const port = data.port ?? 3000;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigError("${BAD_PORT}");
  }
  return { name: data.name, port };
}
${DRIVER}`,
  explanation: `\`class ConfigError extends Error\` makes a new **kind** of error. Instances are still errors (\`error instanceof Error\` is \`true\`, they have a stack trace), and \`error instanceof ConfigError\` lets a \`catch\` block pick out config problems and rethrow the rest. Setting \`this.name\` changes how the error introduces itself: \`ConfigError: Config needs a "name"\`.

The constructor passes \`options\` on to \`super\`, which is where the built-in \`Error\` reads \`{ cause }\` and stores it as \`error.cause\`.

\`JSON.parse\` is the only line that can throw on its own, so only it sits in \`try\`. The \`catch\` **wraps** the low-level SyntaxError in a ConfigError that explains the problem in the program's words, and keeps the original as the cause instead of throwing it away. The other problems are not errors yet, so the code checks for them and throws.

\`data.port ?? 3000\` only fills in a port that is missing. The starter's \`||\` would have quietly turned an invalid port \`0\` into \`3000\` instead of reporting it.`,
  alternative: {
    code: `class ConfigError extends Error {
  name = "ConfigError";
}

function readJson(json) {
  try {
    return JSON.parse(json);
  } catch (error) {
    throw new ConfigError("Config is not valid JSON", { cause: error });
  }
}

const isPort = (value) => Number.isInteger(value) && value >= 1 && value <= 65535;

function parseConfig(json) {
  const data = readJson(json);
  const isObject = typeof data === "object" && data !== null && !Array.isArray(data);
  const checks = [
    [isObject, "${NOT_OBJECT}"],
    [typeof data?.name === "string" && data.name !== "", '${NEEDS_NAME}'],
    [data?.port === undefined || isPort(data.port), "${BAD_PORT}"],
  ];
  for (const [passed, message] of checks) {
    if (!passed) {
      throw new ConfigError(message);
    }
  }
  return { name: data.name, port: data.port ?? 3000 };
}
${DRIVER}`,
    note: "A class field sets name without writing a constructor: the inherited Error constructor already accepts (message, { cause }). A small readJson helper owns the try/catch, and the remaining rules become a list of [passed, message] pairs checked in order.",
  },
});
