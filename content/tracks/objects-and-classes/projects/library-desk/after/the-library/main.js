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

class Library {
  constructor(name, today) {
    this.name = name;
    this.today = today;
    this.books = [];
    this.members = [];
    this.loans = [];
  }

  addBook(book) {
    this.books.push(book);
  }

  addMember(member) {
    this.members.push(member);
  }
}

// The library and the day at the desk go here.
const books = BOOKS.map((data) => new Book(data.id, data.title, data.author, data.copies));
const members = MEMBERS.map((data) => new Member(data.id, data.name));

const library = new Library("Elm Street Library", 100);
books.forEach((book) => library.addBook(book));
members.forEach((member) => library.addMember(member));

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
const loanCount = "?";
const overdueLines = "?";
const totalFines = "?";
const deskLog = "?";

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
