import { authorTrack, type ConceptDraft } from "./authoring";

/** The compact entries keep every teaching mode specific to its concept. */
export interface EngineeringEntry {
  id: string;
  title: string;
  lesson: string;
  summary: string;
  mechanism: string;
  limit: string;
  analogy: [string, string, string, string];
  code: string;
  output: string;
  steps: [string, string, string];
  question: [string, string, string, string, string];
  bug: [string, string, string, string];
  bugDistractors: [string, string, string];
  compare: [string, string, string];
  build: [string, string, string, string];
}

export function engineeringTrack(track: string, entries: EngineeringEntry[]) {
  const drafts: ConceptDraft[] = entries.map((entry, index) => {
    const right = index % 4;
    const options = entry.question.slice(1);
    const answer = options[0];
    const ordered = [...options.slice(1)];
    ordered.splice(right, 0, answer);
    const bugOptions = [entry.bug[2], ...entry.bugDistractors];
    const bugRight = (index + 2) % 4;
    const orderedBug = bugOptions.slice(1);
    orderedBug.splice(bugRight, 0, bugOptions[0]);
    return {
      id: entry.id,
      title: entry.title,
      level: "intermediate",
      lesson: entry.lesson,
      summary: entry.summary,
      tags: track.split("-").concat(entry.id.split("-").slice(0, 2)),
      explanation: [entry.mechanism, entry.limit],
      analogy: [entry.analogy[0], [entry.analogy[1], entry.analogy[2]], entry.analogy[3]],
      code: entry.code,
      output: entry.output,
      steps: [
        ["Identify the invariant", entry.steps[0]],
        ["Trace the example", entry.steps[1]],
        ["Check the boundary", entry.steps[2]],
      ],
      question: [
        entry.question[0],
        ordered,
        right,
        `The key is ${answer.toLowerCase()}. ${entry.limit}`,
      ],
      bug: [entry.bug[0], entry.bug[1], orderedBug, bugRight, entry.bug[3]],
      recall: [
        `What makes ${entry.title.toLowerCase()} work?`,
        `${entry.mechanism} ${entry.limit}`,
      ],
      teach: [
        `Explain the invariant behind ${entry.title.toLowerCase()}`,
        `Trace the concrete example and its output`,
        `Describe the boundary: ${entry.steps[2]}`,
      ],
      interview: [
        `How would you apply ${entry.title.toLowerCase()} to a new input?`,
        [entry.steps[0], entry.steps[1], entry.steps[2]],
        `What input would reveal the mistake: ${entry.bug[2].toLowerCase()}?`,
      ],
      compare: entry.compare,
      build: [
        entry.build[0],
        entry.build[1],
        [entry.build[2], entry.steps[2], "Show one normal case and one boundary case"],
        entry.build[3],
      ],
    };
  });
  return authorTrack(track, drafts);
}
