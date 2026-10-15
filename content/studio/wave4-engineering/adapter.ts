import { authorTrack, type ConceptDraft } from "../authoring";

export interface EngineeringCase {
  id: string;
  title: string;
  rule: string;
  consequence: string;
  failure: string;
  code: string;
  output: string;
  faulty: string;
  faultyOutput: string;
  metaphor: string;
  mapping: [string, string];
  project: string;
}

export interface EngineeringTopic {
  id: string;
  title: string;
  lesson: string;
  cases: EngineeringCase[];
}

export type EngineeringRow = [
  id: string,
  title: string,
  rule: string,
  consequence: string,
  failure: string,
  code: string,
  output: string,
  faulty: string,
  faultyOutput: string,
  metaphor: string,
  project: string,
];

export function defineTopic(
  id: string,
  title: string,
  lesson: string,
  mappings: [string, string],
  rows: EngineeringRow[],
): EngineeringTopic {
  return {
    id,
    title,
    lesson,
    cases: rows.map(
      ([
        caseId,
        caseTitle,
        rule,
        consequence,
        failure,
        code,
        output,
        faulty,
        faultyOutput,
        metaphor,
        project,
      ]) => ({
        id: caseId,
        title: caseTitle,
        rule,
        consequence,
        failure,
        code,
        output,
        faulty,
        faultyOutput,
        metaphor,
        mapping: mappings,
        project,
      }),
    ),
  };
}

function outputAlternatives(output: string, faulty: string): string[] {
  const numeric = Number(output);
  const guesses =
    Number.isFinite(numeric) && output.trim() !== ""
      ? [faulty, String(numeric - 1), String(numeric + 1), "0", "NaN", "Infinity"]
      : output === "true" || output === "false"
        ? [faulty, output === "true" ? "false" : "true", "0", "1", "undefined"]
        : [
            faulty,
            output.toLowerCase(),
            output.toUpperCase(),
            output.split(",").reverse().join(","),
            "undefined",
            "null",
          ];
  return [...new Set(guesses)].filter((value) => value !== output).slice(0, 3);
}

export function publishEngineeringTopics(topics: EngineeringTopic[]) {
  const tracks = topics.map(({ id, title }) => ({ id, title }));
  const concepts = topics.flatMap((topic) => {
    const drafts: ConceptDraft[] = topic.cases.map((item, index) => {
      const choices = outputAlternatives(item.output, item.faultyOutput);
      const answer = index % 4;
      const options = choices;
      options.splice(answer, 0, item.output);
      const otherFailures = topic.cases
        .filter((candidate) => candidate.id !== item.id)
        .slice(index % 6, (index % 6) + 3)
        .map((candidate) => candidate.failure);
      const bugAnswer = (index + 2) % 4;
      const bugOptions = [...otherFailures];
      bugOptions.splice(bugAnswer, 0, item.failure);
      return {
        id: item.id,
        title: item.title,
        lesson: topic.lesson,
        level: "advanced",
        summary: item.rule,
        tags: [topic.id, ...item.id.split("-").slice(-2)],
        explanation: [
          `${item.rule} ${item.consequence} In the runnable example, the printed value is ${JSON.stringify(item.output)}, which follows from this exact rule rather than from a hidden browser or network state.`,
          `${item.failure} The contrasting program prints ${JSON.stringify(item.faultyOutput)}. Trace the changed operation and its input before generalizing the technique to larger data.`,
        ],
        analogy: [
          item.metaphor,
          item.mapping,
          `The analogy stops at the decision rule: ${item.consequence}`,
        ],
        code: item.code,
        output: item.output,
        steps: [
          ["Identify", `Find the input and state used by ${item.title.toLowerCase()}.`],
          ["Execute", `Apply the rule to the values in the example: ${item.rule}`],
          [
            "Verify",
            `The output is ${JSON.stringify(item.output)}; the contrasting run yields ${JSON.stringify(item.faultyOutput)}.`,
          ],
        ],
        question: [
          `What does this ${item.title.toLowerCase()} example print?`,
          options,
          answer,
          `${item.rule} ${item.consequence}`,
        ],
        bug: [
          item.faulty,
          `Why does the contrasting ${item.title.toLowerCase()} example print ${JSON.stringify(item.faultyOutput)}?`,
          bugOptions,
          bugAnswer,
          `${item.failure} ${item.rule}`,
        ],
        recall: [
          `What decision makes ${item.title.toLowerCase()} correct?`,
          `${item.rule} ${item.consequence}`,
        ],
        teach: [
          `Trace the exact example and its output`,
          `Explain why the faulty run changes the result`,
          `State the boundary: ${item.consequence}`,
        ],
        interview: [
          `How would you implement ${item.title.toLowerCase()} for a larger input?`,
          [item.rule, item.consequence, item.failure],
          `Which small input would expose this failure: ${item.failure}`,
        ],
        compare: [
          `Contrasting ${item.title.toLowerCase()} run`,
          item.faulty,
          `${item.failure} The correct run prints ${JSON.stringify(item.output)}; this one prints ${JSON.stringify(item.faultyOutput)}.`,
        ],
        build: [
          item.project,
          `Build ${item.project.toLowerCase()} that applies ${item.title.toLowerCase()} to supplied data and shows the result.`,
          [
            `Implement the stated rule`,
            `Include the example input`,
            `Include a case that exposes the contrasting failure`,
          ],
          `Extend the project to report why an input is rejected or has no result.`,
        ],
      };
    });
    return authorTrack(topic.id, drafts).map((concept) => ({
      ...concept,
      question: { ...concept.question, code: concept.code },
    }));
  });
  return { tracks, concepts };
}
