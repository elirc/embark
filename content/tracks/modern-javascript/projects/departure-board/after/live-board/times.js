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

const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });

// 0 becomes "Boarding", 1 becomes "in 1 minute" and 25 becomes "in 25 minutes".
export function formatDue(minutes) {
  if (minutes === 0) {
    return "Boarding";
  }
  return relative.format(minutes, "minute");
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
