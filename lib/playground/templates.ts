/**
 * Playground modes, starting files and templates (SPEC 5.12).
 *
 * Modes as learners see them: "Console" (runner mode `console`), "Page" (runner mode `dom`:
 * index.html, style.css and main.js tabs) and "Canvas" (runner mode `canvas`, helper libraries).
 *
 * Mock data travels with the code: a `fixtures.json` file (an array of mock fetch fixtures,
 * `FixtureSchema`) is read on every run, so a shared link or a saved snippet keeps its data.
 */
import { z } from "zod";
import {
  DEFAULT_ENTRY,
  FixtureSchema,
  type Files,
  type Fixture,
  type RunMode,
} from "@/lib/content/schemas";

export const MODE_LABELS: Record<RunMode, string> = {
  console: "Console",
  dom: "Page",
  canvas: "Canvas",
};
export const MODES: readonly RunMode[] = ["console", "dom", "canvas"];

/** The mock data file (see the module comment). */
export const FIXTURES_FILE = "fixtures.json";

/** The files each mode needs, in tab order. */
export const MODE_FILES: Record<RunMode, readonly string[]> = {
  console: ["main.js"],
  dom: ["index.html", "style.css", "main.js"],
  canvas: ["main.js"],
};

export const BLANK_FILES: Record<string, string> = {
  "main.js": "",
  "index.html":
    '<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <link rel="stylesheet" href="style.css" />\n  </head>\n  <body>\n    <h1>Hello</h1>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
  "style.css": "body {\n  font-family: sans-serif;\n}\n",
};

export interface PlaygroundTemplate {
  id: string;
  title: string;
  description: string;
  mode: RunMode;
  files: Files;
}

export const TEMPLATES: readonly PlaygroundTemplate[] = [
  {
    id: "blank",
    title: "Blank",
    description: "An empty console program.",
    mode: "console",
    files: {
      "main.js":
        '// Write any JavaScript here, then press Run (Ctrl + Enter).\nconsole.log("Hello!");\n',
    },
  },
  {
    id: "pen",
    title: "Pen drawing",
    description: "Draw on the canvas with hoist/pen.",
    mode: "canvas",
    files: {
      "main.js":
        'import { move, turn, color, width, penUp, goto, penDown, circle, fill } from "hoist/pen";\n\n// A blue square...\ncolor("royalblue");\nwidth(3);\nfor (let side = 0; side < 4; side++) {\n  move(100);\n  turn(90);\n}\nfill("lightblue");\n\n// ...and a sun in the corner.\npenUp();\ngoto(-120, 120);\npenDown();\ncolor("orange");\ncircle(30);\n',
    },
  },
  {
    id: "dom",
    title: "DOM starter",
    description: "A page with a button that counts clicks.",
    mode: "dom",
    files: {
      "index.html":
        '<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <link rel="stylesheet" href="style.css" />\n  </head>\n  <body>\n    <main>\n      <h1>Click counter</h1>\n      <p id="count">No clicks yet.</p>\n      <button id="add" type="button">Click me</button>\n    </main>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "style.css":
        "body {\n  font-family: system-ui, sans-serif;\n  margin: 2rem;\n}\n\nbutton {\n  padding: 0.5rem 1rem;\n  font-size: 1rem;\n}\n",
      "main.js":
        'const button = document.querySelector("#add");\nconst count = document.querySelector("#count");\nlet clicks = 0;\n\nbutton.addEventListener("click", () => {\n  clicks += 1;\n  count.textContent = `Clicked ${clicks} time${clicks === 1 ? "" : "s"}.`;\n});\n',
    },
  },
  {
    id: "fetch",
    title: "Fetch with mock data",
    description: "Request JSON from a practice API served from fixtures.json.",
    mode: "console",
    files: {
      "main.js":
        '// fetch() here never reaches the internet: it answers from fixtures.json.\nconst response = await fetch("/planets");\nconst planets = await response.json();\n\nfor (const planet of planets) {\n  console.log(`${planet.name}: ${planet.moons} moon(s)`);\n}\n\nconst missing = await fetch("/planets/pluto");\nconsole.log("Pluto:", missing.status);\n',
      [FIXTURES_FILE]:
        JSON.stringify(
          [
            {
              url: "/planets",
              delayMs: 300,
              body: [
                { name: "Mercury", moons: 0 },
                { name: "Earth", moons: 1 },
                { name: "Mars", moons: 2 },
              ],
            },
            { url: "/planets/pluto", status: 404, body: { error: "Pluto is a dwarf planet." } },
          ],
          null,
          2,
        ) + "\n",
    },
  },
];

export const getTemplate = (id: string) => TEMPLATES.find((t) => t.id === id);

/** Tab order: the mode's files first, then any others alphabetically, fixtures last. */
export function orderFiles(files: Files, mode: RunMode): string[] {
  const known = MODE_FILES[mode].filter((p) => p in files);
  const rest = Object.keys(files)
    .filter((p) => !known.includes(p) && p !== FIXTURES_FILE)
    .sort();
  return [...known, ...rest, ...(FIXTURES_FILE in files ? [FIXTURES_FILE] : [])];
}

/**
 * Files for `mode` after switching from another mode: keep everything already written and add
 * any file the new mode needs (blank).
 */
export function filesForMode(files: Files, mode: RunMode): Files {
  const next: Files = { ...files };
  for (const path of MODE_FILES[mode]) {
    if (!(path in next)) next[path] = BLANK_FILES[path] ?? "";
  }
  return next;
}

/** Entry file for a mode, given the files. */
export function entryFor(files: Files, mode: RunMode): string {
  const preferred = DEFAULT_ENTRY[mode];
  if (preferred in files) return preferred;
  return (
    Object.keys(files).find((p) => (mode === "dom" ? /\.html?$/ : /\.m?js$/).test(p)) ?? preferred
  );
}

export type FixturesResult =
  { fixtures: Fixture[]; error?: undefined } | { fixtures: []; error: string };

/** Read `fixtures.json` (missing or blank = no fixtures); errors are plain sentences. */
export function parseFixtures(files: Files): FixturesResult {
  const source = files[FIXTURES_FILE];
  if (source === undefined || source.trim() === "") return { fixtures: [] };
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch (error) {
    return {
      fixtures: [],
      error: `${FIXTURES_FILE} is not valid JSON (${error instanceof Error ? error.message : String(error)}), so fetch has no mock data.`,
    };
  }
  const parsed = z.array(FixtureSchema).safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? ` at ${issue.path.join(".")}` : "";
    return {
      fixtures: [],
      error: `${FIXTURES_FILE} should be a list of fixtures like { "url": "/planets", "body": [...] }. Problem${where}: ${issue?.message ?? "unknown"}.`,
    };
  }
  return { fixtures: parsed.data };
}
