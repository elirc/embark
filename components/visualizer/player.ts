/**
 * The visualizer's playback state (pure, unit-tested): which step is shown, whether it plays,
 * and how fast. Steps are 0-based internally; the UI shows "step n of N" from 1.
 */

export const SPEEDS = [0.5, 1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/** Time between steps at 1× speed. */
export const BASE_STEP_MS = 800;

export interface PlayerState {
  step: number;
  total: number;
  playing: boolean;
  speed: Speed;
}

export type PlayerAction =
  | { type: "load"; total: number; step?: number }
  | { type: "next" }
  | { type: "prev" }
  | { type: "first" }
  | { type: "last" }
  | { type: "seek"; step: number }
  | { type: "play" }
  | { type: "pause" }
  | { type: "toggle" }
  /** Playback timer: advance one step, pausing on the last. */
  | { type: "tick" }
  | { type: "speed"; speed: number };

export const initialPlayer = (total = 0, step = 0): PlayerState => ({
  step: clamp(step, total),
  total,
  playing: false,
  speed: 1,
});

function clamp(step: number, total: number): number {
  if (total <= 0 || !Number.isFinite(step)) return 0;
  return Math.min(Math.max(0, Math.round(step)), total - 1);
}

const isSpeed = (value: number): value is Speed => (SPEEDS as readonly number[]).includes(value);

export function playerReducer(state: PlayerState, action: PlayerAction): PlayerState {
  const last = Math.max(0, state.total - 1);
  switch (action.type) {
    case "load":
      return {
        ...state,
        total: action.total,
        step: clamp(action.step ?? 0, action.total),
        playing: false,
      };
    case "next":
      return { ...state, step: clamp(state.step + 1, state.total), playing: false };
    case "prev":
      return { ...state, step: clamp(state.step - 1, state.total), playing: false };
    case "first":
      return { ...state, step: 0, playing: false };
    case "last":
      return { ...state, step: last, playing: false };
    case "seek":
      return { ...state, step: clamp(action.step, state.total), playing: false };
    case "play":
      if (state.total <= 1) return state;
      // Playing from the end starts again from the beginning.
      return { ...state, playing: true, step: state.step >= last ? 0 : state.step };
    case "pause":
      return state.playing ? { ...state, playing: false } : state;
    case "toggle":
      return playerReducer(state, { type: state.playing ? "pause" : "play" });
    case "tick": {
      if (!state.playing) return state;
      const step = clamp(state.step + 1, state.total);
      return { ...state, step, playing: step < last };
    }
    case "speed":
      return isSpeed(action.speed) ? { ...state, speed: action.speed } : state;
    default:
      return state;
  }
}

/** Milliseconds between steps at `speed`. */
export const stepInterval = (speed: Speed) => BASE_STEP_MS / speed;
