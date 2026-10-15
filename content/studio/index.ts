import type { StudioConcept } from "@/lib/studio/types";
import { foundations } from "./foundations";
import { controlFunctions } from "./control-functions";
import { collections } from "./collections";
import { browser } from "./browser";
import { asyncConcepts } from "./async";
import { modernAlgorithms } from "./modern-algorithms";
import { numbersText } from "./numbers-text";
import { functionsObjects } from "./functions-objects";
import { browserState } from "./browser-state";
import { asyncConcurrency } from "./async-concurrency";
import { testingRefactoring } from "./testing-refactoring";
import { algorithmsStructures } from "./algorithms-structures";
import { languageSemantics } from "./language-semantics";
import { textEncoding } from "./text-encoding";
import { numericModels } from "./numeric-models";
import { functionToolkit } from "./function-toolkit";
import { objectProtocols } from "./object-protocols";
import { dataPipelines } from "./data-pipelines";
import { interfaceArchitecture } from "./interface-architecture";
import { accessibleInteractions } from "./accessible-interactions";
import { asyncWorkflows } from "./async-workflows";
import { errorRecovery } from "./error-recovery";
import { modulesBoundaries } from "./modules-boundaries";
import { webPlatformModels } from "./web-platform-models";
import { testingStrategies } from "./testing-strategies";
import { refactoringPatterns } from "./refactoring-patterns";
import { searchingSorting } from "./searching-sorting";
import { graphsTrees } from "./graphs-trees";
import { dynamicProgramming } from "./dynamic-programming";
import { applicationPatterns } from "./application-patterns";
import { languageExpansionConcepts, languageExpansionTracks } from "./wave4-language";
import { platformExpansionConcepts, platformExpansionTracks } from "./wave4-platform";
import { engineeringExpansionConcepts, engineeringExpansionTracks } from "./wave4-engineering";

export const STUDIO_TRACKS = [
  { id: "foundations", title: "JavaScript foundations" },
  { id: "control-functions", title: "Control flow & functions" },
  { id: "collections", title: "Arrays & data structures" },
  { id: "browser", title: "Browser & interface patterns" },
  { id: "async", title: "Async & reliable requests" },
  { id: "modern-algorithms", title: "Modern JavaScript, testing & algorithms" },
  { id: "numbers-text", title: "Numbers, text & data transformation" },
  { id: "functions-objects", title: "Functions & object design" },
  { id: "browser-state", title: "Browser events & UI state" },
  { id: "async-concurrency", title: "Async concurrency & cancellation" },
  { id: "testing-refactoring", title: "Testing, debugging & refactoring" },
  { id: "algorithms-structures", title: "Algorithms & data structures" },
  { id: "language-semantics", title: "Language semantics & coercion" },
  { id: "text-encoding", title: "Text, Unicode & encoding" },
  { id: "numeric-models", title: "Numeric models & calculations" },
  { id: "function-toolkit", title: "Functional programming toolkit" },
  { id: "object-protocols", title: "Objects, protocols & iteration" },
  { id: "data-pipelines", title: "Data pipelines & transformations" },
  { id: "interface-architecture", title: "Interface architecture" },
  { id: "accessible-interactions", title: "Accessible interaction patterns" },
  { id: "async-workflows", title: "Async workflow design" },
  { id: "error-recovery", title: "Errors, recovery & resilience" },
  { id: "modules-boundaries", title: "Modules & system boundaries" },
  { id: "web-platform-models", title: "Web platform mental models" },
  { id: "testing-strategies", title: "Testing strategies" },
  { id: "refactoring-patterns", title: "Refactoring patterns" },
  { id: "searching-sorting", title: "Searching & sorting" },
  { id: "graphs-trees", title: "Graphs & trees" },
  { id: "dynamic-programming", title: "Dynamic programming" },
  { id: "application-patterns", title: "Application design patterns" },
  ...languageExpansionTracks,
  ...platformExpansionTracks,
  ...engineeringExpansionTracks,
];

/** Authored concepts, each available through every learning mode. */
export const STUDIO_CONCEPTS: StudioConcept[] = [
  ...foundations,
  ...controlFunctions,
  ...collections,
  ...browser,
  ...asyncConcepts,
  ...modernAlgorithms,
  ...numbersText,
  ...functionsObjects,
  ...browserState,
  ...asyncConcurrency,
  ...testingRefactoring,
  ...algorithmsStructures,
  ...languageSemantics,
  ...textEncoding,
  ...numericModels,
  ...functionToolkit,
  ...objectProtocols,
  ...dataPipelines,
  ...interfaceArchitecture,
  ...accessibleInteractions,
  ...asyncWorkflows,
  ...errorRecovery,
  ...modulesBoundaries,
  ...webPlatformModels,
  ...testingStrategies,
  ...refactoringPatterns,
  ...searchingSorting,
  ...graphsTrees,
  ...dynamicProgramming,
  ...applicationPatterns,
  ...languageExpansionConcepts,
  ...platformExpansionConcepts,
  ...engineeringExpansionConcepts,
];

const byId = new Map(STUDIO_CONCEPTS.map((concept) => [concept.id, concept]));

export function getStudioConcept(id: string): StudioConcept | undefined {
  return byId.get(id);
}
