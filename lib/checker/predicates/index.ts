/**
 * Registry of named predicates for `helperCalls` checks (`{ predicate: "name", args }`).
 * Each lives in its own file in this folder and is added here by name. The content
 * validator rejects unknown names. See lib/checker/README.md for how to add one.
 */
import type { HelperCallPredicate } from "../types";
import { cardFieldMatches, cardRendered, cardShows } from "./card";
import { chartSeries, chartShows } from "./chart";
import { circlesAt } from "./circles-at";
import { drawsClosedShape } from "./draws-closed-shape";
import { gridHasPattern } from "./grid-has-pattern";
import { linesConnect } from "./lines-connect";
import { travelsWithPenUp } from "./travels-with-pen-up";
import { usesAtLeastNColors } from "./uses-at-least-n-colors";

export const helperCallPredicates: Readonly<Record<string, HelperCallPredicate>> = {
  cardFieldMatches,
  cardRendered,
  cardShows,
  chartSeries,
  chartShows,
  circlesAt,
  drawsClosedShape,
  gridHasPattern,
  linesConnect,
  travelsWithPenUp,
  usesAtLeastNColors,
};
