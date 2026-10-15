import { defineChallenge } from "@/lib/content/define";

const form = [{ id: "name" }, { id: "email" }, { id: "send" }];
const withDisabled = [
  { id: "name" },
  { id: "email", disabled: true },
  { id: "phone" },
  { id: "send", disabled: true },
];

export default defineChallenge({
  id: "next-focus",
  track: "the-dom",
  title: "Where does Tab go next?",
  difficulty: "medium",
  access: "pro",
  concepts: ["keyboard-events", "forms", "arrays", "remainder", "conditionals"],
  statement: `A pop-up dialog keeps keyboard focus inside itself: pressing Tab on its last control goes back to its first one, and Shift+Tab on the first goes to the last. Disabled controls are skipped.

\`elements\` lists the dialog's controls in page order, as objects such as \`{ id: "email" }\` or \`{ id: "send", disabled: true }\`. A missing \`disabled\` means the control is enabled.

Write \`nextFocus(elements, currentId, backwards)\` so it returns the \`id\` of the control that gets focus next:

- \`backwards\` is \`false\` for Tab (move forwards) and \`true\` for Shift+Tab (move backwards);
- moving past either end wraps round to the other end;
- when \`currentId\` is \`null\` (nothing inside has focus yet), Tab goes to the first enabled control and Shift+Tab to the last;
- when no control is enabled, return \`null\`.

| Call | Returns |
| --- | --- |
| \`nextFocus(form, "name", false)\` | \`"email"\` |
| \`nextFocus(form, "send", false)\` | \`"name"\` |
| \`nextFocus(form, "name", true)\` | \`"send"\` |

Here \`form\` is \`[{ id: "name" }, { id: "email" }, { id: "send" }]\`.`,
  functionName: "nextFocus",
  starter: `function nextFocus(elements, currentId, backwards) {
  // 1. Keep only the enabled controls.
  // 2. Find where currentId is among them.
  // 3. Step one place forwards or backwards, wrapping round at the ends.
  const index = elements.findIndex((element) => element.id === currentId);
  return elements[index + 1].id;
}
`,
  visibleTests: [
    { args: [form, "name", false], expected: "email" },
    { args: [form, "send", false], expected: "name" },
    { args: [form, "name", true], expected: "send" },
  ],
  hiddenTests: [
    { args: [form, "email", true], expected: "name", label: "Shift+Tab from the middle" },
    { args: [withDisabled, "name", false], expected: "phone", label: "skips a disabled control" },
    { args: [withDisabled, "phone", false], expected: "name", label: "skips a disabled control at the end, then wraps" },
    { args: [withDisabled, "name", true], expected: "phone", label: "wraps backwards past a disabled control" },
    { args: [form, null, false], expected: "name", label: "nothing focused yet, Tab" },
    { args: [withDisabled, null, true], expected: "phone", label: "nothing focused yet, Shift+Tab" },
    {
      args: [[{ id: "ok" }, { id: "cancel", disabled: true }], "ok", false],
      expected: "ok",
      label: "only one enabled control keeps focus",
    },
    {
      args: [[{ id: "a", disabled: true }], null, false],
      expected: null,
      label: "nothing can take focus",
    },
  ],
  solution: `function nextFocus(elements, currentId, backwards) {
  const enabled = elements.filter((element) => !element.disabled);
  if (enabled.length === 0) {
    return null;
  }
  const index = enabled.findIndex((element) => element.id === currentId);
  if (index === -1) {
    return backwards ? enabled[enabled.length - 1].id : enabled[0].id;
  }
  const step = backwards ? -1 : 1;
  const next = (index + step + enabled.length) % enabled.length;
  return enabled[next].id;
}
`,
  explanation: `Filter first, then count. Once the disabled controls are gone, "skip disabled controls" needs no special handling: the next control in \`enabled\` is always one that can take focus. \`!element.disabled\` treats a missing \`disabled\` (\`undefined\`) as enabled.

The wrap-round is the remainder trick: adding \`enabled.length\` before \`%\` keeps a step back from position \`0\` from going negative, because \`-1 % 3\` is \`-1\` in JavaScript.

\`findIndex\` returns \`-1\` when \`currentId\` is \`null\`, which is exactly the "nothing focused yet" case. In a page, this runs in a \`keydown\` listener for \`"Tab"\`, which calls \`event.preventDefault()\` and then \`.focus()\` on the element with the returned id.`,
  alternative: {
    code: `function nextFocus(elements, currentId, backwards) {
  const order = backwards ? [...elements].reverse() : elements;
  const enabled = order.filter((element) => element.disabled !== true);
  if (enabled.length === 0) {
    return null;
  }
  const index = enabled.findIndex((element) => element.id === currentId);
  return enabled[(index + 1) % enabled.length].id;
}
`,
    note: "Going backwards is going forwards through the reversed list, so reverse a copy and only ever step forwards. When nothing is focused, index is -1 and index + 1 lands on the first control of whichever direction you are going.",
  },
});
