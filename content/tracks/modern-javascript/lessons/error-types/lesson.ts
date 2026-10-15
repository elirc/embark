import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const QUANTITY_TAIL = ["", 'console.log(parseQuantity("3"));'];

const withdraw = (thrown: string) =>
  js(
    "function withdraw(balance, amount) {",
    "  if (amount > balance) {",
    `    throw ${thrown};`,
    "  }",
    "  return balance - amount;",
    "}",
    "",
    "function tryWithdraw(balance, amount) {",
    "  try {",
    "    return withdraw(balance, amount);",
    "  } catch (error) {",
    "    return `${error.name}: ${error.message}`;",
    "  }",
    "}",
    "",
    "console.log(tryWithdraw(50, 20));",
    "console.log(tryWithdraw(50, 80));",
  );

const USERNAME_TAIL = [
  "",
  "function checkUsername(name) {",
  "  if (name.length < 3) {",
  '    throw new ValidationError("username", "Username needs at least 3 characters");',
  "  }",
  "  return name;",
  "}",
];

const DESCRIBE = [
  "",
  "// The checker calls describe. Leave it as it is.",
  "function describe(name) {",
  "  try {",
  "    checkUsername(name);",
  '    return "ok";',
  "  } catch (error) {",
  "    return [error instanceof ValidationError, error.name, error.field, error.message];",
  "  }",
  "}",
  "",
  'console.log(describe("Al"));',
];

const validationClass = (setName: boolean) => [
  "class ValidationError extends Error {",
  "  constructor(field, message) {",
  "    super(message);",
  ...(setName ? ['    this.name = "ValidationError";'] : []),
  "    this.field = field;",
  "  }",
  "}",
];

const profile = (keyword: string, option: string) =>
  js(
    "function readProfile(text) {",
    "  try {",
    "    return JSON.parse(text);",
    "  } catch (error) {",
    `    ${keyword} new Error("The profile is not valid JSON", { ${option}: error });`,
    "  }",
    "}",
    "",
    "// The checker calls explain. Leave it as it is.",
    "function explain(text) {",
    "  try {",
    "    return readProfile(text).name;",
    "  } catch (error) {",
    "    return `${error.message} (because of a ${error.cause.name})`;",
    "  }",
    "}",
    "",
    'console.log(explain(\'{ "name": "Ada" }\'));',
    'console.log(explain("{ name: Ada }"));',
  );

const SAVE = js(
  "class ValidationError extends Error {",
  "  constructor(message) {",
  "    super(message);",
  '    this.name = "ValidationError";',
  "  }",
  "}",
  "",
  "function save(value) {",
  "  try {",
  '    if (value === "") {',
  '      throw new ValidationError("Value is empty");',
  "    }",
  "    return value.trim();",
  "  } catch (error) {",
  "    if (error instanceof ValidationError) {",
  '      console.log("Please fix:", error.message);',
  "      return null;",
  "    }",
  "    throw error;",
  "  } finally {",
  '    console.log("save finished");',
  "  }",
  "}",
  "",
  'console.log(save(" tea "));',
  'console.log(save(""));',
  "save(42);",
);

export default defineLesson({
  slug: "error-types",
  track: "modern-javascript",
  title: "Error types and custom errors",
  summary:
    "Tell TypeError, RangeError and SyntaxError apart, throw and catch errors on purpose, clean up with finally, and build your own error classes with extra details and a cause.",
  minutes: 30,
  access: "pro",
  concepts: ["errors", "error-handling", "try-catch", "custom-errors", "classes", "call-stack"],
  glossary: [
    "error",
    "type-error",
    "range-error",
    "reference-error",
    "syntax-error",
    "throw-statement",
    "try-catch",
    "custom-error",
    "error-cause",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-errors-are-objects.mdx"),
      example: {
        files: {
          "main.js": js(
            "function readAge(text) {",
            "  const age = Number(text);",
            "  if (Number.isNaN(age)) {",
            '    throw new TypeError(`"${text}" is not a number`);',
            "  }",
            "  return age;",
            "}",
            "",
            "function checkIn(guest) {",
            "  const age = readAge(guest.age);",
            "  return `${guest.name} (${age})`;",
            "}",
            "",
            "function checkInAll(guests) {",
            "  const lines = [];",
            "  for (const guest of guests) {",
            "    try {",
            "      lines.push(checkIn(guest));",
            "    } catch (error) {",
            "      lines.push(`${guest.name}: ${error.name}, ${error.message}`);",
            "    }",
            "  }",
            "  return lines;",
            "}",
            "",
            "const lines = checkInAll([",
            '  { name: "Ada", age: "36" },',
            '  { name: "Bo", age: "forty" },',
            "]);",
            "console.log(lines[0]);",
            "console.log(lines[1]);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "parse-quantity",
        type: "code",
        prompt:
          'Write `parseQuantity(text)` for an order form. Turn `text` into a number with `Number(text)`. If the result is `NaN` (test with `Number.isNaN`), throw a `TypeError`. If it is not a whole number from 1 to 99 (test with `Number.isInteger`), throw a `RangeError`. Otherwise return the number. Put the text you were given in each error message, so `"abc"` gives a message that mentions `abc`.',
        mode: "console",
        starter: {
          "main.js": js(
            "function parseQuantity(text) {",
            "  // Throw a TypeError or a RangeError, or return the number.",
            "}",
            ...QUANTITY_TAIL,
          ),
        },
        solution: {
          "main.js": js(
            "function parseQuantity(text) {",
            "  const quantity = Number(text);",
            "  if (Number.isNaN(quantity)) {",
            '    throw new TypeError(`"${text}" is not a number`);',
            "  }",
            "  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {",
            '    throw new RangeError(`"${text}" is not a whole number from 1 to 99`);',
            "  }",
            "  return quantity;",
            "}",
            ...QUANTITY_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function parseQuantity(text) {",
            "  const quantity = Number(text);",
            "  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {",
            '    throw new Error(`"${text}" is not a valid quantity`);',
            "  }",
            "  return quantity;",
            "}",
            ...QUANTITY_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "parseQuantity",
            args: ["3"],
            expected: 3,
            message: "A valid quantity should come back as a number.",
          },
          {
            type: "call",
            fn: "parseQuantity",
            args: ["abc"],
            throws: { name: "TypeError" },
            message: "Text that is not a number at all should throw a TypeError.",
          },
          {
            type: "call",
            fn: "parseQuantity",
            args: ["abc"],
            throws: { messageIncludes: "abc" },
            message: "The error message should include the text that was given.",
          },
          {
            type: "call",
            fn: "parseQuantity",
            args: ["0"],
            throws: { name: "RangeError" },
            message: "A number below 1 should throw a RangeError.",
          },
          {
            type: "call",
            fn: "parseQuantity",
            args: ["120"],
            throws: { name: "RangeError" },
            message: "A number above 99 should throw a RangeError.",
          },
          {
            type: "call",
            fn: "parseQuantity",
            args: ["2.5"],
            throws: { name: "RangeError" },
            message: "A number with a fraction should throw a RangeError: quantities are whole.",
          },
          {
            type: "call",
            fn: "parseQuantity",
            args: ["99"],
            expected: 99,
            message: "99 is the largest quantity allowed, so it should come back as a number.",
          },
        ],
        hints: [
          "Convert first, then ask two questions in order: is it a number at all? Is it in range?",
          "`throw new TypeError(message)` and `throw new RangeError(message)` stop the function. `Number.isNaN(x)` is true for `NaN`; `Number.isInteger(x)` is false for `2.5`. See the section on errors as objects and [RangeError](/reference/range-error).",
          'const quantity = Number(text);\nif (Number.isNaN(________)) {\n  throw new _________(`"${text}" is not a number`);\n}\nif (!Number.isInteger(quantity) || quantity < _ || quantity > __) {\n  throw new __________(`"${text}" is out of range`);\n}\nreturn quantity;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "order-try-finally",
        type: "order",
        prompt:
          "Arrange the lines into `loadSettings(text)`: it tries to parse the text, and when that fails it logs the error's name and returns an empty object. Either way it logs `Settings checked` last. The finished program prints `Bad settings: SyntaxError` and then `Settings checked`. Indent each line to show which block it belongs to.",
        mode: "console",
        lines: [
          "function loadSettings(text) {",
          "  try {",
          "    return JSON.parse(text);",
          "  } catch (error) {",
          '    console.log("Bad settings:", error.name);',
          "    return {};",
          "  } finally {",
          '    console.log("Settings checked");',
          "  } // end try",
          "} // end loadSettings",
          'loadSettings("{ theme: dark }");',
        ],
        accepted: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
        checkIndent: true,
        wrongOrder: [0, 1, 2, 3, 5, 4, 6, 7, 8, 9, 10],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Bad settings: SyntaxError\nSettings checked",
            message:
              "The program should log the name of the parse error, then the line from the finally block.",
          },
        ],
        hints: [
          "The order of the three blocks is fixed: `try`, then `catch`, then `finally`. Each block's closing bracket opens the next one.",
          "Inside `catch`, a line after `return` never runs, so log first and return last. `finally` runs after `catch` has returned. See the section on errors as objects and [try...catch](/reference/try-catch).",
          'function loadSettings(text) {\n  try {\n    return ____.parse(text);\n  } catch (error) {\n    console.log("Bad settings:", error.____);\n    return {};\n  } _______ {\n    console.log("Settings checked");\n  } // end try\n} // end loadSettings\nloadSettings("{ theme: dark }");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "throw-a-real-error",
        type: "fix",
        prompt:
          "`withdraw` refuses to take out more money than the balance holds, but it throws a plain string. The caller reads the error's name and message, and prints `undefined: undefined`. Make `withdraw` throw a `RangeError` with the message `Not enough money`, so the program prints `30` and then `RangeError: Not enough money`.",
        mode: "console",
        starter: { "main.js": withdraw('"Not enough money"') },
        solution: { "main.js": withdraw('new RangeError("Not enough money")') },
        checks: [
          {
            type: "call",
            fn: "withdraw",
            args: [50, 80],
            throws: { name: "RangeError", messageIncludes: "Not enough money" },
            message:
              "Taking out more than the balance should throw a RangeError object with the message from the task.",
          },
          {
            type: "call",
            fn: "withdraw",
            args: [50, 20],
            expected: 30,
            message: "Taking out less than the balance should still return what is left.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "30\nRangeError: Not enough money",
            message: "The console should show the new balance, then the error's name and message.",
          },
        ],
        hints: [
          "A string has no `name` or `message` property. What kind of value does?",
          "Throw an error object made with `new`. A RangeError fits: the amount is a number, just too large. See the section on errors as objects and [throw statement](/reference/throw-statement).",
          'throw new __________("Not enough money");',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-custom-errors.mdx"),
      example: {
        files: {
          "main.js": js(
            "class ValidationError extends Error {",
            "  constructor(field, message) {",
            "    super(message);",
            '    this.name = "ValidationError";',
            "    this.field = field;",
            "  }",
            "}",
            "",
            "function checkEmail(email) {",
            '  if (!email.includes("@")) {',
            '    throw new ValidationError("email", "An email address needs an @");',
            "  }",
            "  return email;",
            "}",
            "",
            "function readSettings(text) {",
            "  try {",
            "    return JSON.parse(text);",
            "  } catch (error) {",
            '    throw new Error("The settings are not valid JSON", { cause: error });',
            "  }",
            "}",
            "",
            "try {",
            '  checkEmail("kai.example.com");',
            "} catch (error) {",
            "  console.log(error instanceof ValidationError, error instanceof Error);",
            "  console.log(error.name, error.field, error.message);",
            "}",
            "",
            "try {",
            '  readSettings("{ theme: dark }");',
            "} catch (error) {",
            "  console.log(error.message);",
            '  console.log("Because of a", error.cause.name);',
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "validation-error",
        type: "code",
        prompt:
          'Write a class `ValidationError` that extends `Error`. Its constructor takes `field` and `message`, passes the message to `super`, sets `name` to `"ValidationError"` and stores `field`. Then make `checkUsername(name)` throw a ValidationError for the field `"username"` with the message `Username needs at least 3 characters` when the name is shorter than 3 characters. Longer names come back unchanged.',
        mode: "console",
        starter: {
          "main.js": js(
            "// Write the ValidationError class here.",
            "",
            "",
            "function checkUsername(name) {",
            "  // Throw a ValidationError when name is shorter than 3 characters.",
            "  return name;",
            "}",
            ...DESCRIBE,
          ),
        },
        solution: {
          "main.js": js(
            "// Write the ValidationError class here.",
            ...validationClass(true),
            ...USERNAME_TAIL,
            ...DESCRIBE,
          ),
        },
        wrongExample: {
          "main.js": js(...validationClass(false), ...USERNAME_TAIL, ...DESCRIBE),
        },
        checks: [
          {
            type: "call",
            fn: "checkUsername",
            args: ["Al"],
            throws: { name: "ValidationError" },
            message:
              "A name shorter than 3 characters should throw an error named ValidationError.",
          },
          {
            type: "call",
            fn: "describe",
            args: ["Al"],
            expected: [true, "ValidationError", "username", "Username needs at least 3 characters"],
            message:
              "The error should be a ValidationError instance with the field and the message from the task.",
          },
          {
            type: "call",
            fn: "checkUsername",
            args: ["Kai"],
            expected: "Kai",
            message: "A name of 3 or more characters should come back unchanged.",
          },
        ],
        hints: [
          "Start from the `ValidationError` class in the example above, then add one `if` to `checkUsername`.",
          "In the constructor call `super(message)` first, then set `this.name` and `this.field`. Without `this.name` the error still calls itself `Error`. See the section on custom errors and [custom error](/reference/custom-error).",
          'class ValidationError extends _____ {\n  constructor(field, message) {\n    _____(message);\n    this.name = "_______________";\n    this.field = _____;\n  }\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "error-with-cause",
        type: "blanks",
        prompt:
          "`readProfile` should turn a JSON failure into a clearer error, and keep the original SyntaxError as that error's cause. Fill in the two blanks so the program prints `Ada`, then `The profile is not valid JSON (because of a SyntaxError)`.",
        mode: "console",
        starter: { "main.js": profile("{{keyword}}", "{{option}}") },
        solution: { "main.js": profile("throw", "cause") },
        blanks: [
          { id: "keyword", answer: "throw" },
          { id: "option", answer: "cause" },
        ],
        wrongExample: { "main.js": profile("return", "cause") },
        checks: [
          {
            type: "call",
            fn: "explain",
            args: ["{ name: Ada }"],
            expected: "The profile is not valid JSON (because of a SyntaxError)",
            message:
              "Bad JSON should end in the clearer error, which still knows the SyntaxError behind it.",
          },
          {
            type: "call",
            fn: "explain",
            args: ['{ "name": "Bo" }'],
            expected: "Bo",
            message: "Valid JSON should still be read as before.",
          },
        ],
        hints: [
          "One blank must stop `readProfile` with the new error. The other names the option that keeps the original error.",
          "`return` would hand the new error back as an ordinary value. The option object `{ cause: error }` attaches the original. See the section on custom errors and [error cause](/reference/error-cause).",
          '_____ new Error("The profile is not valid JSON", { _____: error });',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "rethrow-predict",
        type: "predict",
        prompt:
          "`save` handles its own ValidationError and rethrows anything else. Read the program and type every line the console shows, including the error line at the end if the program stops with an error.",
        mode: "console",
        starter: { "main.js": SAVE },
        solution: { "main.js": SAVE },
        answer:
          "save finished\ntea\nPlease fix: Value is empty\nsave finished\nnull\nsave finished\nTypeError: value.trim is not a function",
        wrongAnswer:
          "tea\nsave finished\nPlease fix: Value is empty\nnull\nsave finished\nsave finished",
        hints: [
          "Take the three calls one at a time. For each, decide what the `try` block does, whether `catch` runs, and when `finally` logs.",
          "`finally` runs before the caller gets the returned value, so it logs before the `console.log` around the call. `42` has no `trim` method, and the catch block rethrows that TypeError. See the section on custom errors and [try...catch](/reference/try-catch).",
          "save finished\ntea\nPlease fix: _____ __ _____\nsave finished\n____\nsave finished\nTypeError: value.____ is not a function",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "errors-range",
      prompt:
        'Which kind of error does `"ab".repeat(-1)` throw? (`repeat` builds a string by writing the text that many times.)',
      options: [
        {
          id: "a",
          text: "RangeError",
          explanation:
            "Right. -1 is a number, the right kind of value, but outside the range repeat accepts.",
        },
        {
          id: "b",
          text: "TypeError",
          explanation: "No. The value has the right type; only its size is wrong.",
        },
        {
          id: "c",
          text: "SyntaxError",
          explanation: "No. The code can be read fine. The problem shows up only when it runs.",
        },
        {
          id: "d",
          text: "ReferenceError",
          explanation: "No. Every name in the line exists.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "errors-finally",
      prompt: "When does a `finally` block run?",
      options: [
        {
          id: "a",
          text: "Every time, after the try block (and the catch block, if it ran)",
          explanation:
            "Right. It runs even when try or catch returns, which makes it the place for clean-up.",
        },
        {
          id: "b",
          text: "Only when an error was thrown",
          explanation: "No. That describes catch. finally runs whether or not anything was thrown.",
        },
        {
          id: "c",
          text: "Only when no error was thrown",
          explanation: "No. finally also runs after catch has handled an error.",
        },
        {
          id: "d",
          text: "Never, if the try block contains a return",
          explanation: "No. finally still runs, just before the function hands back its value.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "errors-custom-name",
      prompt: "Why does a custom error class set `this.name` in its constructor?",
      options: [
        {
          id: "a",
          text: "Otherwise the error reports its name as `Error`",
          explanation:
            "Right. extends Error copies the behaviour, not the class name, into error.name.",
        },
        {
          id: "b",
          text: "Otherwise `instanceof` does not work",
          explanation: "No. instanceof follows the class, whatever name says.",
        },
        {
          id: "c",
          text: "Otherwise `super(message)` throws",
          explanation: "No. super works without it; the name just stays Error.",
        },
        {
          id: "d",
          text: "It is needed to store the message",
          explanation: "No. super(message) stores the message.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "errors-throw-string",
      prompt: 'What is wrong with `throw "Out of stock";`?',
      options: [
        {
          id: "a",
          text: "The catcher gets a bare string with no name, message or stack",
          explanation: 'Right. Throw an error object, such as new Error("Out of stock"), instead.',
        },
        {
          id: "b",
          text: "It is a SyntaxError",
          explanation: "No. JavaScript allows it; it is just unhelpful to whoever catches it.",
        },
        {
          id: "c",
          text: "It does not stop the function",
          explanation: "No. Any throw stops the function. The problem is what gets thrown.",
        },
        {
          id: "d",
          text: "Nothing, it is the usual way to throw",
          explanation: "No. The usual way is to throw an Error object or one of its subclasses.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "errors-rethrow",
      prompt:
        "A catch block knows how to handle a ValidationError. What should it do with any other error it receives?",
      options: [
        {
          id: "a",
          text: "Throw it again with `throw error;`",
          explanation:
            "Right. Rethrowing lets an unexpected error reach code that can deal with it.",
        },
        {
          id: "b",
          text: "Return `null` and carry on",
          explanation: "No. That hides real bugs, such as a typo that throws a TypeError.",
        },
        {
          id: "c",
          text: "Turn it into a ValidationError",
          explanation: "No. That would report a bug as a mistake in the user's input.",
        },
        {
          id: "d",
          text: "Nothing: catch blocks only receive the errors you expect",
          explanation: "No. A catch block receives everything thrown in its try block.",
        },
      ],
      correct: ["a"],
    },
  ],
});
