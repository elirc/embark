import { render } from "hoist/card";
import { shorten, capitalize } from "./text.js";

export function makeBadge(name, team) {
  return { title: capitalize(name), team: shorten(team, 10) };
}

render(makeBadge("ada", "lighthouse keepers"));
