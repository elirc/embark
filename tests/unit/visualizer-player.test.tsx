/**
 * The visualizer's playback reducer and controls (milestone 7).
 */
import { useReducer } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Controls } from "@/components/visualizer/Controls";
import {
  BASE_STEP_MS,
  initialPlayer,
  playerReducer,
  stepInterval,
  type PlayerState,
} from "@/components/visualizer/player";

const at = (step: number, total = 10, extra: Partial<PlayerState> = {}): PlayerState => ({
  ...initialPlayer(total, step),
  ...extra,
});

describe("playerReducer", () => {
  it("starts at a clamped step, paused, at 1×", () => {
    expect(initialPlayer(10, 3)).toEqual({ step: 3, total: 10, playing: false, speed: 1 });
    expect(initialPlayer(10, 99).step).toBe(9);
    expect(initialPlayer(10, -4).step).toBe(0);
    expect(initialPlayer(0, 5).step).toBe(0);
    expect(initialPlayer(10, Number.NaN).step).toBe(0);
  });

  it("steps forward and back within the recording, and stops playing", () => {
    expect(playerReducer(at(3), { type: "next" }).step).toBe(4);
    expect(playerReducer(at(9), { type: "next" }).step).toBe(9);
    expect(playerReducer(at(3), { type: "prev" }).step).toBe(2);
    expect(playerReducer(at(0), { type: "prev" }).step).toBe(0);
    expect(playerReducer(at(3, 10, { playing: true }), { type: "next" }).playing).toBe(false);
    expect(playerReducer(at(5), { type: "first" }).step).toBe(0);
    expect(playerReducer(at(5), { type: "last" }).step).toBe(9);
    expect(playerReducer(at(5), { type: "seek", step: 7.4 }).step).toBe(7);
    expect(playerReducer(at(5), { type: "seek", step: 70 }).step).toBe(9);
  });

  it("plays, ticks and pauses on the last step", () => {
    let s = playerReducer(at(7), { type: "play" });
    expect(s.playing).toBe(true);
    s = playerReducer(s, { type: "tick" });
    expect(s).toMatchObject({ step: 8, playing: true });
    s = playerReducer(s, { type: "tick" });
    expect(s).toMatchObject({ step: 9, playing: false });
    // A tick while paused does nothing.
    expect(playerReducer(s, { type: "tick" })).toBe(s);
  });

  it("restarts from the beginning when played at the end, and toggles", () => {
    expect(playerReducer(at(9), { type: "play" })).toMatchObject({ step: 0, playing: true });
    expect(playerReducer(at(4), { type: "toggle" }).playing).toBe(true);
    expect(playerReducer(at(4, 10, { playing: true }), { type: "toggle" }).playing).toBe(false);
    const paused = at(4);
    expect(playerReducer(paused, { type: "pause" })).toBe(paused);
    // Nothing to play with one step.
    const single = at(0, 1);
    expect(playerReducer(single, { type: "play" })).toBe(single);
  });

  it("accepts only the offered speeds", () => {
    expect(playerReducer(at(0), { type: "speed", speed: 4 }).speed).toBe(4);
    expect(playerReducer(at(0), { type: "speed", speed: 0.5 }).speed).toBe(0.5);
    expect(playerReducer(at(0), { type: "speed", speed: 3 }).speed).toBe(1);
    expect(stepInterval(2)).toBe(BASE_STEP_MS / 2);
  });

  it("loads a new recording", () => {
    expect(
      playerReducer(at(5, 10, { playing: true }), { type: "load", total: 4, step: 2 }),
    ).toMatchObject({ total: 4, step: 2, playing: false });
    expect(playerReducer(at(5), { type: "load", total: 3 }).step).toBe(0);
    expect(playerReducer(at(5), { type: "unknown" } as never).step).toBe(5);
  });
});

function Harness({ total = 5, compact = false }: { total?: number; compact?: boolean }) {
  const [state, dispatch] = useReducer(playerReducer, initialPlayer(total));
  return (
    <>
      <Controls
        state={state}
        dispatch={dispatch}
        lineOf={(i) => `line ${i + 10}`}
        compact={compact}
      />
      <output data-testid="state">{JSON.stringify(state)}</output>
    </>
  );
}

const state = () => JSON.parse(screen.getByTestId("state").textContent!) as PlayerState;

describe("Controls", () => {
  it("labels every control and drives the reducer by mouse", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole("button", { name: "First step" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Step back" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Step forward" }));
    expect(state().step).toBe(1);
    await user.click(screen.getByRole("button", { name: "Last step" }));
    expect(state().step).toBe(4);
    expect(screen.getByRole("button", { name: "Step forward" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Step back" }));
    expect(state().step).toBe(3);
    await user.click(screen.getByRole("button", { name: "First step" }));
    expect(state().step).toBe(0);
    await user.click(screen.getByRole("button", { name: "Play" }));
    expect(state().playing).toBe(true);
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pause" }));
    expect(state().playing).toBe(false);
    await user.selectOptions(screen.getByLabelText("Speed"), "2");
    expect(state().speed).toBe(2);
    expect(screen.getByRole("option", { name: "0.5×" })).toBeInTheDocument();
  });

  it("has a scrubber that reads the step and line", () => {
    render(<Harness />);
    const scrubber = screen.getByRole("slider", { name: "Step" });
    expect(scrubber).toHaveAttribute("aria-valuetext", "step 1 of 5: line 10");
    fireEvent.change(scrubber, { target: { value: "4" } });
    expect(state().step).toBe(3);
    expect(scrubber).toHaveAttribute("aria-valuetext", "step 4 of 5: line 13");
    expect(screen.getByTestId("trace-position")).toHaveTextContent("4 / 5");
  });

  it("compact controls leave out first and last; an empty recording disables everything", () => {
    const { unmount } = render(<Harness compact />);
    expect(screen.queryByRole("button", { name: "First step" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Last step" })).toBeNull();
    unmount();
    render(<Harness total={0} />);
    expect(screen.getByRole("slider", { name: "Step" })).toBeDisabled();
    expect(screen.getByRole("slider", { name: "Step" })).toHaveAttribute(
      "aria-valuetext",
      "no steps",
    );
    expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
    expect(screen.getByTestId("trace-position")).toHaveTextContent("0 / 0");
  });
});
