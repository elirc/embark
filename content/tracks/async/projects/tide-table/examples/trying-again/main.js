let attempts = 0;

// Pretends to be a request that fails the first time and works after that.
async function flakyRequest() {
  attempts += 1;
  if (attempts === 1) {
    throw new TypeError("Failed to fetch");
  }
  return "4 tides";
}

const state = { error: "", result: "" };

async function load() {
  state.error = "";
  try {
    state.result = await flakyRequest();
  } catch (error) {
    state.error = "Could not reach the service.";
  }
  console.log(`Attempt ${attempts}:`, state.error || state.result);
}

async function main() {
  await load(); // the first try fails, so the page would show a Retry button
  await load(); // pressing Retry calls load() again
}

main();
