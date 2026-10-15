// Longest run of equal readings in a row. No readings gives 0.
function longestFlat(readings) {
  if (readings.length === 0) return 0;
  let run = 1;
  let best = 1;
  for (let i = 1; i < readings.length; i++) {
    run = readings[i] === readings[{{previous}}] ? {{grow}} : 1;
    best = Math.{{keep}}(best, run);
  }
  return best;
}

console.log(longestFlat([4, 4, 9, 9, 9, 2]));
