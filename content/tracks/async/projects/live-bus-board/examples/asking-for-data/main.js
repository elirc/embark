import { BASE_URL } from "hoist/api";

async function getJSON(path) {
  const response = await fetch(`${BASE_URL}${path}`);
  console.log(path, "answered", response.status, "and ok is", response.ok);
  if (!response.ok) {
    throw new Error(`The service answered ${response.status}.`);
  }
  return response.json();
}

const stops = await getJSON("/stops");
console.log(stops.map((stop) => stop.name).join(", "));

try {
  await getJSON("/departures?stop=quay");
  console.log("This line is skipped, because getJSON threw.");
} catch (error) {
  console.log("Caught:", error.message);
}
