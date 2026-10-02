/**
 * hoist/api: a practice web API for async lessons, reached through the sandbox's mock fetch
 * (SPEC 4). Nothing leaves the sandbox.
 *
 * Importing hoist/api switches on built-in endpoints at https://api.hoist.test (served after
 * the lesson's own fixtures, so fixtures can override any of them):
 *
 *   GET    /stations                -> [{ id, name }]
 *   GET    /tides?station=<id>      -> { station, name, date, tides: [{ time, type, heightM }] }
 *   GET    /cities?q=<prefix>       -> up to 10 city names starting with the prefix
 *   GET    /items                   -> [{ id, name, done }]
 *   POST   /items      { name }     -> 201, the new item
 *   GET    /items/<id>              -> the item, or 404
 *   PATCH  /items/<id> { name?, done? } -> the updated item
 *   DELETE /items/<id>              -> 204
 *
 * Built-in responses arrive after BUILTIN_LATENCY_MS (instant under the fake clock).
 * `simulate({ delayMs, fail, status, times })` changes the next `times` built-in responses (all
 * of them when `times` is omitted) so learners can try loading and error states.
 */
import { MOCK_API_ORIGIN } from "@/lib/runner/constants";
import type { MockReply, MockRequest } from "@/lib/runner/sandbox/fetch";
import { describeValue, helperEnv } from "./env";
import { recorder } from "./record";

export const BUILTIN_LATENCY_MS = 120;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const STATIONS = [
  { id: "harbor", name: "Harbor Steps" },
  { id: "north-point", name: "North Point" },
  { id: "river-mouth", name: "River Mouth" },
] as const;

const TIDES: Record<string, { time: string; type: "high" | "low"; heightM: number }[]> = {
  harbor: [
    { time: "03:12", type: "low", heightM: 0.4 },
    { time: "09:25", type: "high", heightM: 4.1 },
    { time: "15:40", type: "low", heightM: 0.6 },
    { time: "21:52", type: "high", heightM: 3.9 },
  ],
  "north-point": [
    { time: "02:48", type: "high", heightM: 3.2 },
    { time: "08:59", type: "low", heightM: 0.9 },
    { time: "15:11", type: "high", heightM: 3.4 },
    { time: "21:20", type: "low", heightM: 0.8 },
  ],
  "river-mouth": [
    { time: "04:05", type: "low", heightM: 0.2 },
    { time: "10:18", type: "high", heightM: 2.7 },
    { time: "16:33", type: "low", heightM: 0.3 },
    { time: "22:41", type: "high", heightM: 2.5 },
  ],
};

export const CITIES = [
  "Accra",
  "Adelaide",
  "Amsterdam",
  "Auckland",
  "Bangkok",
  "Barcelona",
  "Berlin",
  "Bogotá",
  "Boston",
  "Brisbane",
  "Buenos Aires",
  "Cairo",
  "Calgary",
  "Cape Town",
  "Chicago",
  "Copenhagen",
  "Dakar",
  "Delhi",
  "Dublin",
  "Edinburgh",
  "Helsinki",
  "Hanoi",
  "Istanbul",
  "Jakarta",
  "Kampala",
  "Kyoto",
  "Lagos",
  "Lima",
  "Lisbon",
  "London",
  "Madrid",
  "Manila",
  "Melbourne",
  "Mexico City",
  "Montreal",
  "Mumbai",
  "Nairobi",
  "Oslo",
  "Paris",
  "Perth",
  "Quito",
  "Reykjavík",
  "Rome",
  "Santiago",
  "Seoul",
  "Singapore",
  "Stockholm",
  "Sydney",
  "Tokyo",
  "Toronto",
  "Vancouver",
  "Vienna",
  "Warsaw",
  "Wellington",
  "Zurich",
];

export interface Simulation {
  delayMs?: number;
  fail?: boolean;
  status?: number;
  times?: number;
}

interface Item {
  id: number;
  name: string;
  done: boolean;
}

function parseBody(body: string | undefined): Record<string, unknown> | null {
  if (!body) return null;
  try {
    const parsed: unknown = JSON.parse(body);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The built-in endpoints as a mock-fetch fallback. Each instance has its own items. */
export function createBuiltinEndpoints() {
  let items: Item[] = [
    { id: 1, name: "Pack a raincoat", done: false },
    { id: 2, name: "Check the tide table", done: true },
    { id: 3, name: "Charge the torch", done: false },
  ];
  let nextId = 4;
  let simulation: (Simulation & { left: number }) | null = null;

  const route = (req: MockRequest): MockReply | null => {
    const path = req.url.pathname.replace(/\/+$/, "") || "/";
    const q = req.url.searchParams;
    const notFound = (error: string): MockReply => ({ status: 404, body: { error } });
    if (path === "/stations" && req.method === "GET")
      return { body: STATIONS.map((s) => ({ ...s })) };
    if (path === "/tides" && req.method === "GET") {
      const id = q.get("station");
      if (!id)
        return {
          status: 400,
          body: { error: "Add ?station=<id>, for example /tides?station=harbor" },
        };
      const station = STATIONS.find((s) => s.id === id);
      if (!station)
        return notFound(`No station called "${id}". Try harbor, north-point or river-mouth.`);
      return {
        body: {
          station: station.id,
          name: station.name,
          date: "2025-01-06",
          tides: TIDES[station.id]!.map((t) => ({ ...t })),
        },
      };
    }
    if (path === "/cities" && req.method === "GET") {
      const prefix = (q.get("q") ?? "").trim().toLowerCase();
      return {
        body: prefix ? CITIES.filter((c) => c.toLowerCase().startsWith(prefix)).slice(0, 10) : [],
      };
    }
    if (path === "/items") {
      if (req.method === "GET") return { body: items.map((i) => ({ ...i })) };
      if (req.method === "POST") {
        const data = parseBody(req.body);
        if (!data || typeof data.name !== "string" || data.name.trim() === "") {
          return {
            status: 400,
            body: { error: 'Send JSON with a name, like { "name": "Buy bread" }' },
          };
        }
        const item = { id: nextId++, name: data.name.trim(), done: data.done === true };
        items.push(item);
        return { status: 201, body: { ...item } };
      }
    }
    const m = /^\/items\/(\d+)$/.exec(path);
    if (m) {
      const id = Number(m[1]);
      const item = items.find((i) => i.id === id);
      if (!item) return notFound(`No item with id ${id}`);
      if (req.method === "GET") return { body: { ...item } };
      if (req.method === "PATCH" || req.method === "PUT") {
        const data = parseBody(req.body) ?? {};
        if (typeof data.name === "string") item.name = data.name;
        if (typeof data.done === "boolean") item.done = data.done;
        return { body: { ...item } };
      }
      if (req.method === "DELETE") {
        items = items.filter((i) => i.id !== id);
        return { status: 204 };
      }
    }
    return null;
  };

  return {
    fallback(req: MockRequest): MockReply | null {
      const reply = route(req);
      if (!reply) return null;
      const out: MockReply = { delayMs: BUILTIN_LATENCY_MS, ...reply };
      if (simulation && simulation.left > 0) {
        simulation.left--;
        if (simulation.delayMs !== undefined) out.delayMs = simulation.delayMs;
        if (simulation.fail) out.fail = true;
        if (simulation.status !== undefined) {
          out.status = simulation.status;
          out.body = { error: `The practice API answered ${simulation.status} (simulated).` };
        }
      }
      return out;
    },
    simulate(sim: Simulation) {
      simulation = { ...sim, left: sim.times ?? Number.POSITIVE_INFINITY };
    },
    reset() {
      simulation = null;
    },
  };
}

export interface ApiApi {
  BASE_URL: string;
  ApiError: typeof ApiError;
  request(
    path: string,
    options?: { method?: string; body?: unknown; signal?: AbortSignal },
  ): Promise<unknown>;
  getJSON(path: string, options?: { signal?: AbortSignal }): Promise<unknown>;
  postJSON(path: string, data: unknown, options?: { signal?: AbortSignal }): Promise<unknown>;
  getStations(): Promise<unknown>;
  getTides(station: string, options?: { signal?: AbortSignal }): Promise<unknown>;
  searchCities(query: string, options?: { signal?: AbortSignal }): Promise<unknown>;
  getItems(): Promise<unknown>;
  addItem(item: { name: string; done?: boolean }): Promise<unknown>;
  deleteItem(id: number): Promise<unknown>;
  simulate(options: Simulation): void;
  resetSimulation(): void;
}

export function createApi(): ApiApi {
  const rec = recorder("hoist/api");
  const builtins = createBuiltinEndpoints();
  helperEnv().addFetchFallback(builtins.fallback);

  const request = async (
    path: string,
    options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
  ): Promise<unknown> => {
    if (typeof path !== "string" || !path.startsWith("/")) {
      throw new TypeError(
        `The path needs to start with "/", like "/items". It got ${describeValue(path)}.`,
      );
    }
    const init: RequestInit = {
      method: (options.method ?? "GET").toUpperCase(),
      signal: options.signal,
    };
    if (options.body !== undefined) {
      init.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
      init.headers = { "content-type": "application/json" };
    }
    const res = await helperEnv().fetch(MOCK_API_ORIGIN + path, init);
    const type = res.headers.get("content-type") ?? "";
    const body: unknown =
      res.status === 204 ? null : type.includes("json") ? await res.json() : await res.text();
    if (!res.ok) {
      const detail =
        typeof body === "object" &&
        body !== null &&
        typeof (body as { error?: unknown }).error === "string"
          ? (body as { error: string }).error
          : res.statusText;
      throw new ApiError(res.status, `Request failed with status ${res.status}: ${detail}`, body);
    }
    return body;
  };

  const opts = (o: unknown) => (o && typeof o === "object" ? (o as { signal?: AbortSignal }) : {});

  return {
    BASE_URL: MOCK_API_ORIGIN,
    ApiError,
    request: (path, options) => {
      rec("request", options === undefined ? [path] : [path, options]);
      return request(path, options);
    },
    getJSON: (path, options) => {
      rec("getJSON", [path]);
      return request(path, opts(options));
    },
    postJSON: (path, data, options) => {
      rec("postJSON", [path, data]);
      return request(path, { method: "POST", body: data, ...opts(options) });
    },
    getStations: () => {
      rec("getStations", []);
      return request("/stations");
    },
    getTides: (station, options) => {
      rec("getTides", [station]);
      return request(`/tides?station=${encodeURIComponent(String(station))}`, opts(options));
    },
    searchCities: (query, options) => {
      rec("searchCities", [query]);
      return request(`/cities?q=${encodeURIComponent(String(query))}`, opts(options));
    },
    getItems: () => {
      rec("getItems", []);
      return request("/items");
    },
    addItem: (item) => {
      rec("addItem", [item]);
      return request("/items", { method: "POST", body: item });
    },
    deleteItem: (id) => {
      rec("deleteItem", [id]);
      return request(`/items/${encodeURIComponent(String(id))}`, { method: "DELETE" });
    },
    simulate: (options) => {
      if (typeof options !== "object" || options === null) {
        throw new TypeError(
          `simulate(options) needs an object, like simulate({ fail: true }). It got ${describeValue(options)}.`,
        );
      }
      rec("simulate", [options]);
      builtins.simulate(options);
    },
    resetSimulation: () => {
      rec("resetSimulation", []);
      builtins.reset();
    },
  };
}
