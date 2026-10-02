/**
 * Zod schemas for recordings, used by the host to validate the sandbox's `trace` messages
 * (lib/runner/types.ts) and `RunResult.trace`. They mirror `types.ts`; a unit test keeps the
 * shapes in step. Host only: the sandbox bundle never imports this file.
 */
import { z } from "zod";
import type {
  HeapVersion,
  LoopEvent,
  LoopTask,
  TraceBatch,
  TraceRecording,
  TraceStep,
  TraceValue,
} from "./types";

const int = () => z.number().int();

export const TraceValueSchema: z.ZodType<TraceValue> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("undefined") }),
  z.object({ type: z.literal("null") }),
  z.object({ type: z.literal("boolean"), value: z.boolean() }),
  z.object({
    type: z.literal("number"),
    value: z.union([z.number(), z.enum(["NaN", "Infinity", "-Infinity", "-0"])]),
  }),
  z.object({ type: z.literal("string"), value: z.string(), truncated: z.literal(true).optional() }),
  z.object({ type: z.literal("bigint"), value: z.string() }),
  z.object({ type: z.literal("symbol"), description: z.string() }),
  z.object({ type: z.literal("special"), description: z.string() }),
  z.object({ type: z.literal("ref"), id: int() }),
]);

const TraceVarSchema = z.object({
  name: z.string(),
  value: TraceValueSchema,
  changed: z.boolean(),
});

const TraceScopeSchema = z.object({
  kind: z.enum(["global", "function", "block"]),
  name: z.string().optional(),
  vars: z.array(TraceVarSchema),
  truncated: z.literal(true).optional(),
});

const TraceFrameSchema = z.object({
  id: int(),
  fn: z.string(),
  kind: z.enum(["module", "function"]),
  file: z.string(),
  line: int(),
  callSite: int().optional(),
});

export const TraceStepSchema: z.ZodType<TraceStep> = z.object({
  step: int().min(0),
  line: int(),
  column: int().optional(),
  file: z.string(),
  event: z.enum(["statement", "call", "return", "throw", "idle"]),
  scopes: z.array(TraceScopeSchema),
  callStack: z.array(TraceFrameSchema),
  omittedFrames: int().optional(),
  console: int().min(0),
  fn: z.string().optional(),
  returnValue: TraceValueSchema.optional(),
  error: z.object({ name: z.string(), message: z.string() }).optional(),
});

const HeapContentShape = {
  type: z.enum(["object", "array", "map", "set", "function", "class"]),
  className: z.string().optional(),
  name: z.string().optional(),
  entries: z
    .array(
      z.object({ key: z.string(), value: TraceValueSchema, keyValue: TraceValueSchema.optional() }),
    )
    .optional(),
  items: z.array(TraceValueSchema).optional(),
  size: int().optional(),
  truncated: z.literal(true).optional(),
};

export const HeapVersionSchema: z.ZodType<HeapVersion> = z.object({
  ...HeapContentShape,
  id: int(),
  step: int().min(0),
});

export const LoopTaskSchema: z.ZodType<LoopTask> = z.object({
  id: int(),
  queue: z.enum(["script", "task", "microtask"]),
  kind: z.enum(["script", "timeout", "interval", "microtask", "then", "catch", "finally", "await"]),
  label: z.string(),
  line: int().optional(),
  file: z.string().optional(),
  delay: z.number().optional(),
  due: z.number().optional(),
});

export const LoopEventSchema: z.ZodType<LoopEvent> = z.object({
  seq: int(),
  step: int().min(0),
  kind: z.enum(["schedule", "enqueue", "start", "end", "cancel", "idle"]),
  task: int().optional(),
});

const TraceErrorSchema = z.object({
  name: z.string(),
  message: z.string(),
  line: int().optional(),
  file: z.string().optional(),
  step: int().optional(),
});

export const TraceBatchSchema: z.ZodType<TraceBatch> = z.object({
  steps: z.array(TraceStepSchema),
  heap: z.array(HeapVersionSchema),
  tasks: z.array(LoopTaskSchema),
  loop: z.array(LoopEventSchema),
  final: z
    .object({
      capped: z.boolean(),
      maxSteps: int(),
      error: TraceErrorSchema.optional(),
      heapTruncated: z.boolean().optional(),
    })
    .optional(),
});

export const TraceRecordingSchema: z.ZodType<TraceRecording> = z.object({
  version: z.literal(1),
  steps: z.array(TraceStepSchema),
  heap: z.array(HeapVersionSchema),
  tasks: z.array(LoopTaskSchema),
  loop: z.array(LoopEventSchema),
  capped: z.boolean(),
  maxSteps: int(),
  complete: z.boolean(),
  error: TraceErrorSchema.optional(),
  heapTruncated: z.boolean().optional(),
});
