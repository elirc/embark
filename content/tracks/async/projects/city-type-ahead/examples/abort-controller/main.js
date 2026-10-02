import { BASE_URL } from "hoist/api";

async function searchCities(query, signal) {
  const response = await fetch(`${BASE_URL}/cities?q=${query}`, { signal: signal });
  return response.json();
}

async function tryIt(query, cancel) {
  const controller = new AbortController();
  const answer = searchCities(query, controller.signal);
  if (cancel) {
    controller.abort();
  }
  try {
    console.log(query, "->", await answer);
  } catch (error) {
    console.log(query, "->", error.name);
  }
}

async function main() {
  await tryIt("li", false);
  await tryIt("ma", true);
}

main();
