// times.js: clock times as minutes after midnight, and the departures of one service.

// "07:25" becomes 445: the number of minutes after midnight.
export function toMinutes(clock) {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

// 545 becomes "09:05".
export function formatClock(minutes) {
  return clockFormat.format(new Date(minutes * 60_000));
}

// How long until a train leaves. For now it shows the bare number.
export function formatDue(minutes) {
  return `${minutes} min`;
}

// Every departure of a service, from its first train to its last.
export function* departures(service) {
  const last = toMinutes(service.last);
  for (let time = toMinutes(service.first); time <= last; time += service.every) {
    yield {
      time,
      line: service.line,
      to: service.to,
      platform: service.platform ?? "TBA",
      note: service.note ?? "",
    };
  }
}

// Every departure of a service as an array, to look at a whole service at once.
export function listDepartures(service) {
  return [...departures(service)];
}
