// main.js: prints Monday's tickets at the Quayside car park, then runs your tests.
// This file is locked. A ticket that throws an error prints its stack trace, and the till carries on.
import { stayMinutes, price, takings } from "./parking.js";
import "./parking.test.js";

// Monday's tickets. The pay-by-phone app writes its own tickets, with no permit field.
const MONDAY = [
  { plate: "KX19 RTA", in: "08:10", out: "08:40", permit: { kind: "visitor" } },
  { plate: "BD63 LMV", in: "08:45", out: "09:55", permit: { kind: "visitor" } },
  { plate: "YF70 PNU", in: "07:30", out: "17:50", permit: { kind: "resident" } },
  { plate: "LR15 OWD", in: "9:05", out: "11:20" },
  { plate: "WM68 KZE", in: "12:00", out: "13:00", permit: { kind: "visitor" } },
  { plate: "SN21 HUB", in: "14:15", out: "16:45", permit: { kind: "visitor" } },
];

function dollars(amount) {
  return `$${amount.toFixed(2)}`;
}

// Prints one line of the report. If working it out throws, prints the stack trace instead.
function line(label, work) {
  try {
    console.log(`${label}: ${work()}`);
  } catch (error) {
    console.log(`${label}: failed`);
    console.log(error.stack);
  }
}

console.log("QUAYSIDE CAR PARK, MONDAY");
for (const ticket of MONDAY) {
  line(`${ticket.plate}, ${ticket.in} to ${ticket.out}`, () => {
    return `${stayMinutes(ticket)} min, ${dollars(price(ticket))}`;
  });
}
line("Takings", () => `${dollars(takings(MONDAY))} from ${MONDAY.length} tickets`);
console.log("");
