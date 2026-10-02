/**
 * Plain-language explanations of runtime and syntax errors (SPEC 5.8).
 *
 * `explainError(err, files)` matches an error by its kind, name and message against the
 * patterns below. Messages differ between engines, so each pattern accepts the V8 (Chrome,
 * Edge, Node), SpiderMonkey (Firefox) and JavaScriptCore (Safari) wordings where they differ.
 * The first matching pattern wins; anything else gets a generic explanation by error name.
 *
 * Every explanation is written to the learner in the second person, in plain words:
 * `title` (a few words), `explanation` (what the message means), `likelyCause` (the usual
 * mistake behind it) and `fixHint` (what to try, without writing the code for them).
 *
 * `explainOutputHints(result)` is separate and heuristic: it looks for suspicious values in the
 * console (NaN, undefined, "[object Object]", Infinity) that are not errors but usually mean a
 * mistake. Those hints are guesses and say so.
 */
import type { AnyNode, Node } from "acorn";
import type { Files } from "@/lib/content/schemas";
import type { ConsoleEntry, RuntimeError } from "@/lib/runner/types";
import { inlineScripts, keyName, parseSource, patternNames, walkAll } from "./parse";

export interface ErrorExplanation {
  /** Stable id of the pattern that matched (for tests and analytics). */
  id: string;
  title: string;
  explanation: string;
  likelyCause: string;
  fixHint: string;
  /** 1-based line in `file`, when the error has one. */
  line?: number;
  file?: string;
  /** The source text of that line, trimmed. */
  code?: string;
}

type Parts = Omit<ErrorExplanation, "id" | "line" | "file" | "code">;

interface Pattern {
  id: string;
  /** `code` is the source line the error points at, when known (used to tell causes apart). */
  test(err: RuntimeError, code: string | undefined): RegExpMatchArray | true | null | false;
  explain(
    match: RegExpMatchArray | true,
    err: RuntimeError,
    files: Files,
    code: string | undefined,
  ): Parts;
}

/** Methods that only arrays have; calling one on something else gets the "needs an array" help. */
const ARRAY_METHODS = new Set([
  "map",
  "filter",
  "forEach",
  "reduce",
  "find",
  "findIndex",
  "some",
  "every",
  "push",
  "pop",
  "shift",
  "unshift",
  "includes",
  "indexOf",
  "join",
  "sort",
  "slice",
  "splice",
  "concat",
  "flat",
  "flatMap",
  "reverse",
  "at",
]);

/** Method and property names by kind of value, for "did you mean" suggestions. */
export const MEMBER_NAMES = {
  string: [
    "length",
    "at",
    "charAt",
    "charCodeAt",
    "codePointAt",
    "concat",
    "endsWith",
    "includes",
    "indexOf",
    "lastIndexOf",
    "localeCompare",
    "match",
    "matchAll",
    "normalize",
    "padEnd",
    "padStart",
    "repeat",
    "replace",
    "replaceAll",
    "search",
    "slice",
    "split",
    "startsWith",
    "substring",
    "toLowerCase",
    "toUpperCase",
    "toLocaleLowerCase",
    "toLocaleUpperCase",
    "toString",
    "trim",
    "trimEnd",
    "trimStart",
  ],
  array: [
    ...ARRAY_METHODS,
    "length",
    "entries",
    "fill",
    "findLast",
    "findLastIndex",
    "keys",
    "lastIndexOf",
    "toReversed",
    "toSorted",
    "toSpliced",
    "values",
    "with",
  ],
  number: ["toFixed", "toPrecision", "toString", "toLocaleString", "toExponential"],
  object: ["hasOwnProperty", "toString", "valueOf"],
  map: ["get", "set", "has", "delete", "clear", "forEach", "keys", "values", "entries", "size"],
  set: ["add", "has", "delete", "clear", "forEach", "values", "entries", "size"],
} as const;

/** Members of well-known globals: `console.lgo()` can only mean a console method. */
export const GLOBAL_MEMBERS: Readonly<Record<string, readonly string[]>> = {
  console: [
    "log",
    "info",
    "warn",
    "error",
    "debug",
    "table",
    "group",
    "groupCollapsed",
    "groupEnd",
    "clear",
    "count",
    "countReset",
    "time",
    "timeEnd",
    "timeLog",
    "dir",
    "assert",
    "trace",
  ],
  Math: [
    "abs",
    "ceil",
    "floor",
    "round",
    "trunc",
    "sign",
    "sqrt",
    "cbrt",
    "pow",
    "max",
    "min",
    "random",
    "sin",
    "cos",
    "tan",
    "atan2",
    "hypot",
    "log",
    "log2",
    "log10",
    "exp",
    "PI",
  ],
  JSON: ["parse", "stringify"],
  Object: ["keys", "values", "entries", "assign", "freeze", "fromEntries", "create", "groupBy"],
  Array: ["isArray", "from", "of"],
  Number: ["isInteger", "isNaN", "isFinite", "parseFloat", "parseInt", "isSafeInteger"],
  String: ["fromCharCode", "raw"],
  Promise: ["all", "allSettled", "race", "any", "resolve", "reject"],
  Date: ["now", "parse", "UTC"],
  localStorage: ["getItem", "setItem", "removeItem", "clear", "key", "length"],
  document: [
    "querySelector",
    "querySelectorAll",
    "getElementById",
    "getElementsByClassName",
    "getElementsByTagName",
    "createElement",
    "createTextNode",
    "addEventListener",
    "removeEventListener",
    "body",
    "title",
  ],
};

const KNOWN_GLOBALS = [
  "console",
  "Math",
  "JSON",
  "Number",
  "String",
  "Boolean",
  "Array",
  "Object",
  "Date",
  "Map",
  "Set",
  "Promise",
  "document",
  "window",
  "setTimeout",
  "setInterval",
  "clearTimeout",
  "clearInterval",
  "parseInt",
  "parseFloat",
  "isNaN",
  "fetch",
  "localStorage",
  "undefined",
  "null",
  "true",
  "false",
];

/** Global functions a learner may call by name, for typos such as `parseint(...)`. */
const GLOBAL_FUNCTIONS = [
  "parseInt",
  "parseFloat",
  "isNaN",
  "setTimeout",
  "setInterval",
  "clearTimeout",
  "clearInterval",
  "fetch",
  "String",
  "Number",
  "Boolean",
];

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** The JavaScript of a learner file (HTML files contribute their inline scripts; CSS nothing). */
function scriptOf(path: string, source: string): string | undefined {
  if (/\.html?$/i.test(path)) return inlineScripts(source);
  if (/\.css$/i.test(path)) return undefined;
  return source;
}

/** The regular-expression fallback for files that do not parse (the usual case for syntax errors). */
function declaredNamesByText(source: string, names: Set<string>): void {
  for (const m of source.matchAll(/\b(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) {
    names.add(m[1]!);
  }
  for (const m of source.matchAll(/import\s*\{([^}]*)\}/g)) {
    for (const part of m[1]!.split(",")) {
      const local = part
        .split(/\s+as\s+/)
        .pop()
        ?.trim();
      if (local && IDENTIFIER.test(local)) names.add(local);
    }
  }
  for (const m of source.matchAll(/\(([^()]*)\)\s*(?:=>|\{)/g)) {
    for (const part of m[1]!.split(",")) {
      const p = part
        .replace(/=.*$/, "")
        .replace(/^\.\.\./, "")
        .trim();
      if (IDENTIFIER.test(p)) names.add(p);
    }
  }
}

interface Declarations {
  /** Variables, functions, classes, parameters and imports. */
  names: Set<string>;
  /** Object keys, class members and assigned properties (`x.total = …`). */
  properties: Set<string>;
  /** What a top-level-ish `const x = <literal>` holds, by name. */
  kinds: Map<string, ValueKind>;
}

type ValueKind = keyof typeof MEMBER_NAMES;

/** The kind of value an initialiser produces, when it is obvious from the code. */
function kindOfInit(init: AnyNode | null | undefined): ValueKind | undefined {
  if (!init) return undefined;
  switch (init.type) {
    case "Literal":
      if (typeof init.value === "string") return "string";
      if (typeof init.value === "number") return "number";
      return undefined;
    case "TemplateLiteral":
      return "string";
    case "ArrayExpression":
      return "array";
    case "ObjectExpression":
      return "object";
    case "NewExpression":
      if (init.callee.type === "Identifier" && init.callee.name === "Map") return "map";
      if (init.callee.type === "Identifier" && init.callee.name === "Set") return "set";
      return undefined;
    case "BinaryExpression":
      if (init.operator === "+") {
        const l = kindOfInit(init.left as AnyNode);
        const r = kindOfInit(init.right);
        if (l === "string" || r === "string") return "string";
        if (l === "number" && r === "number") return "number";
      }
      return ["-", "*", "/", "%", "**"].includes(init.operator) ? "number" : undefined;
    case "CallExpression": {
      const callee = init.callee;
      if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") return;
      const method = callee.property.name;
      if (["split", "map", "filter", "slice", "concat", "toSorted"].includes(method)) {
        return method === "slice" || method === "concat" ? undefined : "array";
      }
      if (
        /^(?:to(?:Upper|Lower)Case|trim(?:Start|End)?|pad(?:Start|End)|repeat|replace(?:All)?|toFixed|join)$/.test(
          method,
        )
      )
        return "string";
      return undefined;
    }
    default:
      return undefined;
  }
}

/** Names, properties and obvious value kinds declared in the learner's files (from the AST). */
export function declarations(files: Files): Declarations {
  const out: Declarations = { names: new Set(), properties: new Set(), kinds: new Map() };
  for (const [path, raw] of Object.entries(files)) {
    const source = scriptOf(path, raw);
    if (source === undefined) continue;
    const ast = parseSource(source);
    if (!ast) {
      declaredNamesByText(source, out.names);
      for (const m of source.matchAll(/([A-Za-z_$][\w$]*)\s*:/g)) out.properties.add(m[1]!);
      continue;
    }
    const addPattern = (p: AnyNode | null | undefined) =>
      patternNames(p).forEach((n) => out.names.add(n));
    walkAll(ast as Node, (node) => {
      switch (node.type) {
        case "VariableDeclarator": {
          addPattern(node.id);
          const kind = kindOfInit(node.init);
          if (node.id.type === "Identifier" && kind) out.kinds.set(node.id.name, kind);
          break;
        }
        case "FunctionDeclaration":
        case "FunctionExpression":
        case "ArrowFunctionExpression":
          if ("id" in node && node.id) out.names.add(node.id.name);
          node.params.forEach(addPattern);
          break;
        case "ClassDeclaration":
        case "ClassExpression":
          if (node.id) out.names.add(node.id.name);
          break;
        case "ImportSpecifier":
        case "ImportDefaultSpecifier":
        case "ImportNamespaceSpecifier":
          out.names.add(node.local.name);
          break;
        case "CatchClause":
          addPattern(node.param);
          break;
        case "Property":
        case "MethodDefinition":
        case "PropertyDefinition": {
          const key = keyName(node.key as AnyNode, node.computed);
          if (key) out.properties.add(key);
          break;
        }
        case "AssignmentExpression":
          if (node.left.type === "MemberExpression" && !node.left.computed) {
            const key = keyName(node.left.property as AnyNode, false);
            if (key) out.properties.add(key);
          }
          break;
        default:
          break;
      }
    });
  }
  return out;
}

/** Names a learner declared in their files, for "did you mean" suggestions. */
export function declaredNames(files: Files): string[] {
  return [...declarations(files).names];
}

/** Levenshtein distance where swapping two neighbouring letters counts as one typo (`lgo`). */
export function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [
    i,
    ...Array<number>(b.length).fill(0),
  ]);
  for (let j = 1; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        dp[i]![j] = Math.min(dp[i]![j]!, dp[i - 2]![j - 2]! + 1);
    }
  }
  return dp[a.length]![b.length]!;
}

/**
 * The closest known name to `name`: the same letters in other capitals, or at most two typos
 * (one for names of three letters or fewer), compared case-insensitively. Ties go to the
 * earlier candidate, so list the likeliest candidates first.
 */
export function closestName(name: string, candidates: Iterable<string>): string | undefined {
  let best: { name: string; d: number } | undefined;
  const lower = name.toLowerCase();
  const limit = name.length <= 3 ? 1 : 2;
  for (const c of candidates) {
    if (c === name) continue;
    const d = c.toLowerCase() === lower ? 0 : editDistance(c.toLowerCase(), lower);
    if (d <= limit && (!best || d < best.d)) best = { name: c, d };
  }
  return best?.name;
}

/**
 * Suggestion for `target.member` that is not a function (or not there): the members of a
 * well-known global (`console`, `Math` …) for those, otherwise names that suit the target's
 * kind of value when the code shows it (`const name = "Ada"` is text), the learner's own
 * properties, and the common string, array and number methods. Console methods are never
 * offered for anything but `console`.
 */
export function suggestMember(
  target: string,
  member: string,
  files: Files,
  decl: Declarations = declarations(files),
): string | undefined {
  const known = GLOBAL_MEMBERS[target];
  if (known) return closestName(member, known);
  const kind = IDENTIFIER.test(target) ? decl.kinds.get(target) : undefined;
  const pool = kind
    ? [...MEMBER_NAMES[kind], ...(kind === "object" ? decl.properties : [])]
    : [
        ...decl.properties,
        ...MEMBER_NAMES.string,
        ...MEMBER_NAMES.array,
        ...MEMBER_NAMES.number,
        ...MEMBER_NAMES.map,
        ...MEMBER_NAMES.object,
      ];
  return closestName(member, pool);
}

/** "text", "a number" … for a kind of value, in feedback. */
const KIND_WORDS: Record<ValueKind, string> = {
  string: "text (a string)",
  number: "a number",
  array: "an array",
  object: "an object",
  map: "a Map",
  set: "a Set",
};

/** The source line an error points at (its file, or the only file), untrimmed. */
function lineOf(err: RuntimeError, files: Files): string | undefined {
  if (!err.line) return undefined;
  const source = err.file
    ? files[err.file]
    : Object.keys(files).length === 1
      ? Object.values(files)[0]
      : undefined;
  return source?.split("\n")[err.line - 1];
}

/**
 * The expression that turned out `undefined` in a "cannot read property" error: from the
 * message when the engine names it (Firefox, Safari), otherwise from the highlighted line.
 */
function undefinedExpression(
  err: RuntimeError,
  code: string | undefined,
  prop: string | undefined,
) {
  const named =
    err.message.match(/,\s*([\w$.[\]]+) is (?:undefined|null)/)?.[1] ??
    err.message.match(/^([\w$.[\]]+) is (?:undefined|null)$/)?.[1] ??
    err.message.match(/evaluating '([\w$.[\]]+)\.[\w$]+'\)/)?.[1];
  if (named) return named;
  if (!code || !prop) return undefined;
  const escaped = prop.replace(/[$]/g, "\\$&");
  const chain = new RegExp(
    `([A-Za-z_$][\\w$]*(?:\\??\\.[A-Za-z_$][\\w$]*|\\[\\d+\\])+)\\??\\.${escaped}\\b`,
  );
  return code.match(chain)?.[1]?.replace(/\?\./g, ".");
}

const q = (s: string) => `\`${s}\``;

/** V8's wording for any character it cannot read (an open quote, a curly quote, `#` …). */
const INVALID_TOKEN = /Invalid or unexpected token/;

const patterns: Pattern[] = [
  {
    id: "loop-timeout",
    test: (e) => e.kind === "loopGuard",
    explain: () => ({
      title: "A loop that never ends",
      explanation:
        "One of your loops kept going for more than three seconds, so it was stopped to keep the page responsive.",
      likelyCause:
        "The loop's condition never becomes false: the counter is not changed inside the loop, it changes in the wrong direction, or the condition compares against the wrong value.",
      fixHint:
        "Look at the loop on the highlighted line. Check that something inside it moves the counter towards the end, and that the condition can become false.",
    }),
  },
  {
    id: "run-timeout",
    test: (e) => e.kind === "timeout",
    explain: () => ({
      title: "Your program took too long",
      explanation:
        "Your code was still running after five seconds, so it was stopped. Programs here should finish quickly.",
      likelyCause:
        "Usually a loop or a chain of timers that never stops, or a function that waits for something that never happens.",
      fixHint:
        "Find the part of your code that repeats. Make sure it has a clear way to stop, then run it again.",
    }),
  },
  {
    id: "stack-overflow",
    test: (e) =>
      e.kind === "stackOverflow" ||
      /Maximum call stack size exceeded|too much recursion|call stack size/i.test(e.message),
    explain: () => ({
      title: "A function that calls itself forever",
      explanation:
        "A function in your code kept calling itself (or two functions kept calling each other) until there was no room left to remember all the calls.",
      likelyCause:
        "A recursive function is missing its stopping case, or the stopping case is never reached because the input does not get smaller.",
      fixHint:
        "Find the function that calls itself. Check that it has an `if` that returns without calling itself, and that each call moves closer to that case.",
    }),
  },
  {
    id: "unhandled-rejection",
    test: (e) => e.kind === "unhandledRejection",
    explain: (_m, e) => ({
      title: "A promise failed and nothing caught it",
      explanation: `Something your code was waiting for failed with ${e.name}: ${e.message}, and no part of your code handled that failure.`,
      likelyCause:
        "An `await` outside a `try`/`catch`, or a promise chain with no `.catch(...)` at the end, met a failed request or a thrown error.",
      fixHint:
        "Wrap the `await` in `try { ... } catch (error) { ... }`, or add `.catch(...)` to the end of the promise chain, and decide what your program should do when it fails.",
    }),
  },
  {
    id: "dialog-unavailable",
    test: (e) =>
      e.message.match(
        /\b(alert|prompt|confirm)\b(?: is not defined|.*not available|.*not supported)/,
      ) ?? e.message.match(/Can't find variable: (alert|prompt|confirm)\b/),
    explain: (m) => ({
      title: `${q((m as RegExpMatchArray)[1]!)} is not available here`,
      explanation: `Pop-up boxes such as ${q("alert")}, ${q("prompt")} and ${q("confirm")} are switched off in Hoist, because they would freeze the page while you code.`,
      likelyCause: "You used a pop-up box to show or ask for a value.",
      fixHint:
        "To show a value, use `console.log(...)`. To ask for one, set it in a variable at the top of your file, or read it from an input on the page in the DOM lessons.",
    }),
  },
  {
    id: "not-defined",
    test: (e) =>
      e.message.match(/^'?([A-Za-z_$][\w$]*)'? is not defined/) ??
      e.message.match(/^Can't find variable: ([A-Za-z_$][\w$]*)/),
    explain: (m, _e, files) => {
      const name = (m as RegExpMatchArray)[1]!;
      const guess = closestName(name, [...declaredNames(files), ...KNOWN_GLOBALS]);
      return {
        title: `${q(name)} is not defined`,
        explanation: `Your code uses the name ${q(name)}, but JavaScript has no variable or function with that name at that point.`,
        likelyCause: guess
          ? `A spelling or capital-letter difference: you have ${q(guess)}, but the code says ${q(name)}.`
          : `The name is misspelled, has different capital letters from where it was created, was never created with \`const\`, \`let\` or \`function\`, or was created inside a block or function that this line cannot see.`,
        fixHint: guess
          ? `Did you mean ${q(guess)}? Make the two spellings match exactly, including capitals.`
          : `Check the spelling and capitals of ${q(name)}. If it should be a variable, create it with \`const\` or \`let\` before this line. If it is text, put it in quotes.`,
      };
    },
  },
  {
    id: "use-before-declaration",
    test: (e) =>
      e.message.match(/Cannot access '([^']+)' before initialization/) ??
      e.message.match(
        /can't access lexical declaration [`'"]?([^`'"\s]+)[`'"]? before initiali[sz]ation/,
      ) ??
      e.message.match(/Cannot access uninitialized variable/),
    explain: (m) => {
      const name = Array.isArray(m) && m[1] ? q(m[1]) : "a variable";
      return {
        title: `${name} is used before it is created`,
        explanation: `Your code reads ${name} on a line that runs before the line that creates it with \`const\` or \`let\`.`,
        likelyCause:
          "The lines are in the wrong order, or a function that uses the variable is called before the variable is declared.",
        fixHint: `Move the line that creates ${name} above the first line that uses it.`,
      };
    },
  },
  {
    id: "const-reassign",
    test: (e) =>
      /Assignment to constant variable/.test(e.message) ||
      e.message.match(/invalid assignment to const [`'"]?([^`'"\s]+)/) ||
      /Attempted to assign to readonly property/.test(e.message),
    explain: (m) => {
      const name = Array.isArray(m) && m[1] ? q(m[1]) : "a `const` variable";
      return {
        title: "Changing a `const`",
        explanation: `Your code gives ${name} a new value, but it was created with \`const\`, which means it can never be reassigned.`,
        likelyCause:
          "A counter, total or other value that changes over time was declared with `const`.",
        fixHint:
          "If the value really needs to change, declare it with `let` instead. If it should not change, create a new variable for the new value.",
      };
    },
  },
  {
    id: "redeclaration",
    test: (e) =>
      e.message.match(/Identifier '([^']+)' has already been declared/) ??
      e.message.match(/redeclaration of (?:let|const|var|class|function)? ?[`'"]?([^`'"\s]+)/) ??
      e.message.match(/Cannot declare a (?:let|const|class) variable twice: '([^']+)'/),
    explain: (m) => {
      const name = q((m as RegExpMatchArray)[1]!);
      return {
        title: `${name} is created twice`,
        explanation: `Your code creates a variable called ${name} more than once in the same place. Each name can only be declared once with \`let\`, \`const\` or \`class\`.`,
        likelyCause:
          "You wrote `let` or `const` again when you only meant to change the value, or you copied a line that declares the variable.",
        fixHint: `Keep the first declaration of ${name}. On later lines, either drop the \`let\` to change it, or pick a different name.`,
      };
    },
  },
  {
    id: "missing-const-initializer",
    test: (e) =>
      /Missing initializer in const declaration|missing = in const declaration|const declared variable '[^']+' must have an initializer/.test(
        e.message,
      ),
    explain: () => ({
      title: "A `const` without a value",
      explanation:
        "You created a `const` without a value. A `const` must get its value on the same line it is created, because it can never be changed later.",
      likelyCause: "You wrote `const name;` and planned to set it afterwards.",
      fixHint:
        "Give it a value right away with `const name = ...;`, or use `let` if the value comes later.",
    }),
  },
  {
    id: "dom-element-missing",
    test: (e) =>
      e.message.match(
        /Cannot (?:read|set) propert(?:y|ies) of null \((?:reading|setting) '(addEventListener|textContent|innerHTML|value|style|classList|appendChild|append|remove|setAttribute|querySelector)'\)/,
      ) ??
      e.message.match(
        /null is not an object \(evaluating '[^']*\.(addEventListener|textContent|innerHTML|value|style|classList)'\)/,
      ),
    explain: (m) => ({
      title: "The element was not found",
      explanation: `Your code tried to use ${q((m as RegExpMatchArray)[1]!)} on an element, but the search for that element found nothing, so it got \`null\`.`,
      likelyCause:
        "The selector in `querySelector` or `getElementById` does not match anything on the page: a typo, a missing `#` or `.`, or the element is created later.",
      fixHint:
        "Compare the selector with the HTML character by character. Use `#` for ids and `.` for classes. Make sure the element exists before this line runs.",
    }),
  },
  {
    id: "read-property-of-undefined",
    test: (e) =>
      e.message.match(
        /Cannot read propert(?:y|ies) of (undefined|null)(?: \(reading '([^']*)'\))?/,
      ) ??
      e.message.match(/Cannot read property '([^']*)' of (undefined|null)/) ??
      e.message.match(/can't access property [`'"]?([^`'",]*)[`'"]?, \S+ is (undefined|null)/) ??
      e.message.match(/^(undefined|null) is not an object \(evaluating '([^']*)'\)/) ??
      e.message.match(/^\S+ is (undefined|null)$/),
    explain: (_m, e, files, code) => {
      const what = /\bnull\b/.test(e.message) ? "null" : "undefined";
      const prop =
        e.message.match(/\(reading '([^']*)'\)/)?.[1] ??
        e.message.match(/property '([^']*)' of/)?.[1] ??
        e.message.match(/access property [`'"]?([^`'",]*)/)?.[1] ??
        e.message.match(/evaluating '[\w$.[\]]+\.([\w$]+)'\)/)?.[1];
      const propText = prop ? ` called ${q(prop)}` : "";
      // `recipe.titel.length`: the undefined value is a misspelled property of `recipe`.
      const expr = what === "undefined" ? undefinedExpression(e, code, prop) : undefined;
      const parts = expr?.split(".") ?? [];
      const missing = parts.length >= 2 ? parts.at(-1)! : undefined;
      const decl = missing && IDENTIFIER.test(missing) ? declarations(files) : undefined;
      const guess =
        decl && missing && !decl.properties.has(missing)
          ? suggestMember(parts.slice(0, -1).join("."), missing, files, decl)
          : undefined;
      if (guess && expr && missing) {
        return {
          title: `Reading from ${q(what)}`,
          explanation: `Your code asked for a property${propText} of ${q(expr)}, but ${q(expr)} is ${q(what)}, which has no properties at all.`,
          likelyCause: `A spelling or capital-letter difference: there is no property called ${q(missing)}, so ${q(expr)} is \`undefined\`. Did you mean ${q(guess)}?`,
          fixHint: `Change ${q(missing)} to ${q(guess)} and run again. Property names must match exactly, including capitals.`,
        };
      }
      return {
        title: `Reading from ${q(what)}`,
        explanation: `Your code asked for a property${propText} of a value that is ${q(what)}, which has no properties at all.`,
        likelyCause:
          what === "null"
            ? "A search came back empty (for example `querySelector` or `find` found nothing), or a variable was set to `null`."
            : "A variable was never given a value, an array index is past the end, an object key is misspelled, or a function forgot to `return` its result.",
        fixHint: `Look at the value just before ${prop ? q(`.${prop}`) : "the dot"} on the highlighted line. Print it with \`console.log\` to see what it holds, then trace back to where it should have been set.`,
      };
    },
  },
  {
    id: "set-property-of-undefined",
    test: (e) =>
      e.message.match(/Cannot set propert(?:y|ies) of (undefined|null)/) ??
      e.message.match(/can't assign to property [`'"]?([^`'"]*)[`'"]? on (undefined|null)/) ??
      e.message.match(/Cannot set property '([^']*)' of (undefined|null)/),
    explain: (_m, e) => {
      const what = /\bnull\b/.test(e.message) ? "null" : "undefined";
      const prop =
        e.message.match(/\(setting '([^']*)'\)/)?.[1] ??
        e.message.match(/property [`'"]?([^`'" ]*)/)?.[1];
      return {
        title: `Setting a property on ${q(what)}`,
        explanation: `Your code tried to store a value${prop ? ` in ${q(prop)}` : ""} on something that is ${q(what)}, which cannot hold properties.`,
        likelyCause:
          "The object you meant to change does not exist yet, or the expression before the dot points at the wrong thing.",
        fixHint:
          "Check the part before the last dot on the highlighted line. Create the object first, or fix the name so it points at the object you meant.",
      };
    },
  },
  {
    id: "destructure-undefined",
    test: (e) =>
      /Cannot destructure (?:property '[^']*' of )?'?[^']*'? as it is (?:undefined|null)/.test(
        e.message,
      ) || /can't destructure|Right side of assignment cannot be destructured/.test(e.message),
    explain: () => ({
      title: "Unpacking a value that is missing",
      explanation:
        "Your code uses `{ ... }` or `[ ... ]` to unpack a value, but the value is `undefined` or `null`, so there is nothing to unpack.",
      likelyCause:
        "A function was called without the object it expects, or a variable was not set before it was unpacked.",
      fixHint:
        "Check what is on the right of the `=` (or the argument passed in). Pass the object, or give a default such as `= {}`.",
    }),
  },
  {
    id: "array-method-on-non-array",
    test: (e) => {
      const m =
        e.message.match(/^(\S+)\.(\w+) is not a function/) ??
        e.message.match(/^(\S+)\.(\w+) is not a function\. \(In/);
      return m && ARRAY_METHODS.has(m[2]!) ? m : null;
    },
    explain: (m) => {
      const [, target, method] = m as RegExpMatchArray;
      return {
        title: `${q(`.${method}`)} needs an array`,
        explanation: `Your code calls ${q(`.${method}(...)`)} on ${q(target!)}, but that value is not an array, so it does not have a ${q(method!)} method.`,
        likelyCause:
          "The value is a single item, an object, text, a number or `undefined`, instead of the array you expected. Data from `JSON.parse` or an API is often wrapped in an object.",
        fixHint: `Print ${q(target!)} with \`console.log\` to see what it really holds. If the array is inside it, reach for that property first.`,
      };
    },
  },
  {
    id: "class-without-new",
    test: (e) =>
      e.message.match(/Class constructor (\S+) cannot be invoked without 'new'/) ??
      e.message.match(/class constructors must be invoked with 'new'/) ??
      e.message.match(/Cannot call a class constructor without \|new\|/),
    explain: (m) => {
      const name = Array.isArray(m) && m[1] ? q(m[1]) : "a class";
      return {
        title: "A class needs `new`",
        explanation: `Your code calls ${name} like a plain function. A class can only be used to make objects with \`new\`.`,
        likelyCause: "The word `new` is missing in front of the class name.",
        fixHint: `Write \`new\` before ${name}, as in \`new ClassName(...)\`.`,
      };
    },
  },
  {
    id: "not-a-constructor",
    test: (e) => e.message.match(/^(.+?) is not a constructor/),
    explain: (m) => {
      const name = q((m as RegExpMatchArray)[1]!);
      return {
        title: `${name} cannot be used with \`new\``,
        explanation: `Your code wrote \`new\` in front of ${name}, but it is not a class or constructor, so it cannot make new objects.`,
        likelyCause:
          "The name points at an ordinary value or an arrow function, or it is misspelled, or it was imported under the wrong name.",
        fixHint: `Check what ${name} really is. If it is a function that returns an object, call it without \`new\`. If it should be a class, check its spelling and import.`,
      };
    },
  },
  {
    id: "not-iterable",
    test: (e) =>
      e.message.match(/^(.+?) is not iterable/) ??
      e.message.match(/(\S+) is not a function or its return value is not iterable/) ??
      e.message.match(/Spread syntax requires \.\.\.iterable/),
    explain: (m) => {
      const target = Array.isArray(m) && m[1] ? q(m[1]) : "the value";
      return {
        title: "Looping over something that is not a list",
        explanation: `Your code tried to go through ${target} one item at a time (with \`for...of\`, spread \`...\` or unpacking), but it is not a list-like value.`,
        likelyCause:
          "A plain object, a number or `undefined` was used where an array, text, Map or Set was expected.",
        fixHint:
          "Print the value to see what it holds. For an object, loop over `Object.keys(obj)`, `Object.values(obj)` or `Object.entries(obj)` instead.",
      };
    },
  },
  {
    id: "not-a-function",
    test: (e) =>
      e.message.match(/^(.+?) is not a function/) ??
      e.message.match(/^'?(.+?)'? is not a function\b/) ??
      e.message.match(/(\S+) is not callable/),
    explain: (m, _e, files) => {
      const raw = (m as RegExpMatchArray)[1]!.replace(/\(intermediate value\)/g, "(...)");
      const dot = raw.lastIndexOf(".");
      const target = dot > 0 ? raw.slice(0, dot) : undefined;
      const last = dot > 0 ? raw.slice(dot + 1) : raw;
      const decl = declarations(files);
      let guess: string | undefined;
      if (IDENTIFIER.test(last)) {
        guess = target
          ? suggestMember(target, last, files, decl)
          : decl.names.has(last)
            ? undefined
            : closestName(last, [...decl.names, ...GLOBAL_FUNCTIONS]);
      }
      // `const word = "hi"; word();` - a plain value called like a function.
      const kind = !target && !guess ? decl.kinds.get(last) : undefined;
      if (kind && kind !== "object") {
        return {
          title: `${q(raw)} is not a function`,
          explanation: `Your code puts \`( )\` after ${q(raw)} to call it, but ${q(raw)} holds ${KIND_WORDS[kind]}, not a function, so it cannot be called.`,
          likelyCause:
            "Brackets were added after a value, or the name of a function was reused for a value.",
          fixHint: `To use the value, write ${q(raw)} without \`( )\`. To call one of its methods, add a dot and the method name before the brackets.`,
        };
      }
      return {
        title: `${q(raw)} is not a function`,
        explanation: `Your code puts \`( )\` after ${q(raw)} to call it, but that value is not a function, so it cannot be called.`,
        likelyCause: guess
          ? `A typo: did you mean ${q(guess)}?`
          : "The name is misspelled, it holds a value (a number, text or object) rather than a function, or extra brackets were added after a value.",
        fixHint: guess
          ? `Change ${q(last)} to ${q(guess)} and run again. Names must match exactly, including capitals.`
          : `Check the spelling of ${q(raw)}. If it is a value, remove the \`( )\` after it. If it should be a function, make sure it is created with \`function\` or \`=>\` and imported if it lives in another file.`,
      };
    },
  },
  {
    id: "super-before-this",
    test: (e) =>
      /Must call super constructor in derived class before accessing 'this'|must call super constructor before using 'this'|'super\(\)' must be called in derived constructor before accessing \|this\|/.test(
        e.message,
      ),
    explain: () => ({
      title: "Call `super(...)` first",
      explanation:
        "Your class `extends` another one, so its constructor must call `super(...)` before it uses `this`.",
      likelyCause:
        "A line that sets `this.something` comes before `super(...)`, or `super(...)` is missing.",
      fixHint:
        "Make `super(...)` the first line of the constructor, then set `this` properties after it.",
    }),
  },
  {
    id: "convert-to-object",
    test: (e) =>
      /Cannot convert undefined or null to object|can't convert (?:undefined|null) to object|requires that input parameter not be null or undefined/.test(
        e.message,
      ),
    explain: () => ({
      title: "Expected an object, got nothing",
      explanation:
        "Your code gave a built-in function such as `Object.keys`, `Object.entries` or `Object.assign` the value `undefined` or `null` instead of an object.",
      likelyCause: "The variable you passed was never set, or a lookup found nothing.",
      fixHint:
        "Print the value you pass in and trace back to where it should have been given its object.",
    }),
  },
  {
    id: "invalid-array-length",
    test: (e) =>
      /Invalid array length|invalid array length|Array size is not a small enough positive integer/.test(
        e.message,
      ),
    explain: () => ({
      title: "An impossible array size",
      explanation:
        "Your code tried to make an array with a negative, fractional or enormous length.",
      likelyCause:
        "A size passed to `new Array(n)` or `.length = n` came from a calculation that went wrong, or an array grew forever inside a loop.",
      fixHint:
        "Print the size just before the highlighted line and check the calculation that produces it.",
    }),
  },
  {
    id: "reduce-empty",
    test: (e) =>
      /Reduce of empty array with no initial value|reduce of empty array with no initial value/i.test(
        e.message,
      ),
    explain: () => ({
      title: "`reduce` on an empty array",
      explanation:
        "Your code called `reduce` on an empty array without a starting value, so it had nothing to begin with.",
      likelyCause: "The array is empty, and `reduce(...)` has only one argument.",
      fixHint:
        "Pass a starting value as the second argument, for example `reduce((sum, n) => sum + n, 0)`.",
    }),
  },
  {
    id: "json-circular",
    test: (e) =>
      /Converting circular structure to JSON|cyclic object value|JSON\.stringify cannot serialize cyclic structures/.test(
        e.message,
      ),
    explain: () => ({
      title: "An object that contains itself",
      explanation:
        "You asked `JSON.stringify` to write out an object that refers back to itself, so it could never finish.",
      likelyCause: "Two objects point at each other, or an object holds a reference to its parent.",
      fixHint:
        "Stringify only the plain data you need, for example by building a new object with just those fields.",
    }),
  },
  {
    id: "json-parse",
    test: (e) =>
      /JSON/.test(e.message) &&
      (e.name === "SyntaxError" ||
        /JSON\.parse|in JSON|is not valid JSON|JSON Parse error|JSON input/.test(e.message)),
    explain: () => ({
      title: "Text that is not valid JSON",
      explanation:
        "Your code gave `JSON.parse` text that is not written in JSON format, so it could not turn it into a value.",
      likelyCause:
        'The text is plain words rather than JSON, uses single quotes instead of double quotes, has a trailing comma, is empty, or is already an object (which turns into "[object Object]").',
      fixHint:
        "Print the text before parsing it. JSON keys and strings need double quotes, and an object that is already an object does not need parsing.",
    }),
  },
  {
    id: "await-outside-async",
    test: (e, code) =>
      /await is only valid in async functions|await is only valid in async|Unexpected (?:identifier|reserved word)[^.]*\. await is only valid|await is a reserved word|Cannot use (?:the )?keyword .await. outside an async function/.test(
        e.message,
      ) ||
      (/^Unexpected reserved word$|^Unexpected identifier .?await/.test(e.message) &&
        /\bawait\b/.test(code ?? "")),
    explain: () => ({
      title: "`await` outside an async function",
      explanation:
        "You used `await` inside a function that is not marked `async`. `await` only works inside `async` functions (or at the top level of a module).",
      likelyCause:
        "The function that contains `await` is missing the word `async`, often a callback such as the one passed to `forEach` or `addEventListener`.",
      fixHint:
        "Add `async` in front of the function that contains the `await`, for example `async function load() { ... }` or `async () => { ... }`.",
    }),
  },
  {
    id: "duplicate-parameter",
    test: (e) =>
      /Duplicate parameter name not allowed|duplicate formal argument|Duplicate parameter '[^']*' not allowed|Argument name clash/.test(
        e.message,
      ),
    explain: () => ({
      title: "Two parameters with the same name",
      explanation:
        "One of your functions lists the same parameter name twice, so JavaScript cannot tell them apart.",
      likelyCause: "A copy-paste in the parameter list, such as `function add(a, a)`.",
      fixHint: "Give every parameter in the list its own name.",
    }),
  },
  {
    id: "illegal-return",
    test: (e) =>
      /Illegal return statement|return not in function|Return statements are only valid inside functions|'return' outside of function/.test(
        e.message,
      ),
    explain: () => ({
      title: "`return` outside a function",
      explanation:
        "You wrote `return` outside a function. `return` sends a value back from a function, so it can only appear inside one.",
      likelyCause:
        "A closing `}` too early ended the function before the `return`, or `return` was used at the top level to stop the program.",
      fixHint:
        "Check the braces around the function so the `return` sits inside it. At the top level, use an `if` instead.",
    }),
  },
  {
    id: "illegal-break",
    test: (e) =>
      /Illegal (?:break|continue) statement|unlabeled (?:break|continue) must be inside loop|(?:break|continue) must be inside loop|(?:break|continue) is only valid inside|Unsyntactic (?:break|continue)/i.test(
        e.message,
      ),
    explain: () => ({
      title: "`break` or `continue` outside a loop",
      explanation:
        "You wrote `break` or `continue` outside a loop. They control a loop (or a `switch`), so they must sit inside one.",
      likelyCause:
        "A `}` closed the loop too early, or `break` was used inside a callback such as `forEach`, which is not a loop.",
      fixHint:
        "Move the line back inside the loop. In a `forEach`, use `return` to skip an item, or switch to a `for...of` loop.",
    }),
  },
  {
    id: "invalid-assignment-target",
    test: (e) =>
      /Invalid left-hand side in assignment|invalid assignment left-hand side|Left side of assignment is not a reference|Invalid left-hand side expression|Assigning to rvalue/.test(
        e.message,
      ),
    explain: () => ({
      title: "Storing a value in something that cannot hold it",
      explanation:
        "The left side of `=` must be a variable or a property. Your code puts something else there, such as a number, a calculation or a comparison.",
      likelyCause:
        "A single `=` was used where a comparison (`===`) was meant, or the two sides of `=` are swapped.",
      fixHint:
        "To compare, use `===`. To store a value, put the variable on the left and the value on the right: `total = 5`.",
    }),
  },
  {
    id: "curly-quotes",
    test: (e, code) =>
      /Unexpected character '[\u2018\u2019\u201c\u201d]'|illegal character U\+201[89CD]|Invalid character '\\u201[89cd]'/i.test(
        e.message,
      ) ||
      (INVALID_TOKEN.test(e.message) && /[\u2018\u2019\u201c\u201d]/.test(code ?? "")),
    explain: () => ({
      title: "Curly quotes in your code",
      explanation:
        "Your code contains curly quotes (“ ” or ‘ ’). JavaScript only understands straight quotes typed on the keyboard (`\"` and `'`), so it could not read that line.",
      likelyCause:
        "The code was pasted from a word processor, a chat app or a web page that turns straight quotes into curly ones.",
      fixHint:
        "Delete each curly quote on the highlighted line and type a straight quote (`\"` or `'`) in its place.",
    }),
  },
  {
    id: "unterminated-comment",
    test: (e, code) =>
      /unterminated comment/i.test(e.message) ||
      (INVALID_TOKEN.test(e.message) && /\/\*(?![\s\S]*\*\/)/.test(code ?? "")),
    explain: () => ({
      title: "A comment that never closes",
      explanation:
        "Your code starts a comment with `/*` but never ends it with `*/`, so JavaScript treats the rest of your file as part of the comment.",
      likelyCause: "The closing `*/` is missing or was typed as `\\*` or `* /`.",
      fixHint:
        "Add `*/` where the comment should end, or use `//` at the start of each comment line instead.",
    }),
  },
  {
    id: "number-before-name",
    test: (e, code) =>
      /Identifier directly after number|identifier starts immediately after numeric literal|No identifiers allowed directly after numeric literal/i.test(
        e.message,
      ) ||
      (INVALID_TOKEN.test(e.message) &&
        /\b(?:const|let|var|function|class)\s+\d+[A-Za-z_$]/.test(code ?? "")),
    explain: () => ({
      title: "A name that starts with a digit",
      explanation:
        "Your code has a name that starts with a digit, such as `1st` or `2total`. Names in JavaScript may contain digits, but never as the first character.",
      likelyCause:
        "A variable was named after a position or a count, or a space is missing between a number and a word.",
      fixHint:
        "Start the name with a letter, for example `first` or `total2`, and change every place that uses it.",
    }),
  },
  {
    id: "unterminated-string",
    test: (e) =>
      /unterminated string literal|Unterminated string|unterminated template|Unterminated template|Unexpected character|illegal character|Invalid character/i.test(
        e.message,
      ) || INVALID_TOKEN.test(e.message),
    explain: () => ({
      title: "A quote that never closes",
      explanation:
        "Text in JavaScript must start and end with the same kind of quote on the same line. One of your pieces of text is missing its closing quote, or contains a character JavaScript does not expect.",
      likelyCause:
        "A missing closing `\"` or `'`, mixed quotes such as `\"hello'`, a quote mark inside the text, or curly quotes pasted from a word processor.",
      fixHint:
        "Look at the highlighted line and count the quotes: every opening quote needs a matching closing one. Use straight quotes typed on the keyboard.",
    }),
  },
  {
    id: "missing-paren",
    test: (e) =>
      /missing \) after argument list|missing \) after|Expected '\)' to end an argument list|missing \) in parenthetical|expected '\)'/i.test(
        e.message,
      ),
    explain: () => ({
      title: "A bracket `)` is missing",
      explanation:
        "In one of your function calls, JavaScript reached the end of the arguments but did not find the closing `)`.",
      likelyCause:
        'A missing `)`, a missing comma between arguments, or a missing `+` between pieces of text and values, for example `console.log("Total: " total)`.',
      fixHint:
        "Check the highlighted line: every `(` needs a `)`, arguments are separated by commas, and text joined to values needs `+` or a template literal.",
    }),
  },
  {
    id: "unexpected-end",
    test: (e) =>
      /Unexpected end of input|Unexpected end of script|end of script|Unexpected EOF|missing [}\]] (?:in compound statement|after function body|after property list|after element list)|expected expression, got end of script/i.test(
        e.message,
      ),
    explain: () => ({
      title: "The code ends too early",
      explanation:
        "JavaScript reached the end of your file while it was still waiting for something to close: a `}`, a `)`, a `]` or the backtick of a template literal.",
      likelyCause:
        "A block, function, object or array was opened but never closed, or a template literal is missing its closing backtick.",
      fixHint:
        "Count your brackets: every `{` needs a `}`, every `(` a `)`, and every `[` a `]`. Formatting the code often makes the missing one easy to spot.",
    }),
  },
  {
    id: "invalid-regexp",
    test: (e) =>
      /Invalid regular expression|invalid regexp|regular expression/i.test(e.message) &&
      e.name === "SyntaxError",
    explain: () => ({
      title: "A pattern that is not valid",
      explanation:
        "A regular expression in your code is not written correctly, so it cannot be used.",
      likelyCause:
        "An unclosed `(` or `[`, or a special character such as `.`, `?` or `+` that needs a `\\` in front of it.",
      fixHint:
        "Check the pattern piece by piece. Escape special characters you mean literally with a backslash.",
    }),
  },
  {
    id: "reserved-word",
    test: (e) =>
      /Unexpected (?:strict mode )?reserved word|is a reserved identifier|reserved word|The keyword '[^']+' is reserved|Unexpected keyword '[^']+'|Cannot use the keyword '[^']+' as/i.test(
        e.message,
      ),
    explain: () => ({
      title: "A name JavaScript keeps for itself",
      explanation:
        "Your code uses a word that JavaScript reserves for its own syntax (such as `let`, `class`, `new`, `await` or `yield`) as a name.",
      likelyCause:
        "A variable or parameter is named after a keyword, or two statements run together on one line without a `;` or line break, so a keyword such as `let` lands in the middle of the previous one.",
      fixHint:
        "Rename it to something descriptive that is not a keyword, for example `newItem` instead of `new`. If the keyword starts a new statement, put it on its own line.",
    }),
  },
  {
    id: "missing-export",
    test: (e) =>
      e.message.match(/does not provide an export named '([^']+)'/) ??
      e.message.match(/does not export anything called "([^"]+)"/) ??
      e.message.match(/does not export (a default export)/) ??
      e.message.match(/import not found: (\S+)/) ??
      e.message.match(/(?:has no|no) export(?:ed)? (?:named|called) ['"`]?([\w$]+)/i),
    explain: (m) => {
      const raw = (m as RegExpMatchArray)[1]!;
      if (raw === "a default export") {
        return {
          title: "No default export",
          explanation:
            "Your code imports a default export (a name without curly brackets), but the file or helper you import from does not have one.",
          likelyCause:
            "The import is missing its curly brackets, as in `import move from ...` instead of `import { move } from ...`.",
          fixHint:
            "Put the names you want inside curly brackets, using the exact names the other file exports.",
        };
      }
      const name = q(raw);
      return {
        title: `No export called ${name}`,
        explanation: `Your code imports ${name} from another file or helper, but that file does not export anything with that name.`,
        likelyCause:
          "The name is misspelled or has different capitals, the other file is missing `export`, or the thing is a default export and needs importing without braces.",
        fixHint: `Open the file you import from and check the exact exported names. For a helper, check its function list. Then make ${name} match exactly.`,
      };
    },
  },
  {
    id: "missing-module",
    test: (e) =>
      e.message.match(/Failed to resolve module specifier ["']([^"']+)["']/) ??
      e.message.match(/Cannot find module ['"]([^'"]+)['"]/) ??
      e.message.match(/There is no helper called "([^"]+)"/) ??
      e.message.match(/Cannot find (?:the file )?"([^"]+)"/) ??
      e.message.match(/Cannot import "([^"]+)": it is a/) ??
      e.message.match(/"([^"]+)" (?:points outside your project|is not a JavaScript file)/) ??
      e.message.match(/(?:Unknown|unknown) (?:module|helper|file)[: ]+["'`]?([^"'`\s]+)/) ??
      e.message.match(/[Mm]odule ["'`]([^"'`]+)["'`] (?:was )?not found/) ??
      e.message.match(/Failed to fetch dynamically imported module/),
    explain: (m) => {
      const spec = Array.isArray(m) && m[1] ? q(m[1]) : "a file";
      return {
        title: `Cannot find ${spec}`,
        explanation: `Your code imports from ${spec}, but there is no file or helper with that name in this project.`,
        likelyCause:
          'A typo in the path, a missing "./" in front of a file name, a missing ".js" ending, or a helper name that does not exist (helpers look like "hoist/pen").',
        fixHint:
          'Use "./name.js" for a file in this project, with the same spelling as the file tab, or the exact helper name such as "hoist/pen".',
      };
    },
  },
  {
    id: "import-cycle",
    test: (e) =>
      /import each other in a circle|circular (?:import|dependency)|cyclic import/i.test(e.message),
    explain: () => ({
      title: "Files that import each other",
      explanation: "Your files import each other in a circle, so none of them can be loaded first.",
      likelyCause:
        "Two files each need something from the other, often because shared code lives in the wrong file.",
      fixHint:
        "Move the shared code into its own file that both can import, so the imports point one way only.",
    }),
  },
  {
    id: "import-outside-module",
    test: (e) =>
      /Cannot use import statement outside a module|import declarations may only appear at top level|Unexpected token 'export'|Unexpected token 'import'|import call expects/.test(
        e.message,
      ),
    explain: () => ({
      title: "`import` in the wrong place",
      explanation:
        "You placed an `import` or `export` where it is not allowed. These lines must sit at the very top level of a JavaScript file, not inside a function, block or HTML attribute.",
      likelyCause:
        'An `import` was placed inside a function or `if`, or a script tag in HTML is missing `type="module"`.',
      fixHint: "Move every `import` line to the top of the file, outside any braces.",
    }),
  },
  {
    id: "bigint-mix",
    test: (e) =>
      /Cannot mix BigInt and other types|can't convert BigInt to number|Invalid mix of BigInt and other type/.test(
        e.message,
      ),
    explain: () => ({
      title: "Mixing BigInt and normal numbers",
      explanation:
        "Your code combines a big integer (written with an `n`, like `10n`) with an ordinary number, which JavaScript does not allow directly.",
      likelyCause: "A calculation adds or multiplies a BigInt with an ordinary number.",
      fixHint: "Convert one side so both match: `BigInt(n)` or `Number(big)`.",
    }),
  },
  {
    id: "unexpected-token",
    test: (e) =>
      e.message.match(
        /Unexpected (?:token|identifier|number|string|template string)(?: '([^']*)')?/,
      ) ??
      e.message.match(/unexpected token: (?:'([^']*)'|(\S+))/) ??
      e.message.match(/expected expression, got (?:'([^']*)'|(\S+))/) ??
      e.message.match(/missing ; before statement/),
    explain: (m, e) => {
      const token = Array.isArray(m) ? (m[1] ?? m[2]) : undefined;
      const identifier = /Unexpected (?:identifier|string|number)|missing ; before statement/.test(
        e.message,
      );
      return {
        title: token ? `Something unexpected: ${q(token)}` : "Something unexpected in your code",
        explanation: `JavaScript was reading your code and found ${token ? q(token) : "a word or symbol"} in a place where it does not make sense, so it could not understand the line.`,
        likelyCause: identifier
          ? "Two values sit next to each other with nothing between them: usually a missing comma, `+`, operator or quote, or a misspelled keyword."
          : "A missing or extra bracket, comma or quote just before this point, or a keyword typed with the wrong spelling or capitals.",
        fixHint:
          "Look at the highlighted line and the one before it. Check that brackets and quotes pair up, that list items are separated by commas, and that keywords are spelled in lowercase.",
      };
    },
  },
];

function fallback(err: RuntimeError): Parts & { id: string } {
  const byName: Record<string, Parts> = {
    SyntaxError: {
      title: "JavaScript cannot read this code",
      explanation: `Your code is not written in a way JavaScript understands, so nothing ran. The browser says: ${err.message}`,
      likelyCause: "A typo in the syntax: a missing bracket, comma, quote or keyword.",
      fixHint:
        "Look closely at the highlighted line and the line before it, and compare them with a working example from the lesson.",
    },
    ReferenceError: {
      title: "A name JavaScript does not know",
      explanation: `Your code refers to something that does not exist at that point. The browser says: ${err.message}`,
      likelyCause: "A misspelled name, or a variable used before it is created.",
      fixHint: "Check the spelling and capitals of every name on the highlighted line.",
    },
    TypeError: {
      title: "A value of the wrong kind",
      explanation: `Your code used a value in a way that does not work for that kind of value. The browser says: ${err.message}`,
      likelyCause:
        "A variable holds something different from what you expected, often `undefined`.",
      fixHint:
        "Print the values used on the highlighted line with `console.log` to see what they really are.",
    },
    RangeError: {
      title: "A number out of range",
      explanation: `A number in your code is outside the range a function accepts. The browser says: ${err.message}`,
      likelyCause:
        "A negative, fractional or very large number was passed where a small whole number was expected.",
      fixHint: "Print the number before the highlighted line and check how it is calculated.",
    },
  };
  const parts = byName[err.name] ?? {
    title: err.name && err.name !== "Error" ? `${err.name}` : "Your code stopped with an error",
    explanation: `Something went wrong while your code ran. The message was: ${err.message}`,
    likelyCause: "Your code, or a function it called, threw this error on purpose or by accident.",
    fixHint:
      "Read the message and the highlighted line. If you wrote `throw`, check the condition that leads to it.",
  };
  return { id: "generic", ...parts };
}

/** Explain a runtime or syntax error in plain language. Never throws. */
export function explainError(err: RuntimeError, files: Files = {}): ErrorExplanation {
  let parts: Parts & { id: string } = fallback(err);
  const line = lineOf(err, files);
  for (const pattern of patterns) {
    try {
      const match = pattern.test(err, line);
      if (match) {
        parts = { id: pattern.id, ...pattern.explain(match, err, files, line) };
        break;
      }
    } catch {
      // A broken pattern must never hide the error itself.
    }
  }
  const out: ErrorExplanation = { ...parts };
  if (err.line) out.line = err.line;
  if (err.file) out.file = err.file;
  const code = line?.trim();
  if (code) out.code = code;
  return out;
}

/** Every pattern id, in match order (documentation and tests). */
export const ERROR_PATTERN_IDS: readonly string[] = patterns.map((p) => p.id);

export interface OutputHint {
  id: "nan" | "undefined-printed" | "object-object" | "infinity";
  /** 1-based line of the console call, when known. */
  line?: number;
  hint: string;
}

/**
 * Heuristic hints for suspicious console output (not errors). These are guesses: a learner may
 * print `undefined` on purpose, so the UI should present them as "this might be…".
 * - NaN: arithmetic with text or `undefined`, or a misspelled variable inside a calculation.
 * - undefined: a missing `return`, a misspelled property, or an index past the end.
 * - "[object Object]": an object joined into text with `+`.
 * - Infinity: division by zero.
 */
export function explainOutputHints(console: readonly ConsoleEntry[]): OutputHint[] {
  const hints: OutputHint[] = [];
  const seen = new Set<OutputHint["id"]>();
  const add = (hint: OutputHint) => {
    if (seen.has(hint.id)) return;
    seen.add(hint.id);
    hints.push(hint);
  };
  for (const entry of console) {
    for (const arg of entry.args) {
      const line = entry.line;
      if (arg.type === "number" && arg.value === "NaN") {
        add({
          id: "nan",
          line,
          hint: 'This might be a mistake: NaN means "not a number". It usually comes from doing maths with text or with `undefined`, such as a misspelled variable or `Number("abc")`.',
        });
      } else if (arg.type === "number" && (arg.value === "Infinity" || arg.value === "-Infinity")) {
        add({
          id: "infinity",
          line,
          hint: "This might be a mistake: Infinity usually means something was divided by zero.",
        });
      } else if (arg.type === "undefined") {
        add({
          id: "undefined-printed",
          line,
          hint: "This might be a mistake: `undefined` often means a function has no `return`, a property name is misspelled, or an index is past the end of an array.",
        });
      } else if (arg.type === "string" && arg.value.includes("[object Object]")) {
        add({
          id: "object-object",
          line,
          hint: 'This might be a mistake: "[object Object]" appears when an object is joined into text with `+`. Print the object on its own, or pick the property you want, such as `user.name`.',
        });
      } else if (arg.type === "string" && /\bNaN\b/.test(arg.value)) {
        add({
          id: "nan",
          line,
          hint: 'This might be a mistake: NaN means "not a number". It usually comes from doing maths with text or with `undefined`.',
        });
      }
    }
  }
  return hints;
}
