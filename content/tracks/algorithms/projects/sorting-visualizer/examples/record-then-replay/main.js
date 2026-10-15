const line = document.querySelector("#line");
const note = document.querySelector("#note");

// The work: walk from the right end to the left, swapping each pair that is out of order.
// It calls onStep after every pair it looks at, but knows nothing about the page.
function smallestToFront(items, onStep = () => {}) {
  for (let i = items.length - 1; i > 0; i--) {
    if (items[i] < items[i - 1]) {
      [items[i - 1], items[i]] = [items[i], items[i - 1]];
    }
    onStep(i - 1, i);
  }
  return items;
}

// 1. Record: run the work once, keeping a copy of the list after every step.
const work = [7, 4, 9, 1, 5];
const frames = [];
smallestToFront(work, (a, b) => {
  frames.push({ a, b, items: [...work] });
});
note.textContent = `Recorded ${frames.length} frames in no time at all. Now playing them back.`;

// 2. Replay: show one frame every 700 milliseconds, then stop the interval.
let position = 0;
const timer = setInterval(() => {
  const frame = frames[position];
  const shown = frame.items.map((n, k) => (k === frame.a || k === frame.b ? `[${n}]` : `${n}`));
  line.textContent = shown.join(" ");
  position += 1;
  if (position === frames.length) {
    clearInterval(timer);
    note.textContent = "Done: the smallest number has reached the front.";
  }
}, 700);
