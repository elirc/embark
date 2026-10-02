import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * Six learner files. index.html is given whole; each module keeps a locked title comment on
 * line 1 (main.js: lines 1 and 2). The page loads main.js as a module; main.js imports
 * render.js, which imports escape.js, blocks.js and inline.js as the learner writes them.
 *
 * The second module script in index.html (`export * from "./escape.js"` and friends) exists
 * only for the checks: `call` reaches exports of the page's own scripts, not of modules they
 * import. `export *` names nothing, so it links even while a module is still empty.
 */
const scaffold = [
  { file: "index.html", fromLine: 1, toLine: 57 },
  { file: "main.js", fromLine: 1, toLine: 2 },
  { file: "escape.js", fromLine: 1, toLine: 1 },
  { file: "blocks.js", fromLine: 1, toLine: 1 },
  { file: "inline.js", fromLine: 1, toLine: 1 },
  { file: "render.js", fromLine: 1, toLine: 1 },
];

type PageEvent = { type: "input"; selector: string; value: string };

/** Replace everything in the Markdown box with `value` (fires `input`). */
const type = (value: string): PageEvent[] => [{ type: "input", selector: "#source", value }];

/** A dom check on the text of `selector`, optionally after `events`. */
const text = (
  selector: string,
  expected: string,
  message: string,
  events?: PageEvent[],
  textMatch?: "contains",
) => ({
  type: "dom" as const,
  selector,
  text: expected,
  ...(textMatch ? { textMatch } : {}),
  ...(events ? { events } : {}),
  message,
});

/** A dom check on how many elements match `selector`, optionally after `events`. */
const count = (selector: string, n: number, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  count: n,
  ...(events ? { events } : {}),
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

/** `file` must contain an `export`. */
const exportsFrom = (file: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "keyword" as const, name: "export" },
  file,
  message,
});

const heading = (level: number, text: string) => ({ type: "heading", level, text });
const paragraph = (text: string) => ({ type: "paragraph", text });

const FENCE = "```";

export default defineProject({
  slug: "markdown-renderer",
  track: "modern-javascript",
  title: "Markdown renderer",
  pitch:
    "Build a live Markdown preview from five small modules. You will escape typed text so it can never turn into page code, split the text into headings, paragraphs, lists and code blocks with regular expressions, then add bold, italics, links and code spans with replacements that use capture groups. Every module exports its functions, and one module puts them together.",
  minutes: 180,
  access: "free",
  concepts: [
    "modules",
    "import-export",
    "regular-expressions",
    "capture-groups",
    "html-escaping",
    "optional-chaining",
    "string-replace",
    "input-events",
  ],
  prerequisites: [
    "modern-javascript/import-and-export",
    "modern-javascript/optional-chaining-and-nullish",
    "modern-javascript/regular-expressions",
    "modern-javascript/structuring-programs",
    "the-dom/events",
    "the-dom/text-attributes-classes",
    "arrays-and-objects/map-filter-find",
    "functions/pure-functions",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a live Markdown preview built from modules.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Modules, escaping, regular expressions and capture groups.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished renderer and type some Markdown.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom", entry: "index.html" },
    },
    {
      id: "modules-on-a-page",
      title: "Modules on a page",
      summary: "How the page loads main.js, and how modules share functions.",
      kind: "concept",
      body: mdx("steps/04-modules-on-a-page.mdx"),
      example: { files: files("examples/modules-on-a-page"), mode: "dom", entry: "index.html" },
    },
    {
      id: "wire-the-preview",
      title: "Wire the preview",
      summary: "Import renderMarkdown and show its result as you type.",
      kind: "practice",
      body: mdx("steps/05-wire-the-preview.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "preview-on-input",
          text: 'In `main.js`, import `renderMarkdown` from `"./render.js"`. Write `showPreview()`, which puts `renderMarkdown(source.value)` into the preview\'s `innerHTML`, and call it every time the `input` event fires on `source`.',
          checks: [
            text(
              "#preview p",
              "Hello there",
              "Typing in the Markdown box should show the rendered text in the preview.",
              type("Hello there"),
            ),
            text(
              "#preview p",
              "Second draft",
              "The preview should follow every change: after two edits it should show only the latest text.",
              [...type("First draft"), ...type("Second draft")],
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "import" },
              file: "main.js",
              message:
                "`main.js` should import `renderMarkdown` from `render.js` instead of writing its own.",
            },
          ],
          hints: [
            "You need three pieces: an `import` line at the top of `main.js`, a function that sets `preview.innerHTML`, and `addEventListener` on `source`.",
            '`import { name } from "./file.js";` brings in a function that another module exports. The `input` event fires on a text box after every change, and `source.value` is its current text. See the [import and export](/lessons/modern-javascript/import-and-export) lesson.',
            'import { ______________ } from "./render.js";\n\nfunction showPreview() {\n  preview._________ = renderMarkdown(source._____);\n}\n\nsource.addEventListener("_____", showPreview);',
          ],
        },
        {
          id: "preview-on-load",
          text: "Call `showPreview()` once at the bottom of `main.js`, so the preview shows the sample text as soon as the page opens.",
          checks: [
            text(
              "#preview",
              "Trail journal",
              "When the page opens, before anyone types, the preview should already show the sample text.",
              undefined,
              "contains",
            ),
          ],
          hints: [
            "A listener only runs when its event fires. What runs when the page first loads?",
            "Code at the top level of a module runs once, when the module loads. A plain call there draws the first preview. See the [events](/lessons/the-dom/events) lesson.",
            'source.addEventListener("input", showPreview);\n___________();',
          ],
        },
      ],
      filesAfter: files("after/wire-the-preview"),
    },
    {
      id: "escaping-text",
      title: "Escaping text",
      summary: "Why typed text must be escaped before it goes into innerHTML.",
      kind: "concept",
      body: mdx("steps/06-escaping-text.mdx"),
      example: { files: files("examples/escaping-text"), mode: "console", entry: "main.js" },
    },
    {
      id: "escape-the-text",
      title: "Escape the text",
      summary: "Export escapeHtml from escape.js and use it before anything else.",
      kind: "practice",
      body: mdx("steps/07-escape-the-text.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "escape-angle-brackets",
          text: "In `escape.js`, export a function `escapeHtml(text)` that returns `text` with every `<` replaced by `&lt;` and every `>` by `&gt;`. In `render.js`, import it and escape `source` before you wrap it in `<p>`.",
          checks: [
            exportsFrom(
              "escape.js",
              "`escape.js` should export its function, so other modules can import it.",
            ),
            call("escapeHtml", ["3 < 5"], "3 &lt; 5", "`escapeHtml` should turn `<` into `&lt;`."),
            call(
              "escapeHtml",
              ["<b>hi</b>"],
              "&lt;b&gt;hi&lt;/b&gt;",
              "`escapeHtml` should replace every angle bracket in the text, not only the first one.",
            ),
            {
              type: "dom",
              selector: "#preview em",
              exists: false,
              events: type("<em>loud</em>"),
              message:
                "Tags typed in the Markdown box should not turn into real elements in the preview.",
            },
            text(
              "#preview p",
              "<em>loud</em>",
              "Typed tags should show in the preview as plain text, exactly as they were typed.",
              type("<em>loud</em>"),
            ),
          ],
          hints: [
            "Use `replace` with a regular expression that has the `g` flag, once for each character. Then call `escapeHtml(source)` inside the template in `renderMarkdown`.",
            "Without the `g` [flag](/reference/regex-flag), `replace` changes only the first match. `export` in front of a function lets other modules import it. See the [regular expression](/reference/regular-expression) entry.",
            '// escape.js\n______ function escapeHtml(text) {\n  return text.replace(/</_, "&lt;").replace(/>/_, "____");\n}\n\n// render.js\nimport { __________ } from "./escape.js";\n// ...\nreturn `<p>${__________(source)}</p>`;',
          ],
        },
        {
          id: "escape-ampersands-and-quotes",
          text: "Make `escapeHtml` also replace `&` with `&amp;`, `\"` with `&quot;` and `'` with `&#39;`. Escape each character exactly once.",
          checks: [
            call(
              "escapeHtml",
              ["salt & pepper"],
              "salt &amp; pepper",
              "`escapeHtml` should turn `&` into `&amp;`.",
            ),
            call(
              "escapeHtml",
              ["<"],
              "&lt;",
              "Each character should be escaped exactly once: the `&` that `&lt;` starts with must not be escaped again.",
            ),
            call(
              "escapeHtml",
              ['say "hi"'],
              "say &quot;hi&quot;",
              "`escapeHtml` should turn double quotes into `&quot;`.",
            ),
            call("escapeHtml", ["it's"], "it&#39;s", "`escapeHtml` should turn `'` into `&#39;`."),
            text(
              "#preview p",
              "Fish &amp; chips",
              "Typing an entity such as `&amp;` should show it in the preview exactly as typed.",
              type("Fish &amp; chips"),
            ),
          ],
          hints: [
            "Either replace `&` first, before the others, or match all five characters with one character class and look each one up in an object.",
            "`replace` can take a function instead of replacement text: it is called with each match and returns what goes in its place. A [character class](/reference/character-class) such as `/[abc]/g` matches any one of its characters. See the Escaping text step.",
            'const ENTITIES = {\n  "&": "_____",\n  "<": "&lt;",\n  ">": "&gt;",\n  \'"\': "______",\n  "\'": "_____",\n};\n\nexport function escapeHtml(text) {\n  return text.replace(/[_____]/g, (char) => ENTITIES[____]);\n}',
          ],
        },
      ],
      filesAfter: files("after/escape-the-text"),
    },
    {
      id: "lines-into-blocks",
      title: "Lines into blocks",
      summary: "Split text into lines, and read parts of a line with capture groups.",
      kind: "concept",
      body: mdx("steps/08-lines-into-blocks.mdx"),
      example: { files: files("examples/lines-into-blocks"), mode: "console", entry: "main.js" },
    },
    {
      id: "headings-and-paragraphs",
      title: "Headings and paragraphs",
      summary: "Parse headings and paragraphs in blocks.js and render them.",
      kind: "practice",
      body: mdx("steps/09-headings-and-paragraphs.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "headings",
          text: 'In `blocks.js`, export `parseBlocks(source)`. It splits the text into lines, skips blank lines, turns a line such as `## Packing list` into `{ type: "heading", level: 2, text: "Packing list" }` and any other line into `{ type: "paragraph", text }`, trimmed. In `render.js`, export `renderBlock(block)`, which returns an escaped `<h1>` to `<h6>` or `<p>`, and make `renderMarkdown` join `parseBlocks(source).map(renderBlock)` with line breaks.',
          checks: [
            exportsFrom(
              "blocks.js",
              "`blocks.js` should export `parseBlocks`, so `render.js` can import it.",
            ),
            call(
              "parseBlocks",
              ["# Hello"],
              [heading(1, "Hello")],
              "`parseBlocks` should turn a line that starts with `# ` into a level 1 heading.",
            ),
            call(
              "parseBlocks",
              ["### Small print"],
              [heading(3, "Small print")],
              "The heading level should be the number of `#` characters.",
            ),
            call(
              "parseBlocks",
              ["\n\nHi there\n"],
              [paragraph("Hi there")],
              "Blank lines should make no blocks, and other lines should become paragraphs.",
            ),
            call(
              "parseBlocks",
              ["#hashtag"],
              [paragraph("#hashtag")],
              "A `#` needs a space after it to start a heading, so `#hashtag` is a paragraph.",
            ),
            call(
              "renderBlock",
              [heading(2, "Packing list")],
              "<h2>Packing list</h2>",
              "`renderBlock` should wrap a heading in the `h` element for its level.",
            ),
            call(
              "renderBlock",
              [paragraph("a < b")],
              "<p>a &lt; b</p>",
              "`renderBlock` should wrap a paragraph in `<p>` and escape its text.",
            ),
            text(
              "#preview h1",
              "Trail journal",
              "The preview should show the sample's first line as a level 1 heading.",
            ),
            text(
              "#preview h2",
              "Packing list",
              "The preview should show the sample's second heading as a level 2 heading.",
            ),
          ],
          hints: [
            "Loop over `source.split(...)` and test each line with a heading pattern: one to six `#`, then spaces, then the text. Capture the `#` part and the text with two groups.",
            "`line.match(pattern)` returns `null` when the line does not match, or an array whose items 1 and 2 hold the two capture groups. `#{1,6}` is a [quantifier](/reference/quantifier): one to six `#`. See the Lines into blocks step.",
            'const HEADING = /^(#{1,6})\\s+(.+)$/;\n\nexport function parseBlocks(source) {\n  const blocks = [];\n  for (const line of source.split(/\\r?\\n/)) {\n    const heading = line._____(HEADING);\n    if (line.trim() === "") {\n      ________;\n    }\n    if (heading) {\n      blocks.push({ type: "heading", level: heading[_].length, text: heading[_].trim() });\n    } else {\n      blocks.push({ type: "_________", text: line.trim() });\n    }\n  }\n  return blocks;\n}',
          ],
        },
        {
          id: "paragraphs",
          text: "Make `parseBlocks` join lines that follow each other into one paragraph, with a space between them. A blank line or a heading ends the paragraph.",
          checks: [
            call(
              "parseBlocks",
              ["One line.\nSame paragraph.\n\nNew paragraph."],
              [paragraph("One line. Same paragraph."), paragraph("New paragraph.")],
              "Neighbouring lines should form one paragraph, and a blank line should start a new one.",
            ),
            call(
              "parseBlocks",
              ["Text\n# Title\nMore"],
              [paragraph("Text"), heading(1, "Title"), paragraph("More")],
              "A heading should end the paragraph before it, so the line after the heading starts a new paragraph.",
            ),
            count(
              "#preview p",
              1,
              "Two lines typed one after the other should show as one paragraph.",
              type("First line\nsecond line"),
            ),
            text(
              "#preview p",
              "First line second line",
              "A paragraph should hold its lines joined by a space.",
              type("First line\nsecond line"),
            ),
          ],
          hints: [
            "Keep the paragraph you are building in a variable, `current`. A plain line either adds to `current` or starts a new paragraph. A blank line or a heading sets `current` back to `null`.",
            "`current` holds the same object that sits in `blocks`, so changing `current.text` changes the block too. `current?.type` is `undefined` instead of an error when `current` is `null`. See the [optional chaining](/lessons/modern-javascript/optional-chaining-and-nullish) lesson.",
            '} else if (current?.____ === "paragraph") {\n  current.text = `${current.text} ${line.____()}`;\n} else {\n  current = { type: "paragraph", text: line.trim() };\n  blocks.____(current);\n}',
          ],
        },
      ],
      filesAfter: files("after/headings-and-paragraphs"),
    },
    {
      id: "remembering-where-you-are",
      title: "Remembering where you are",
      summary: "Group neighbouring lines, and treat some lines differently while inside a block.",
      kind: "concept",
      body: mdx("steps/10-remembering-where-you-are.mdx"),
      example: {
        files: files("examples/remembering-where-you-are"),
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "lists-and-code",
      title: "Lists and code",
      summary: "Add bulleted lists and fenced code blocks.",
      kind: "practice",
      body: mdx("steps/11-lists-and-code.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "lists",
          text: 'Turn lines that start with `- ` into list items: neighbouring items go into one block `{ type: "list", items: [...] }`. In `renderBlock`, return a `<ul>` with one `<li>` for each item, escaped.',
          checks: [
            call(
              "parseBlocks",
              ["- Tea\n- Bread"],
              [{ type: "list", items: ["Tea", "Bread"] }],
              "Neighbouring `- ` lines should become one list block holding the text of each item.",
            ),
            call(
              "parseBlocks",
              ["Intro\n- a\n- b\n\nEnd"],
              [paragraph("Intro"), { type: "list", items: ["a", "b"] }, paragraph("End")],
              "A list item should start a list even straight after a paragraph line, and a blank line should end the list.",
            ),
            call(
              "renderBlock",
              [{ type: "list", items: ["Tea", "Bread & jam"] }],
              "<ul><li>Tea</li><li>Bread &amp; jam</li></ul>",
              "`renderBlock` should turn a list into a `<ul>` with one escaped `<li>` per item, and nothing between them.",
            ),
            count(
              "#preview ul li",
              3,
              "The sample's packing list should show as one bulleted list of three items.",
            ),
          ],
          hints: [
            "Add a pattern for list lines with one capture group for the item text. Check it before the paragraph branch: if `current` is a list, push to its `items`; otherwise start a new list block.",
            'A list block is an object whose `items` is an [array](/reference/array), so `current.items.push(...)` adds to the block in `blocks`. `map` and `join("")` build the `<li>` elements. See the [map, filter and find](/lessons/arrays-and-objects/map-filter-find) lesson.',
            'const LIST_ITEM = /^-\\s+(.+)$/;\n\n// in the loop:\n} else if (item) {\n  if (current?.type === "____") {\n    current.items.push(item[_].trim());\n  } else {\n    current = { type: "list", items: [item[1].trim()] };\n    blocks.____(current);\n  }\n}\n\n// in renderBlock:\nconst items = block.items.___((item) => `<li>${escapeHtml(item)}</li>`);\nreturn `<ul>${items.____("")}</ul>`;',
          ],
        },
        {
          id: "code-blocks",
          text: 'Lines between two fence lines (lines that start with three backtick characters) form one block `{ type: "code", lines: [...] }`, kept exactly as written: no headings, lists, trimming or skipped blank lines inside. In `renderBlock`, return `<pre><code>` holding the lines joined with line breaks, escaped.',
          checks: [
            call(
              "parseBlocks",
              [`${FENCE}\nconst a = 1;\n\n# not a heading\n${FENCE}\nAfter`],
              [
                { type: "code", lines: ["const a = 1;", "", "# not a heading"] },
                paragraph("After"),
              ],
              "Every line between the fences, blank lines included, should go into the code block unchanged, and the closing fence should end it.",
            ),
            call(
              "renderBlock",
              [{ type: "code", lines: ["if (a < b) {", "  go();", "}"] }],
              "<pre><code>if (a &lt; b) {\n  go();\n}</code></pre>",
              "`renderBlock` should put a code block's lines, joined by line breaks and escaped, inside `<pre><code>`.",
            ),
            count("#preview pre", 1, "The sample's fenced code should show as one `<pre>` block."),
            text(
              "#preview pre code",
              "const steps = 4200;",
              "The code block in the preview should hold the sample's code lines.",
              undefined,
              "contains",
            ),
          ],
          hints: [
            "At the very top of the loop, check whether `current` is a code block. If it is, a fence line closes it and any other line is pushed to `current.lines`; either way, `continue` to the next line.",
            "`continue` skips the rest of the loop body for this line, so the heading and list tests never see code lines. `pattern.test(line)` returns `true` or `false`. See the [break and continue](/lessons/decisions-and-loops/break-and-continue) lesson.",
            'if (current?.type === "____") {\n  if (FENCE.test(line)) {\n    current = ____;\n  } else {\n    current.lines.____(line);\n  }\n  ________;\n}\n\n// later in the loop:\nif (FENCE.test(line)) {\n  current = { type: "code", lines: [] };\n  blocks.push(current);\n}\n\n// in renderBlock:\nreturn `<pre><code>${escapeHtml(block.lines.join("__"))}</code></pre>`;',
          ],
        },
      ],
      filesAfter: files("after/lists-and-code"),
    },
    {
      id: "replacing-with-groups",
      title: "Replacing with groups",
      summary: "Use $1 in replacements, lazy matching and word boundaries.",
      kind: "concept",
      body: mdx("steps/12-replacing-with-groups.mdx"),
      example: {
        files: files("examples/replacing-with-groups"),
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "bold-and-italic",
      title: "Bold and italic",
      summary: "Export inline from inline.js and format text inside blocks.",
      kind: "practice",
      body: mdx("steps/13-bold-and-italic.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "bold",
          text: "In `inline.js`, export `inline(text)`, which turns every `**words**` into `<strong>words</strong>`. In `render.js`, import it and apply it to the escaped text of headings, paragraphs and list items, but not to code blocks.",
          checks: [
            exportsFrom(
              "inline.js",
              "`inline.js` should export `inline`, so `render.js` can import it.",
            ),
            call(
              "inline",
              ["**hi**"],
              "<strong>hi</strong>",
              "`inline` should turn text between double stars into a `<strong>` element.",
            ),
            call(
              "inline",
              ["**a** and **b**"],
              "<strong>a</strong> and <strong>b</strong>",
              "Two bold parts in one line should become two separate `<strong>` elements.",
            ),
            call(
              "renderBlock",
              [paragraph("**<i>**")],
              "<p><strong>&lt;i&gt;</strong></p>",
              "`renderBlock` should escape the text first and only then add formatting, so typed tags stay text while stars still become bold.",
            ),
            call(
              "renderBlock",
              [{ type: "code", lines: ["**not bold**"] }],
              "<pre><code>**not bold**</code></pre>",
              "Code blocks should show stars exactly as typed, without formatting.",
            ),
            text(
              "#preview strong",
              "old lighthouse",
              "The preview should show the sample's starred words in bold.",
            ),
          ],
          hints: [
            "One `replace` with a capture group around the words between the stars does it. Stars are special in patterns, so escape each one with a backslash. Then write a small `formatText(text)` in `render.js` that escapes and then calls `inline`.",
            "In replacement text, `$1` stands for what the first group matched. `.+?` is lazy: it stops at the first closing stars instead of the last. See the Replacing with groups step and the [capture group](/reference/capture-group) entry.",
            '// inline.js\nexport function inline(text) {\n  return text.replace(/\\*\\*(.+_)\\*\\*/_, "<strong>__</strong>");\n}\n\n// render.js\nimport { ______ } from "./inline.js";\n\nfunction formatText(text) {\n  return inline(__________(text));\n}',
          ],
        },
        {
          id: "italic",
          text: "Make `inline` also turn `_words_` into `<em>words</em>`, but only when the underscores sit at the edges of words, so a name such as `snake_case_name` stays as it is.",
          checks: [
            call(
              "inline",
              ["_soft_"],
              "<em>soft</em>",
              "`inline` should turn text between underscores into an `<em>` element.",
            ),
            call(
              "inline",
              ["a _quiet_ day"],
              "a <em>quiet</em> day",
              "Italic words in the middle of a line should be formatted too.",
            ),
            call(
              "inline",
              ["snake_case_name"],
              "snake_case_name",
              "Underscores inside a word, as in `snake_case_name`, should stay as they are.",
            ),
            text(
              "#preview em",
              "windy",
              "The preview should show the sample's underscored word in italics.",
            ),
          ],
          hints: [
            "Add a second `replace` to the chain, like the bold one but with single underscores. Then fence the pattern with word boundaries.",
            "`\\b` matches a word boundary: a place between a word character and anything else. Underscores count as word characters, so the boundary sits outside them only at the edges of words. See the Replacing with groups step.",
            '// put a word boundary where each [edge] is\nreturn text\n  .replace(/\\*\\*(.+?)\\*\\*/g, "<strong>$1</strong>")\n  .replace(/[edge]_(.+?)_[edge]/g, "<em>$_</em>");',
          ],
        },
      ],
      filesAfter: files("after/bold-and-italic"),
    },
    {
      id: "links-and-protected-code",
      title: "Links and protected code",
      summary: "Match links with two groups, and keep code spans away from other rules.",
      kind: "concept",
      body: mdx("steps/14-links-and-protected-code.mdx"),
      example: {
        files: files("examples/links-and-protected-code"),
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "links-and-code-spans",
      title: "Links and code spans",
      summary: "Add safe links and inline code to inline.js.",
      kind: "practice",
      body: mdx("steps/15-links-and-code-spans.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "links",
          text: 'Make `inline` turn `[text](url)` into `<a href="url">text</a>`, but only when the address starts with `http://` or `https://`. Anything else stays as plain text.',
          checks: [
            call(
              "inline",
              ["[tide times](https://example.com/tides)"],
              '<a href="https://example.com/tides">tide times</a>',
              "`inline` should turn a Markdown link into an `<a>` element with the address in `href`.",
            ),
            call(
              "inline",
              ["see [a](http://a.test) and [b](http://b.test)"],
              'see <a href="http://a.test">a</a> and <a href="http://b.test">b</a>',
              "Two links in one line should become two separate `<a>` elements.",
            ),
            call(
              "inline",
              ["[x](javascript:alert(1))"],
              "[x](javascript:alert(1))",
              "A link whose address does not start with `http://` or `https://` should stay as plain text.",
            ),
            {
              type: "dom",
              selector: "#preview a",
              attribute: { name: "href", value: "https://example.com/tides" },
              message: "The sample's link should point at its address.",
            },
            text("#preview a", "tide times", "The sample's link should show its text."),
          ],
          hints: [
            "Use two capture groups: one for the text between the square brackets and one for the address between the round brackets. Both kinds of bracket need a backslash in the pattern.",
            "`[^\\]]+` matches characters that are not a closing square bracket, and `$2` is the second group. Starting the address group with `https?:\\/\\/` lets only web addresses through. See the Links and protected code step.",
            ".replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)/g, '<a href=\"__\">__</a>');",
          ],
        },
        {
          id: "code-spans",
          text: "Make `inline` turn text between single backtick characters into a `<code>` element, and leave everything inside it unformatted: no bold, italics or links inside code.",
          checks: [
            call(
              "inline",
              ["Use `npm test`"],
              "Use <code>npm test</code>",
              "`inline` should turn text between backticks into a `<code>` element.",
            ),
            call(
              "inline",
              ["`**raw**` and **bold**"],
              "<code>**raw**</code> and <strong>bold</strong>",
              "Stars inside a code span should stay as typed, while the rest of the line is still formatted.",
            ),
            text(
              "#preview li code",
              "coast path",
              "The sample's last packing-list item should show its backticked words as code.",
            ),
          ],
          hints: [
            "Split the text on code spans first, with the code-span pattern in a capture group so the spans stay in the array. Format only the other parts, then join everything back together.",
            "When the pattern passed to `split` has a capture group, the matched separators stay in the result, at the odd indexes. `slice(1, -1)` drops the first and last character. See the Links and protected code step.",
            'const CODE_SPAN = /(`[^`]+`)/;\n\nexport function inline(text) {\n  return text\n    .split(CODE_SPAN)\n    .map((part, index) =>\n      index % 2 === _ ? `<code>${part.slice(_, __)}</code>` : formatPlain(part),\n    )\n    .____("");\n}',
          ],
        },
      ],
      filesAfter: files("after/links-and-code-spans"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Modules, escaping, block parsing and inline replacements.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking the renderer further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add numbered lists: lines that start with a number and a full stop, such as `1. `, become an `<ol>` in a new block type.",
    "Add block quotes: lines that start with `> ` become a `<blockquote>`, with inline formatting inside.",
    "Show a word count and a reading time under the preview, counting words with a regular expression such as `/\\S+/g`.",
  ],
});
