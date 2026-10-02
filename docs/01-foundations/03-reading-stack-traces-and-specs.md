# Reading stack traces and specs

> **Reading time:** 13 minutes
> **Prerequisites:** [The debugging method](02-the-debugging-method.md)
> **Summary:** Stack traces and specifications are both precise documents that most people skim, and learning to read them closely turns guesswork into evidence.

Two kinds of text reward slow reading more than almost anything else in engineering. The first is a stack trace: the engine telling you exactly where it was when things went wrong. The second is a specification: the people who designed a platform, a protocol or a product telling you exactly what they promise. Both are dense, both look intimidating, and both are routinely skimmed. This chapter teaches you to read each one properly, using Hoist's runner and its error explanations as the worked example.

## Anatomy of a V8 stack trace

When an error is thrown in Chrome, Edge or Node.js (all built on the V8 engine), its `stack` property is a string that looks something like this:

```
TypeError: Cannot read properties of undefined (reading 'length')
    at longestTitle (blob:null/5b2e9c41-...:2:21)
    at Array.reduce (<anonymous>)
    at summarize (blob:null/a07d13f8-...:9:16)
    at blob:null/a07d13f8-...:14:1
```

This trace is made up for teaching, but its shape is realistic. Read it in parts.

**The first line** is the error name and the message, joined by a colon. The **name** (`TypeError`) tells you the category. A `TypeError` means a value was the wrong kind for the operation: you tried to call something that is not a function, or read a property from `undefined`. A `ReferenceError` means a name could not be resolved. A `SyntaxError` means the code could not be parsed at all, so nothing in that script ran. A `RangeError` means a value was outside an allowed range, and is what you get from runaway recursion.

**The message** is written by the engine, for engineers. It is often precise in ways people miss. Here, "reading 'length'" tells you the property name. The thing *before* `.length` was `undefined`.

**The frames** follow, one per line, starting with `at`. They are ordered from the innermost call (where the error was thrown) to the outermost. The top frame is where it happened; the frames below are how you got there. Each frame usually has:

- a **function name** (`longestTitle`), or none for anonymous code
- a **location** in parentheses: a URL or file, a line and a column, all 1-based

**Native frames** like `Array.reduce (<anonymous>)` mean built-in code. You cannot step into it, but it tells you the call went through `reduce`, so `longestTitle` was a reducer callback.

**Anonymous and top-level frames** show only a location, like the last line. That is module or script top-level code, or a function with no name. Naming your functions, including arrow functions assigned to constants, makes traces easier to read.

### Async, eval and blob frames

Three kinds of frame often confuse people.

**Async frames.** When an error happens after an `await`, V8 can show the chain of awaiting functions, marked with `async`:

```
    at parseTides (blob:null/...:8:11)
    at async loadTides (blob:null/...:3:17)
```

This only works through `await`. A callback scheduled with `setTimeout` starts a fresh stack, so the trace shows the callback but not the code that scheduled it. If you need that history, you have to record it yourself, which is what Hoist's event loop view is designed to do by patching `setTimeout`, `queueMicrotask` and promise callbacks (SPEC section 5.11).

**Eval frames.** Code run through `eval` or `new Function` produces frames like `at eval (eval at run (runner.js:40:5), <anonymous>:3:7)`. Read these from the inside out: the code at line 3, column 7 of the evaluated string, which was evaluated from `run` at `runner.js` line 40. Line numbers inside the evaluated string may also be shifted by any wrapper the engine or your own code adds.

**Blob URL frames.** Hoist links learner modules by rewriting import specifiers to **blob URLs**, which are URLs that point at in-memory data created with `URL.createObjectURL`. So every frame from learner code points at a blob URL, not a file name like `playlist.js`. Inside an iframe whose origin is opaque (sandboxed without `allow-same-origin`), these URLs start with `blob:null/`. To show a learner "line 2 of `songs.js`", the runner must keep a table from each blob URL back to the file it was made from.

## Walking the example

Suppose the learner's project has two files. `songs.js` exports `longestTitle`, and `playlist.js` imports it and calls `summarize`. Walk the trace from the top:

1. **Name and message.** A `TypeError` reading `length` of `undefined`. Something we expected to be a string or array was missing.
2. **Top frame.** `longestTitle`, at line 2, column 21 of the blob for `songs.js`. Suppose line 2 is `return song.title.length > best.length ? song.title : best;`. There are two `.length` reads. The column tells you which one: column 21 lands on `song.title.length`, so `song.title` was `undefined`.
3. **Native frame.** `Array.reduce`. So `longestTitle` was running as a reducer, once per song.
4. **Caller.** `summarize`, line 9 of `playlist.js`: the line that calls `songs.reduce(longestTitle, "")`.
5. **Top level.** Line 14 of `playlist.js` calls `summarize`.

Now form a hypothesis, as in [The debugging method](02-the-debugging-method.md): one song object has no `title`, perhaps a typo like `tilte` in the data. The trace did not tell you that directly, but it narrowed the search from "somewhere in the project" to "one property read on one line, inside a loop over songs".

## Why Hoist must map lines back to the source

The trace above gives positions in the code the engine ran. In Hoist, that is not the code the learner wrote. Between the editor and the engine, the design in `SPEC.md` puts:

- the **loop guard**, an AST transform that inserts timing checks into every loop
- the **module linker**, which rewrites `import` specifiers into blob URLs
- for the visualizer, the **tracer**, which inserts a snapshot call around every statement

Each transform can move code to different lines and columns. If the runner reports engine positions directly, the editor highlights the wrong line. A **source map** is the standard fix: a data structure produced alongside transformed code that maps each position in the output back to a position in the original. The runner can carry one source map per file and translate every frame before the error reaches the UI. The second worked example in the debugging chapter shows what happens when this is missed.

The spec's requirement is short ("map error line numbers back to the learner's source") but the work behind it touches the parser options (acorn must be asked to record locations), the code generator (astring must be given a source map generator), the linker (blob URL to file name) and the error protocol between sandbox and host.

## The 25 error explanations: what the engine says vs what the learner needs

The spec requires plain-language explanations for at least 25 common errors. Building that table is an excellent exercise in reading error messages closely, because it forces you to separate what the engine says from what a beginner needs.

| Engine says (V8 wording) | What the learner needs |
|---|---|
| `ReferenceError: total is not defined` | You used the name `total`, but nothing called `total` was created. Check spelling and capitals, and that it was declared before this line. |
| `TypeError: draw is not a function` | You tried to call `draw(...)`, but `draw` holds a value that is not a function. Did you misspell the function or overwrite the name? |
| `TypeError: Assignment to constant variable.` | You gave a new value to a name declared with `const`. Use `let` if it needs to change. |
| `ReferenceError: Cannot access 'x' before initialization` | You used `x` above the line that declares it. Move the declaration up. |
| `SyntaxError: Unexpected end of input` | The code stopped while something was still open. Look for a missing `}`, `)` or quote. |
| `RangeError: Maximum call stack size exceeded` | A function kept calling itself without stopping. Check the base case. |

Three things become clear when you build this table.

First, **messages differ across engines**. Firefox and Safari word many of these differently. If the explanation engine matches on exact V8 strings, it will fail silently in other browsers. Match on the error name plus a small set of patterns per engine, and test each one.

Second, **the engine's message describes the symptom at the point of failure, not the cause**. "Unexpected end of input" points at the last line, but the missing bracket is usually much earlier. A good explanation says where to look, not just what happened.

Third, **some errors are not engine errors at all**. Loop timeouts come from Hoist's own guard, and unhandled promise rejections arrive through a separate event, not a thrown error. The explanation layer needs a single input shape that covers all of these. [Exercise 2: Build the error explanation engine](../07-practice/02-error-explanation-engine.md) asks you to design it.

## Reading specs: which document, for which question

Different specs answer different questions, at different levels of precision.

| Document | Best for | How to read it |
|---|---|---|
| MDN Web Docs | Practical use: syntax, examples, browser support tables | Start here. Check the compatibility table and the "see also" links to the spec. |
| ECMAScript spec | Exact language behavior: coercion, ordering, edge cases | Read the algorithm steps for one operation. Look up each abstract operation it calls. |
| HTML Living Standard | Browser platform behavior: iframes, workers, event loop, `postMessage` | Find the element or concept, read the processing model, and read the notes and warnings. |
| WCAG | Accessibility requirements | Read the normative success criterion, then the "Understanding" document for intent and examples. |
| RFCs | Network protocols and formats (HTTP, cookies, URLs) | Read the requirement keywords and the security considerations section. |

The ECMAScript spec is written as algorithms. For example, the steps for `Array.prototype.reduce` say that if the array is empty and no initial value is given, a `TypeError` is thrown. That one step explains a whole class of learner bugs. You do not need to read the spec cover to cover; you need to look up one operation and follow its steps carefully, the same way you would trace code.

## Reading the HTML spec on iframe sandbox and srcdoc

Hoist's runner rests on two HTML features, so its engineers should read their definitions directly rather than rely on summaries.

The **`sandbox` attribute**, when present with no tokens, applies every restriction. Each token you add lifts one restriction. `allow-scripts` lets scripts run. `allow-same-origin` lets the content keep its real origin. Without `allow-same-origin`, the document gets an **opaque origin**: a unique origin that is not equal to any other, including the parent's. That is why the parent sees `event.origin === "null"` on messages from the frame, and why the frame cannot read the parent's cookies or storage.

The spec also warns, in a note, that combining `allow-scripts` and `allow-same-origin` for content served from the same origin as the parent lets the embedded content simply remove its own `sandbox` attribute. That warning is the reason Hoist's spec says "never `allow-same-origin`". Reading the note yourself means you understand the rule well enough to defend it in review, and to spot when someone proposes a change that quietly breaks it. [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) builds on this.

The **`srcdoc` attribute** gives the frame its document as an inline string, so there is no separate URL to fetch. Its document URL is `about:srcdoc`. Combined with the sandbox, this gives Hoist a frame with no network-loaded document and no shared origin.

## Reading a library's docs and changelog

For a dependency, read three things before you rely on a behavior:

1. **The API reference for the exact option you use.** For example, acorn only records line and column positions on nodes when you ask for them, and you must choose which ECMAScript version it parses. Those options decide whether source mapping and modern syntax work at all.
2. **The changelog between your version and the latest.** Look for "breaking", "removed", "deprecated" and changes to defaults. A changed default is the most common silent break.
3. **Open issues for your use case.** Searching the issue tracker for "source map" or "sandbox" often finds the edge case you are about to hit.

[Dependency management and upgrades](../05-delivery/03-dependency-management.md) covers how to turn this into a habit across a project.

## Reading an RFC-style document like SPEC.md

Many specs use the requirement keywords defined in RFC 2119: **MUST** and **MUST NOT** are absolute requirements, **SHOULD** and **SHOULD NOT** are strong recommendations that you may depart from only with good reason, and **MAY** is truly optional. A later document, RFC 8174, clarifies that the words carry this meaning only when written in capitals.

`SPEC.md` does not use capitalized keywords, so you must read for strength yourself. Look at the verbs and the section:

- "never with `allow-same-origin`" and "must fail the build" are hard requirements.
- "Prefer behaviour checks over matching source text" and "use sparingly" are strong guidance, like SHOULD.
- Section 10's **acceptance criteria** are the real definition of done. Each one is a test you must be able to point to.
- Each milestone's **"done when"** line is a narrower acceptance test for that stage.

When a requirement is ambiguous, write down your interpretation and the reason, as the spec asks, in `DECISIONS.md`. Then turn it into a test. An interpretation that lives only in your head will be read differently by the next engineer. See [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) for how to record these choices.

## Key takeaways

- Read a stack trace in order: error name, exact message, top frame, then each caller; the column often tells you which expression failed.
- Async frames only appear through `await`, eval and blob URL frames need translating, and every transform between editor and engine needs a source map.
- Engine messages describe symptoms at the failure point, differ across browsers, and need a separate explanation layer that points the learner toward the cause.
- Pick the right document for the question: MDN for use, ECMAScript for language rules, HTML for platform behavior, WCAG for accessibility, RFCs for protocols.
- Read requirement strength deliberately, treat acceptance criteria as tests, and record your interpretation of anything ambiguous.

## Try it

Write a short JavaScript program of two modules where a reducer callback reads a property of `undefined`. Run it in a browser and copy the full stack trace. Annotate every line of the trace: error name, message, each frame's function, file, line and column, and whether it is native code. Then rewrite the program so the first module is loaded from a blob URL (use `URL.createObjectURL` and a dynamic `import()`), run it again, and note how the frames change. Finally, write the plain-language explanation a beginner should see for this error, in under 40 words, without giving the fix away. Compare your work with the approach in [Exercise 2: Build the error explanation engine](../07-practice/02-error-explanation-engine.md).

## Senior signals

- In a bug thread they quote the exact error message and the top relevant frame, and say which expression the column points at, instead of paraphrasing the error.
- When a design rests on platform behavior, they link the relevant section of the HTML or ECMAScript spec in the design doc or pull request and summarize what it guarantees.
- When they find an ambiguous requirement, they write down their interpretation, get it confirmed, and add a test that encodes it.

---

Next: [Mental models of the JavaScript runtime](04-the-javascript-runtime.md)
