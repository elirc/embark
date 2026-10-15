/**
 * Browser side of accounts: a tiny typed `fetch` wrapper for the JSON API and the signed-in
 * state (zustand) that the header, dashboard and settings read.
 */
import { create } from "zustand";

export interface ClientUser {
  id: string;
  email: string;
  displayName: string;
  plan: "free" | "pro";
  createdAt: number;
}

/** A failed API call: the server's typed error, or `network` when the request never landed. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const NETWORK_MESSAGE = "Can't reach Hoist right now. Check your connection and try again.";

export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; keepalive?: boolean; fetcher?: typeof fetch } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await (init.fetcher ?? fetch)(path, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      cache: "no-store",
      keepalive: init.keepalive,
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, "network", NETWORK_MESSAGE);
  }
  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  if (!response.ok) {
    const error = (
      json as {
        error?: { code?: string; message?: string; fields?: Record<string, string> };
      } | null
    )?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "http_error",
      error?.message ?? `Something went wrong (${response.status}). Try again.`,
      error?.fields ?? {},
    );
  }
  return json as T;
}

/**
 * "offline": this device is signed in, but the session could not be checked (no connection);
 * `user` is the last profile seen on this device. The UI treats it as signed in.
 */
export type AuthStatus = "loading" | "guest" | "user" | "offline";

export interface AuthState {
  status: AuthStatus;
  user: ClientUser | null;
  setUser(user: ClientUser | null): void;
  /** Signed in as far as this device knows, while the session cannot be checked. */
  setOffline(user: ClientUser): void;
}

/** The last signed-in profile on this device, for an offline page load. Cleared on log-out. */
export const LAST_USER_KEY = "hoist-last-user";

function rememberUser(user: ClientUser): void {
  try {
    localStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
  } catch {
    // Storage blocked: an offline load then shows the device as a guest, as before.
  }
}

export function readLastUser(): ClientUser | null {
  try {
    const raw = localStorage.getItem(LAST_USER_KEY);
    const user = raw ? (JSON.parse(raw) as Partial<ClientUser>) : null;
    return user && typeof user.id === "string" && typeof user.displayName === "string"
      ? (user as ClientUser)
      : null;
  } catch {
    return null;
  }
}

export function forgetLastUser(): void {
  try {
    localStorage.removeItem(LAST_USER_KEY);
  } catch {
    // ignore
  }
}

export const useAuth = create<AuthState>()((set) => ({
  status: "loading",
  user: null,
  setUser(user) {
    if (user) rememberUser(user);
    set({ user, status: user ? "user" : "guest" });
  },
  setOffline(user) {
    set({ user, status: "offline" });
  },
}));
