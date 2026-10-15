import { size, setCell } from "hoist/grid";

// Record first: a list of frames, each saying what to paint.
const frames = [];
for (let x = 0; x < 8; x++) {
  frames.push({ x, colour: "gold" });
  if (x === 5) {
    frames.push({ x, colour: null }); // a step taken back
    frames.push({ x, colour: "tomato" });
  }
}
console.log(`${frames.length} frames recorded`);

// Then replay: frame i is painted i x 150 milliseconds after the start.
size(8, 1);
frames.forEach((frame, index) => {
  setTimeout(() => {
    setCell(frame.x, 0, frame.colour ?? "silver");
  }, (index + 1) * 150);
});
console.log("All the timers are set; the painting happens later.");
