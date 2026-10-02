// @vitest-environment node
/** Every error pattern, with realistic V8, SpiderMonkey and JavaScriptCore messages. */
import { describe, expect, it } from "vitest";
import {
  ERROR_PATTERN_IDS,
  closestName,
  declaredNames,
  explainError,
  explainOutputHints,
} from "@/lib/checker/explain-error";
import type { RuntimeError } from "@/lib/runner/types";
import { log, sv } from "../fixtures/sandbox/fake-sandbox";

const err = (
  name: string,
  message: string,
  kind: RuntimeError["kind"] = "runtime",
): RuntimeError => ({
  kind,
  name,
  message,
});

const cases: [id: string, error: RuntimeError][] = [
  ["loop-timeout", err("RangeError", "Loop ran for more than 3 seconds", "loopGuard")],
  ["run-timeout", err("TimeoutError", "Timed out after 5000 ms", "timeout")],
  ["stack-overflow", err("RangeError", "Maximum call stack size exceeded", "stackOverflow")],
  ["stack-overflow", err("InternalError", "too much recursion")],
  ["unhandled-rejection", err("TypeError", "Failed to fetch", "unhandledRejection")],
  ["dialog-unavailable", err("ReferenceError", "alert is not defined")],
  ["dialog-unavailable", err("Error", "prompt() is not available in Hoist")],
  ["dialog-unavailable", err("ReferenceError", "Can't find variable: confirm")],
  ["not-defined", err("ReferenceError", "nme is not defined")],
  ["not-defined", err("ReferenceError", "Can't find variable: totl")],
  ["use-before-declaration", err("ReferenceError", "Cannot access 'total' before initialization")],
  [
    "use-before-declaration",
    err("ReferenceError", "can't access lexical declaration 'total' before initialization"),
  ],
  ["use-before-declaration", err("ReferenceError", "Cannot access uninitialized variable.")],
  ["const-reassign", err("TypeError", "Assignment to constant variable.")],
  ["const-reassign", err("TypeError", "invalid assignment to const 'count'")],
  ["const-reassign", err("TypeError", "Attempted to assign to readonly property.")],
  ["redeclaration", err("SyntaxError", "Identifier 'name' has already been declared", "syntax")],
  ["redeclaration", err("SyntaxError", "redeclaration of let name", "syntax")],
  ["redeclaration", err("SyntaxError", "Cannot declare a let variable twice: 'name'.", "syntax")],
  [
    "missing-const-initializer",
    err("SyntaxError", "Missing initializer in const declaration", "syntax"),
  ],
  ["missing-const-initializer", err("SyntaxError", "missing = in const declaration", "syntax")],
  [
    "dom-element-missing",
    err("TypeError", "Cannot read properties of null (reading 'addEventListener')"),
  ],
  [
    "dom-element-missing",
    err("TypeError", "null is not an object (evaluating 'button.addEventListener')"),
  ],
  [
    "read-property-of-undefined",
    err("TypeError", "Cannot read properties of undefined (reading 'name')"),
  ],
  ["read-property-of-undefined", err("TypeError", "Cannot read property 'length' of undefined")],
  [
    "read-property-of-undefined",
    err("TypeError", 'can\'t access property "name", user is undefined'),
  ],
  [
    "read-property-of-undefined",
    err("TypeError", "undefined is not an object (evaluating 'user.name')"),
  ],
  ["read-property-of-undefined", err("TypeError", "user is undefined")],
  [
    "set-property-of-undefined",
    err("TypeError", "Cannot set properties of undefined (setting 'color')"),
  ],
  [
    "set-property-of-undefined",
    err("TypeError", 'can\'t assign to property "color" on undefined: not an object'),
  ],
  [
    "destructure-undefined",
    err("TypeError", "Cannot destructure property 'name' of 'undefined' as it is undefined."),
  ],
  ["destructure-undefined", err("TypeError", "Right side of assignment cannot be destructured")],
  ["array-method-on-non-array", err("TypeError", "scores.map is not a function")],
  [
    "array-method-on-non-array",
    err(
      "TypeError",
      "data.forEach is not a function. (In 'data.forEach(show)', 'data.forEach' is undefined)",
    ),
  ],
  ["class-without-new", err("TypeError", "Class constructor Cart cannot be invoked without 'new'")],
  ["class-without-new", err("TypeError", "class constructors must be invoked with 'new'")],
  ["class-without-new", err("TypeError", "Cannot call a class constructor without |new|")],
  ["not-a-constructor", err("TypeError", "makeCart is not a constructor")],
  ["not-iterable", err("TypeError", "settings is not iterable")],
  [
    "not-iterable",
    err("TypeError", "object is not iterable (cannot read property Symbol(Symbol.iterator))"),
  ],
  [
    "not-iterable",
    err("TypeError", "Spread syntax requires ...iterable[Symbol.iterator] to be a function"),
  ],
  ["not-a-function", err("TypeError", "console.lg is not a function")],
  ["not-a-function", err("TypeError", "total is not a function")],
  [
    "not-a-function",
    err("TypeError", "greet is not a function. (In 'greet()', 'greet' is undefined)"),
  ],
  [
    "super-before-this",
    err(
      "ReferenceError",
      "Must call super constructor in derived class before accessing 'this' or returning from derived constructor",
    ),
  ],
  [
    "super-before-this",
    err(
      "ReferenceError",
      "must call super constructor before using 'this' in derived class constructor",
    ),
  ],
  ["convert-to-object", err("TypeError", "Cannot convert undefined or null to object")],
  ["convert-to-object", err("TypeError", "can't convert undefined to object")],
  ["invalid-array-length", err("RangeError", "Invalid array length")],
  ["reduce-empty", err("TypeError", "Reduce of empty array with no initial value")],
  ["json-circular", err("TypeError", "Converting circular structure to JSON")],
  ["json-parse", err("SyntaxError", "Unexpected token 'h', \"hello\" is not valid JSON")],
  ["json-parse", err("SyntaxError", "Unexpected end of JSON input")],
  [
    "json-parse",
    err("SyntaxError", "JSON.parse: unexpected character at line 1 column 1 of the JSON data"),
  ],
  ["json-parse", err("SyntaxError", 'JSON Parse error: Unexpected identifier "hello"')],
  [
    "await-outside-async",
    err(
      "SyntaxError",
      "await is only valid in async functions and the top level bodies of modules",
      "syntax",
    ),
  ],
  [
    "await-outside-async",
    err(
      "SyntaxError",
      "await is only valid in async functions, async generators and modules",
      "syntax",
    ),
  ],
  [
    "duplicate-parameter",
    err("SyntaxError", "Duplicate parameter name not allowed in this context", "syntax"),
  ],
  ["duplicate-parameter", err("SyntaxError", "duplicate formal argument a", "syntax")],
  ["illegal-return", err("SyntaxError", "Illegal return statement", "syntax")],
  ["illegal-return", err("SyntaxError", "return not in function", "syntax")],
  [
    "illegal-return",
    err("SyntaxError", "Return statements are only valid inside functions.", "syntax"),
  ],
  ["illegal-break", err("SyntaxError", "Illegal break statement", "syntax")],
  [
    "illegal-break",
    err("SyntaxError", "Illegal continue statement: no surrounding iteration statement", "syntax"),
  ],
  [
    "invalid-assignment-target",
    err("SyntaxError", "Invalid left-hand side in assignment", "syntax"),
  ],
  ["invalid-assignment-target", err("SyntaxError", "invalid assignment left-hand side", "syntax")],
  [
    "invalid-assignment-target",
    err("SyntaxError", "Left side of assignment is not a reference.", "syntax"),
  ],
  ["unterminated-string", err("SyntaxError", "Invalid or unexpected token", "syntax")],
  ["unterminated-string", err("SyntaxError", "unterminated string literal", "syntax")],
  ["unterminated-string", err("SyntaxError", "Unterminated string constant", "syntax")],
  ["missing-paren", err("SyntaxError", "missing ) after argument list", "syntax")],
  [
    "missing-paren",
    err("SyntaxError", "Unexpected token ';'. Expected ')' to end an argument list.", "syntax"),
  ],
  ["unexpected-end", err("SyntaxError", "Unexpected end of input", "syntax")],
  ["unexpected-end", err("SyntaxError", "missing } in compound statement", "syntax")],
  ["unexpected-end", err("SyntaxError", "Unexpected end of script", "syntax")],
  [
    "invalid-regexp",
    err("SyntaxError", "Invalid regular expression: /(/: Unterminated group", "syntax"),
  ],
  ["reserved-word", err("SyntaxError", "Unexpected strict mode reserved word", "syntax")],
  [
    "missing-export",
    err("SyntaxError", "The requested module './cart.js' does not provide an export named 'total'"),
  ],
  ["missing-export", err("SyntaxError", "import not found: total")],
  [
    "missing-module",
    err(
      "TypeError",
      'Failed to resolve module specifier "hoist/pens". Relative references must start with either "/", "./", or "../".',
    ),
  ],
  ["missing-module", err("Error", 'Cannot find module "./utils.js"')],
  // The runner's own link errors (milestone 2): kind "syntax", name ImportError or SyntaxError.
  [
    "missing-export",
    err(
      "SyntaxError",
      '"hoist/pen" does not export anything called "draw". It exports: move, turn.',
      "syntax",
    ),
  ],
  [
    "missing-export",
    err(
      "SyntaxError",
      '"./cart.js" does not export a default export. It exports: total.',
      "syntax",
    ),
  ],
  [
    "missing-module",
    err(
      "ImportError",
      'There is no helper called "hoist/paint". Hoist\'s helpers are hoist/pen, hoist/grid.',
      "syntax",
    ),
  ],
  [
    "missing-module",
    err(
      "ImportError",
      'Cannot find "./utils". Did you mean "./utils.js"? Imports need the full file name.',
      "syntax",
    ),
  ],
  [
    "missing-module",
    err("ImportError", 'Cannot find the file "./util.js" in your project.', "syntax"),
  ],
  [
    "missing-module",
    err(
      "ImportError",
      'Cannot import "lodash": it is a package. Hoist can only import your own files.',
      "syntax",
    ),
  ],
  [
    "import-cycle",
    err("ImportError", "These files import each other in a circle: a.js → b.js → a.js.", "syntax"),
  ],
  [
    "import-outside-module",
    err("SyntaxError", "Cannot use import statement outside a module", "syntax"),
  ],
  ["import-outside-module", err("SyntaxError", "Unexpected token 'export'", "syntax")],
  ["bigint-mix", err("TypeError", "Cannot mix BigInt and other types, use explicit conversions")],
  ["unexpected-token", err("SyntaxError", "Unexpected token '}'", "syntax")],
  ["unexpected-token", err("SyntaxError", "Unexpected identifier 'world'", "syntax")],
  ["unexpected-token", err("SyntaxError", "Unexpected number", "syntax")],
  ["unexpected-token", err("SyntaxError", "unexpected token: identifier", "syntax")],
  ["unexpected-token", err("SyntaxError", "expected expression, got '}'", "syntax")],
  ["unexpected-token", err("SyntaxError", "missing ; before statement", "syntax")],
  // The runner's own parser (acorn) when the engine's wording is not available.
  ["unexpected-token", err("SyntaxError", "Unexpected token", "syntax")],
  ["unterminated-string", err("SyntaxError", "Unterminated string constant", "syntax")],
  ["unterminated-string", err("SyntaxError", "Invalid or unexpected token", "syntax")],
  ["unterminated-string", err("SyntaxError", "unterminated string literal", "syntax")],
  ["illegal-return", err("SyntaxError", "'return' outside of function", "syntax")],
  ["illegal-break", err("SyntaxError", "Unsyntactic break", "syntax")],
  ["duplicate-parameter", err("SyntaxError", "Argument name clash", "syntax")],
  ["invalid-assignment-target", err("SyntaxError", "Assigning to rvalue", "syntax")],
  ["reserved-word", err("SyntaxError", "The keyword 'let' is reserved", "syntax")],
  ["reserved-word", err("SyntaxError", "Unexpected keyword 'new'", "syntax")],
  ["reserved-word", err("SyntaxError", "Unexpected strict mode reserved word", "syntax")],
  [
    "await-outside-async",
    err("SyntaxError", "Cannot use keyword 'await' outside an async function", "syntax"),
  ],
  ["unexpected-end", err("SyntaxError", "Unexpected EOF", "syntax")],
  ["unexpected-end", err("SyntaxError", "missing ] after element list", "syntax")],
  ["curly-quotes", err("SyntaxError", "Unexpected character '“'", "syntax")],
  ["curly-quotes", err("SyntaxError", "illegal character U+201C", "syntax")],
  ["unterminated-comment", err("SyntaxError", "Unterminated comment", "syntax")],
  ["number-before-name", err("SyntaxError", "Identifier directly after number", "syntax")],
  [
    "number-before-name",
    err("SyntaxError", "identifier starts immediately after numeric literal", "syntax"),
  ],
];

describe("explainError", () => {
  it.each(cases)("matches %s for %j", (id, error) => {
    const e = explainError(error, { "main.js": "const name = 1;\n" });
    expect(e.id).toBe(id);
    for (const field of [e.title, e.explanation, e.likelyCause, e.fixHint]) {
      expect(field.length).toBeGreaterThan(10);
    }
  });

  it("covers at least 25 distinct patterns, every one tested", () => {
    expect(ERROR_PATTERN_IDS.length).toBeGreaterThanOrEqual(25);
    const tested = new Set(cases.map(([id]) => id));
    expect(ERROR_PATTERN_IDS.filter((id) => !tested.has(id))).toEqual([]);
  });

  it("speaks to the learner in plain words", () => {
    for (const [, error] of cases) {
      const e = explainError(error);
      expect(e.explanation).toMatch(/\b(you|your)\b/i);
    }
  });

  it("suggests the name the learner probably meant", () => {
    const files = { "main.js": "const total = 5;\nfunction greet(name) {}\nconsole.log(totl);\n" };
    const e = explainError(
      {
        kind: "runtime",
        name: "ReferenceError",
        message: "totl is not defined",
        file: "main.js",
        line: 3,
      },
      files,
    );
    expect(e.likelyCause).toContain("`total`");
    expect(e.fixHint).toContain("Did you mean `total`?");
    expect(e.line).toBe(3);
    expect(e.file).toBe("main.js");
    expect(e.code).toBe("console.log(totl);");
    const caps = explainError(err("ReferenceError", "Console is not defined"));
    expect(caps.fixHint).toContain("`console`");
    const typo = explainError(err("TypeError", "console.lg is not a function"));
    expect(typo.fixHint).toContain("`log`");
    const none = explainError(err("ReferenceError", "zebra is not defined"));
    expect(none.fixHint).toContain("Check the spelling");
  });

  it("falls back by error name, and never throws", () => {
    expect(explainError(err("SyntaxError", "something odd", "syntax")).id).toBe("generic");
    expect(explainError(err("TypeError", "weird thing")).title).toBe("A value of the wrong kind");
    expect(
      explainError(err("RangeError", "toFixed() digits argument must be between 0 and 100")).title,
    ).toBe("A number out of range");
    expect(explainError(err("ReferenceError", "weird")).title).toBe(
      "A name JavaScript does not know",
    );
    expect(explainError(err("CartError", "out of stock")).title).toBe("CartError");
    expect(explainError(err("Error", "boom")).title).toBe("Your code stopped with an error");
  });

  it("finds declared names, including imports and parameters", () => {
    const names = declaredNames({
      "a.js":
        'import { move, turn as spin } from "hoist/pen";\nlet x = 1;\nclass Cart {}\nconst f = (price, qty = 1) => price;\n',
    });
    expect(names).toEqual(
      expect.arrayContaining(["move", "spin", "x", "Cart", "f", "price", "qty"]),
    );
    expect(closestName("ab", ["ac", "abc"])).toBe("ac");
    expect(closestName("x", ["x"])).toBeUndefined();
  });
});

describe("did you mean (content tooling pass)", () => {
  const at = (name: string, message: string, line: number): RuntimeError => ({
    kind: "runtime",
    name,
    message,
    file: "main.js",
    line,
  });

  it("never offers console methods for a value called like a function", () => {
    const files = { "main.js": 'const word = "hi";\nword();\n' };
    const e = explainError(at("TypeError", "word is not a function", 2), files);
    expect(e.id).toBe("not-a-function");
    expect(`${e.likelyCause} ${e.fixHint}`).not.toMatch(/`(warn|log|error|table)`/);
    expect(e.explanation).toContain("text (a string)");
    const plain = explainError(err("TypeError", "total is not a function"), {
      "main.js": "let total = 5;\n",
    });
    expect(plain.fixHint).not.toContain("warn");
  });

  it("suggests string methods for a misspelled method on a string", () => {
    const files = { "main.js": 'const name = "ada";\nconsole.log(name.toUppercase());\n' };
    const e = explainError(at("TypeError", "name.toUppercase is not a function", 2), files);
    expect(e.likelyCause).toContain("`toUpperCase`");
    expect(e.fixHint).toContain("Change `toUppercase` to `toUpperCase`");
    // Safari's wording carries the same name.
    const jsc = explainError(
      at(
        "TypeError",
        "name.toUppercase is not a function. (In 'name.toUppercase()', 'name.toUppercase' is undefined)",
        2,
      ),
      files,
    );
    expect(jsc.fixHint).toContain("`toUpperCase`");
  });

  it("suggests console only for a misspelled console", () => {
    const e = explainError(at("ReferenceError", "cosole is not defined", 1), {
      "main.js": 'cosole.log("hi");\n',
    });
    expect(e.fixHint).toContain("Did you mean `console`?");
    const method = explainError(err("TypeError", "console.lgo is not a function"));
    expect(method.fixHint).toContain("`log`");
    const math = explainError(err("TypeError", "Math.rund is not a function"));
    expect(math.fixHint).toContain("`round`");
  });

  it("offers the learner's own function names and global functions for plain calls", () => {
    const files = { "main.js": "function greet(name) {}\ngret('Ada');\n" };
    expect(explainError(at("TypeError", "gret is not a function", 2), files).fixHint).toContain(
      "`greet`",
    );
    expect(explainError(err("TypeError", "parseint is not a function")).fixHint).toContain(
      "`parseInt`",
    );
  });

  it("uses object keys the learner wrote, and the kind of value the code shows", () => {
    const files = {
      "main.js": "const card = { title: 'Soup', serves: 4 };\ncard.servs();\nconst n = 3;\n",
    };
    expect(explainError(at("TypeError", "card.servs is not a function", 2), files).fixHint).toBe(
      "Change `servs` to `serves` and run again. Names must match exactly, including capitals.",
    );
    // A number only offers number methods.
    const num = explainError(at("TypeError", "n.toFixd is not a function", 3), files);
    expect(num.fixHint).toContain("`toFixed`");
  });

  it("points at a misspelled property when reading from undefined", () => {
    const files = {
      "main.js": 'const recipe = { title: "Soup" };\nconsole.log(recipe.titel.length);\n',
    };
    const v8 = explainError(
      at("TypeError", "Cannot read properties of undefined (reading 'length')", 2),
      files,
    );
    expect(v8.id).toBe("read-property-of-undefined");
    expect(v8.likelyCause).toContain("Did you mean `title`?");
    expect(v8.fixHint).toContain("Change `titel` to `title`");
    const firefox = explainError(
      at("TypeError", 'can\'t access property "length", recipe.titel is undefined', 2),
      files,
    );
    expect(firefox.likelyCause).toContain("`title`");
    const safari = explainError(
      at("TypeError", "undefined is not an object (evaluating 'recipe.titel.length')", 2),
      files,
    );
    expect(safari.likelyCause).toContain("`title`");
    // A plain variable that is undefined gets the general explanation.
    const plain = explainError(
      at("TypeError", "Cannot read properties of undefined (reading 'length')", 2),
      { "main.js": "let list;\nconsole.log(list.length);\n" },
    );
    expect(plain.likelyCause).toContain("never given a value");
  });

  it("tells syntax errors apart by the highlighted line when the engine says only 'Invalid or unexpected token'", () => {
    const v8 = (code: string) =>
      explainError(
        { kind: "syntax", name: "SyntaxError", message: "Invalid or unexpected token", line: 1 },
        { "main.js": `${code}\n` },
      ).id;
    expect(v8("console.log(“hi”);")).toBe("curly-quotes");
    expect(v8("/* notes")).toBe("unterminated-comment");
    expect(v8("const 1st = 2;")).toBe("number-before-name");
    expect(v8('console.log("hello);')).toBe("unterminated-string");
    const awaitLine = explainError(
      { kind: "syntax", name: "SyntaxError", message: "Unexpected reserved word", line: 1 },
      { "main.js": "function load() { await fetch('/x'); }\n" },
    );
    expect(awaitLine.id).toBe("await-outside-async");
  });

  it("explains the browser wordings of the reading-errors lesson's mistakes", () => {
    const syntax = (message: string) =>
      explainError({ kind: "syntax", name: "SyntaxError", message }).id;
    expect(syntax("missing ) after argument list")).toBe("missing-paren");
    expect(syntax("Invalid or unexpected token")).toBe("unterminated-string");
    expect(syntax("Unexpected identifier 'slices'")).toBe("unexpected-token");
    expect(syntax("Unexpected token")).toBe("unexpected-token");
    expect(syntax("Unterminated string constant")).toBe("unterminated-string");
  });
});

describe("explainOutputHints (heuristics)", () => {
  it("flags NaN, Infinity, undefined and [object Object] once each", () => {
    const hints = explainOutputHints([
      log(NaN),
      log("Total: NaN"),
      log(Infinity),
      log(undefined),
      log("User: [object Object]"),
      { level: "log", args: [sv(1)], line: 4 },
    ]);
    expect(hints.map((h) => h.id)).toEqual([
      "nan",
      "infinity",
      "undefined-printed",
      "object-object",
    ]);
    expect(hints.every((h) => h.hint.startsWith("This might be a mistake"))).toBe(true);
    expect(explainOutputHints([log("Total: NaN")])[0]!.id).toBe("nan");
    expect(explainOutputHints([log("fine", 1)])).toEqual([]);
  });
});
