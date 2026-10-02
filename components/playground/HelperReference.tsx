/**
 * A short, hand-written cheat list of the helper libraries for canvas mode (the full reference
 * is lib/helpers/README.md). Kept in sync by hand: it only names functions that exist.
 */
const HELPERS: { module: string; summary: string; calls: [string, string][] }[] = [
  {
    module: "hoist/pen",
    summary: "A turtle pen. Starts in the middle (0, 0), facing up. x grows right, y grows up.",
    calls: [
      ["move(100)", "draw forward 100 px"],
      ["turn(90)", "turn right 90° (negative turns left)"],
      ["penUp() / penDown()", "stop or start drawing"],
      ["goto(x, y)", "go straight to a point"],
      ['color("tomato") / width(4)', "line colour and width"],
      ["circle(30)", "a circle around the pen"],
      ['fill("gold")', "fill the shape just drawn"],
      ["speed(0)", "0 draws instantly, 10 is the fastest animation"],
    ],
  },
  {
    module: "hoist/grid",
    summary: "A grid of cells; (0, 0) is the top-left cell.",
    calls: [
      ["size(8, 8)", "8 columns, 8 rows (and clear)"],
      ['setCell(x, y, "teal")', "colour one cell"],
      ["getCell(x, y)", "a cell's colour, or null"],
      ["clear()", "empty every cell"],
    ],
  },
  {
    module: "hoist/chart",
    summary: "Bar and line charts from arrays or objects.",
    calls: [
      ["bar([3, 5, 2])", "a bar chart"],
      ["line({ Mon: 3, Tue: 5 })", "a line chart with labels"],
      ['bar(data, { title: "Rain" })', "options: title, color, xLabel, yLabel"],
    ],
  },
  {
    module: "hoist/card",
    summary: "Shows a plain object as a styled card.",
    calls: [
      ['render({ title: "Soup", serves: 4 })', "one card, a row per property"],
      ["clear()", "remove the cards"],
    ],
  },
];

export function HelperReference() {
  return (
    <details
      className="rounded-card border border-border bg-surface p-3 text-sm"
      data-testid="helper-reference"
    >
      <summary className="cursor-pointer font-medium">Helper reference</summary>
      <p className="mt-2 text-muted">
        Import what you need, for example{" "}
        <code className="rounded border border-border px-1 font-mono text-code">
          import {"{ move, turn }"} from &quot;hoist/pen&quot;;
        </code>
      </p>
      <div className="mt-3 space-y-4">
        {HELPERS.map((h) => (
          <section key={h.module} aria-label={h.module}>
            <h3 className="font-mono font-bold">{h.module}</h3>
            <p className="text-muted">{h.summary}</p>
            <dl className="mt-1 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
              {h.calls.map(([call, what]) => (
                <div key={call} className="contents">
                  <dt className="font-mono text-code break-words">{call}</dt>
                  <dd className="text-muted">{what}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </details>
  );
}
