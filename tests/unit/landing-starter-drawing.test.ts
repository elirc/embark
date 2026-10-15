// @vitest-environment node
/**
 * Milestone 12, performance round 2: the landing tutorial's pre-drawn starting picture
 * (lib/landing/starter-drawing.ts) is the starter code's real output. The starter really runs
 * in the Node test sandbox; its recorded pen calls must be exactly `TUTORIAL_STARTER_CALLS`, and
 * the description under the picture must be the one a real run produces.
 */
import { describe, expect, it } from "vitest";
import { buildRequest } from "@/lib/checker/request";
import { penPicture, starterPicture, TUTORIAL_STARTER_CALLS } from "@/lib/landing/starter-drawing";
import { TUTORIAL_STARTER, tutorialFiles } from "@/lib/landing/tutorial";
import { describeCanvas } from "@/lib/runner/describe";
import { deserialize } from "@/lib/runner/serialize";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

describe("landing starter drawing", () => {
  it("replays exactly the calls the starter code makes", async () => {
    const result = await createVmSandbox("canvas").run(
      buildRequest(tutorialFiles(TUTORIAL_STARTER), { mode: "canvas" }),
    );
    expect(result.errors).toEqual([]);
    const calls = result.helperCalls
      .filter((c) => c.helper === "hoist/pen")
      .map((c) => ({ fn: c.fn, args: c.args.map((a) => deserialize(a)) }));
    expect(calls).toEqual(TUTORIAL_STARTER_CALLS);
    expect(starterPicture().description).toBe(describeCanvas(result.helperCalls));
  });

  it("is a 60 px black line to the right, with the pen at its end facing right", () => {
    const picture = starterPicture();
    expect(picture.description).toBe("Pen drew a line, 60 px long, in black.");
    expect(picture.ops).toEqual([
      { type: "line", x1: 0, y1: 0, x2: 60, y2: 0, color: "black", width: 2 },
    ]);
    expect(picture.pen).toEqual({ x: 60, y: 0, heading: 90 });
  });

  it("leaves the pen out when it is hidden, and says when nothing is drawn", () => {
    expect(penPicture([{ fn: "hide", args: [] }]).pen).toBeNull();
    expect(penPicture([]).description).toBe("The canvas is empty.");
  });
});
