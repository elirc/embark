// A ferry timetable kept as minutes after midnight: easy to add to and compare.
const sailings = [375, 410, 545, 1260];

function toMinutes(clock) {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

console.log(toMinutes("06:15"), toMinutes("21:00"));
console.log("Is 09:05 after 06:50?", toMinutes("09:05") > toMinutes("06:50"));

// Intl.DateTimeFormat writes a moment as a clock time. new Date(ms) is that many
// milliseconds after midnight UTC on 1 January 1970, so with timeZone "UTC" the
// clock shows exactly the minutes we gave it.
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

for (const minutes of sailings) {
  console.log(minutes, "->", clock.format(new Date(minutes * 60_000)));
}

// The same moment in an American format, with a 12-hour clock.
const american = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
console.log(american.format(new Date(1260 * 60_000)));
