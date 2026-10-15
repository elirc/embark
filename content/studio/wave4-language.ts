import { protocolTopics } from "./wave4-language/protocols";
import { textBinaryTopics } from "./wave4-language/text-binary";
import { computationTopics } from "./wave4-language/data-computation";

const topics = [...protocolTopics, ...textBinaryTopics, ...computationTopics];
export const languageExpansionTracks = topics.map(({ track }) => track);
export const languageExpansionConcepts = topics.flatMap(({ concepts }) => concepts);
