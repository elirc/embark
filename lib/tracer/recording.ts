/**
 * Host side: assemble the sandbox's `trace` batches into one `TraceRecording`
 * (`RunResult.trace`). Pure and dependency-free.
 */
import { MAX_TRACE_STEPS, type TraceBatch, type TraceRecording } from "./types";

export function emptyRecording(): TraceRecording {
  return {
    version: 1,
    steps: [],
    heap: [],
    tasks: [],
    loop: [],
    capped: false,
    maxSteps: MAX_TRACE_STEPS,
    complete: false,
  };
}

/** Append one batch (in arrival order) to `recording`. */
export function appendBatch(recording: TraceRecording, batch: TraceBatch): TraceRecording {
  for (const step of batch.steps) recording.steps.push(step);
  for (const version of batch.heap) recording.heap.push(version);
  for (const task of batch.tasks) recording.tasks.push(task);
  for (const event of batch.loop) recording.loop.push(event);
  if (batch.final) {
    recording.complete = true;
    recording.capped = batch.final.capped;
    recording.maxSteps = batch.final.maxSteps;
    if (batch.final.error) recording.error = batch.final.error;
    if (batch.final.heapTruncated) recording.heapTruncated = true;
  }
  return recording;
}
