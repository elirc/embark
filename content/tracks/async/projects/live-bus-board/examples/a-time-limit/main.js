function timeout(ms) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      reject(new Error(`No answer after ${ms / 1000} seconds.`));
    }, ms);
  });
}

// Resolves with `value` after `ms` milliseconds, like a request that takes that long.
function answerAfter(ms, value) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), ms);
  });
}

const quick = await Promise.race([answerAfter(300, "the quick answer"), timeout(1000)]);
console.log("Won the race:", quick);

try {
  await Promise.race([answerAfter(3000, "the slow answer"), timeout(1000)]);
} catch (error) {
  console.log("Gave up:", error.message);
}
