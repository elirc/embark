# Exercise 5: Audit the editor for accessibility

> **Level:** 2 Intermediate
> **Time:** 4 to 6 hours
> **Draws on:** [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md)
> **Summary:** Audit a code editor page with automated tools and by hand, and map every finding to a WCAG criterion.

## Goal

Build a page that looks like a slice of Hoist's workspace (a CodeMirror 6 editor, a console that announces output, and a resizable divider), then audit it three ways: automatically with axe in Playwright, by keyboard, and with a screen reader. Record each finding against a WCAG 2.2 success criterion, and fix at least two.

## Background

The spec sets WCAG 2.2 AA as the bar and names the places an editor-centered product is most likely to fail:

- A code editor captures Tab to indent. Programmers expect that, but it can trap keyboard users, failing 2.1.2 No Keyboard Trap. The spec's answer: Esc, then Tab, moves focus out, and the page says so.
- Console output appears without a focus change. Unless it is a live region, a screen reader user never hears it (see 4.1.3 Status Messages).
- Panes resize by drag and by keyboard. A drag-only divider does not exist for keyboard users.
- axe must report no serious or critical issues on any route, and the first project must be completable by keyboard and with a screen reader.

Automated tools reliably catch things like missing labels, low contrast and invalid ARIA. They cannot judge whether the experience makes sense, which is why the manual passes are not optional.

## Constraints

- A scratch project with one HTML page, CodeMirror 6 (`codemirror` and `@codemirror/lang-javascript`) and a bundler such as Vite.
- Playwright with `@axe-core/playwright`.
- The page has a labelled editor, a Run button, a console region and a divider that works with mouse and keyboard.
- Test with at least one real screen reader: NVDA or Narrator on Windows, VoiceOver on macOS or iOS, or TalkBack on Android.
- Cite each finding's success criterion by number and name, looked up in WCAG 2.2, not guessed.

## Steps

1. **Build the page.** Label the editor's content area with `aria-labelledby`. The Run button can evaluate code with a `Function` call in `try`/`catch` for this exercise (this page is not a sandbox) and append results to the console.

2. **Make the console a live region** with `role="log"` (polite by default). Decide what happens on a flood: announcing a thousand lines helps nobody. One option is to announce a summary such as "12 lines of output".

3. **Build the divider** using the window splitter pattern from the WAI-ARIA Authoring Practices: `role="separator"`, `aria-orientation`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `tabindex="0"`, an accessible name and arrow-key handling.

4. **Add the Tab escape.** Configure Tab to indent. Recent CodeMirror versions include a tab focus mode for escaping; check whether yours does and verify it, rather than assume. If not, add it. Put visible help text near the editor explaining the escape and link it with `aria-describedby`.

5. **Run axe in Playwright** in several states: on load, after running code, with an error in the console, and in dark mode if you have one.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import { test, expect } from "@playwright/test";
   import AxeBuilder from "@axe-core/playwright";

   test("editor page has no serious or critical axe violations", async ({ page }) => {
     await page.goto("/");
     await page.getByRole("button", { name: "Run" }).click();
     const results = await new AxeBuilder({ page }).analyze();
     const blocking = results.violations.filter(
       (v) => v.impact === "serious" || v.impact === "critical",
     );
     expect(blocking).toEqual([]);
   });
   ```

6. **Do the keyboard pass.** Without a mouse, Tab from the address bar. Can you reach every control? Is focus always visible (2.4.7 Focus Visible) and never hidden behind something (2.4.11 Focus Not Obscured (Minimum))? Can you enter the editor, indent with Tab, leave with Esc then Tab, run code and resize the panes?

7. **Do the screen reader pass.** Is the editor announced with its name and escape hint? Is console output announced after Run? Does the divider announce its role and value? Is an error announced clearly?

8. **Write the findings.** For each: what you did, what happened, what should happen, the criterion, severity (blocker, serious, minor) and a suggested fix. Fix at least two and re-test.

## Acceptance criteria

- [ ] The page has a labelled CodeMirror 6 editor, a Run button, a `role="log"` console and a keyboard-operable divider.
- [ ] A Playwright test runs axe in at least two page states and fails on any serious or critical violation.
- [ ] The axe test passes after your fixes.
- [ ] Esc then Tab moves focus out of the editor, proven by a test or a recorded manual check.
- [ ] Visible help text explains the escape and is linked to the editor with `aria-describedby`.
- [ ] The findings list has at least five entries, each with criterion number and name, severity and fix.
- [ ] At least two findings are fixed, with before and after recorded.

## Stretch goals

- Automate the escape check: focus the editor, press Escape then Tab, and assert the next control has focus.
- Check the page at 360 px wide and at 400% zoom against 1.4.10 Reflow.
- Generate a text description of a canvas preview from a list of recorded drawing calls, as the spec describes for `hoist/pen`.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Automated coverage | No axe run | axe on page load | axe in several states, failing CI on serious or critical issues |
| Keyboard access | Controls unreachable | All reachable; escape works | Escape is discoverable, focus order logical, behavior tested |
| Screen reader experience | Not tested | Tested; major issues noted | Announcements concise, including during output floods |
| Divider | Mouse only | Keyboard operable | Full splitter pattern: role, value, name, keys, remembered size |
| Findings quality | Vague list | Criterion and severity per finding | Reproducible, prioritized, fixable without asking you |
| Fixes | None | Two fixed | Verified by re-test, each guarded by a regression test |

## Reflection questions

1. Which findings did axe catch, and which needed a human? What does that say about where automated checks belong in your [testing strategy](../03-quality/01-testing-strategy.md)?
2. Capturing Tab helps most users and can trap some. How would you explain that trade-off to a product manager?
3. What was the most surprising thing the screen reader said, or failed to say?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
