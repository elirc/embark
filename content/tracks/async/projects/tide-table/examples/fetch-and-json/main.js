import { BASE_URL } from "hoist/api";

async function showStations() {
  const response = await fetch(`${BASE_URL}/stations`);
  console.log("Status:", response.status, "OK:", response.ok);

  const stations = await response.json();
  console.log("Stations:", stations.length);
  for (const station of stations) {
    console.log(station.id, "is called", station.name);
  }
}

console.log("Asking for the stations...");
showStations();
console.log("This line runs before the answer arrives.");
