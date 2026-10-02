# Accessibility as engineering

> **Reading time:** 14 minutes
> **Prerequisites:** None
> **Summary:** Treat WCAG 2.2 AA as a set of testable engineering requirements, and learn how to meet them in the hardest place in Hoist: a code editor with live output.

Accessibility is often filed under "polish", something to fix in a final sprint. That framing produces bad results, because the hard accessibility problems are architectural. Whether a code editor traps keyboard users, whether a console floods a screen reader, whether a drag-and-drop puzzle can be solved without a mouse: these are decisions you make when you design the component, not when you add labels at the end.

Hoist's spec sets the target as WCAG 2.2 level AA, with Lighthouse accessibility at 95 or more and axe reporting no serious or critical issues on any route. It also requires that the full first project be completable by keyboard and with a screen reader. This chapter treats those as requirements in the same sense as "the API returns 400 on a bad body": specific, testable and owned by engineering.

## WCAG in one paragraph

The **Web Content Accessibility Guidelines** (WCAG) are organized into numbered **success criteria**, each with a conformance level: A, AA or AAA. "Meets 2.2 AA" means every A and AA criterion in version 2.2 holds. Each criterion is phrased as a testable statement. That is what makes WCAG usable as an engineering spec: you can write a test, or a manual check procedure, for each one.

## Semantic HTML first

The single most effective accessibility technique is using the right HTML element. A `<button>` is focusable, activates with Enter and Space, and announces itself as a button, all for free. A `<div onClick>` does none of that until you rebuild it by hand, and you will probably miss something.

The rule of thumb:

1. Use the native element if one exists: `button`, `a`, `input`, `select`, `nav`, `main`, `h1` to `h6`, `ul`, `table`.
2. Use a well-tested primitive library for patterns HTML lacks. Hoist uses Radix UI for dialogs, tabs, tooltips and menus.
3. Use **ARIA** (Accessible Rich Internet Applications attributes) only to fill the remaining gaps: naming something, describing a state, or creating a pattern no element provides.

ARIA changes what assistive technology announces. It does not add behavior. `role="button"` on a `div` makes a screen reader call it a button, but it still will not respond to the keyboard. Wrong ARIA is worse than none, because it makes a promise the element does not keep.

## Focus: visible and not obscured

Keyboard users need to see where they are.

**2.4.7 Focus Visible (AA)** requires a visible focus indicator. Do not remove outlines without replacing them. Use `:focus-visible` so the ring appears for keyboard navigation and not on every mouse click.

**2.4.11 Focus Not Obscured (Minimum) (AA)** is new in WCAG 2.2. When an element gets focus, it must not be entirely hidden by content the author created. Sticky elements are the usual cause. Hoist has two: the site header and, below 900 px, the sticky Check button at the bottom of the workspace. Tab down through a long instructions pane and the focused link can slide under the Check button.

The fix is mostly CSS. `scroll-padding-top` and `scroll-padding-bottom` on the scroll container, set to the heights of the sticky header and sticky button, make the browser keep focused elements clear of them when it scrolls them into view. Test it by tabbing through a long step at 360 px wide.

## Contrast as a unit test

**1.4.3 Contrast (Minimum)** requires 4.5:1 for normal text and 3:1 for large text (roughly 24 px regular or 19 px bold). **1.4.11 Non-text Contrast** requires 3:1 for the visual parts of UI components, such as input borders and focus indicators, and for meaningful graphics.

Hoist defines every color as a token with light and dark values, and the spec requires a unit test that checks every text and background pair. This is a good example of turning an accessibility rule into code:

*Illustrative sketch, not code from the repository.*

```ts
function channel(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// In the test: for each [fg, bg, minimum] pair in each theme
// expect(contrast(fg, bg)).toBeGreaterThanOrEqual(minimum);
```

Running a test like this teaches you things about your palette. The light-theme accent, signal yellow `#E0A800`, comes out at roughly 2:1 against the light background `#FAF7F2`. That fails as text and also fails the 3:1 requirement for UI components, so it cannot be the only thing that marks a focus ring or an input border in the light theme. It works well as a fill behind dark text, where the contrast is high. The test makes that a fact instead of an argument.

## Target size

**2.5.8 Target Size (Minimum) (AA)**, also new in 2.2, requires pointer targets of at least 24 by 24 CSS pixels, or enough spacing around smaller targets, with some exceptions such as links inside a sentence. Small icon buttons in dense UIs are the usual failures: file tab close buttons, step drawer toggles, visualizer controls. Give each icon button a 24 px minimum hit area even if the icon itself is smaller.

## The code editor problem

**2.1.2 No Keyboard Trap (A)** says that if keyboard focus can move into a component, it must be able to move out using the keyboard, and if that needs anything other than standard keys, the user must be told how.

A code editor wants Tab for indentation. If Tab inserts an indent, Tab no longer moves focus, and a keyboard user who enters the editor cannot leave it. That is a trap.

Hoist's answer, set in the spec's shortcut table, is **Esc, then Tab**: pressing Escape tells the editor that the next Tab should move focus instead of indenting. Three details make this work:

1. **Say so.** The editor's accessible description, read when it receives focus, should include something like "Press Escape then Tab to leave the editor." Show the same hint visibly near the editor, and list it under the `?` shortcut help.
2. **Use the editor's own support if it has it.** Recent CodeMirror 6 versions include a tab-focus mode for this purpose, but behavior has changed across versions. Check the version you use and write a test, or implement it as a small keymap yourself.
3. **Do not break Escape elsewhere.** Escape also closes autocomplete and search panels. Escape should only arm the focus escape when nothing else consumed it.

Test it with a keyboard-only end-to-end test: tab into the editor, type, press Escape, press Tab, assert that focus is on the next control.

## Live regions for console output

Visual users see console output appear. Screen reader users hear nothing unless the output is in a **live region**: an element whose changes the screen reader announces. The spec requires the console to be one.

Use `aria-live="polite"`, which waits until the user is idle rather than interrupting. Make sure the region exists in the DOM before content is added to it; some screen readers ignore regions that are inserted already filled.

The danger is the console flood. If a learner logs ten thousand lines, a naive live region tries to announce all of them. Batch announcements: after a run, announce a summary ("Run finished, 3 lines of output" or "Run finished, 10,000 lines, showing the last 500") and let the user move into the console to read lines. The visual console and the announced text do not have to be the same element. A visually hidden live region that receives short summaries often works better than making the full log live. The [performance chapter](01-performance.md) covers the matching visual cap.

**4.1.3 Status Messages (AA)** covers check results. "Task passed" or "Check failed: expected 4 move calls, found 3" must be announced without moving focus. Put these in a `role="status"` region (which is polite by default). Reserve `role="alert"` for genuine errors that need immediate attention.

## Focus management

When the screen changes, decide where focus goes. If you do not, it often lands on `<body>` and a screen reader user loses their place.

- **Route changes.** Next.js's App Router announces the new page title on client-side navigation. For in-page changes, move focus yourself.
- **Step navigation.** When the learner moves to the next project step (with the button or Alt + Right), move focus to the new step's heading, with `tabIndex={-1}` on the heading so it can receive focus without entering the tab order.
- **Dialogs.** Radix's modal dialog traps focus inside the dialog while it is open and returns focus to the trigger when it closes. That trap is allowed: Escape closes the dialog, so the user can always leave with a standard key. This is the difference between a managed modal and a 2.1.2 failure.
- **After a check fails,** keep focus where it is and announce the result. Moving focus to the error message is tempting but disorienting when it happens on every attempt.

## Canvas needs a text alternative

A canvas is a bitmap. A screen reader sees nothing inside it. The spec requires canvas previews to carry a text description generated from the recorded helper calls.

This is a nice piece of design, because the data already exists. The `hoist/pen` and `hoist/grid` helpers record their calls so the checker can assert on them. The same record can produce a description: "Pen drew 4 lines, 100 pixels each, turning right 90 degrees after each, in yellow, ending where it started." Generate the text in the host from the recorded calls the sandbox sends back, and render it next to the preview frame, linked to it, in the host's DOM. Keep it short; summarize patterns rather than listing every call. Unit-test the summarizer with recorded call fixtures.

## Keyboard-only code ordering

The code-ordering exercise asks learners to drag shuffled lines into order, and the spec requires every exercise type to work by keyboard alone. WCAG 2.2 also adds **2.5.7 Dragging Movements (AA)**: any drag operation needs a single-pointer alternative that does not require dragging.

Two patterns work, and you can offer both:

1. **Move buttons.** Each line has "Move up" and "Move down" buttons (and "Indent" and "Outdent" where indentation matters). Simple, discoverable and works for pointer users who cannot drag precisely.
2. **Grab, move, drop.** Focus a line, press Space to pick it up, use the arrow keys to move it, press Space to drop or Escape to cancel. Announce each step in a live region: "Picked up line 3. Moved to position 2 of 6. Dropped at position 2."

Whichever you build, keep focus on the moved line after it moves. Losing focus after each move makes the exercise unusable.

## Reduced motion

Some people get dizzy or distracted by motion. Hoist honors both the `prefers-reduced-motion` media query and an in-app setting. Combine them in one place: set a data attribute on the root element when either applies, and make every transition and animation check it. The pen's drawing animation should skip to the finished drawing. The visualizer's play mode can still step, but without sliding transitions. The spec's 200 ms motion limit keeps most motion short anyway.

## Resizable panes by keyboard

The workspace's three panes resize by drag and by keyboard. The divider between two panes is a **window splitter**, and ARIA has a pattern for it: a focusable element with `role="separator"`, `aria-orientation`, and `aria-valuenow`, `aria-valuemin` and `aria-valuemax` describing the position. Arrow keys move it in steps, and Home and End jump to the extremes. Give it an accessible name such as "Resize editor and preview". This also satisfies 2.5.7 for pointer users who cannot drag, if you add a click target or menu that sets preset sizes.

## Auditing: automated, manual and assistive technology

No single method finds everything. Combine four:

1. **Automated checks.** Run axe through Playwright on every route in CI and fail on serious or critical issues, as the spec requires. Automated tools reliably catch things like missing labels, contrast failures on static text, and invalid ARIA. They cannot judge whether focus order makes sense, whether an announcement is useful, or whether a keyboard user can finish a task. Treat a clean axe run as a floor.
2. **Manual keyboard pass.** Unplug the mouse. Complete a lesson and the first project. Note every place focus disappears, jumps unexpectedly, gets stuck, or is hidden behind a sticky element.
3. **Screen reader smoke test.** Use NVDA on Windows and VoiceOver on macOS. Run a short script: land on a lesson, run an example, hear the output, fail a check, hear the message, pass it, move to the next step. Screen readers and browsers differ, so test the combinations your users are likely to have.
4. **Zoom and reflow.** Zoom to 200%, then to 400%. **1.4.10 Reflow (AA)** requires content to work at 320 CSS pixels wide without two-dimensional scrolling (except for content that needs it, such as the code editor itself). The 360 px workspace requirement gets you close; check 320 too.

Record manual results in `PROGRESS.md`, as the spec asks for recorded manual checks. [Code review](../03-quality/05-code-review.md) is a good place to ask "how does this work by keyboard?" for every new interactive component, and [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) explains where the end-to-end keyboard tests sit.

## Key takeaways

- WCAG 2.2 AA is a list of testable criteria; treat each as an engineering requirement with an owner and a test, not as end-of-project polish.
- Semantic HTML first, a tested primitive library second, ARIA only to fill gaps; ARIA changes announcements, not behavior.
- A code editor must offer and announce a way out of Tab capture (Esc, then Tab in Hoist), or it fails No Keyboard Trap.
- Live regions must be batched and summarized, so a console flood does not flood the screen reader; check results go in a status region without moving focus.
- Automated axe runs are a floor; keyboard passes, screen reader smoke tests and reflow checks at 320 CSS px catch what tools cannot.

## Try it

Take any web page with a rich interactive widget (a code editor, a drag-and-drop list, a carousel). Without touching the mouse, try to reach the widget, use it, and leave it. Write down every point where you got stuck or lost focus. Then turn on a screen reader and repeat. Finally, run axe on the page and compare: which of your findings did the tool catch, and which did it miss? [Exercise 5: Audit the editor for accessibility](../07-practice/05-accessible-editor-audit.md) gives you a structured version of this audit for Hoist's workspace.

## Senior signals

- They raise keyboard and screen reader behavior in the design review of a new component, before any code exists, and write the expected keys and announcements into the design.
- They turn accessibility rules into automated tests where possible (token contrast, axe on every route, keyboard-only flows in Playwright) and record manual checks where automation cannot reach.
- They can explain which WCAG criterion a fix addresses and why it is allowed, for example why a modal's focus trap is acceptable but an editor's Tab capture is not.

---

Next: [Offline and resilience](05-offline-and-resilience.md)
