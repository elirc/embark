import { test, expect } from "hoist/test";

// The museum's rule: visitors under 12 get in free; everyone else pays 8.
function entryFee(age) {
  return age <= 12 ? 0 : 8;
}

// Bug report: "My son is 12. The sign says under 12 go free,
// but the machine let him in free anyway."

// The report, turned into a test. It fails until someone fixes entryFee.
test("a 12-year-old pays the full fee", () => {
  expect(entryFee(12)).toBe(8);
});

// What already worked gets a test too, so a fix cannot break it.
test("an 11-year-old gets in free", () => {
  expect(entryFee(11)).toBe(0);
});

test("an adult pays the full fee", () => {
  expect(entryFee(40)).toBe(8);
});
