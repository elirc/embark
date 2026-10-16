# TypeScript at scale

> **Reading time:** 13 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](04-the-javascript-runtime.md)
> **Summary:** On a large codebase, TypeScript pays off when you model data precisely at the edges, let inference handle the middle, and contain the few places where types can lie.

On a small project, TypeScript mostly catches typos. On a large one, with many people and many years, it becomes something more valuable: a description of what the data looks like that the compiler keeps honest. That only works if the types are *true*. A codebase full of `any`, casts and loose shapes gives you the cost of TypeScript without the benefit.

This chapter covers the habits that keep types true at scale. The examples come from the design in `SPEC.md`, which calls for TypeScript in strict mode and content types defined as Zod schemas in `lib/content/schemas.ts`, with the TypeScript types inferred from them.

## Strict mode and what each flag buys

`"strict": true` in `tsconfig.json` turns on a family of checks. Two of them matter most:

- **`strictNullChecks`** makes `null` and `undefined` their own types. Without it, every type silently includes them, and "cannot read properties of undefined" is invisible to the compiler. With it, the compiler forces you to handle the missing case.
- **`noImplicitAny`** stops the compiler from quietly giving a value the type `any` when it cannot infer one, such as an unannotated function parameter. Each implicit `any` is a hole where checking stops.

Two more flags are not part of `strict` and are worth a deliberate decision:

```
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": false
  }
}
```

**`noUncheckedIndexedAccess`** adds `undefined` to the type of any index access on a record or array. In Hoist, files are `Record<string, string>` (path to source). Without the flag, `files["main.js"]` is typed `string` even when no such file exists. With it, the type is `string | undefined`, and you must handle the missing file:

*Illustrative sketch, not code from the repository.*

```ts
type Files = Record<string, string>;

export function entrySource(files: Files, entry: string): string {
  const source = files[entry]; // string | undefined under noUncheckedIndexedAccess
  if (source === undefined) {
    throw new Error(`Entry file not found: ${entry}`);
  }
  return source;
}
```

The cost is noise in loops over arrays, where you know the index is valid. Prefer `for...of` and array methods, which do not index, and the noise mostly disappears. Tuples indexed by a literal union stay precise: with `hints: [string, string, string]` and `level: 0 | 1 | 2`, `hints[level]` is `string`.

**`exactOptionalPropertyTypes`** distinguishes "property absent" from "property present with value `undefined`". It is more accurate, but it can cause friction with libraries, including schema libraries, whose types treat the two as the same. It is a reasonable choice to leave it off and record that decision. [Linting, formatting and types as a team contract](../03-quality/06-linting-formatting-and-types.md) covers how to make such choices stick.

## Discriminated unions

A **discriminated union** is a union of object types that share one literal field, the **discriminant**, whose value tells you which member you have. The spec models a lesson section this way:

```
type Section =
  | { kind: "explain"; body: MDX; example?: { files: Files; mode: RunMode; visualize?: boolean } }
  | { kind: "exercise"; exercise: Exercise };
```

Checking `section.kind === "explain"` **narrows** the type, so the compiler knows `example` exists in that branch and `exercise` does not. This is far better than one wide type with every field optional, where nothing stops you from creating an "explain" section with an `exercise` field.

The spec's nine check types are a natural fit too. Combine a union with an exhaustive `switch` and a `never` check, and the compiler tells you every place to update when someone adds a check type:

*Illustrative sketch, not code from the repository.*

```ts
type Check =
  | { type: "output"; match: "equals" | "contains"; expected: string; message: string }
  | { type: "value"; name: string; expected: unknown; message: string }
  | { type: "structure"; construct: "for" | "while" | "recursion"; present: boolean; message: string };

export function describeCheck(check: Check): string {
  switch (check.type) {
    case "output":
      return `console output ${check.match} "${check.expected}"`;
    case "value":
      return `variable ${check.name} has the expected value`;
    case "structure":
      return `${check.present ? "uses" : "avoids"} a ${check.construct}`;
    default: {
      const unhandled: never = check;
      throw new Error(`Unhandled check: ${JSON.stringify(unhandled)}`);
    }
  }
}
```

If someone adds `{ type: "dom"; ... }` to `Check`, the line `const unhandled: never = check` stops compiling, because `check` can now be a `dom` check in that branch. The runtime `throw` covers data that bypassed the types, such as content loaded from disk without validation.

## Inference over annotation

Annotate **boundaries**; let inference handle the **inside**.

Boundaries are where code meets other code: exported function signatures, public module APIs, React component props, message shapes, database rows. Annotations there are a contract. They stop a change inside a function from silently changing what callers receive, and they produce clear errors at the call site.

Inside a function, annotations mostly repeat what the compiler already knows. `const total = 0` is a number; writing `const total: number = 0` adds noise and can widen types you wanted narrow. A good rule: every exported function has explicit parameter and return types, and local variables almost never do.

## `unknown` over `any` at trust boundaries

`any` turns off checking: you can do anything with it, and it spreads to everything it touches. `unknown` is its safe twin: you can hold any value, but you must narrow it before you use it.

Use `unknown` wherever data enters from outside your control: `JSON.parse`, `fetch` responses, `postMessage` payloads, `localStorage`, IndexedDB, URL fragments, and content files. In Hoist that includes playground share links, which decode files from the URL fragment, and every message from the sandbox, which runs untrusted learner code.

## Parse, don't validate

**Validating** checks data and returns a boolean, leaving you with the same loosely typed value. **Parsing** checks data and returns a new, precisely typed value, or fails. Once data is parsed, the rest of the code can trust its type without checking again.

Zod is a parsing library. The spec asks for content types to be Zod schemas with TypeScript types inferred from them, which makes the schema the **single source of truth**: one definition gives you both the runtime check and the compile-time type, so they cannot drift apart.

*Illustrative sketch, not code from the repository.*

```ts
import { z } from "zod";
import { ExerciseSchema } from "./exercise-schema";

export const RunModeSchema = z.enum(["console", "dom", "canvas"]);
export const FilesSchema = z.record(z.string(), z.string());

export const SectionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("explain"),
    body: z.string(), // MDX source
    example: z
      .object({ files: FilesSchema, mode: RunModeSchema, visualize: z.boolean().optional() })
      .optional(),
  }),
  z.object({ kind: z.literal("exercise"), exercise: ExerciseSchema }),
]);

export type RunMode = z.infer<typeof RunModeSchema>;
export type Section = z.infer<typeof SectionSchema>;
```

The content validator (`npm run validate:content`) parses every content file with these schemas, so a malformed lesson fails the build with a path to the bad field, rather than crashing a learner's page. The chapter [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md) goes further into designing the shapes themselves.

## Branded types for ids

Hoist has many kinds of slug: lessons, projects, tracks, glossary terms, challenges. All are strings, so the compiler will happily let you pass a lesson slug where a project slug is expected. A **branded type** adds a compile-time-only tag that makes them incompatible:

*Illustrative sketch, not code from the repository.*

```ts
declare const brand: unique symbol;
type Brand<T, Name extends string> = T & { readonly [brand]: Name };

export type LessonSlug = Brand<string, "LessonSlug">;
export type ProjectSlug = Brand<string, "ProjectSlug">;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function lessonSlug(raw: string): LessonSlug {
  if (!SLUG.test(raw)) throw new Error(`Invalid lesson slug: ${raw}`);
  return raw as LessonSlug; // the only cast, inside the only constructor
}

declare function openProject(slug: ProjectSlug): void;
// openProject(lessonSlug("closures")); // compile error: not a ProjectSlug
```

The brand costs nothing at runtime; the value is still a plain string. Zod offers the same idea with `.brand<"LessonSlug">()` on a schema, so a parsed slug comes out already branded. Pick one style per codebase. Branding is most valuable where two id types meet often, such as progress records that refer to lessons, projects and challenges side by side.

## `satisfies`

The `satisfies` operator checks that a value matches a type *without* changing the value's inferred type. That gives you both safety and precision:

*Illustrative sketch, not code from the repository.*

```ts
type Difficulty = "easy" | "medium" | "hard";

export const CHALLENGE_XP = {
  easy: 20,
  medium: 40,
  hard: 80,
} as const satisfies Record<Difficulty, number>;

// A missing or misspelled key is a compile error.
// CHALLENGE_XP.hard still has the literal type 80, not just number.
```

Annotating with `: Record<Difficulty, number>` would also catch missing keys, but it would widen every value to `number` and forget the exact keys. Use `satisfies` for configuration tables, lookup maps and constants like the XP values in SPEC section 5.15.

## Typing `postMessage` payloads

`postMessage` is a trust boundary with no types at all: `event.data` is effectively `any`. In Hoist it is also a security boundary, because the other side runs learner code. Type it as `unknown`, check the source, and parse with a schema:

*Illustrative sketch, not code from the repository.*

```ts
import { z } from "zod";

const SandboxMessage = z.discriminatedUnion("type", [
  z.object({ v: z.literal(1), type: z.literal("console"), runId: z.string(),
    level: z.enum(["log", "warn", "error", "table"]), args: z.array(z.unknown()) }),
  z.object({ v: z.literal(1), type: z.literal("error"), runId: z.string(),
    name: z.string(), message: z.string(), line: z.number().int().positive().optional() }),
  z.object({ v: z.literal(1), type: z.literal("done"), runId: z.string() }),
]);
type SandboxMessage = z.infer<typeof SandboxMessage>;

export function listen(
  frame: HTMLIFrameElement,
  onMessage: (m: SandboxMessage) => void,
): () => void {
  const handler = (event: MessageEvent<unknown>): void => {
    if (event.source !== frame.contentWindow) return; // origin is "null" for an opaque frame
    const parsed = SandboxMessage.safeParse(event.data);
    if (parsed.success) onMessage(parsed.data);
  };
  window.addEventListener("message", handler);
  return () => window.removeEventListener("message", handler);
}
```

The `v` field is the protocol version, so host and sandbox can evolve without breaking each other. The `runId` lets the host drop late messages from a run it has already replaced, which matters with a 400 ms debounced live preview. [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) explains the versioning, and [Exercise 3: A versioned message protocol](../07-practice/03-message-protocol-validator.md) has you build it.

## Generics, sparingly

Generics are for functions whose output type depends on their input type. A good generic connects them:

*Illustrative sketch, not code from the repository.*

```ts
export function groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}
```

A bad generic appears only in the return type, like `function load<T>(key: string): T`. Nothing connects `T` to the data, so it is a cast wearing a disguise. If a function reads untyped data, have it return `unknown` or take a schema and return the schema's type.

Signs you have overdone generics: type parameters nobody passes explicitly or that never vary, conditional types that only the author can read, and error messages longer than the function. Prefer a few concrete types over one clever abstraction.

## Module boundaries and type-only imports

Types can enforce architecture. If `lib/checker` only needs the *shape* of a run result, it should import only the type:

*Illustrative sketch, not code from the repository.*

```ts
import type { RunResult } from "@/lib/runner/protocol";
```

`import type` is erased at compile time, so it creates no runtime dependency and pulls in no code. With the `verbatimModuleSyntax` compiler option, TypeScript requires you to mark type-only imports explicitly, which makes these boundaries visible in review. Pair it with a lint rule that forbids `lib/` from importing `components/`, and the dependency direction described in [Reading an unfamiliar codebase](01-reading-an-unfamiliar-codebase.md) becomes something the build enforces, not something people remember.

## When types lie, and how to contain it

Types are claims, and some claims are never checked:

- **`as` casts** tell the compiler to believe you. `data as Lesson` checks nothing at runtime.
- **`JSON.parse`** returns `any`, so its result flows unchecked into whatever it is assigned to.
- **Non-null assertions** (`value!`) remove `undefined` from a type by decree.
- **Wrong type guards**: a function declared `(x: unknown): x is Lesson` that checks only one field.
- **`@ts-ignore`** and **`@ts-expect-error`** silence errors wholesale.

You cannot remove all of these, but you can contain them:

1. **Push them to the edges.** Every value from outside goes through a parser once, at the boundary. After that, the types are true.
2. **Wrap the unavoidable cast** in one small, tested function, like the brand constructor above.
3. **Make lies loud in review.** Lint rules such as `@typescript-eslint/no-explicit-any`, `no-unsafe-assignment` and `consistent-type-assertions` turn each new lie into a visible decision.
4. **Prefer `@ts-expect-error` with a reason** over `@ts-ignore`, because it fails when the underlying error goes away.

Error handling is part of this. Zod's `safeParse` returns a result object instead of throwing, which makes "this might be invalid" part of the type. [Error handling as design](../02-design/05-error-handling-as-design.md) builds on that idea.

## Key takeaways

- Strict mode is the baseline; consider `noUncheckedIndexedAccess`, and decide about `exactOptionalPropertyTypes` deliberately and in writing.
- Model variants as discriminated unions and end every switch over them with a `never` check, so adding a variant shows you every place to update.
- Annotate boundaries such as exports, props and messages, and let inference handle locals.
- Treat outside data as `unknown` and parse it once at the boundary with a schema whose inferred type is the single source of truth.
- Use brands, `satisfies` and type-only imports to encode intent, and confine casts and `any` to a few small, tested, reviewed places.

## Try it

Write the Zod schema and inferred type for Hoist's full `Check` union from SPEC section 7, covering all nine check types, each with a `message`. Then write a `describeCheck` function with an exhaustive `switch` and a `never` check. Add a tenth, made-up check type to the schema and confirm the compiler points at your switch. Finally, write a `parseContentFile(raw: unknown)` function that returns either the parsed value or a list of error paths, with no `as` and no `any` anywhere. For a larger exercise on the same skills, try [Exercise 3: A versioned message protocol](../07-practice/03-message-protocol-validator.md).

## Senior signals

- In pull requests, they move validation to the boundary and delete the scattered checks and casts downstream, leaving one parser and trustworthy types.
- They add exhaustiveness checks and branded ids where mix-ups are likely, and point to the compiler error that proves the protection works.
- They question every `as`, `any` and `!` in review and ask for either a parser, a narrowing check or a written reason, rather than accepting them silently.

---

Next: [Concurrency models and race conditions](06-concurrency-and-race-conditions.md)
