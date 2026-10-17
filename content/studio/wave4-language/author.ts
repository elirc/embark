import { asSentence, authorTrack, named, type ConceptDraft } from "../authoring";

export type Case = {
  id: string;
  title: string;
  rule: string;
  code: string;
  output: string;
  wrong: string;
  cause: string;
  image: string;
  project: string;
};

export type Topic = {
  id: string;
  title: string;
  lesson: string;
  tags: [string, string];
  myth: [string, string, string];
  limit: string;
  cases: Case[];
};

const topicMappings: Record<string, [string, string]> = {
  "descriptor-mechanics": [
    "The drawer's latches or the caretaker's permission to replace a plaque model writable, enumerable, and configurable flags: changing contents, listing a field, and redefining it are separate permissions.",
    "Stored contents model a data property's value; an operating lever models an accessor's get/set functions. Copying the mechanism preserves the descriptor, while copying its current reading creates a plain value.",
  ],
  "prototype-resolution": [
    "The shared hallway sign, template, or instruction card models the prototype: several instances can consult one object without owning its properties.",
    "The visitor's own folder or locally pinned procedure models the receiver's own fields. An inherited method uses that receiver; a local property can shadow the shared instruction without changing other instances.",
  ],
  "iterator-lifecycle": [
    "The reader's bookmark models iterator state. Advancing it with next() produces a value and a done flag; a bookmark at the end is different from a yielded value that happens to be undefined.",
    "Returning borrowed equipment or closing a reading session models iterator cleanup. Early loop exit can call return(), while independent readers need independent iterator state.",
  ],
  "generator-control": [
    "A route paused at a checkpoint models a suspended generator. Calling next() resumes that route, and a later next(value) supplies information to the waiting yield expression.",
    "The route's exit and equipment-return station model return/throw and finally. A delegated route models yield*: control visits the delegate before continuing the outer generator.",
  ],
  "regex-parsing": [
    "The bookmark models lastIndex; a sticky reader must match at that position. A checkpoint that inspects a neighboring sign models lookaround, which checks context without consuming it.",
    "Labeled bins model named captures; a divider without a page number models a noncapturing group. Sealing a search tag models escaping punctuation so it is treated as literal text.",
  ],
  "international-text": [
    "A filing clerk's language-specific ordering rules model an Intl.Collator. The spelling stored on a card stays unchanged even when comparison treats two forms as equivalent.",
    "A displayed symbol and its storage tiles model the distinction between graphemes, code points, and UTF-16 code units. Choosing a display unit or locale is part of the operation's contract.",
  ],
  "binary-data": [
    "Storage compartments model an ArrayBuffer's bytes. Different rulers laid over the same compartments model typed-array or DataView views: shared storage can have different interpretations.",
    "The ruler's starting mark and reading direction model byte offset and endianness. Copying the compartments creates independent bytes; making another view leaves mutations visible through both views.",
  ],
  "immutable-structures": [
    "A photocopied form models a new outer object or array. Copying the sheet does not copy every referenced attachment, just as spread leaves nested references shared.",
    "Replacing a changed page and its containing folders models copying the changed path. Keeping untouched pages models structural sharing; writing on a shared attachment would still affect both versions.",
  ],
  "functional-combinators": [
    "The assembly-line stations or recipe steps model callbacks. The item passed between them models the return value, so changing station order changes a noncommutative composition.",
    "A reusable rate stamp models a captured argument; a filed answer models memoization. An inspector who returns the same part models tap, which observes without replacing the pipeline value.",
  ],
  "parser-construction": [
    "A reader's position in a document models the parser cursor; a recognized word or symbol models a token. Consuming a token advances the cursor, while inspecting the next token need not.",
    "A checklist of permitted sequences models a grammar rule. Finishing one checklist item models parsing a prefix; accepting the entire document also requires checking that no unexpected input remains.",
  ],
  "numeric-precision": [
    "The ticks on a finite ruler model representable numbers: a value between ticks needs rounding. Changing the display label does not add precision to the stored value.",
    "Counting whole minor units models scaled-integer arithmetic; choosing a larger whole-number ledger models BigInt. The unit, range, and conversion rule must stay explicit when moving between representations.",
  ],
  "serialization-contracts": [
    "A customs form's approved fields model a JSON replacer allowlist. The form is a transport representation, so it need not preserve every property or runtime type from the original record.",
    "A receiving clerk who interprets and checks the form models parsing, revival, and validation. Recovering a value from text does not by itself establish its expected shape or trustworthiness.",
  ],
};

export function makeTopic(topic: Topic) {
  const drafts: ConceptDraft[] = topic.cases.map((item, n) => {
    const comparisonCode =
      item.id === "prototype-method-detach"
        ? `try {\n${item.wrong}\n} catch (error) {\n  console.log(error.name);\n}`
        : item.wrong;
    const answer = n % 4;
    const bugAnswer = (n + 2) % 4;
    const neighbors = [1, 2, 3].map((offset) => topic.cases[(n + offset) % topic.cases.length]);
    const quiz = neighbors.map((other) => other.rule);
    quiz.splice(answer, 0, item.rule);
    const bugs = neighbors.map((other) => other.cause);
    bugs.splice(bugAnswer, 0, item.cause);
    const steps: [string, string][] = [
      [
        "Set up the case",
        `Identify the values and operation in the example of ${named(item.title)}.`,
      ],
      ["Apply the rule", item.rule],
      [
        "Check the observation",
        `The console reports ${JSON.stringify(item.output)}; trace each result back to the operation.`,
      ],
    ];
    return {
      id: item.id,
      title: item.title,
      level: n < 4 ? "intermediate" : "advanced",
      lesson: topic.lesson,
      summary: item.rule,
      tags: [topic.tags[0], topic.tags[1], item.title],
      explanation: [
        `${item.rule} The example isolates the behavior with local JavaScript values so each printed result follows from a specific operation.`,
        `${item.cause} In a larger program, check the input contract before applying this rule. ${topic.limit}`,
      ],
      analogy: [item.image, topicMappings[topic.id], topic.limit],
      code: item.code,
      output: item.output,
      steps,
      question: [`Which rule explains ${named(item.title)}?`, quiz, answer, item.rule],
      bug: [
        item.wrong,
        `What misconception does this implementation expose?`,
        bugs,
        bugAnswer,
        item.cause,
      ],
      recall: [`What is the decisive rule behind ${named(item.title)}?`, item.rule],
      teach: [
        item.rule,
        `Explain why the output is ${JSON.stringify(item.output)}.`,
        `Use this analogy: ${item.image}`,
      ],
      interview: [
        `How would you review code that relies on ${named(item.title)}?`,
        [item.rule, item.cause, topic.limit],
        `The project: ${asSentence(item.project)} What test would you add first?`,
      ],
      compare: [
        "A contrasting implementation",
        comparisonCode,
        `${item.cause} Compare its behavior with the main example and explain the changed operation.`,
      ],
      build: [
        `Laboratory: ${item.title}`,
        item.project,
        [
          `Demonstrate ${named(item.title)} with the example input.`,
          `Assert the expected output ${JSON.stringify(item.output)}.`,
          `Exercise the misconception shown by the comparison.`,
        ],
        `Extend the project with an invalid or boundary input and document the chosen response.`,
      ],
    };
  });
  return { track: { id: topic.id, title: topic.title }, concepts: authorTrack(topic.id, drafts) };
}
