import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "countdown-text",
  track: "the-dom",
  title: "Countdown display",
  difficulty: "easy",
  access: "pro",
  concepts: ["timers", "numbers", "rounding", "string-methods"],
  statement: `A quiz timer works out how many milliseconds are left (a **millisecond** is a thousandth of a second) and shows the time on the page as minutes and seconds, such as \`01:15\`.

Write \`countdownText(msLeft)\` so it returns that text:

- Round **up** to whole seconds, so the display reads \`00:01\` until the time has really run out. \`Math.ceil\` rounds a number up.
- Minutes and seconds each have at least two digits.
- If \`msLeft\` is 0 or less, the timer shows \`00:00\`.

| Call | Returns |
| --- | --- |
| \`countdownText(75000)\` | \`"01:15"\` |
| \`countdownText(4200)\` | \`"00:05"\` |
| \`countdownText(0)\` | \`"00:00"\` |

\`text.padStart(2, "0")\` adds zeros to the front of \`text\` until it is at least two characters long.`,
  functionName: "countdownText",
  starter: `function countdownText(msLeft) {
  const totalSeconds = Math.floor(msLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes + ":" + seconds;
}
`,
  visibleTests: [
    { args: [75000], expected: "01:15" },
    { args: [4200], expected: "00:05" },
    { args: [0], expected: "00:00" },
  ],
  hiddenTests: [
    { args: [1], expected: "00:01", label: "one millisecond left still shows a second" },
    { args: [59001], expected: "01:00", label: "just over 59 seconds" },
    { args: [600000], expected: "10:00", label: "ten whole minutes" },
    { args: [-1500], expected: "00:00", label: "the timer ran past zero" },
    { args: [6000000], expected: "100:00", label: "more than 99 minutes" },
  ],
  solution: `function countdownText(msLeft) {
  if (msLeft <= 0) {
    return "00:00";
  }
  const totalSeconds = Math.ceil(msLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}
`,
  explanation: `Three small decisions make the display feel right:

- **Round up.** With 4,200 ms left, the timer has not reached 4 seconds yet, so it still shows \`05\`. Rounding down would show \`00:00\` while there is still time on the clock.
- **Split with \`Math.floor\` and \`%\`.** \`Math.floor(totalSeconds / 60)\` is the whole minutes, and \`totalSeconds % 60\` is the seconds left over.
- **Pad each part.** \`padStart\` works on strings, so \`String(minutes)\` turns the number into text first. It only adds zeros, never removes digits, so 100 minutes stay \`100\`.

The early \`return\` handles the time running out. A timer that fires a little late can see a negative \`msLeft\`. Without the guard, \`-1500\` would round up to \`-1\` second and the display would read \`-1:-1\`.`,
  alternative: {
    code: `function countdownText(msLeft) {
  const totalSeconds = Math.max(0, Math.ceil(msLeft / 1000));
  const two = (n) => (n < 10 ? "0" + n : String(n));
  return two(Math.floor(totalSeconds / 60)) + ":" + two(totalSeconds % 60);
}
`,
    note: "Math.max(0, ...) replaces the early return: any negative count becomes 0. A tiny arrow function adds the leading zero by hand, which shows what padStart does for you.",
  },
});
