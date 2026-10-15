// parking.test.js: the car park's tests. Add a test for every bug you fix, so it cannot come back.
// Hoist runs main.js first, then runs these tests one at a time.
import { test, expect } from "hoist/test";
import { toMinutes, stayMinutes, fee, price, takings } from "./parking.js";

// Makes a ticket for a test. Without `extra`, it is a pay-by-phone ticket with no permit.
function ticket(start, end, extra = {}) {
  return { plate: "TEST 1", in: start, out: end, ...extra };
}

// The only test the car park had before the bug reports came in.
test("a resident pays half the fee", () => {
  const resident = ticket("10:00", "12:00", { permit: { kind: "resident" } });

  expect(price(resident)).toBe(2.5);
});

// Write your tests below this line.

test("a stay of exactly 30 minutes is free", () => {
  expect(fee(30)).toBe(0);
});

test("a stay of 70 minutes pays for two started hours", () => {
  expect(fee(70)).toBe(5);
});

test("a ticket with no permit pays the full fee", () => {
  const phoneTicket = ticket("10:00", "11:00");

  expect(price(phoneTicket)).toBe(2.5);
});

test("a time with a one-digit hour is read correctly", () => {
  expect(toMinutes("9:05")).toBe(545);
});

test("the takings include every ticket", () => {
  const tickets = [ticket("10:00", "11:00"), ticket("12:00", "14:00")];

  expect(takings(tickets)).toBe(7.5);
});

test("an hour past 23 is not a time", () => {
  expect(() => toMinutes("25:00")).toThrow(RangeError);
});

test("text that is not a time is refused", () => {
  expect(() => toMinutes("noon")).toThrow(RangeError);
});
