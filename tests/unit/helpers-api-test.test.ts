import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  BUILTIN_LATENCY_MS,
  CITIES,
  createApi,
  createBuiltinEndpoints,
} from "@/lib/helpers/api";
import {
  createTestHarness,
  deepEqual,
  expect as hoistExpect,
  TEST_TIMEOUT_MS,
} from "@/lib/helpers/test";
import { inspect } from "@/lib/helpers/inspect";
import { setHelperEnv, type HelperEnv } from "@/lib/helpers/env";
import { setRecordSink } from "@/lib/helpers/record";
import { createMockFetch, type FetchFallback, type MockRequest } from "@/lib/runner/sandbox/fetch";
import type { Fixture } from "@/lib/runner/types";
import { recordCalls } from "./helpers-fakes";

afterEach(() => {
  setRecordSink(null);
  setHelperEnv({});
});

const req = (method: string, path: string, body?: unknown): MockRequest => {
  const url = new URL(path, "https://api.hoist.test/");
  return {
    method,
    url,
    path: url.pathname + url.search,
    body: body === undefined ? undefined : JSON.stringify(body),
  };
};

describe("hoist/api built-in endpoints", () => {
  it("serves stations, tides and cities", () => {
    const api = createBuiltinEndpoints();
    expect(api.fallback(req("GET", "/stations"))).toMatchObject({
      delayMs: BUILTIN_LATENCY_MS,
      body: [{ id: "harbor" }, { id: "north-point" }, { id: "river-mouth" }],
    });
    expect(api.fallback(req("GET", "/tides?station=harbor"))).toMatchObject({
      body: { station: "harbor", name: "Harbor Steps", date: "2025-01-06" },
    });
    expect(api.fallback(req("GET", "/tides"))).toMatchObject({ status: 400 });
    expect(api.fallback(req("GET", "/tides?station=moon"))).toMatchObject({
      status: 404,
      body: { error: expect.stringContaining('"moon"') },
    });
    expect(api.fallback(req("GET", "/cities?q=SY"))).toMatchObject({ body: ["Sydney"] });
    expect(api.fallback(req("GET", "/cities?q=%20"))).toMatchObject({ body: [] });
    expect((api.fallback(req("GET", "/cities?q=s"))!.body as string[]).length).toBeLessThanOrEqual(
      10,
    );
    expect(CITIES.length).toBeGreaterThan(40);
    expect(api.fallback(req("GET", "/unknown"))).toBeNull();
    expect(api.fallback(req("POST", "/stations"))).toBeNull();
  });

  it("supports a small items collection", () => {
    const api = createBuiltinEndpoints();
    expect((api.fallback(req("GET", "/items/"))!.body as unknown[]).length).toBe(3);
    expect(api.fallback(req("POST", "/items", { name: "  Rope " }))).toMatchObject({
      status: 201,
      body: { id: 4, name: "Rope", done: false },
    });
    expect(api.fallback(req("POST", "/items", { name: "" }))).toMatchObject({ status: 400 });
    expect(api.fallback({ ...req("POST", "/items"), body: "not json" })).toMatchObject({
      status: 400,
    });
    expect(api.fallback({ ...req("POST", "/items"), body: "5" })).toMatchObject({ status: 400 });
    expect(api.fallback(req("GET", "/items/4"))).toMatchObject({ body: { name: "Rope" } });
    expect(api.fallback(req("PATCH", "/items/4", { done: true, name: "Rope!" }))).toMatchObject({
      body: { done: true, name: "Rope!" },
    });
    expect(api.fallback(req("PUT", "/items/4"))).toMatchObject({ body: { name: "Rope!" } });
    expect(api.fallback(req("DELETE", "/items/4"))).toMatchObject({ status: 204 });
    expect(api.fallback(req("GET", "/items/4"))).toMatchObject({ status: 404 });
    expect(api.fallback(req("HEAD", "/items/1"))).toBeNull();
    expect(api.fallback(req("DELETE", "/items"))).toBeNull();
  });

  it("simulates delays, failures and error statuses", () => {
    const api = createBuiltinEndpoints();
    api.simulate({ delayMs: 900, fail: true, times: 1 });
    expect(api.fallback(req("GET", "/stations"))).toMatchObject({ delayMs: 900, fail: true });
    expect(api.fallback(req("GET", "/stations"))).not.toHaveProperty("fail");
    api.simulate({ status: 500 });
    expect(api.fallback(req("GET", "/stations"))).toMatchObject({
      status: 500,
      body: { error: expect.stringContaining("500") },
    });
    expect(api.fallback(req("GET", "/stations"))).toMatchObject({ status: 500 });
    api.reset();
    expect(api.fallback(req("GET", "/stations"))).not.toHaveProperty("status");
  });
});

describe("hoist/api functions", () => {
  function setup(fixtures: Fixture[] = []) {
    const fallbacks: FetchFallback[] = [];
    const fetchFn = createMockFetch({
      fixtures,
      schedule: (_ms, cb) => {
        const id = setTimeout(cb, 0);
        return () => clearTimeout(id);
      },
      fallbacks: () => fallbacks,
    });
    setHelperEnv({
      fetch: fetchFn as HelperEnv["fetch"],
      addFetchFallback: (f) => fallbacks.push(f),
    });
    const calls = recordCalls();
    return { api: createApi(), calls };
  }

  it("wraps the mock fetch with typed helpers and records each call", async () => {
    const { api, calls } = setup([{ method: "GET", url: "/hello", status: 200, body: "hi there" }]);
    expect(api.BASE_URL).toBe("https://api.hoist.test");
    expect(await api.getStations()).toHaveLength(3);
    expect(await api.getTides("north-point")).toMatchObject({ station: "north-point" });
    expect(await api.searchCities("par")).toEqual(["Paris"]);
    expect(await api.getItems()).toHaveLength(3);
    expect(await api.addItem({ name: "Map" })).toMatchObject({ id: 4 });
    expect(await api.deleteItem(4)).toBeNull();
    expect(await api.getJSON("/hello")).toBe("hi there");
    expect(await api.postJSON("/items", { name: "Torch" })).toMatchObject({ name: "Torch" });
    expect(await api.request("/items/1", { method: "patch", body: { done: true } })).toMatchObject({
      done: true,
    });
    expect(
      await api.request("/items/1", { method: "PATCH", body: '{"name":"raw"}' }),
    ).toMatchObject({ name: "raw" });
    expect(calls.map((c) => c[1])).toEqual([
      "getStations",
      "getTides",
      "searchCities",
      "getItems",
      "addItem",
      "deleteItem",
      "getJSON",
      "postJSON",
      "request",
      "request",
    ]);
  });

  it("throws ApiError for failed responses and checks its arguments", async () => {
    const { api } = setup([
      { method: "GET", url: "/teapot", status: 418, body: "short and stout" },
      { method: "GET", url: "/down", status: 200, fail: true },
    ]);
    await expect(api.getTides("moon")).rejects.toMatchObject({
      name: "ApiError",
      status: 404,
      message: expect.stringContaining('No station called "moon"'),
    });
    const teapot = await api.getJSON("/teapot").catch((e: unknown) => e);
    expect(teapot).toBeInstanceOf(ApiError);
    expect(teapot).toMatchObject({
      status: 418,
      body: "short and stout",
      message: "Request failed with status 418: ",
    });
    await expect(api.getJSON("/down")).rejects.toThrow(TypeError);
    await expect(api.request("items")).rejects.toThrow('The path needs to start with "/"');
    expect(() => api.simulate(null as never)).toThrow("simulate(options) needs an object");
    api.simulate({ status: 503, times: 1 });
    await expect(api.getItems()).rejects.toMatchObject({ status: 503 });
    api.resetSimulation();
    const controller = new AbortController();
    controller.abort();
    await expect(api.searchCities("a", { signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});

describe("hoist/test", () => {
  it("deep-compares values", () => {
    expect(deepEqual({ a: [1, { b: 2 }], c: undefined }, { a: [1, { b: 2 }] })).toBe(true);
    expect(deepEqual([1, 2], [1, 2, 3])).toBe(false);
    expect(deepEqual(NaN, NaN)).toBe(true);
    expect(deepEqual(new Date(5), new Date(5))).toBe(true);
    expect(deepEqual(new Date(5), 5)).toBe(false);
    expect(deepEqual(/a/g, /a/g)).toBe(true);
    expect(deepEqual(new Map([[1, { a: 1 }]]), new Map([[1, { a: 1 }]]))).toBe(true);
    expect(deepEqual(new Map([[1, 1]]), new Map([[2, 1]]))).toBe(false);
    expect(deepEqual(new Map(), {})).toBe(false);
    expect(deepEqual(new Set([1, 2]), new Set([2, 1]))).toBe(true);
    expect(deepEqual(new Set([1]), new Set([2]))).toBe(false);
    expect(deepEqual(new Set([1]), [1])).toBe(false);
    expect(deepEqual([1], { 0: 1 })).toBe(false);
    expect(deepEqual({ a: 1 }, { b: 1 })).toBe(false);
    expect(deepEqual(null, {})).toBe(false);
    const a: Record<string, unknown> = {};
    a.self = a;
    const b: Record<string, unknown> = {};
    b.self = b;
    expect(deepEqual(a, b)).toBe(true);
  });

  it("has learner-friendly matchers", async () => {
    const pass = (fn: () => unknown) => expect(fn).not.toThrow();
    const fail = (fn: () => unknown, message: string | RegExp) => expect(fn).toThrow(message);
    pass(() => hoistExpect(1).toBe(1));
    fail(() => hoistExpect(5).toBe(4), "Expected 5 to be 4.");
    fail(() => hoistExpect([1]).toBe([1]), /use toEqual to compare contents/);
    fail(() => hoistExpect(1).not.toBe(1), "Expected 1 not to be 1.");
    pass(() => hoistExpect({ a: [1] }).toEqual({ a: [1] }));
    fail(() => hoistExpect({ a: 1 }).toEqual({ a: 2 }), "Expected { a: 1 } to equal { a: 2 }.");
    pass(() => hoistExpect("x").toBeTruthy());
    pass(() => hoistExpect(0).toBeFalsy());
    pass(() => hoistExpect(null).toBeNull());
    pass(() => hoistExpect(undefined).toBeUndefined());
    pass(() => hoistExpect(0).toBeDefined());
    pass(() => hoistExpect(3).toBeGreaterThan(2));
    pass(() => hoistExpect(3).toBeGreaterThanOrEqual(3));
    pass(() => hoistExpect(1).toBeLessThan(2));
    pass(() => hoistExpect(2).toBeLessThanOrEqual(2));
    fail(() => hoistExpect("3").toBeGreaterThan(2), 'toBeGreaterThan needs numbers, but got "3".');
    pass(() => hoistExpect(0.1 + 0.2).toBeCloseTo(0.3));
    pass(() => hoistExpect(1.04).toBeCloseTo(1, 1));
    fail(() => hoistExpect(1.2).toBeCloseTo(1, "x"), /to 2 decimal places/);
    pass(() => hoistExpect([1, 2]).toContain(2));
    pass(() => hoistExpect(new Set(["a"])).toContain("a"));
    pass(() => hoistExpect("hello").toContain("ell"));
    fail(() => hoistExpect(5).toContain(5), "toContain works on arrays and strings, but got 5.");
    pass(() => hoistExpect("abc").toHaveLength(3));
    fail(() => hoistExpect([1]).toHaveLength(2), "but its length is 1");
    fail(() => hoistExpect(5).toHaveLength(1), "toHaveLength needs something with a length");
    pass(() => hoistExpect("Hoist").toMatch(/^H/));
    pass(() => hoistExpect("Hoist").toMatch("ois"));
    const boom = () => {
      throw new RangeError("too big");
    };
    pass(() => hoistExpect(boom).toThrow());
    pass(() => hoistExpect(boom).toThrow("big"));
    pass(() => hoistExpect(boom).toThrow(/too/));
    pass(() => hoistExpect(boom).toThrow(RangeError));
    fail(
      () => hoistExpect(boom).toThrow(TypeError),
      'Expected the function to throw a TypeError error, but it threw "too big".',
    );
    fail(
      () => hoistExpect(() => 1).toThrow(),
      "Expected the function to throw an error, but it did not throw.",
    );
    fail(
      () => hoistExpect(boom).not.toThrow(),
      'Expected the function not to throw an error, but it threw "too big".',
    );
    fail(
      () =>
        hoistExpect(() => {
          throw "plain";
        }).toThrow("other"),
      /includes "other"/,
    );
    fail(() => hoistExpect(5).toThrow(), "toThrow needs a function to call");
    await hoistExpect(Promise.resolve(4)).resolves.toBe(4);
    await hoistExpect(Promise.reject(new Error("nope"))).rejects.toThrow("nope");
    await hoistExpect(Promise.reject(new Error("nope"))).rejects.toEqual(new Error("nope"));
    await expect(hoistExpect(Promise.resolve(1)).rejects.toThrow()).rejects.toThrow(
      "Expected the promise to reject, but it resolved with 1.",
    );
    await expect(hoistExpect(Promise.reject(new Error("x"))).resolves.toBe(1)).rejects.toThrow(
      'Expected the promise to resolve, but it rejected with "x".',
    );
    await expect(hoistExpect(Promise.reject("raw")).resolves.toBe(1)).rejects.toThrow(
      'rejected with "raw"',
    );
    await expect(hoistExpect(5).resolves.toBe(5)).rejects.toThrow(
      ".resolves needs a promise, but got 5.",
    );
    await expect(hoistExpect(Promise.reject(new Error("x"))).rejects.toThrow("y")).rejects.toThrow(
      /includes "y"/,
    );
  });

  it("runs registered tests in order and records exactly testResult and summary", async () => {
    const logs: [string, string][] = [];
    setHelperEnv({
      log: (level, args) => logs.push([level, String(args[0])]),
      delay: () => new Promise(() => {}),
    });
    const calls = recordCalls();
    const h = createTestHarness();
    h.describe("math", () => {
      h.test("adds", () => h.expect(1 + 1).toBe(2));
      h.describe("nested", () => {
        h.it("fails", () => h.expect(1).toBe(2));
      });
    });
    h.test("async", async () => {
      await Promise.resolve();
      h.expect([1]).toEqual([1]);
    });
    h.test("throws a string", () => {
      throw "oops";
    });
    expect(() => h.test(5 as unknown as string, () => {})).toThrow("needs a name in quotes first");
    expect(() => h.test("x", 5 as unknown as () => void)).toThrow(
      "needs a function as its second argument",
    );
    expect(() => h.describe("x", 5 as unknown as () => void)).toThrow(
      "needs a function as its second argument",
    );
    expect(await h.run()).toEqual({ passed: 2, failed: 2 });
    expect(calls).toEqual([
      ["hoist/test", "testResult", "math > adds", true, ""],
      ["hoist/test", "testResult", "math > nested > fails", false, "Expected 1 to be 2."],
      ["hoist/test", "testResult", "async", true, ""],
      ["hoist/test", "testResult", "throws a string", false, 'Uncaught "oops"'],
      ["hoist/test", "summary", 2, 2],
    ]);
    expect(logs).toEqual([
      ["log", "✓ math > adds"],
      ["error", "✗ math > nested > fails: Expected 1 to be 2."],
      ["log", "✓ async"],
      ["error", '✗ throws a string: Uncaught "oops"'],
      ["error", "2 passed, 2 failed"],
    ]);
  });

  it("fails a test that never settles after the timeout", async () => {
    let release!: () => void;
    setHelperEnv({
      delay: (ms) => (expect(ms).toBe(TEST_TIMEOUT_MS), new Promise<void>((r) => (release = r))),
    });
    const calls = recordCalls();
    const h = createTestHarness();
    h.test("hangs", () => new Promise(() => {}));
    h.test("late registration", () => {
      h.test("inner", () => {});
    });
    const running = h.run();
    await Promise.resolve();
    release();
    expect(await running).toEqual({ passed: 0, failed: 2 });
    expect(calls[0]).toEqual([
      "hoist/test",
      "testResult",
      "hangs",
      false,
      expect.stringContaining("took longer than 2 seconds"),
    ]);
    expect(calls[1]![4]).toContain("was called while tests were running");
    expect(calls.at(-1)).toEqual(["hoist/test", "summary", 0, 2]);
  });

  it("formats values readably", () => {
    class Point {
      constructor(
        readonly x: number,
        readonly y: number,
      ) {}
    }
    const self: Record<string, unknown> = { a: 1 };
    self.self = self;
    expect(inspect("hi")).toBe('"hi"');
    expect(inspect(-0)).toBe("-0");
    expect(inspect(10n)).toBe("10n");
    expect(inspect(undefined)).toBe("undefined");
    expect(inspect(Symbol("s"))).toBe("Symbol(s)");
    expect(inspect(function named() {})).toBe("[Function named]");
    expect(inspect(() => {})).toBe("[Function (anonymous)]");
    expect(inspect(class Box {})).toBe("[class Box]");
    expect(inspect(null)).toBe("null");
    expect(inspect(new Date(0))).toBe("1970-01-01T00:00:00.000Z");
    expect(inspect(new Date(NaN))).toBe("Invalid Date");
    expect(inspect(/x/g)).toBe("/x/g");
    expect(inspect(new TypeError("t"))).toBe("TypeError: t");
    expect(inspect(new Map([["k", 1]]))).toBe('Map(1) {"k" => 1}');
    expect(inspect(new Set([1]))).toBe("Set(1) {1}");
    expect(inspect(new Point(1, 2))).toBe("Point { x: 1, y: 2 }");
    expect(inspect({})).toBe("{}");
    expect(inspect({ "a-b": 1 })).toBe('{ "a-b": 1 }');
    expect(inspect(self)).toBe("{ a: 1, self: [Circular] }");
    expect(inspect([[[[1]]]])).toBe("[[[[Array]]]]");
    expect(inspect({ a: { b: { c: { d: 1 } } } })).toBe("{ a: { b: { c: [Object] } } }");
    expect(inspect(Array.from({ length: 22 }, (_, i) => i))).toContain("… 2 more");
    expect(
      inspect(Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`k${i}`, i]))),
    ).toContain("… 1 more");
  });
});

describe("helper environment defaults", () => {
  it("falls back to safe defaults", async () => {
    const env = setHelperEnv({});
    expect(env.mode).toBe("console");
    expect(env.document).toBeNull();
    expect(env.animate).toBe(false);
    env.afterMain(() => {});
    env.log("log", []);
    env.addFetchFallback(() => null);
    expect(env.now()).toBeGreaterThan(0);
    await env.delay(1);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("x")),
    );
    expect(await (await env.fetch("https://example.test")).text()).toBe("x");
    vi.unstubAllGlobals();
  });
});

beforeEach(() => {
  setHelperEnv({});
});
