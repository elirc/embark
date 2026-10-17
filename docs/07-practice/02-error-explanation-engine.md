# Exercise 2: Build the error explanation engine

> **Level:** 1 Foundation
> **Time:** 4 to 6 hours
> **Draws on:** [Error handling as design](../02-design/05-error-handling-as-design.md), [Reading stack traces and specs](../01-foundations/03-reading-stack-traces-and-specs.md)
> **Summary:** Map raw engine errors to plain-language explanations, with a fallback and fixtures.

## Goal

Write a small, well-tested module that takes a JavaScript error and returns a plain-language explanation, a likely cause and a suggestion. It must recognize at least 12 of the error kinds in section 5.8 of `SPEC.md`, cope with different browsers' wording, and fall back gracefully on anything it does not recognize.

## Background

Hoist's learners are new to programming, and an error message is often the most confusing text on their screen. The spec says runtime and syntax errors show the original message plus a plain-language explanation, the likely cause and the offending line. It lists errors to cover, including undefined variable, calling a non-function, reading a property of undefined or null, reassigning a const, use before declaration, redeclaration, unexpected token, missing bracket or quote, unexpected end of input, not iterable, stack overflow, unhandled promise rejection and loop timeout.

The engineering problem: error *messages* are not standardized. The ECMAScript specification defines the error *types* (`ReferenceError`, `TypeError`, `SyntaxError`, `RangeError`) and when they are thrown, but each engine writes its own text, and wording can change between versions. A matcher that knows one browser's phrasing silently fails for everyone else. You need a structure where adding a new phrasing is a one-line change with a test.

## Constraints

- TypeScript and Vitest in a scratch project. No DOM needed.
- Match on the error `name` first, then the message.
- **Collect real messages yourself.** Do not write message text from memory or copy lists from websites. Trigger each error in the developer console of at least two browser engines (for example a Chromium-based browser and Firefox, or Safari), and copy the exact message into a fixture with the browser and version.
- Explanations are in your own words, second person, readable by someone in their first week of programming.
- The engine never throws, whatever it is given, and always keeps the original message.

## Steps

1. **Collect fixtures** as data, one per engine per error, even where wording is identical (that records that you checked).

   *Illustrative sketch, not code from the repository.*

   ```ts
   export interface ErrorFixture {
     kind: string;    // your id, e.g. "undefined-variable"
     engine: string;  // browser and version you observed
     name: string;    // error.name as observed
     message: string; // error.message, copied exactly
     snippet: string; // the code that produced it
   }
   ```

2. **Design the rule shape**: one rule per kind, holding one pattern per observed phrasing.

   *Illustrative sketch, not code from the repository.*

   ```ts
   export interface Explanation {
     kind: string;
     original: string;
     summary: string;    // what happened, in plain words
     cause: string;      // the most likely reason
     suggestion: string; // what to try next, without giving the answer
     subject?: string;   // e.g. the variable name pulled from the message
   }

   export interface Rule {
     kind: string;
     names: readonly string[];    // e.g. ["ReferenceError"]
     patterns: readonly RegExp[]; // one per observed phrasing
     explain: (subject: string | undefined) => Omit<Explanation, "kind" | "original">;
   }
   ```

   Use a named capture group such as `(?<subject>...)` so the explanation can say "`score` has not been declared" instead of "a variable".

3. **Write tests first.** One `it.each` over the fixture array asserts the detected `kind`, so each new fixture adds a test.

4. **Implement `explain(input: unknown): Explanation`.** Normalize the input (`Error` objects, plain objects, strings, `null`), find the first rule whose name and pattern match, and build the result.

5. **Write the fallback.** Unknown errors get a generic explanation keyed on the name: "A `TypeError` means a value was used in a way its type does not allow" beats nothing. If the name is unknown too, say so honestly.

6. **Handle Hoist's own errors.** Loop timeout and unhandled rejection come from Hoist's runner, not the engine. Give them stable names (such as `LoopTimeoutError`) so matching never depends on message text.

7. **Read every explanation aloud.** Cut any sentence a beginner would need to look up.

## Acceptance criteria

- [ ] At least 12 error kinds from section 5.8 are recognized, each by a dedicated rule.
- [ ] Fixtures hold real messages from at least two browser engines, labelled with engine and version.
- [ ] Every fixture has a test, generated from the fixture data, asserting the detected `kind`.
- [ ] Where engines word an error differently, one rule matches every wording.
- [ ] `explain` returns a result for `null`, `undefined`, a string, a number and an object with no `message`, each tested.
- [ ] Unknown errors get a fallback that keeps the original message.
- [ ] Where the message names a variable or property, the explanation includes that name.

## Stretch goals

- Add a third engine and record which kinds were worded the same across all three.
- Map stack-trace line numbers back to the learner's source, given the number of lines Hoist adds before learner code.
- Add a fast-check property: for arbitrary input, `explain` never throws and always returns `original`.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Fixture quality | Messages written from memory | Real messages from two engines | Fixtures record engine, version and snippet, and are easy to extend |
| Matching design | One `if` chain over message text | Rules keyed on name, then pattern | New phrasing is one line plus one fixture; rule-order dependence is tested |
| Robustness | Throws on odd input | Handles the listed odd inputs | Useful, name-keyed fallback with documented behavior |
| Explanation writing | Jargon or blame | Plain and accurate | Plain, names the subject, suggests a next step without giving the answer |
| Tests | A few hand-written cases | Parameterized over fixtures | Also covers odd input and catches an over-greedy pattern |
| Separation of concerns | Text, matching and formatting mixed | Matching separate from text | Pure function; matching, text and Hoist-generated errors cleanly separated |

## Reflection questions

1. Which error kinds were worded identically across engines, and which differed? Where should matching effort go?
2. After launch, how would you learn that a browser update changed a message your rule no longer matches? (See [Observability for frontend engineers](../04-systems/06-observability.md).)
3. Where did you draw the line between explaining the error and giving away the fix?
4. What did you learn about the difference between the error type, which the specification defines, and the message, which it does not?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
