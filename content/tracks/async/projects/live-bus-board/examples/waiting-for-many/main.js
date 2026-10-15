import { BASE_URL } from "hoist/api";

async function getJSON(path) {
  const response = await fetch(`${BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`The service answered ${response.status}.`);
  }
  return response.json();
}

let started = Date.now();
await getJSON("/stops");
await getJSON("/departures?stop=market");
console.log("One after the other:", Date.now() - started, "ms");

started = Date.now();
await Promise.all([getJSON("/stops"), getJSON("/departures?stop=market")]);
console.log("Both at once:", Date.now() - started, "ms");

try {
  await Promise.all([getJSON("/stops"), getJSON("/departures?stop=quay")]);
} catch (error) {
  console.log("Promise.all gave up:", error.message);
}

const results = await Promise.allSettled([getJSON("/stops"), getJSON("/departures?stop=quay")]);
for (const result of results) {
  if (result.status === "fulfilled") {
    console.log("fulfilled with", result.value.length, "stops");
  } else {
    console.log("rejected because", result.reason.message);
  }
}
