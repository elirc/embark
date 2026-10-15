// A peak is an item that is bigger than both of its neighbours.
// The first and last items have only one neighbour, so they are never peaks.
function countPeaks(heights) {
  let peaks = 0;
  for (let i = 1; i < heights.length - 1; i++) {
    if (heights[i] >= heights[i - 1] && heights[i] >= heights[i + 1]) {
      peaks++;
    }
  }
  return peaks;
}

console.log(countPeaks([1, 3, 2, 5, 4]));
