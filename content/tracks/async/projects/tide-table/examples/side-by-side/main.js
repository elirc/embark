// Pretends to be a request that answers with `value` after `ms` milliseconds.
function slowAnswer(value, ms) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), ms);
  });
}

async function oneAfterTheOther() {
  const started = Date.now();
  const first = await slowAnswer("North", 400);
  const second = await slowAnswer("South", 250);
  console.log("One after the other:", first, second, "in", Date.now() - started, "ms");
}

async function together() {
  const started = Date.now();
  const both = await Promise.all([slowAnswer("North", 400), slowAnswer("South", 250)]);
  console.log("Together:", both[0], both[1], "in", Date.now() - started, "ms");
}

async function main() {
  await oneAfterTheOther();
  await together();
}

main();
