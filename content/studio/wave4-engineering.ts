import { publishEngineeringTopics } from "./wave4-engineering/adapter";
import { structureTopics } from "./wave4-engineering/structures";
import { graphIntervalTopics } from "./wave4-engineering/graph-interval";
import { decisionTestingTopics } from "./wave4-engineering/decisions-testing";
import { systemTopics } from "./wave4-engineering/system-design";

const published = publishEngineeringTopics([
  ...structureTopics,
  ...graphIntervalTopics,
  ...decisionTestingTopics,
  ...systemTopics,
]);

export const engineeringExpansionTracks = published.tracks;
export const engineeringExpansionConcepts = published.concepts;
