/**
 * Page side of offline support: when the worker registers, what it warms, the online status
 * hook, the banner wording and the offline page's cached-pages list.
 */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { listablePaths } from "@/components/offline/CachedPages";
import { offlineMessage, offlineSubject, showsOfflineBanner } from "@/components/offline/OfflineUi";
import { currentPageWarmUrls, shouldRegister } from "@/lib/offline/register";
import { useOnlineStatus } from "@/lib/offline/use-online-status";

describe("shouldRegister", () => {
  const base = { production: false, enabled: false, optIn: false, supported: true };
  it("always registers in production when the browser supports workers", () => {
    expect(shouldRegister({ ...base, production: true })).toBe(true);
    expect(shouldRegister({ ...base, production: true, supported: false })).toBe(false);
  });
  it("registers in development only with the env flag or the localStorage opt-in", () => {
    expect(shouldRegister(base)).toBe(false);
    expect(shouldRegister({ ...base, enabled: true })).toBe(true);
    expect(shouldRegister({ ...base, optIn: true })).toBe(true);
    expect(shouldRegister({ ...base, optIn: true, supported: false })).toBe(false);
  });
});

describe("currentPageWarmUrls", () => {
  it("sends the current page and the cacheable resources it loaded", () => {
    const location = {
      href: "http://localhost:3000/lessons/a/b#section-2",
      origin: "http://localhost:3000",
    };
    const entries = [
      { name: "http://localhost:3000/_next/static/chunks/app/layout.js" },
      { name: "http://localhost:3000/sandbox/runtime.js" },
      { name: "http://localhost:3000/api/auth/session" },
      { name: "http://localhost:3000/lessons/a/c?_rsc=x" },
    ];
    expect(currentPageWarmUrls(entries, location, true)).toEqual({
      pages: ["http://localhost:3000/lessons/a/b"],
      assets: [
        "http://localhost:3000/_next/static/chunks/app/layout.js",
        "http://localhost:3000/sandbox/runtime.js",
      ],
    });
  });
});

describe("useOnlineStatus", () => {
  it("follows navigator.onLine through the online and offline events", () => {
    const original = Object.getOwnPropertyDescriptor(Navigator.prototype, "onLine");
    let online = true;
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
    try {
      const { result } = renderHook(() => useOnlineStatus());
      expect(result.current).toBe(true);
      act(() => {
        online = false;
        window.dispatchEvent(new Event("offline"));
      });
      expect(result.current).toBe(false);
      act(() => {
        online = true;
        window.dispatchEvent(new Event("online"));
      });
      expect(result.current).toBe(true);
    } finally {
      delete (navigator as unknown as Record<string, unknown>).onLine;
      if (original) Object.defineProperty(Navigator.prototype, "onLine", original);
    }
  });
});

describe("offline banner wording", () => {
  it("names what keeps working on the current route", () => {
    expect(offlineSubject("/lessons/first-steps/printing")).toBe("this lesson");
    expect(offlineSubject("/projects/constellation-map/build")).toBe("this project");
    expect(offlineSubject("/projects/constellation-map")).toBeNull();
    expect(offlineSubject("/challenges/shout")).toBe("this challenge");
    expect(offlineSubject("/challenges")).toBeNull();
    expect(offlineSubject("/playground")).toBe("the playground");
    expect(offlineSubject("/")).toBeNull();
    expect(offlineSubject(null)).toBeNull();
  });
  it("reads as one sentence either way", () => {
    expect(offlineMessage("/lessons/a/b")).toBe(
      "You're offline. This lesson still works, and your progress is saved on this device.",
    );
    expect(offlineMessage("/learn")).toMatch(
      /^You're offline\. Pages you have already visited still work/,
    );
  });
});

describe("offline banner placement", () => {
  it("is not shown on /offline, whose heading already says it", () => {
    expect(showsOfflineBanner("/offline")).toBe(false);
    expect(showsOfflineBanner("/learn")).toBe(true);
    expect(showsOfflineBanner(null)).toBe(true);
  });
});

describe("listablePaths", () => {
  it("lists learning pages from the cache keys, once each, sorted, without the offline page", () => {
    const origin = "http://localhost:3000";
    expect(
      listablePaths(
        [
          `${origin}/lessons/first-steps/printing`,
          `${origin}/lessons/first-steps/printing?x=1`,
          `${origin}/offline`,
          `${origin}/`,
          `${origin}/dashboard`,
          `${origin}/challenges/shout`,
          "https://other.test/lessons/a/b",
          "nonsense",
        ],
        origin,
      ),
    ).toEqual(["/challenges/shout", "/lessons/first-steps/printing"]);
  });
});
