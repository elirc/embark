import { BASE_URL } from "hoist/api";

async function getJSON(path) {
  const response = await fetch(`${BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`The service answered with status ${response.status}.`);
  }
  return response.json();
}

async function tryThem() {
  // 1. The server answers, but with an error status.
  const response = await fetch(`${BASE_URL}/tides?station=moon`);
  console.log("Status:", response.status, "OK:", response.ok);

  // 2. The same request through getJSON, which throws for a bad status.
  try {
    await getJSON("/tides?station=moon");
  } catch (error) {
    console.log("Caught:", error.message);
  }

  // 3. No answer at all: fetch itself rejects.
  try {
    await fetch("https://example.com/tides");
  } catch (error) {
    console.log("Caught a", error.name);
  }
}

tryThem();
