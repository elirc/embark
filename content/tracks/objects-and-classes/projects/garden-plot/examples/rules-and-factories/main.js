class Ticket {
  #seat;
  static sold = 0;

  constructor(seat) {
    this.#seat = seat;
    Ticket.sold += 1;
  }

  get seat() {
    return this.#seat;
  }

  // A factory: builds a ticket from text such as "row 3 seat 7".
  static fromText(text) {
    const parts = text.split(" ");
    return new Ticket(`${parts[1]}-${parts[3]}`);
  }
}

const first = new Ticket("1-4");
const second = Ticket.fromText("row 3 seat 7");
console.log(first.seat, second.seat);
console.log("Tickets sold:", Ticket.sold);

try {
  second.seat = "1-1"; // seat has only a getter
} catch (error) {
  console.log(error.name, "-", error.message);
}
console.log("Still:", second.seat);
