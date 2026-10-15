// parking.js: works out what a stay at the Quayside car park costs.
// Each comment states a rule of the car park. When the code and a comment disagree, the comment is right.

export const FREE_MINUTES = 30;
export const HOURLY_RATE = 2.5;
export const DAY_CAP = 15;

// Turns a clock time such as "09:05" or "9:05" into minutes after midnight: 545.
// Anything that is not a time of day, such as "25:00", "12:60" or "noon",
// throws a RangeError whose message shows the bad text in quotes.
export function toMinutes(clock) {
  if (!/^\d{1,2}:\d{2}$/.test(clock)) {
    throw new RangeError(`${JSON.stringify(clock)} is not a clock time like "09:05".`);
  }
  const hours = Number(clock.slice(0, 2));
  const minutes = Number(clock.slice(3, 5));
  if (hours > 23 || minutes > 59) {
    throw new RangeError(`${JSON.stringify(clock)} is not a clock time like "09:05".`);
  }
  return hours * 60 + minutes;
}

// How long a ticket's stay lasted, in minutes.
export function stayMinutes(ticket) {
  return toMinutes(ticket.out) - toMinutes(ticket.in);
}

// The fee for a stay of `minutes`. A stay of up to FREE_MINUTES (30 minutes included)
// is free. A longer stay pays HOURLY_RATE for every hour it has started, so 61 minutes
// pay for two hours. No stay costs more than DAY_CAP.
export function fee(minutes) {
  if (minutes <= FREE_MINUTES) {
    return 0;
  }
  const hours = Math.ceil(minutes / 60);
  return Math.min(hours * HOURLY_RATE, DAY_CAP);
}

// What a ticket pays. Resident permit holders pay half the fee. Tickets from the
// pay-by-phone app have no permit field at all, and they pay the full fee.
export function price(ticket) {
  const full = fee(stayMinutes(ticket));
  if (ticket.permit?.kind === "resident") {
    return full / 2;
  }
  return full;
}

// What the car park took for a list of tickets: the sum of all their prices.
export function takings(tickets) {
  let total = 0;
  for (let i = 0; i < tickets.length; i++) {
    total += price(tickets[i]);
  }
  return total;
}
