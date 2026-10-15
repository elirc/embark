/**
 * Runner errors that UI code checks with `instanceof`. In their own module (milestone 12,
 * performance) so lib/runner/lazy.ts can use them without loading the host and the program
 * preparation pipeline. host.ts and index.ts re-export them.
 */

/** A run was replaced by a newer `run()` or the sandbox was disposed before it finished. */
export class RunCancelledError extends Error {
  constructor(
    message = "The run was cancelled because a newer run started or the sandbox was closed.",
  ) {
    super(message);
    this.name = "RunCancelledError";
  }
}
