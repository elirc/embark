import { defineChallenge } from "@/lib/content/define";

const USER = {
  type: "object",
  fields: {
    name: "string",
    age: "number",
    tags: { type: "array", items: "string" },
    role: { oneOf: ["admin", "user"] },
  },
  optional: ["tags"],
  strict: true,
};

const ORDER = {
  type: "object",
  fields: {
    id: "string",
    lines: {
      type: "array",
      min: 1,
      items: { type: "object", fields: { sku: "string", qty: "number" } },
    },
  },
};

export default defineChallenge({
  id: "schema-check",
  track: "debugging-and-testing",
  title: "A validator driven by a schema",
  difficulty: "hard",
  access: "pro",
  concepts: ["validation", "defensive-code", "recursion", "typeof", "trust-boundary"],
  statement: `Writing an \`if\` for every field of every request gets long and inconsistent. A **schema** describes the expected shape as data, and one function checks any value against it. Write \`validate(value, schema)\` that returns a list of error messages (\`[]\` when the value is fine). It must **never throw**, whatever it is given.

A schema is one of:

| Schema | Accepts |
| --- | --- |
| \`"string"\`, \`"number"\`, \`"boolean"\` | a value of that type; a number must also be finite |
| \`{ type: "array", items, min }\` | an array whose items all match the schema \`items\`; \`min\` (optional) is the fewest items allowed |
| \`{ type: "object", fields, optional, strict }\` | a plain object (not \`null\`, not an array) with a value matching each schema in \`fields\`; names listed in \`optional\` may be missing; with \`strict: true\`, no other keys are allowed |
| \`{ oneOf: [...] }\` | a value \`===\` one of the listed values |

**Paths** start at \`value\`; a field adds \`.name\` and an array item adds \`[index]\`. **Messages**, where a kind is \`"null"\`, \`"array"\`, \`"non-finite number"\` (for \`NaN\` and \`Infinity\`), or else what \`typeof\` says:

- wrong kind: \`"<path>: expected <string|number|boolean|array|object>, got <kind>"\`, and nothing inside is checked;
- missing field (not an own property, or \`undefined\`): \`"<path>.<name>: is required"\`;
- too few items: \`"<path>: expected at least <min> items, got <count>"\` (the items are still checked);
- not in \`oneOf\`: \`"<path>: expected one of <the values as JSON, joined by ", ">, got <the value as JSON>"\`;
- an extra key on a strict object: \`"<path>.<name>: is not allowed"\`.

Report **every** problem, in this order: an object's fields in the schema's order, then its extra keys in the value's order; array items by index.

| Call | Returns |
| --- | --- |
| \`validate({ name: "Ada", age: 36, role: "admin" }, USER)\` | \`[]\` |
| \`validate({ name: 7, age: "36", role: "boss", extra: 1 }, USER)\` | \`["value.name: expected string, got number", "value.age: expected number, got string", 'value.role: expected one of "admin", "user", got "boss"', "value.extra: is not allowed"]\` |
| \`validate(null, USER)\` | \`["value: expected object, got null"]\` |

where \`USER\` is \`{ type: "object", fields: { name: "string", age: "number", tags: { type: "array", items: "string" }, role: { oneOf: ["admin", "user"] } }, optional: ["tags"], strict: true }\`.`,
  functionName: "validate",
  starter: `function validate(value, schema) {
  // 1. Write a helper kindOf(v): "null", "array", "non-finite number", or typeof v.
  // 2. Write a recursive check(value, schema, path, errors) with one branch per kind of schema.
  // 3. Objects: for each field in schema.fields, report "is required" unless
  //    it is optional, otherwise check it at path.name; then, if strict,
  //    report extra keys of the value.
  // 4. Arrays: check min, then every item at path[index].
  // This trusts typeof, which calls null and arrays "object", and stops early.
  if (typeof schema === "string") {
    return typeof value === schema ? [] : [\`value: expected \${schema}, got \${typeof value}\`];
  }
  if (typeof value !== "object") {
    return [\`value: expected object, got \${typeof value}\`];
  }
  for (const name of Object.keys(schema.fields)) {
    if (typeof value[name] !== schema.fields[name]) {
      return [\`value.\${name}: expected \${schema.fields[name]}, got \${typeof value[name]}\`];
    }
  }
  return [];
}
`,
  visibleTests: [
    { args: [{ name: "Ada", age: 36, role: "admin" }, USER], expected: [] },
    {
      args: [{ name: 7, age: "36", role: "boss", extra: 1 }, USER],
      expected: [
        "value.name: expected string, got number",
        "value.age: expected number, got string",
        'value.role: expected one of "admin", "user", got "boss"',
        "value.extra: is not allowed",
      ],
    },
    { args: [null, USER], expected: ["value: expected object, got null"] },
  ],
  hiddenTests: [
    {
      args: [{ name: "Bo" }, USER],
      expected: ["value.age: is required", "value.role: is required"],
      label: "missing fields, and an optional one that may be missing",
    },
    {
      args: [{ name: "Cy", age: 1, role: "user", tags: ["x", 2, null] }, USER],
      expected: ["value.tags[1]: expected string, got number", "value.tags[2]: expected string, got null"],
      label: "bad items inside an optional array",
    },
    {
      args: [{ name: "Di", age: 2, role: "user", tags: "x" }, USER],
      expected: ["value.tags: expected array, got string"],
      label: "text where an array should be",
    },
    {
      args: [[1, 2], USER],
      expected: ["value: expected object, got array"],
      label: "an array is not a plain object",
    },
    {
      args: [{ id: "A-1", lines: [{ sku: "x", qty: 1 }, { sku: 2 }], note: "fine" }, ORDER],
      expected: ["value.lines[1].sku: expected string, got number", "value.lines[1].qty: is required"],
      label: "nested objects in an array, and extra keys allowed when not strict",
    },
    {
      args: [{ id: "A-2", lines: [] }, ORDER],
      expected: ["value.lines: expected at least 1 items, got 0"],
      label: "too few items",
    },
    {
      args: [Number.NaN, "number"],
      expected: ["value: expected number, got non-finite number"],
      label: "NaN is not an acceptable number",
    },
    {
      args: [4, { oneOf: [1, 2, 3] }],
      expected: ["value: expected one of 1, 2, 3, got 4"],
      label: "oneOf with numbers",
    },
  ],
  solution: `function kindOf(v) {
  if (v === null) {
    return "null";
  }
  if (Array.isArray(v)) {
    return "array";
  }
  if (typeof v === "number" && !Number.isFinite(v)) {
    return "non-finite number";
  }
  return typeof v;
}

function check(value, schema, path, errors) {
  if (typeof schema === "string") {
    if (kindOf(value) !== schema) {
      errors.push(\`\${path}: expected \${schema}, got \${kindOf(value)}\`);
    }
    return;
  }
  if (schema.oneOf !== undefined) {
    if (!schema.oneOf.includes(value)) {
      const allowed = schema.oneOf.map((v) => JSON.stringify(v)).join(", ");
      errors.push(\`\${path}: expected one of \${allowed}, got \${JSON.stringify(value)}\`);
    }
    return;
  }
  if (kindOf(value) !== schema.type) {
    errors.push(\`\${path}: expected \${schema.type}, got \${kindOf(value)}\`);
    return;
  }
  if (schema.type === "array") {
    if (schema.min !== undefined && value.length < schema.min) {
      errors.push(\`\${path}: expected at least \${schema.min} items, got \${value.length}\`);
    }
    value.forEach((item, i) => check(item, schema.items, \`\${path}[\${i}]\`, errors));
    return;
  }
  const optional = schema.optional ?? [];
  for (const [name, fieldSchema] of Object.entries(schema.fields)) {
    const present = Object.hasOwn(value, name) && value[name] !== undefined;
    if (!present) {
      if (!optional.includes(name)) {
        errors.push(\`\${path}.\${name}: is required\`);
      }
    } else {
      check(value[name], fieldSchema, \`\${path}.\${name}\`, errors);
    }
  }
  if (schema.strict === true) {
    for (const name of Object.keys(value)) {
      if (!Object.hasOwn(schema.fields, name)) {
        errors.push(\`\${path}.\${name}: is not allowed\`);
      }
    }
  }
}

function validate(value, schema) {
  const errors = [];
  check(value, schema, "value", errors);
  return errors;
}
`,
  explanation: `A schema validator is a recursive walk that follows the **schema** and checks the value alongside it. Each kind of schema gets one branch, and objects and arrays call \`check\` again for their parts, building the path as they go.

What makes it robust:

- **One honest \`kindOf\`.** \`typeof\` calls \`null\` and arrays \`"object"\`, and calls \`NaN\` a \`"number"\`. Using \`typeof\` directly is how the starter lets \`null\` through and then crashes reading \`value.name\`. Answering "what kind is this?" in one helper means every message and every comparison agree.
- **Stop at the wrong kind.** When a value is not even the right kind, looking inside it would either crash or produce noise, so that branch reports one error and returns.
- **Collect, do not return early.** Errors go into one shared array, so a form can show every problem at once instead of one per submit.
- **Own properties only.** \`Object.hasOwn\` keeps inherited names (such as \`toString\`) from counting as present, and checking \`!== undefined\` treats an explicitly undefined field as missing.

This is **defensive code** at a trust boundary: everything coming in is checked against one description, and the rest of the program can rely on the shape afterwards. Libraries such as Zod and JSON Schema validators work this way, with many more kinds of schema.`,
  alternative: {
    code: `function validate(value, schema, path = "value") {
  const kind =
    value === null ? "null"
    : Array.isArray(value) ? "array"
    : typeof value === "number" && !Number.isFinite(value) ? "non-finite number"
    : typeof value;

  if (typeof schema === "string") {
    return kind === schema ? [] : [\`\${path}: expected \${schema}, got \${kind}\`];
  }
  if (Array.isArray(schema.oneOf)) {
    return schema.oneOf.includes(value)
      ? []
      : [\`\${path}: expected one of \${schema.oneOf.map((v) => JSON.stringify(v)).join(", ")}, got \${JSON.stringify(value)}\`];
  }
  if (kind !== schema.type) {
    return [\`\${path}: expected \${schema.type}, got \${kind}\`];
  }
  if (schema.type === "array") {
    const tooFew =
      schema.min !== undefined && value.length < schema.min
        ? [\`\${path}: expected at least \${schema.min} items, got \${value.length}\`]
        : [];
    return [...tooFew, ...value.flatMap((item, i) => validate(item, schema.items, \`\${path}[\${i}]\`))];
  }
  const optional = schema.optional ?? [];
  const fieldErrors = Object.keys(schema.fields).flatMap((name) => {
    if (!Object.hasOwn(value, name) || value[name] === undefined) {
      return optional.includes(name) ? [] : [\`\${path}.\${name}: is required\`];
    }
    return validate(value[name], schema.fields[name], \`\${path}.\${name}\`);
  });
  const extraErrors = schema.strict
    ? Object.keys(value)
        .filter((name) => !Object.hasOwn(schema.fields, name))
        .map((name) => \`\${path}.\${name}: is not allowed\`)
    : [];
  return [...fieldErrors, ...extraErrors];
}
`,
    note: "Every call returns its own list and the lists are joined on the way back up, instead of pushing into a shared array; flatMap maps each field or item to a list of errors and flattens them into one. The path is a third parameter with a default, so callers still use validate(value, schema).",
  },
});
