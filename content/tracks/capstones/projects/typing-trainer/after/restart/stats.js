// stats.js: pure helpers. Each takes plain values and returns a new value; none touches the page.

// Milestone 1. The passage at index Math.floor(random * list.length). If that passage is
// `current`, the next one instead (after the last comes the first).
export function pickPassage(list, random, current) {
  const index = Math.floor(random * list.length);
  if (list[index] === current) {
    return list[(index + 1) % list.length];
  }
  return list[index];
}

// Milestone 3. One entry per character of `target`: "correct" or "incorrect" for the
// characters typed so far, "pending" for the rest.
export function diffChars(target, typed) {
  return target.split("").map((char, i) => {
    if (i >= typed.length) {
      return "pending";
    }
    return typed[i] === char ? "correct" : "incorrect";
  });
}

// Milestone 4. The percentage of key presses that were right, rounded; 100 before any.
export function accuracy(correct, errors) {
  const total = correct + errors;
  if (total === 0) {
    return 100;
  }
  return Math.round((correct / total) * 100);
}

// Milestone 6. Words per minute, counting every 5 characters as a word, rounded; 0 when no
// time has passed.
export function wpm(chars, seconds) {
  if (seconds <= 0) {
    return 0;
  }
  return Math.round(chars / 5 / (seconds / 60));
}

// Milestone 8. A new list with `score` added: best first (more words per minute, then higher
// accuracy), at most 5 scores.
export function addScore(scores, score) {
  return [...scores, score]
    .sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy)
    .slice(0, 5);
}
