// Library desk: the loans desk of a small neighbourhood library
// Days are numbered from the day the library opened, so day 120 is its 120th day.
import { render } from "hoist/card";

const LOAN_DAYS = 14; // how many days a loan lasts
const MAX_LOANS = 3; // how many books one member may have at once
const TODAY = 120; // the day on the desk calendar

const BOOKS = [
  { id: "b1", title: "The Salt Road", author: "Ines Moro", copies: 2 },
  { id: "b2", title: "Kite Weather", author: "Tom Aldane", copies: 1 },
  { id: "b3", title: "Night Garden", author: "Priya Shah", copies: 3 },
  { id: "b4", title: "A Map of Rivers", author: "Lena Ott", copies: 1 },
];
const MEMBERS = [
  { id: "m1", name: "Ada Quist" },
  { id: "m2", name: "Bo Lund" },
  { id: "m3", name: "Cy Moreno" },
];

// Your classes go here.
class Book {
  constructor(id, title, author, copies) {
    this.id = id;
    this.title = title;
    this.author = author;
    this.copies = copies;
    this.onLoan = 0;
  }

  get available() {
    return this.copies - this.onLoan;
  }

  toString() {
    return `${this.title} by ${this.author}`;
  }
}

class Member {
  constructor(id, name) {
    this.id = id;
    this.name = name;
    this.borrowed = 0;
  }
}

class Loan {
  constructor(book, member, startDay) {
    this.book = book;
    this.member = member;
    this.startDay = startDay;
    this.dueDay = startDay + LOAN_DAYS;
  }
}

class Library {
  static FINE_PER_DAY = 0.25;
  static MAX_FINE = 5;

  static fineFor(daysLate) {
    return Math.min(daysLate * Library.FINE_PER_DAY, Library.MAX_FINE);
  }

  #today;

  constructor(name, today) {
    this.name = name;
    this.#today = today;
    this.books = [];
    this.members = [];
    this.loans = [];
  }

  get today() {
    return this.#today;
  }

  set today(day) {
    if (day > this.#today) {
      this.#today = day;
    }
  }

  get overdue() {
    return this.loans.filter((loan) => loan.dueDay < this.today);
  }

  addBook(book) {
    this.books.push(book);
  }

  addMember(member) {
    this.members.push(member);
  }

  findBook(id) {
    return this.books.find((book) => book.id === id);
  }

  findMember(id) {
    return this.members.find((member) => member.id === id);
  }

  lend(bookId, memberId) {
    const book = this.findBook(bookId);
    const member = this.findMember(memberId);
    if (book.available === 0) {
      return `${book.title} has no copies in`;
    }
    if (member.borrowed >= MAX_LOANS) {
      return `${member.name} already has ${MAX_LOANS} books`;
    }
    const loan = new Loan(book, member, this.today);
    this.loans.push(loan);
    book.onLoan += 1;
    member.borrowed += 1;
    return `Lent ${book.title} to ${member.name}, due day ${loan.dueDay}`;
  }

  returnBook(bookId, memberId) {
    const book = this.findBook(bookId);
    const member = this.findMember(memberId);
    const index = this.loans.findIndex((loan) => loan.book === book && loan.member === member);
    if (index === -1) {
      return `${member.name} does not have ${book.title}`;
    }
    this.loans.splice(index, 1);
    book.onLoan -= 1;
    member.borrowed -= 1;
    return `${member.name} returned ${book.title}`;
  }
}

// The library and the day at the desk go here.
const books = BOOKS.map((data) => new Book(data.id, data.title, data.author, data.copies));
const members = MEMBERS.map((data) => new Member(data.id, data.name));

const library = new Library("Elm Street Library", 100);
books.forEach((book) => library.addBook(book));
members.forEach((member) => library.addMember(member));

const log = [];
log.push(library.lend("b2", "m2"));
log.push(library.lend("b1", "m1"));
library.today = 103;
log.push(library.lend("b3", "m1"));
log.push(library.lend("b2", "m3"));
library.today = 108;
log.push(library.lend("b4", "m1"));
log.push(library.lend("b3", "m1"));
library.today = 112;
log.push(library.returnBook("b1", "m1"));
log.push(library.lend("b3", "m3"));
library.today = TODAY;
library.today = 95; // a slip of the pen: the calendar must not go back

// The card. Each row shows a question mark until your code works it out.
const cardTitle = library.name;
const dayLine = `Day ${library.today}`;
const titleCount = books.length;
const shelfLines = library.books
  .map((book) => `${book} (${book.available} of ${book.copies} in)`)
  .join("\n");
const memberLines = library.members
  .map((member) => `${member.name}: ${member.borrowed} of ${MAX_LOANS}`)
  .join("\n");
const loanCount = library.loans.length;
const overdueLines = library.overdue
  .map((loan) => {
    const daysLate = library.today - loan.dueDay;
    const fine = Library.fineFor(daysLate);
    return `${loan.book.title} (${loan.member.name}), ${daysLate} days late, $${fine.toFixed(2)}`;
  })
  .join("\n");
const fineTotal = library.overdue.reduce(
  (sum, loan) => sum + Library.fineFor(library.today - loan.dueDay),
  0,
);
const totalFines = `$${fineTotal.toFixed(2)}`;
const deskLog = log.join("\n");

render({
  title: cardTitle,
  day: dayLine,
  titles: titleCount,
  shelf: shelfLines,
  members: memberLines,
  loans: loanCount,
  overdue: overdueLines,
  fines: totalFines,
  log: deskLog,
});
