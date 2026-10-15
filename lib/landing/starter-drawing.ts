/**
 * The landing tutorial's starting picture without running anything (milestone 12, performance
 * round 2). `TUTORIAL_STARTER` (lib/landing/tutorial.ts) makes these pen calls; replaying them
 * through the pen's own geometry (lib/helpers/pen-model.ts) gives the lines and the pen's final
 * pose, and the canvas describer gives the same sentence a real run shows under the canvas.
 * tests/unit/landing-starter-drawing.test.ts runs the starter in the test sandbox and asserts it
 * records exactly these calls, so the picture cannot drift from the code.
 *
 * Server-side only in practice: app/page.tsx renders the picture (components/landing/
 * StaticDrawing.tsx) and passes it to the tutorial, so none of this ships to the browser.
 */
import { simulatePen, type PenOp } from "@/lib/helpers/pen-model";
import { describePen } from "@/lib/runner/describe";

/** The pen calls `TUTORIAL_STARTER` makes, in order. */
export const TUTORIAL_STARTER_CALLS: readonly { fn: string; args: readonly unknown[] }[] = [
  { fn: "turn", args: [90] },
  { fn: "move", args: [60] },
];

export interface PenPicture {
  ops: PenOp[];
  /** Where the pen ends, facing `heading` (degrees clockwise from up); null when hidden. */
  pen: { x: number; y: number; heading: number } | null;
  /** The canvas description a run of these calls shows ("Pen drew a line, …"). */
  description: string;
}

export function penPicture(calls: readonly { fn: string; args: readonly unknown[] }[]): PenPicture {
  const { ops, state } = simulatePen(calls);
  return {
    ops,
    pen: state.visible ? { x: state.x, y: state.y, heading: state.heading } : null,
    description: describePen(calls) ?? "The canvas is empty.",
  };
}

export const starterPicture = () => penPicture(TUTORIAL_STARTER_CALLS);
