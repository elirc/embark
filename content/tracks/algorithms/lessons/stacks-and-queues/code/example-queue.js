import { size, setCell } from "hoist/grid";

// Breadth-first preview: spread out from one cell, nearest cells first.
// The queue is an array plus a head index, so taking the next cell is O(1).
const columns = 9;
const rows = 7;
const shades = ["#1b4f72", "#2471a3", "#2e86c1", "#5dade2", "#85c1e9", "#aed6f1", "#d6eaf8"];
size(columns, rows);

const distance = new Map([["4,3", 0]]);
const queue = [[4, 3]];
let head = 0;
while (head < queue.length) {
  const [x, y] = queue[head];
  head++;
  const d = distance.get(`${x},${y}`);
  setCell(x, y, shades[Math.min(d, shades.length - 1)]);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    const key = `${nx},${ny}`;
    if (nx >= 0 && nx < columns && ny >= 0 && ny < rows && !distance.has(key)) {
      distance.set(key, d + 1);
      queue.push([nx, ny]);
    }
  }
}
console.log("cells reached:", head);
