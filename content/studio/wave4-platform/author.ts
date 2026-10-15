import { authorTrack, type ConceptDraft } from "../authoring";

export type PlatformCase = [
  id: string,
  title: string,
  situation: string,
  rule: string,
  boundary: string,
  data: string,
  good: string,
  bad: string,
  output: string,
  badOutput: string,
];

export function platformTrack(track: string, topic: string, lesson: string, cases: PlatformCase[]) {
  const analogies: Record<string, [string, string, string]> = {
    Statecharts: [
      "A railway signal operator checks the current route and the requested movement before changing a signal.",
      "The current signal represents the active state; the requested movement represents an event.",
      "Route permission represents a guard; changing the signal represents an accepted transition.",
    ],
    "Form workflows": [
      "An application desk keeps a submitted copy while an applicant edits a working form, then checks the relevant fields before accepting an action.",
      "The working form represents current field values; the filed copy represents the saved baseline.",
      "The selected desk service represents submit intent; marked omissions represent validation errors.",
    ],
    "Client cache": [
      "A library keeps labeled copies near the desk, checks whether an edition is current, and removes copies when space is needed.",
      "The catalog label represents the cache key; the edition date represents freshness metadata.",
      "Replacing an outdated copy represents invalidation; removing a seldom-used copy represents eviction.",
    ],
    Pagination: [
      "A clerk hands over part of an ordered ledger and marks where the next reading should begin.",
      "The ledger order represents the result ordering; the marked position represents the page boundary.",
      "The next batch represents a page; a stable record label can serve as a continuation cursor.",
    ],
    Routing: [
      "A mail sorter separates the street address from delivery instructions and checks a destination before forwarding a parcel.",
      "The street address represents the path; delivery instructions represent query parameters.",
      "A forwarding decision represents navigation; the destination check represents route validation.",
    ],
    "Offline workflows": [
      "A field worker keeps a local notebook and an outbox until the office can confirm changes, reconciling conflicting edits on return.",
      "The notebook represents local state; an unsent form represents a queued operation.",
      "The office receipt represents server confirmation; conflicting forms require a reconciliation policy.",
    ],
    Scheduling: [
      "A dispatcher assigns waiting jobs to a limited number of workers, keeping priority and cancellation visible.",
      "Workers represent available concurrency slots; waiting jobs represent queued tasks.",
      "Dispatch priority represents selection order; releasing a worker makes capacity available again.",
    ],
    "Resource lifecycle": [
      "An equipment desk records each loan and return so tools are neither abandoned nor reclaimed while still in use.",
      "Checking out a tool represents acquiring a resource; returning it represents cleanup.",
      "The borrower represents the owner; multiple borrowers require a shared-use policy.",
    ],
    "Component contracts": [
      "A service counter accepts requests from a customer but changes an order only through its agreed process.",
      "The customer's order represents externally owned input; a requested revision represents a callback or event.",
      "The agreed service process represents the component contract; the receipt exposes its result.",
    ],
    Observability: [
      "A parcel depot records parcel identifiers, timestamps, and outcomes so a delayed shipment can be traced across desks.",
      "The parcel identifier represents a correlation key; each desk record represents an event or span.",
      "A timestamp supports duration analysis; aggregate parcel counts represent metrics.",
    ],
    "Client performance": [
      "An assembly line avoids repeating unchanged work, limits each batch, and inspects where items wait longest.",
      "A station's work represents computation or rendering; a repeated unchanged item can reuse prior work.",
      "Batch size represents work per turn; waiting time reveals a possible bottleneck.",
    ],
    "Secure data handling": [
      "A secure mailroom verifies destinations and permissions and copies only the fields needed for each recipient.",
      "Recipient permissions represent authorization; approved destinations represent an allowlist.",
      "Removing confidential fields represents redaction; checking the package format represents input validation.",
    ],
  };
  const drafts: ConceptDraft[] = cases.map((item, index) => {
    const [id, title, situation, rule, boundary, data, good, bad, output, badOutput] = item;
    const code = `${data}\nconsole.log(${good});`;
    const wrongCode = `${data}\nconsole.log(${bad});`;
    const pair = (first: string, second: string) =>
      `A: ${JSON.stringify(first)}; B: ${JSON.stringify(second)}`;
    const choices = [
      pair(output, badOutput),
      pair(badOutput, output),
      pair(output, output),
      pair(badOutput, badOutput),
    ];
    const bugChoices = [
      rule,
      ...[1, 2, 3].map((offset) => cases[(index + offset) % cases.length][3]),
    ];
    const rotate = (values: string[], correct: number) => {
      const other = values.slice(1);
      other.splice(correct, 0, values[0]);
      return other;
    };
    const correct = index % 4;
    const bugCorrect = (index + 2) % 4;
    return {
      id,
      title,
      lesson,
      level: "intermediate",
      tags: ["platform", topic.toLowerCase(), track],
      summary: rule,
      explanation: [
        `Consider this situation: ${situation} ${rule} With the sample input, the expression ${good} produces ${JSON.stringify(output)}.`,
        `${boundary} The competing expression ${bad} instead produces ${JSON.stringify(badOutput)}. These are synchronous policy models; browser timing and external effects need separate integration checks.`,
      ],
      analogy: [
        analogies[topic][0],
        [analogies[topic][1], analogies[topic][2]],
        `Apply only the relevant decision to this case: ${situation} ${boundary}`,
      ],
      code,
      output,
      steps: [
        ["Identify the input", `Read the concrete sample data: ${data}`],
        ["Apply the policy", `Evaluate the expression for ${title.toLowerCase()}: ${good}`],
        ["Check the boundary", boundary],
      ],
      question: [
        `What do independent runs A and B print? The option values quote the console text.`,
        rotate(choices, correct),
        correct,
        `${rule} A prints ${JSON.stringify(output)}; B prints ${JSON.stringify(badOutput)}.`,
      ],
      bug: [
        wrongCode,
        `In this situation, ${situation} Which rule addresses the defect that produces ${JSON.stringify(badOutput)} instead of ${JSON.stringify(output)}?`,
        rotate(bugChoices, bugCorrect),
        bugCorrect,
        `${rule} The corrected model prints ${output}.`,
      ],
      recall: [`What rule governs ${title.toLowerCase()}?`, `${rule} ${boundary}`],
      teach: [
        `Explain the ${topic.toLowerCase()} input and chosen output`,
        `Trace why the competing policy gives ${badOutput}`,
        `State the model boundary: ${boundary}`,
      ],
      interview: [
        `How would you model ${title.toLowerCase()} for a second case?`,
        ["Name the source state", rule, `Test the boundary: ${boundary}`],
        `What changes if the sample produces ${badOutput}?`,
      ],
      compare: [
        "Competing policy",
        wrongCode,
        `This runs but returns ${badOutput}; the intended policy returns ${output}. ${boundary}`,
      ],
      build: [
        `Build a ${title.toLowerCase()} model`,
        `Create a small, synchronous JavaScript model for this concrete situation: ${situation} Accept at least two inputs and return an explicit outcome.`,
        [
          `Implement the policy: ${rule}`,
          `Include the sample that produces ${output}`,
          `Include a boundary case: ${boundary}`,
        ],
        `Add an adapter for the real platform only after the pure model is verified.`,
      ],
    };
  });
  return authorTrack(track, drafts).map((concept, index) => ({
    ...concept,
    question: {
      ...concept.question,
      code: `// A: run with its own input\n{\n${drafts[index].code}\n}\n\n// B: run with its own input\n{\n${drafts[index].bug[0]}\n}`,
    },
  }));
}
