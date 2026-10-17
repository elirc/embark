import { asSentence, authorTrack, named, type ConceptDraft } from "./authoring";

/** Each record supplies its own objective, example, misconception, and transfer task. */
export interface ExpandedLesson {
  id: string;
  title: string;
  lesson: string;
  tags: [string, string, string];
  core: string;
  use: string;
  limit: string;
  analogy: [string, string, string];
  code: string;
  output: string;
  trace: [string, string, string];
  quiz: [string, string, string, string, string];
  bug: [string, string, string, string, string, string];
  compare: [string, string, string];
  build: [string, string, string, string];
}

export function expandedTrack(track: string, lessons: ExpandedLesson[]) {
  const drafts = lessons.map<ConceptDraft>((d, index) => {
    const answer = index % 4;
    const bugAnswer = (index + 2) % 4;
    const options = d.quiz.slice(2);
    options.splice(answer, 0, d.quiz[1]);
    const bugOptions = d.bug.slice(3);
    bugOptions.splice(bugAnswer, 0, d.bug[2]);
    return {
      id: d.id,
      title: d.title,
      level: "intermediate",
      lesson: d.lesson,
      summary: d.core,
      tags: d.tags,
      explanation: [
        `${d.core} ${d.use} The example below uses only local JavaScript values, so its exact console output can be traced without a browser, server, or timer.`,
        `${d.limit} The runnable snippet is an explicit synchronous model of the decision; it does not create a real DOM node, send a network request, or schedule asynchronous work. Apply the rule through the real platform API when building an interface.`,
      ],
      analogy: [d.analogy[0], [d.analogy[1], d.analogy[2]], d.limit],
      code: d.code,
      output: d.output,
      steps: [
        ["Identify the input", d.trace[0]],
        ["Apply the rule", d.trace[1]],
        ["Read the result", d.trace[2]],
      ],
      question: [d.quiz[0], options, answer, `${d.quiz[1]}. ${d.core}`],
      bug: [d.bug[0], d.bug[1], bugOptions, bugAnswer, `${d.bug[2]}. ${d.use}`],
      recall: [
        `What rule does ${named(d.title)} add to an implementation?`,
        `${d.core} ${d.limit}`,
      ],
      teach: [
        `Explain the decision in ${named(d.title)}`,
        `Trace the exact output ${JSON.stringify(d.output)}`,
        `Name the model's boundary: ${d.limit}`,
      ],
      interview: [
        `A team is implementing ${named(d.title)}. What would you check first?`,
        [d.trace[0], d.trace[1], d.limit],
        `Suppose the brief changes: ${asSentence(d.build[3])} How would you adapt the design?`,
      ],
      compare: d.compare,
      build: [d.build[0], d.build[1], [d.trace[0], d.trace[1], d.trace[2]], d.build[2]],
    };
  });
  return authorTrack(track, drafts);
}

export interface CompactLesson {
  id: string;
  title: string;
  lesson: string;
  tags: [string, string, string];
  core: string;
  use: string;
  limit: string;
  analogy: string;
  mapping: [string, string];
  code: string;
  output: string;
  quiz: [prompt: string, correct: string, wrongA: string, wrongB: string, wrongC: string];
  bug: [
    code: string,
    prompt: string,
    cause: string,
    wrongA: string,
    wrongB: string,
    wrongC: string,
  ];
  build: [title: string, brief: string, extension: string];
}

export function compactTrack(track: string, lessons: CompactLesson[]) {
  return expandedTrack(
    track,
    lessons.map((d) => ({
      ...d,
      analogy: [d.analogy, ...d.mapping],
      trace: [
        `Identify the values in: ${d.code.split("\n")[0]}`,
        `Apply this rule: ${d.core}`,
        `Check the expected output: ${d.output.replaceAll("\n", ", ")}`,
      ],
      compare: [
        `Contrasting implementation: ${d.title}`,
        d.bug[0],
        `This version exhibits the misconception in the bug question. ${d.bug[2]}. The main example applies the stated rule instead.`,
      ],
      build: [d.build[0], d.build[1], d.build[2], d.build[2]],
    })),
  );
}
