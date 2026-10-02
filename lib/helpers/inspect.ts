/**
 * A short, readable rendering of a value for helper messages ("Expected 5 to be 4").
 * Not the console formatter (that renders SerializedValue on the host).
 */
export function inspect(value: unknown, depth = 2, seen: Set<object> = new Set()): string {
  switch (typeof value) {
    case "string":
      return JSON.stringify(value);
    case "number":
      return Object.is(value, -0) ? "-0" : String(value);
    case "bigint":
      return `${value}n`;
    case "undefined":
      return "undefined";
    case "boolean":
    case "symbol":
      return String(value);
    case "function":
      return /^class[\s{]/.test(Function.prototype.toString.call(value))
        ? `[class ${value.name || "(anonymous)"}]`
        : `[Function ${value.name || "(anonymous)"}]`;
  }
  if (value === null) return "null";
  const obj = value as object;
  if (seen.has(obj)) return "[Circular]";
  if (obj instanceof Date) return Number.isNaN(obj.getTime()) ? "Invalid Date" : obj.toISOString();
  if (obj instanceof RegExp) return String(obj);
  if (obj instanceof Error) return `${obj.name}: ${obj.message}`;
  if (depth < 0) return Array.isArray(obj) ? "[Array]" : "[Object]";
  seen.add(obj);
  try {
    if (Array.isArray(obj)) {
      const items = obj.slice(0, 20).map((v) => inspect(v, depth - 1, seen));
      if (obj.length > 20) items.push(`… ${obj.length - 20} more`);
      return `[${items.join(", ")}]`;
    }
    if (obj instanceof Map) {
      const items = [...obj]
        .slice(0, 20)
        .map(([k, v]) => `${inspect(k, depth - 1, seen)} => ${inspect(v, depth - 1, seen)}`);
      return `Map(${obj.size}) {${items.join(", ")}}`;
    }
    if (obj instanceof Set) {
      return `Set(${obj.size}) {${[...obj]
        .slice(0, 20)
        .map((v) => inspect(v, depth - 1, seen))
        .join(", ")}}`;
    }
    const keys = Object.keys(obj);
    const body = keys
      .slice(0, 20)
      .map(
        (k) =>
          `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${inspect((obj as Record<string, unknown>)[k], depth - 1, seen)}`,
      );
    if (keys.length > 20) body.push(`… ${keys.length - 20} more`);
    const proto = Object.getPrototypeOf(obj) as { constructor?: { name?: string } } | null;
    const name =
      proto && proto !== Object.prototype && proto.constructor?.name
        ? `${proto.constructor.name} `
        : "";
    return body.length ? `${name}{ ${body.join(", ")} }` : `${name}{}`;
  } finally {
    seen.delete(obj);
  }
}
