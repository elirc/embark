import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "mini-template",
  track: "modern-javascript",
  title: "A tiny template engine",
  difficulty: "hard",
  access: "pro",
  concepts: ["regular-expression", "capture-group", "html-escaping", "nullish-coalescing", "own-property"],
  statement: `Email and web templates are text with **tags** that get replaced by data. Write \`render(template, data)\` for a small template language:

| Tag | Becomes |
| --- | --- |
| \`{{ path }}\` | the value at \`path\`, **HTML-escaped** |
| \`{{{ path }}}\` | the value at \`path\`, exactly as it is (for trusted HTML) |
| \`{{ path \\| "text" }}\` and \`{{{ path \\| "text" }}}\` | the same, but \`text\` is used when the value is missing |

The rules:

1. A **path** is one or more names made of letters, digits and underscores, joined by dots: \`user.name\`, \`items.0.title\`. Follow it through **own** properties only. A missing step, or a \`null\` or \`undefined\` value, means the value is missing.
2. A missing value with no fallback becomes \`""\`. A fallback is any text inside double quotes (no quotes inside it). Values \`0\`, \`false\` and \`""\` are **not** missing.
3. Values are turned into text with \`String(value)\`. In \`{{ }}\` tags, the text (including a fallback) is escaped: \`&\` → \`&amp;\`, \`<\` → \`&lt;\`, \`>\` → \`&gt;\`, \`"\` → \`&quot;\`, \`'\` → \`&#39;\`.
4. Spaces inside the braces are optional. Anything that does not form a valid tag (such as \`{{ }}\`, \`{{ a b }}\` or an unclosed \`{{ name\`) is left exactly as written.

| Call | Returns |
| --- | --- |
| \`render("Hi {{ name }}!", { name: "Ada" })\` | \`"Hi Ada!"\` |
| \`render('{{ user.name }} <{{ user.email \\| "no email" }}>', { user: { name: "Bo" } })\` | \`"Bo <no email>"\` |
| \`render("{{ bio }} / {{{ bio }}}", { bio: "<b>Tom & Jerry</b>" })\` | \`"&lt;b&gt;Tom &amp; Jerry&lt;/b&gt; / <b>Tom & Jerry</b>"\` |

\`replace\` with a regular expression and a callback does most of the work; the callback receives the whole match and then each capture group.`,
  functionName: "render",
  starter: `function render(template, data) {
  // 1. One regular expression with the g flag that matches either a triple tag
  //    or a double tag, capturing the path and the optional fallback of each.
  //    Try the triple form first, so {{{ is not read as {{ plus a stray {.
  // 2. A helper that follows a path through own properties (Object.hasOwn).
  // 3. A helper that escapes HTML. Replace & first, or you will escape your own escapes.
  // 4. In the replace callback: missing -> fallback (or ""), then escape for {{ }} only.
  // This only handles one name per tag and never escapes anything.
  return template.replace(/\\{\\{\\s*(\\w+)\\s*\\}\\}/g, (match, name) => data[name] || "");
}
`,
  visibleTests: [
    { args: ["Hi {{ name }}!", { name: "Ada" }], expected: "Hi Ada!" },
    { args: ['{{ user.name }} <{{ user.email | "no email" }}>', { user: { name: "Bo" } }], expected: "Bo <no email>" },
    {
      args: ["{{ bio }} / {{{ bio }}}", { bio: "<b>Tom & Jerry</b>" }],
      expected: "&lt;b&gt;Tom &amp; Jerry&lt;/b&gt; / <b>Tom & Jerry</b>",
    },
  ],
  hiddenTests: [
    { args: ['{{count|"none"}} left', { count: 0 }], expected: "0 left", label: "0 is a value, and spaces are optional" },
    { args: ['[{{ note | "empty" }}]', { note: null }], expected: "[empty]", label: "null uses the fallback" },
    { args: ["{{ user.address.city }}!", {}], expected: "!", label: "missing steps never throw" },
    { args: ["It's {{ q }}", { q: `"5' & 6'"` }], expected: "It's &quot;5&#39; &amp; 6&#39;&quot;", label: "every character that must be escaped" },
    { args: ["{{ a }}{{ b }}-{{{ c }}}", { a: 1, b: false, c: "<i>" }], expected: "1false-<i>", label: "tags right next to each other" },
    { args: ['{{ }} {{ a b }} {{ name', { name: "x", a: 1 }], expected: '{{ }} {{ a b }} {{ name', label: "things that are not tags are left alone" },
    { args: ["{{ items.1.title }}", { items: [{ title: "A" }, { title: "B & C" }] }], expected: "B &amp; C", label: "an array position in the path" },
    { args: ['{{ constructor }}|{{ name.length | "?" }}', { name: "Ada" }], expected: "|3", label: "only own properties count" },
  ],
  solution: `const TAG =
  /\\{\\{\\{\\s*([\\w]+(?:\\.[\\w]+)*)\\s*(?:\\|\\s*"([^"]*)"\\s*)?\\}\\}\\}|\\{\\{\\s*([\\w]+(?:\\.[\\w]+)*)\\s*(?:\\|\\s*"([^"]*)"\\s*)?\\}\\}/g;

function lookUp(data, path) {
  let current = data;
  for (const step of path.split(".")) {
    if (current === null || current === undefined || !Object.hasOwn(Object(current), step)) {
      return undefined;
    }
    current = current[step];
  }
  return current;
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function render(template, data) {
  return template.replace(TAG, (match, rawPath, rawFallback, path, fallback) => {
    if (rawPath !== undefined) {
      const value = lookUp(data, rawPath);
      return value === null || value === undefined ? (rawFallback ?? "") : String(value);
    }
    const value = lookUp(data, path);
    const text = value === null || value === undefined ? (fallback ?? "") : String(value);
    return escapeHtml(text);
  });
}
`,
  explanation: `The regular expression has two alternatives joined by \`|\`, triple braces first. Order matters: regular expressions try alternatives left to right, so \`{{{ bio }}}\` is taken as one raw tag before the double form gets a chance to match \`{{ bio }}\` inside it and leave stray braces behind.

Inside each alternative:

- \`([\\w]+(?:\\.[\\w]+)*)\` captures a path: a name, then any number of \`.name\` parts. Because the path is this strict, \`{{ }}\` and \`{{ a b }}\` simply do not match, and are left alone.
- \`(?:\\|\\s*"([^"]*)"\\s*)?\` is an optional fallback; \`[^"]*\` captures everything up to the closing quote.
- \`\\s*\` around the parts makes spaces optional.

The callback gets one argument per capture group. Groups from the alternative that did not match are \`undefined\`, so \`rawPath !== undefined\` tells which kind of tag was found.

Escaping replaces \`&\` **first**. Done later, it would turn the \`&lt;\` you just made into \`&amp;lt;\`. Escaping matters for safety: data written into a page without escaping can inject HTML or scripts (an attack called cross-site scripting). The \`{{{ }}}\` form is for HTML you trust, never for user input.

\`lookUp\` checks own properties only, so a template cannot reach things like \`constructor\` through the prototype chain, and \`fallback ?? ""\` keeps \`0\` and \`false\` as real values.`,
  alternative: {
    code: `function render(template, data) {
  const escape = (text) =>
    text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

  const valueOf = (path) =>
    path.split(".").reduce((current, step) => {
      const usable = current !== null && current !== undefined && Object.hasOwn(Object(current), step);
      return usable ? current[step] : undefined;
    }, data);

  const tag = /(\\{{2,3})\\s*(\\w+(?:\\.\\w+)*)\\s*(?:\\|\\s*"([^"]*)"\\s*)?(\\}{2,3})/g;
  return template.replace(tag, (match, open, path, fallback, close) => {
    if (open.length !== close.length) {
      return match;
    }
    const value = valueOf(path);
    const text = value === null || value === undefined ? (fallback ?? "") : String(value);
    return open.length === 3 ? text : escape(text);
  });
}
`,
    note: "One pattern for both forms: capture the opening and closing braces and accept the tag only when they are the same length. Escaping uses a single replace whose callback looks each special character up in a small object, so no order problems can arise.",
  },
});
