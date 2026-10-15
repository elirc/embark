/**
 * Editor time-to-interactive (milestone 12, SPEC 8: "The editor must be interactive within
 * 2 seconds on a mid-range laptop").
 *
 * Primary profile, asserted (milestone 12, performance round 2; DECISIONS.md): a mid-range
 * laptop is Chromium with the CPU throttled 4x (`Emulation.setCPUThrottlingRate`) and no network
 * throttle. SPEC 8 names a machine, not a connection, and on a 1.6 Mbit/s link the bytes any
 * React + CodeMirror editor needs take longer than 2 s to arrive before a line of script runs.
 *
 * Informative profile, reported and not asserted: the same CPU on a fast-3G-like connection
 * (1.6 Mbit/s down, 750 kbit/s up, 150 ms latency, `Network.emulateNetworkConditions`, the
 * numbers of Lighthouse's mobile throttling), so a regression in download size still shows.
 * `HOIST_PERF_NETWORK=fast3g` asserts the budget on that profile instead (the round-1 reading);
 * `HOIST_PERF_NETWORK=none` skips the informative runs.
 *
 * The clock starts at navigation (`performance.timeOrigin`) and stops when CodeMirror's editable
 * content element exists in the page, caught by a MutationObserver installed before any page
 * script runs. Each page is measured three times, cold cache each time; the median must be inside
 * the budget. After the measurement the test types into the editor and checks the text arrived,
 * so "exists" really means "accepts input".
 *
 * Production server only (see playwright.config.ts). The dev server compiles on first visit, so
 * nothing it measures means anything.
 */
import { expect, test, type Browser } from "@playwright/test";

const BUDGET_MS = 2000;
const RUNS = 3;
const CPU_THROTTLE = 4;
const THROTTLED_NETWORK = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};
type Network = typeof THROTTLED_NETWORK | null;
const PROFILES: { name: string; network: Network; asserted: boolean }[] =
  process.env.HOIST_PERF_NETWORK === "fast3g"
    ? [{ name: "fast 3G", network: THROTTLED_NETWORK, asserted: true }]
    : process.env.HOIST_PERF_NETWORK === "none"
      ? [{ name: "no network throttle", network: null, asserted: true }]
      : [
          { name: "no network throttle", network: null, asserted: true },
          { name: "fast 3G, informative", network: THROTTLED_NETWORK, asserted: false },
        ];

const PAGES = [
  { label: "lesson player", path: "/lessons/first-steps/printing" },
  { label: "project workspace", path: "/projects/constellation-map/build" },
];

declare global {
  interface Window {
    __hoistPerf?: { editorAt?: number; typedAt?: number };
  }
}

interface Sample {
  /** ms from navigation to an editable CodeMirror content element. */
  editorAt: number;
  /** ms from navigation to the typed marker being in the editor's DOM. */
  typedAt: number;
  /** Compressed bytes of JavaScript fetched before the editor appeared. */
  scriptBytes: number;
}

async function sample(
  browser: Browser,
  baseURL: string,
  path: string,
  network: Network,
): Promise<Sample> {
  const context = await browser.newContext();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  if (network) await cdp.send("Network.emulateNetworkConditions", network);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_THROTTLE });

  let scriptBytes = 0;
  let editorSeen = false;
  cdp.on("Network.loadingFinished", (e) => {
    if (!editorSeen) scriptBytes += e.encodedDataLength;
  });

  await page.addInitScript(() => {
    window.__hoistPerf = {};
    const editable = () =>
      document.querySelector<HTMLElement>('.cm-content[contenteditable="true"]');
    const observer = new MutationObserver(() => {
      if (window.__hoistPerf!.editorAt === undefined && editable()) {
        window.__hoistPerf!.editorAt = performance.now();
        observer.disconnect();
      }
    });
    // The init script runs before `<html>` exists, so observe the document node itself.
    observer.observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["contenteditable"],
    });
  });

  try {
    await page.goto(baseURL + path, { waitUntil: "commit" });
    await page.waitForFunction(() => window.__hoistPerf?.editorAt !== undefined, null, {
      timeout: 60_000,
    });
    editorSeen = true;
    const editorAt = (await page.evaluate(() => window.__hoistPerf!.editorAt))!;

    // Prove the editor takes input: type a marker and wait for it in the editor's DOM.
    const marker = "ZQX";
    await page.evaluate((m) => {
      const content = document.querySelector<HTMLElement>('.cm-content[contenteditable="true"]')!;
      const observer = new MutationObserver(() => {
        if (content.textContent?.includes(m)) {
          window.__hoistPerf!.typedAt = performance.now();
          observer.disconnect();
        }
      });
      observer.observe(content, { childList: true, subtree: true, characterData: true });
    }, marker);
    const content = page.locator('.cm-content[contenteditable="true"]').first();
    await content.click();
    await page.keyboard.press("End");
    await page.keyboard.type(marker);
    await expect(content).toContainText(marker, { timeout: 10_000 });
    const typedAt = (await page.evaluate(() => window.__hoistPerf!.typedAt)) ?? editorAt;
    return { editorAt, typedAt, scriptBytes };
  } finally {
    await context.close();
  }
}

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

for (const { name, network, asserted } of PROFILES)
  for (const { label, path } of PAGES) {
    const title = asserted
      ? `${label}: the editor is interactive within ${BUDGET_MS} ms (CPU ${CPU_THROTTLE}x, ${name})`
      : `${label}: time to an interactive editor (CPU ${CPU_THROTTLE}x, ${name})`;
    test(title, async ({ browser, baseURL }) => {
      test.setTimeout(RUNS * 90_000);
      const samples: Sample[] = [];
      for (let i = 0; i < RUNS; i++) samples.push(await sample(browser, baseURL!, path, network));

      const editor = median(samples.map((s) => s.editorAt));
      const typed = median(samples.map((s) => s.typedAt));
      const line =
        `${path} (${name}): editor interactive at ${Math.round(editor)} ms (median of ${RUNS}: ${samples
          .map((s) => Math.round(s.editorAt))
          .join(", ")}), first keystroke shown at ${Math.round(typed)} ms, ` +
        `${Math.round(samples[0]!.scriptBytes / 1024)} KiB transferred before the editor`;
      console.log(line);
      test
        .info()
        .annotations.push({ type: asserted ? "budget" : "informative", description: line });
      if (asserted) {
        expect(editor, `median time to an editable editor on ${path}`).toBeLessThanOrEqual(
          BUDGET_MS,
        );
      }
    });
  }
