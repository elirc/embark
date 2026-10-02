/**
 * Moving content and results between Node (the validator) and the browser harness page
 * without losing JavaScript values that JSON cannot carry (`undefined`, `NaN`, `-0`, `Map`,
 * `Set`, `Date`, ...). Values are encoded with the runner's serializer, without its size
 * limits, and decoded with `deserialize`. Isomorphic and dependency-free.
 */
import { deserialize, serialize } from "@/lib/runner/serialize";
import type { SerializedValue } from "@/lib/runner/types";

export type Encoded = SerializedValue;

export function encode(value: unknown): Encoded {
  return serialize(value, { maxDepth: 1_000, maxItems: 10_000_000, maxString: 100_000_000 });
}

export function decode<T = unknown>(value: Encoded): T {
  return deserialize(value) as T;
}
