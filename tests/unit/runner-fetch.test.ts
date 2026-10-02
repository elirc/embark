// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  buildResponse,
  createMockFetch,
  matchPattern,
  type MockFetchOptions,
} from "@/lib/runner/sandbox/fetch";
import type { Fixture } from "@/lib/runner/types";

const fixture = (f: Partial<Fixture> & { url: string }): Fixture => ({
  method: "GET",
  status: 200,
  ...f,
});

function setup(fixtures: Fixture[], extra: Partial<MockFetchOptions> = {}) {
  const delays: number[] = [];
  const requests: [string, string][] = [];
  const track = { inFlight: 0, start: () => track.inFlight++, end: () => track.inFlight-- };
  const fetch = createMockFetch({
    fixtures,
    schedule: (ms, cb) => {
      delays.push(ms);
      const id = setTimeout(cb, 0);
      return () => clearTimeout(id);
    },
    onRequest: (method, path) => requests.push([method, path]),
    track,
    ...extra,
  });
  return { fetch, delays, requests, track };
}

describe("fixture patterns", () => {
  it("matches pathname + search with * wildcards", () => {
    expect(matchPattern("/tides", "/tides")).toBe(true);
    expect(matchPattern("/tides", "/tides?station=a")).toBe(false);
    expect(matchPattern("/tides?station=*", "/tides?station=harbor")).toBe(true);
    expect(matchPattern("/items/*", "/items/4/notes")).toBe(true);
    expect(matchPattern("/a.b", "/axb")).toBe(false);
    expect(matchPattern("/cities?q=new york", "/cities?q=new%20york")).toBe(true);
    expect(matchPattern("/x", "/%E0%A4%A")).toBe(false);
  });
});

describe("mock fetch", () => {
  it("serves JSON and text fixtures with status and headers, and records each request", async () => {
    const { fetch, requests, delays } = setup([
      fixture({ url: "/data", body: { ok: true }, headers: { "x-extra": "1" }, delayMs: 250 }),
      fixture({ url: "/text", body: "plain", status: 201 }),
      fixture({ url: "/typed", body: "<b>", headers: { "Content-Type": "text/html" } }),
    ]);
    const res = await fetch("/data");
    expect(res).toBeInstanceOf(Response);
    expect(res.status).toBe(200);
    expect(res.ok).toBe(true);
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(res.headers.get("x-extra")).toBe("1");
    expect(res.headers.get("x-hoist-mock")).toBe("1");
    expect(await res.json()).toEqual({ ok: true });
    const text = await fetch(new URL("https://api.hoist.test/text"));
    expect([text.status, text.statusText, await text.text()]).toEqual([201, "Created", "plain"]);
    expect(text.headers.get("content-type")).toContain("text/plain");
    expect((await fetch("/typed")).headers.get("content-type")).toBe("text/html");
    expect(delays).toEqual([250, 0, 0]);
    expect(requests).toEqual([
      ["GET", "/data"],
      ["GET", "/text"],
      ["GET", "/typed"],
    ]);
  });

  it("matches methods, honours `times` and falls through in order", async () => {
    const { fetch } = setup([
      fixture({ url: "/retry", status: 503, times: 2 }),
      fixture({ url: "/retry", body: "finally" }),
      fixture({ method: "POST", url: "/retry", status: 201 }),
    ]);
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await fetch("/retry")).status);
    expect(statuses).toEqual([503, 503, 200]);
    expect((await fetch("/retry", { method: "post" })).status).toBe(201);
    expect(
      (await fetch(new Request("https://api.hoist.test/retry", { method: "POST" }))).status,
    ).toBe(201);
  });

  it("answers 404 without a match and rejects other hosts, bad URLs and failures", async () => {
    const { fetch, track } = setup([fixture({ url: "/down", fail: true })]);
    const missing = await fetch("/nope?x=1");
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: "No practice data for GET /nope?x=1" });
    await expect(fetch("https://example.com/x")).rejects.toThrow(/only the practice API/);
    await expect(fetch("http://[bad")).rejects.toThrow(TypeError);
    await expect(fetch("/down")).rejects.toThrow(/simulated a network failure/);
    expect(track.inFlight).toBe(0);
  });

  it("supports 204 responses and fallbacks after fixtures", async () => {
    const fallback = vi.fn((req: { path: string; method: string; body?: string }) =>
      req.path === "/fb" ? { status: 204, body: "ignored" } : null,
    );
    const { fetch } = setup([fixture({ url: "/fixture" })], { fallbacks: () => [fallback] });
    const res = await fetch("/fb", { method: "DELETE", body: "payload" });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(fallback).toHaveBeenCalledWith(
      expect.objectContaining({ method: "DELETE", path: "/fb", body: "payload" }),
    );
    expect((await fetch("/other")).status).toBe(404);
  });

  it("aborts with an AbortError before or while waiting", async () => {
    const { fetch, track } = setup([fixture({ url: "/slow", delayMs: 1000 })]);
    const before = new AbortController();
    before.abort();
    await expect(fetch("/slow", { signal: before.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    const during = new AbortController();
    const pending = fetch("/slow", { signal: during.signal });
    during.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(track.inFlight).toBe(0);
  });

  it("builds responses for null-body statuses", () => {
    expect(buildResponse({ status: 304, body: { a: 1 } }).status).toBe(304);
    expect(buildResponse({}).status).toBe(200);
    expect(buildResponse({ status: 418, body: 5 }).statusText).toBe("");
  });
});
