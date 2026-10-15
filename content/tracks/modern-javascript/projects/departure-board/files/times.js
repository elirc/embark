// times.js: clock times as minutes after midnight, and the departures of one service.

// "07:25" becomes 445: the number of minutes after midnight.
export function toMinutes(clock) {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

// 545 should become "09:05". For now it shows the bare number.
export function formatClock(minutes) {
  return String(minutes);
}

// How long until a train leaves. For now it shows the bare number.
export function formatDue(minutes) {
  return `${minutes} min`;
}

// Every departure of a service, from its first train to its last. A later step fills it in.
export function* departures(service) {}

// Every departure of a service as an array, to look at a whole service at once.
export function listDepartures(service) {
  return [...departures(service)];
}
