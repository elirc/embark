// Pretends to be a request that answers after `ms` milliseconds.
function fakeSearch(text, ms) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(`results for "${text}"`);
    }, ms);
  });
}

let latest = 0;

async function show(text, ms) {
  latest += 1;
  const mine = latest;
  const answer = await fakeSearch(text, ms);
  if (mine !== latest) {
    console.log("Ignored", answer, "because a newer search started");
    return;
  }
  console.log("Showing", answer);
}

show("ca", 600); // asked first, answers slowly
show("cap", 100); // asked second, answers quickly
