const title = document.querySelector("#title");
const ferries = document.querySelector("#ferries");

const timetable = {
  port: "Pebble Quay",
  sailings: [
    { time: "07:40", full: false, minutes: 35 },
    { time: "12:15", full: true, minutes: 40 },
    { time: "18:05", full: false, minutes: 35 },
  ],
};

function sailingRow(sailing) {
  const row = document.createElement("tr");
  const seats = sailing.full ? "Full" : "Seats left";
  for (const text of [sailing.time, seats, `${sailing.minutes} min`]) {
    const cell = document.createElement("td");
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

title.textContent = `Ferries from ${timetable.port}`;
ferries.innerHTML = "";
for (const sailing of timetable.sailings) {
  ferries.append(sailingRow(sailing));
}
console.log("Rows drawn:", ferries.children.length);
