/**
 * In-memory `localStorage` / `sessionStorage` (SPEC 6: "back localStorage with a per-project
 * shim, since the frame has no origin of its own").
 *
 * Behaves like the Storage API: `getItem`, `setItem` (values become strings), `removeItem`,
 * `clear`, `key`, `length`, and property access (`localStorage.theme = "dark"`,
 * `Object.keys(localStorage)`). Contents start from `RunRequest.storage` and are reported in
 * `RunResult.storage` so the host can persist them per `storageKey`.
 */

/** Total characters (keys + values) allowed, like the 5 MB browsers give an origin. */
export const STORAGE_QUOTA = 5_000_000;

const METHODS = new Set(["getItem", "setItem", "removeItem", "clear", "key", "length"]);

export interface StorageHandle {
  storage: Storage;
  snapshot(): Record<string, string>;
}

function quotaError(): Error {
  const message = "Storage is full. Hoist's practice storage holds about 5 MB per project.";
  try {
    return new DOMException(message, "QuotaExceededError");
  } catch {
    const e = new Error(message);
    e.name = "QuotaExceededError";
    return e;
  }
}

export function createStorage(
  initial: Record<string, string> = {},
  onChange?: () => void,
): StorageHandle {
  const data = new Map<string, string>(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  let used = 0;
  for (const [k, v] of data) used += k.length + v.length;

  const api = {
    getItem(key: unknown): string | null {
      const v = data.get(String(key));
      return v === undefined ? null : v;
    },
    setItem(key: unknown, value: unknown): void {
      if (arguments.length < 2) {
        throw new TypeError(
          `setItem needs a key and a value, like localStorage.setItem("name", "Ada"). It got ${arguments.length} argument.`,
        );
      }
      const k = String(key);
      const v = String(value);
      const before = data.get(k);
      const next =
        used - (before === undefined ? 0 : k.length + before.length) + k.length + v.length;
      if (next > STORAGE_QUOTA) throw quotaError();
      used = next;
      data.set(k, v);
      onChange?.();
    },
    removeItem(key: unknown): void {
      const k = String(key);
      const before = data.get(k);
      if (before === undefined) return;
      used -= k.length + before.length;
      data.delete(k);
      onChange?.();
    },
    clear(): void {
      if (data.size === 0) return;
      data.clear();
      used = 0;
      onChange?.();
    },
    key(index: unknown): string | null {
      const i = Number(index);
      return [...data.keys()][i] ?? null;
    },
    get length(): number {
      return data.size;
    },
  };

  const storage = new Proxy(api, {
    get(target, prop, receiver) {
      if (typeof prop === "symbol") {
        if (prop === Symbol.toStringTag) return "Storage";
        return Reflect.get(target, prop, receiver);
      }
      // Like the real Storage, methods (and Object.prototype members) win over stored keys.
      if (prop in target) return Reflect.get(target, prop, receiver);
      return data.get(prop);
    },
    set(_target, prop, value) {
      if (typeof prop === "symbol" || METHODS.has(prop)) return true;
      api.setItem(prop, value);
      return true;
    },
    has(_target, prop) {
      return typeof prop === "string" && (data.has(prop) || METHODS.has(prop));
    },
    deleteProperty(_target, prop) {
      if (typeof prop === "string") api.removeItem(prop);
      return true;
    },
    ownKeys() {
      return [...data.keys()];
    },
    getOwnPropertyDescriptor(_target, prop) {
      if (typeof prop === "string" && data.has(prop)) {
        return { value: data.get(prop), writable: true, enumerable: true, configurable: true };
      }
      return undefined;
    },
  }) as unknown as Storage;

  return { storage, snapshot: () => Object.fromEntries(data) };
}
