# Performance engineering

> **Reading time:** 15 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md)
> **Summary:** Set a budget, measure against it, find the real cost, fix that, and keep the budget from slipping back in CI.

Most performance work fails in one of two ways. Either nobody looks at speed until users complain, or someone spends a week shaving microseconds off code that runs once. The fix for both is the same: decide in advance what "fast enough" means, measure against that, and only then optimize the thing the measurement points at.

This chapter walks through that loop using Hoist, where speed is part of the product promise. A learner is supposed to write and run code within 30 seconds of landing on the site. A slow editor breaks that promise.

## Start with a budget

A **performance budget** is a set of numbers the product must stay within. It turns "make it faster" into a yes-or-no question. Without one, every speed debate is opinion against opinion.

SPEC.md gives Hoist three budgets:

| Budget | Target | Where it comes from |
|---|---|---|
| Editor interactive | Within 2 seconds on a mid-range laptop | Section 8, behavior |
| Lighthouse performance score | At least 90 on the landing page and a lesson page | Section 10, acceptance criteria |
| Motion | Under 200 ms, except the pen's drawing animation | Section 8, behavior |

Notice what kind of numbers these are. "Editor interactive within 2 seconds" is a user-centered milestone, not a technical metric. It does not say "JavaScript under 300 KB". It says what the user experiences. That is the right place to start. You then derive technical budgets (bytes, request counts, main-thread time) that you believe will keep the user-centered target true, and you revise them when they stop predicting it.

Two details matter when you turn this into something testable:

1. **Define the device.** "Mid-range laptop" needs a concrete stand-in. Pick a specific machine or a CPU throttling setting in Chrome DevTools, write it in `DECISIONS.md`, and use it every time. A budget measured on your own fast workstation proves nothing.
2. **Define "interactive".** For Hoist, a reasonable definition is: the editor is visible, accepts a keystroke, and that keystroke appears without delay. Write the definition down so that two engineers measure the same thing.

## Measure before you optimize

Guessing where time goes is unreliable, even for experienced engineers. Measure first.

### Lab data and field data

**Lab data** comes from a controlled run: Lighthouse, the DevTools Performance panel, a Playwright script. It is repeatable, which makes it good for catching regressions and comparing two builds.

**Field data** (also called real user monitoring, or RUM) comes from real visitors on real devices and networks. It is noisy, but it is the truth. A page that scores well in the lab can still feel slow to people on older hardware.

You need both. Lab data tells you whether a change made things better or worse. Field data tells you whether the product is actually fast for the people using it. The [observability chapter](06-observability.md) covers how to collect field data without sending anything to a third party.

### Core Web Vitals

Google's **Core Web Vitals** are three field metrics with published "good" thresholds, assessed at the 75th percentile of page loads:

| Metric | Measures | Good |
|---|---|---|
| LCP (Largest Contentful Paint) | When the largest visible content element finishes rendering | At most 2.5 s |
| INP (Interaction to Next Paint) | How long the page takes to visually respond to clicks, taps and key presses, across the visit | At most 200 ms |
| CLS (Cumulative Layout Shift) | How much visible content jumps around unexpectedly | At most 0.1 |

INP is the one Hoist should watch most closely, because the product is an editor. Every keystroke is an interaction. A slow syntax-highlighting pass or a heavy React re-render on each change shows up directly as poor INP.

Lighthouse is a lab tool, so it cannot measure INP directly; it reports Total Blocking Time as a proxy. Treat a good Lighthouse score as necessary but not sufficient.

### Lighthouse and the Performance panel

Lighthouse gives you a score and a list of opportunities. Use it to spot obvious problems (render-blocking resources, oversized images, unused JavaScript) and as the CI gate the spec requires.

The DevTools **Performance panel** is where real diagnosis happens. Record a page load or an interaction and you get a flame chart of the main thread. Long tasks (anything over 50 ms) are marked. Click one and you can see which function calls made it long. Turn on CPU throttling to approximate the budget device.

### Mark your own milestone

Generic metrics do not know what "editor interactive" means for Hoist. The User Timing API lets you mark it yourself:

*Illustrative sketch, not code from the repository.*

```ts
// In the editor component, once CodeMirror has mounted and accepted focus.
export function markEditorInteractive(): void {
  if (performance.getEntriesByName("hoist:editor-interactive").length > 0) return;
  performance.mark("hoist:editor-interactive");
  // Measure from navigation start (time origin) to the mark.
  const m = performance.measure("hoist:time-to-editor", {
    start: 0,
    end: "hoist:editor-interactive",
  });
  console.debug(`editor interactive after ${Math.round(m.duration)} ms`);
}
```

Marks show up in the Performance panel's Timings track, so you can see exactly which work happened before the editor was ready. You can also read them from a Playwright test and fail the build when the measure exceeds the budget on your reference throttling profile. Lab timings in CI are noisy, so compare against a margin or a median of several runs rather than a single sample.

## Know what you ship: bundle analysis

For a JavaScript-heavy app, the biggest load-time lever is usually how much code the browser must download, parse and execute before the user can act. Run a bundle analyzer (for Next.js, the `@next/bundle-analyzer` plugin produces a treemap per route) and look for large modules that are not needed for the first interaction.

In Hoist, the likely heavyweights are:

- **CodeMirror language packs.** JavaScript, HTML and CSS support. Check the treemap carefully: the HTML language pack embeds support for `<script>` and `<style>` content, so it may pull in the other two.
- **acorn, acorn-walk and astring.** The parser and printer used for the loop guard, structure checks and the tracer. They are needed to run code, but not to paint the page.
- **The MiniSearch index.** Built at build time, covering lessons, projects, challenges, 150 or more glossary terms and cheat sheets. It can grow large as content grows, and it is only needed when someone opens search.
- **MDX content.** Compiled lesson prose becomes JavaScript. A long lesson with many embedded components is a real chunk of code.

### Split along user intent

**Code splitting** means breaking the bundle into chunks that load on demand. The useful question is not "what is big?" but "what does the user need first on this route?".

- **The landing page editor** needs CodeMirror with the JavaScript pack, the pen helper and a small runner. It does not need the visualizer, the search index, the HTML pack or the full workspace with file tabs and step drawer. Keep this route lean; it carries the 30-second promise.
- **The workspace and the visualizer** are large and route-specific. Load them with `next/dynamic` or `import()` so they never touch the landing bundle.
- **Language packs** can load lazily. Start the editor with the pack for the current file's language. When the learner opens an `.html` tab, import that pack and swap it in with a CodeMirror `Compartment`, which lets you reconfigure part of the editor state without recreating the editor.
- **Search** should fetch its index when the dialog opens (or when the browser is idle after load), not on page load.

*Illustrative sketch, not code from the repository.*

```ts
import { Compartment } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

export const languageSlot = new Compartment();

export async function setLanguage(view: EditorView, file: string): Promise<void> {
  const ext = file.endsWith(".html")
    ? (await import("@codemirror/lang-html")).html()
    : file.endsWith(".css")
      ? (await import("@codemirror/lang-css")).css()
      : (await import("@codemirror/lang-javascript")).javascript();
  view.dispatch({ effects: languageSlot.reconfigure(ext) });
}
```

### Skeletons and layout shift

When a chunk loads late, something must hold its place. The spec asks for skeleton loaders shaped like the content. This is a CLS decision as much as a visual one. If the skeleton for the editor pane has the same dimensions as the loaded editor, nothing moves when it arrives and CLS stays near zero. A generic spinner in a small box, replaced by a tall editor, pushes everything below it down the page.

Reserve space for anything that loads late: the editor, the preview canvas, images with explicit width and height, and the result pane tabs.

### Fonts

Hoist self-hosts Space Grotesk, IBM Plex Sans and JetBrains Mono through `@fontsource`, so there are no runtime calls to third-party hosts. Self-hosting also removes a DNS lookup and connection to another origin.

Three habits keep fonts cheap:

1. **Load only the weights and subsets you use.** Each weight is a separate file. Import the specific weight files rather than a package's full set.
2. **Set `font-display`.** With `swap`, text renders immediately in a fallback font and switches when the web font arrives. That protects LCP but can cause a visible shift. With `optional`, the browser uses the web font only if it is available almost immediately. Check which value your generated CSS actually contains rather than assuming.
3. **Match fallback metrics.** A fallback font with similar size and line height reduces the shift when the swap happens. Next.js and CSS `size-adjust` can help here.

## Runtime performance

Load time gets the attention, but a learner spends most of their session typing, running and reading output. That is where INP lives.

### Debounce the preview

The spec debounces live preview by 400 ms in dom and canvas modes. Without the debounce, every keystroke would rebuild the iframe, re-run the loop guard transform and re-execute the code. With it, the expensive work happens once the learner pauses. The trade-off is latency: the preview lags by at least 400 ms. That is fine for a preview, and the explicit Run shortcut gives an immediate path when someone wants one.

Make sure the debounce cancels in-flight work too. If a run is still executing when a newer one starts, tear down the old iframe rather than letting two runs compete.

### Survive a console flood

A learner who writes `for (let i = 0; i < 1e6; i++) console.log(i)` will produce a million messages. The spec's acceptance criteria require this to end with a friendly message and a responsive page. Three layers handle it:

1. **Batch in the sandbox.** Buffer console calls inside the worker or iframe and post them to the host in batches (for example, once per animation frame or every few milliseconds), rather than one `postMessage` per call.
2. **Cap what you keep.** Keep the most recent N lines and a count of how many were dropped. Show "N earlier lines hidden". Pick N, record it in `DECISIONS.md`, and test it.
3. **Virtualize what you render.** **Virtualization** means rendering only the rows currently visible in the scroll area, plus a small buffer. A log of 10,000 lines then costs about as much to render as a log of 50.

The [accessibility chapter](04-accessibility-as-engineering.md) adds a fourth concern: the console is a live region, and a flood must not flood the screen reader either.

### Cap the tracer

The visualizer records a snapshot per statement: line, variables per scope, call stack and console so far. Each snapshot holds copies of values, so memory grows with both step count and data size. The spec's 2,000-step cap with a clear message bounds both time and memory. When you design any recorder like this, cap it from day one. Adding a cap after users depend on unbounded behavior is much harder.

### Avoid layout thrash

**Layout thrash** happens when code alternates between reading layout (such as `offsetHeight` or `getBoundingClientRect()`) and writing styles in a loop. Each read after a write forces the browser to recalculate layout synchronously. Resizable panes and the memory view's boxes and arrows are prime suspects. Read all the measurements first, then write all the changes, ideally inside `requestAnimationFrame`.

### Re-render discipline with Zustand

Hoist's workspace state lives in Zustand. Zustand re-renders a component when the value its selector returns changes. That makes selector choice a performance decision.

*Illustrative sketch, not code from the repository.*

```ts
import { useShallow } from "zustand/react/shallow";
import { useWorkspace } from "./store";

// Re-renders on ANY store change: avoid.
// const state = useWorkspace();

// Re-renders only when this file's source changes.
export function useFileSource(path: string): string {
  return useWorkspace((s) => s.files[path] ?? "");
}

// Several fields: compare shallowly so a new object each time
// does not trigger a re-render by itself.
export function useRunStatus() {
  return useWorkspace(useShallow((s) => ({ status: s.runStatus, error: s.lastError })));
}
```

The editor itself should not be a controlled React component that re-renders on every keystroke. Let CodeMirror own the document, and push changes into the store (debounced for autosave). React DevTools' profiler, with "highlight updates" turned on, shows you which components re-render as you type. In a well-built workspace, typing should re-render almost nothing outside the editor.

## Keep the budget in CI

A budget that only gets checked before a launch will drift. Each pull request adds a little weight, and no single change looks guilty. The only reliable defense is automation that fails the build. See [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) for where these checks fit in the pipeline.

**Bundle-size check.** Record the gzipped size of the JavaScript each key route loads (landing, lesson, workspace) and fail the build when a route grows past its limit. Tools such as `size-limit` do this from a config file. Report the diff on the pull request so the author sees the cost of what they added.

**Lighthouse CI.** Run Lighthouse against a production build of the landing page and a lesson page, several times each, and assert on the median. A minimal assertion config looks like this:

```json
{
  "ci": {
    "collect": {
      "url": ["http://localhost:3000/", "http://localhost:3000/lessons/first-steps/printing-with-console-log"],
      "numberOfRuns": 3
    },
    "assert": {
      "assertions": {
        "categories:performance": ["error", { "minScore": 0.9 }],
        "categories:accessibility": ["error", { "minScore": 0.95 }]
      }
    }
  }
}
```

**The editor-interactive measure.** A Playwright test that throttles the CPU, loads the landing page, and reads the `hoist:time-to-editor` measure turns the spec's 2-second promise into a test.

Three rules make these checks livable:

1. **Raise a budget on purpose, never by accident.** If a feature truly needs more bytes, change the limit in the same pull request with a one-line reason. Reviewers can then argue about it.
2. **Expect noise.** Lab timings vary between runs. Use medians, leave a margin, and investigate trends instead of chasing single-run blips.
3. **Fix forward fast.** When the budget fails, the fix is usually small if you catch it on the pull request that caused it. It is large if you catch it three months later.

[Exercise 6](../07-practice/06-performance-budget-in-ci.md) walks you through setting up these checks end to end.

## A word on priorities

Not every slow thing is worth fixing. Ask how often it happens, how many users it touches, and whether it blocks the core loop of write, run, check. A 300 ms delay opening the certificate page matters far less than a 100 ms delay on every keystroke in the editor. Optimize the hot path first, and tell people why you chose it.

## Key takeaways

- Start with a user-centered budget (editor interactive in 2 seconds on a defined mid-range device), then derive technical budgets that keep it true.
- Measure before optimizing: lab data for regressions, field data for truth, and custom `performance.mark` calls for milestones that generic metrics do not understand.
- Split bundles along user intent. Keep the landing editor small and lazy-load the workspace, visualizer, search index and extra language packs.
- Runtime speed is where an editor lives or dies: debounce expensive work, batch and cap console output, virtualize long lists, and use narrow Zustand selectors.
- A budget only holds if CI enforces it, with bundle-size checks and Lighthouse CI on the landing and lesson pages.

## Try it

Pick any web app you work on (or a fresh Next.js app with CodeMirror added). Add a `performance.mark` at the moment the main interactive element is ready, then record a page load in the Performance panel with 4x CPU throttling. Write down the measured time and the three longest tasks before the mark. Run a bundle analyzer and identify one module that is loaded on first paint but not needed until later. Move it behind a dynamic import and measure again. Then follow [Exercise 6: Enforce a performance budget in CI](../07-practice/06-performance-budget-in-ci.md) to make the improvement stick.

## Senior signals

- They write the budget, the reference device and the definition of "interactive" into a decision record before anyone starts optimizing, and they refer back to it in review.
- They attach a before-and-after measurement (a trace, a bundle diff or a Lighthouse median) to every performance pull request instead of describing the change as "faster".
- They put caps on anything that can grow with user input, such as console output, trace steps and search results, at design time rather than after the first incident.

---

Next: [Security fundamentals for web engineers](02-web-security-fundamentals.md)
