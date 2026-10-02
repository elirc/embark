import { render } from "hoist/card";
// Import capitalize and shorten from ./text.js here.
import shorten, { capitalize } from "./text.js";

// Write and export makeBadge(name, team) here.
export function makeBadge(name, team) {
  return { title: capitalize(name), team: shorten(team, 10) };
}

render(makeBadge("ada", "lighthouse keepers"));
