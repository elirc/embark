import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import, the rules and the data locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 19 }];

/** A hoist/card check: the last card shows these fields (other fields are ignored). */
const cardShows = (fields: Record<string, unknown>, message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/card" as const,
  predicate: "cardShows",
  args: [fields],
  message,
});

/** A hoist/card check: the text the last card shows for `field` matches `pattern`. */
const cardMatches = (field: string, pattern: string, message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/card" as const,
  predicate: "cardFieldMatches",
  args: [field, pattern],
  message,
});

/**
 * A call check. `fn` may be a method path such as `library.lend`: the checker calls it on the
 * object left by the run, with `this` set to that object. Calls within one task share that
 * object, so a call that changes the library comes after the calls that must not.
 */
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

const value = (name: string, expected: unknown, message: string) => ({
  type: "value" as const,
  name,
  expected,
  message,
});

/** A structure check: a class called `name` is declared. */
const declaresClass = (name: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "declaration" as const, name, kind: "class" as const },
  message,
});

/** A structure check: the method, getter or setter `within` uses `this`. */
const usesThisIn = (within: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "keyword" as const, name: "this" },
  within,
  message,
});

const SHELF_FULL =
  "The Salt Road by Ines Moro (2 of 2 in)\nKite Weather by Tom Aldane (1 of 1 in)\nNight Garden by Priya Shah (3 of 3 in)\nA Map of Rivers by Lena Ott (1 of 1 in)";

const LOG_AFTER_LENDING =
  "Lent Kite Weather to Bo Lund, due day 114\nLent The Salt Road to Ada Quist, due day 114\nLent Night Garden to Ada Quist, due day 117\nKite Weather has no copies in\nLent A Map of Rivers to Ada Quist, due day 122\nAda Quist already has 3 books";

const OVERDUE_WITH_FINES =
  "Kite Weather (Bo Lund), 6 days late, $1.50\nNight Garden (Ada Quist), 3 days late, $0.75";

export default defineProject({
  slug: "library-desk",
  track: "objects-and-classes",
  title: "Library desk",
  pitch:
    "A small neighbourhood library still runs its loans desk on paper. You will model it with four classes: a Book that knows how many copies are in, a Member with a borrowing limit, a Loan with a due date, and a Library that holds them all and enforces the rules. Then you replay three weeks of the desk diary: lend books, refuse loans that break a rule, take returns, list what is overdue with a getter, work out fines with a static method and guard the calendar with a private field and a setter. Every task fills in or changes a row of the library's card.",
  minutes: 180,
  access: "free",
  concepts: [
    "classes",
    "constructors",
    "this",
    "methods",
    "getters",
    "setters",
    "static-methods",
    "private-fields",
    "composition",
  ],
  prerequisites: [
    "objects-and-classes/this",
    "objects-and-classes/classes",
    "objects-and-classes/methods-getters-setters",
    "objects-and-classes/private-and-static",
    "objects-and-classes/composition",
    "arrays-and-objects/objects",
    "arrays-and-objects/changing-arrays",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "functions/function-expressions-and-arrows",
  ],
  mode: "canvas",
  helpers: ["hoist/card"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a loans desk modelled with classes.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Classes, constructors, methods, getters, setters, statics and private fields.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished desk and see how the four classes fit together.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "blueprints",
      title: "Blueprints for objects",
      summary: "A class describes a kind of object; new builds one; methods use this.",
      kind: "concept",
      body: mdx("steps/04-blueprints.mdx"),
      example: {
        files: {
          "main.js":
            'class Plant {\n  constructor(name, height) {\n    this.name = name;\n    this.height = height;\n    this.watered = false;\n  }\n\n  water() {\n    this.watered = true;\n  }\n\n  toString() {\n    return `${this.name}, ${this.height} cm`;\n  }\n}\n\nconst fern = new Plant("Fern", 40);\nconst cactus = new Plant("Cactus", 12);\nfern.water();\n\nconsole.log(fern.name, fern.watered);\nconsole.log(cactus.name, cactus.watered);\nconsole.log(`On the window sill: ${cactus}`);\nconsole.log(fern);\n',
        },
        mode: "console",
      },
    },
    {
      id: "books-on-the-shelf",
      title: "Books on the shelf",
      summary: "Write the Book class, build one book per row of data and list them on the card.",
      kind: "practice",
      body: mdx("steps/05-books-on-the-shelf.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "book-class",
          text: "Write a class `Book` whose constructor takes `id`, `title`, `author` and `copies`, stores each one on `this`, and sets `onLoan` to 0. Then set `books` to `BOOKS` mapped to `new Book(...)` objects, and `titleCount` to the number of books.",
          checks: [
            declaresClass("Book", "Declare a class called `Book`."),
            value("books.length", 4, "`books` should hold one book for every entry in `BOOKS`."),
            value(
              "books[1]",
              { id: "b2", title: "Kite Weather", author: "Tom Aldane", copies: 1, onLoan: 0 },
              "Each book should store its id, title, author and copies from the data, and start with `onLoan` at 0, with no other properties.",
            ),
            cardShows(
              { titles: 4 },
              "The titles row on the card should show how many books there are, as a number.",
            ),
          ],
          hints: [
            "The constructor runs once for every `new Book(...)`. Each parameter becomes a property of the new object.",
            "Inside a [constructor](/reference/constructor), [this](/reference/this) is the new object, so `this.title = title;` stores a value on it. `map` with an arrow function turns every plain data object into a `Book`. See [Classes and constructors](/lessons/objects-and-classes/classes).",
            "class Book {\n  constructor(id, title, author, copies) {\n    this.id = __;\n    this.title = _____;\n    this.author = ______;\n    this.copies = ______;\n    this.onLoan = _;\n  }\n}\n\nconst books = BOOKS.map((data) => new ____(data.id, data.title, data.author, data.copies));\n\nconst titleCount = books.______;",
          ],
        },
        {
          id: "to-string",
          text: 'Give `Book` a `toString()` method that returns the title, the word `by` and the author, such as `Kite Weather by Tom Aldane`. Set `shelfLines` to one line per book, made with `${book}`, joined with `"\\n"`.',
          checks: [
            call(
              "books.1.toString",
              [],
              "Kite Weather by Tom Aldane",
              "Calling `toString()` on a book should return its title, the word by and its author.",
            ),
            cardShows(
              {
                shelf:
                  "The Salt Road by Ines Moro\nKite Weather by Tom Aldane\nNight Garden by Priya Shah\nA Map of Rivers by Lena Ott",
              },
              "The shelf row should show every book on its own line, in the order of `BOOKS`.",
            ),
          ],
          hints: [
            "A method is written inside the class body, after the constructor, without the word `function`. It reads the book's own title and author.",
            "A [method](/reference/method) reads its object through [this](/reference/this). When JavaScript needs an object as text, for example inside a [template literal](/reference/template-literal), it calls the object's `toString()`. See [Classes and constructors](/lessons/objects-and-classes/classes).",
            '  toString() {\n    return `${this._____} by ${this.______}`;\n  }\n\nconst shelfLines = books.map((book) => `${____}`).join("__");',
          ],
        },
      ],
      filesAfter: files("after/books-on-the-shelf"),
    },
    {
      id: "worked-out-on-reading",
      title: "Worked out on reading",
      summary: "A getter looks like a property but runs code each time it is read.",
      kind: "concept",
      body: mdx("steps/06-worked-out-on-reading.mdx"),
      example: {
        files: {
          "main.js":
            'class Jar {\n  constructor(label, capacity) {\n    this.label = label;\n    this.capacity = capacity;\n    this.filled = 0;\n  }\n\n  get space() {\n    return this.capacity - this.filled;\n  }\n}\n\nconst jar = new Jar("Honey", 500);\nconsole.log(jar.space);\njar.filled = 320;\nconsole.log(jar.space);\nconsole.log(Object.keys(jar));\n',
        },
        mode: "console",
      },
    },
    {
      id: "copies-and-members",
      title: "Copies and members",
      summary: "Count the copies that are in with a getter, and add the Member class.",
      kind: "practice",
      body: mdx("steps/07-copies-and-members.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "available-getter",
          text: "Give `Book` a getter `available` that returns `copies` minus `onLoan`. Then end every shelf line with the copies that are in, such as `Kite Weather by Tom Aldane (1 of 1 in)`.",
          checks: [
            cardShows(
              { shelf: SHELF_FULL },
              "Every shelf line should end with a space and, in round brackets, how many copies are in out of how many the library owns.",
            ),
            usesThisIn(
              "available",
              "Write `available` as a getter in `Book` that works the number out from `this.copies` and `this.onLoan`.",
            ),
            value(
              "books[0]",
              { id: "b1", title: "The Salt Road", author: "Ines Moro", copies: 2, onLoan: 0 },
              "A book should still store only its id, title, author, copies and `onLoan`. The number available is worked out by the getter each time, not stored.",
            ),
          ],
          hints: [
            "Write `get available()` in the class body, like a method with the word `get` in front. Read it without brackets: `book.available`.",
            "A [getter](/reference/getter) runs every time the property is read, so it always matches the current `onLoan`. Add it to the [template literal](/reference/template-literal) of each shelf line. See [Methods, getters and setters](/lessons/objects-and-classes/methods-getters-setters).",
            '  get _________() {\n    return this.______ - this.______;\n  }\n\nconst shelfLines = books\n  .map((book) => `${book} (${book.available} of ${book.______} in)`)\n  .join("\\n");',
          ],
        },
        {
          id: "member-class",
          text: "Write a class `Member` whose constructor takes `id` and `name`, stores them, and sets `borrowed` to 0. Set `members` to `MEMBERS` mapped to members, and `memberLines` to one line per member, such as `Ada Quist: 0 of 3`, using `MAX_LOANS`.",
          checks: [
            declaresClass("Member", "Declare a class called `Member`."),
            value(
              "members.length",
              3,
              "`members` should hold one member for every entry in `MEMBERS`.",
            ),
            value(
              "members[2]",
              { id: "m3", name: "Cy Moreno", borrowed: 0 },
              "Each member should store its id and name from the data, and start with `borrowed` at 0, with no other properties.",
            ),
            cardShows(
              { members: "Ada Quist: 0 of 3\nBo Lund: 0 of 3\nCy Moreno: 0 of 3" },
              "The members row should show each member on a line: the name, a colon, how many books they have, the word of and the limit.",
            ),
          ],
          hints: [
            "`Member` looks like `Book`, with fewer properties. The line for each member comes from a `map` over `members`.",
            "Each `new Member(...)` builds a separate [object](/reference/object) from the same [class](/reference/class). Use `MAX_LOANS` in the [template literal](/reference/template-literal) instead of typing 3. See [Classes and constructors](/lessons/objects-and-classes/classes).",
            'class Member {\n  constructor(id, name) {\n    this.id = __;\n    this.name = ____;\n    this.borrowed = _;\n  }\n}\n\nconst members = MEMBERS.map((data) => new ______(data.id, data.____));\n\nconst memberLines = members\n  .map((member) => `${member.____}: ${member.________} of ${_________}`)\n  .join("\\n");',
          ],
        },
      ],
      filesAfter: files("after/copies-and-members"),
    },
    {
      id: "objects-that-hold-objects",
      title: "Objects that hold objects",
      summary: "One object keeps lists of others, and methods add to them and find in them.",
      kind: "concept",
      body: mdx("steps/08-objects-that-hold-objects.mdx"),
      example: {
        files: {
          "main.js":
            'class Bike {\n  constructor(code, colour) {\n    this.code = code;\n    this.colour = colour;\n  }\n}\n\nclass BikeRack {\n  constructor(street) {\n    this.street = street;\n    this.bikes = [];\n  }\n\n  park(bike) {\n    this.bikes.push(bike);\n  }\n\n  find(code) {\n    return this.bikes.find((bike) => bike.code === code);\n  }\n}\n\nconst rack = new BikeRack("Mill Lane");\nconst blue = new Bike("K12", "blue");\nrack.park(blue);\nrack.park(new Bike("L40", "red"));\n\nconsole.log(rack.bikes.length);\nconsole.log(rack.find("L40").colour);\nconsole.log(rack.find("Z99"));\n\nblue.colour = "green";\nconsole.log(rack.find("K12").colour);\n',
        },
        mode: "console",
      },
    },
    {
      id: "the-library",
      title: "The library",
      summary: "Write the Library class that holds the books, the members and the loans.",
      kind: "practice",
      body: mdx("steps/09-the-library.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "library-class",
          text: 'Write a class `Library` whose constructor takes `name` and `today`, stores them, and starts `books`, `members` and `loans` as empty arrays. Give it `addBook(book)` and `addMember(member)`, which push onto those arrays. Create `library` as `new Library("Elm Street Library", 100)`, add every book and member to it, and show `library.name` and `Day ${library.today}` at the top of the card.',
          checks: [
            declaresClass("Library", "Declare a class called `Library`."),
            value(
              "library.books.length",
              4,
              "`library.books` should hold every book, added with `addBook`.",
            ),
            value(
              "library.members[2].name",
              "Cy Moreno",
              "`library.members` should hold every member, added with `addMember`, in the order of `MEMBERS`.",
            ),
            value("library.loans.length", 0, "`library.loans` should start as an empty array."),
            value("library.today", 100, "The library's `today` should start at day 100."),
            cardShows(
              { title: "Elm Street Library", day: "Day 100" },
              "The card's heading should be the library's name, and the day row should read the library's own day.",
            ),
          ],
          hints: [
            "The constructor sets five properties. The two methods are one line each. Then `forEach` over `books` and `members` calls them.",
            "Building the library out of other objects is [composition](/reference/composition). It keeps the same book [objects](/reference/object) that are in `books`, not copies, because arrays hold [references](/reference/reference). In `addBook`, [this](/reference/this) is the library the method was called on. See [Composition over inheritance](/lessons/objects-and-classes/composition).",
            'class Library {\n  constructor(name, today) {\n    this.name = ____;\n    this.today = _____;\n    this.books = __;\n    this.members = __;\n    this.loans = __;\n  }\n\n  addBook(book) {\n    this.books.____(book);\n  }\n\n  addMember(member) {\n    this._______.push(member);\n  }\n}\n\nconst library = new _______("Elm Street Library", ___);\nbooks.forEach((book) => library._______(book));\nmembers.forEach((member) => library.addMember(______));\n\nconst cardTitle = library.____;\nconst dayLine = `Day ${library._____}`;',
          ],
        },
      ],
      filesAfter: files("after/the-library"),
    },
    {
      id: "rules-in-methods",
      title: "Rules in methods",
      summary: "A method checks its rules first, then changes several objects together.",
      kind: "concept",
      body: mdx("steps/10-rules-in-methods.mdx"),
      example: {
        files: {
          "main.js":
            'class Ticket {\n  constructor(show, seat) {\n    this.show = show;\n    this.seat = seat;\n  }\n}\n\nclass BoxOffice {\n  constructor(seats) {\n    this.seats = seats;\n    this.sold = [];\n  }\n\n  sell(show) {\n    if (this.sold.length >= this.seats) {\n      return `${show} is sold out`;\n    }\n    const ticket = new Ticket(show, this.sold.length + 1);\n    this.sold.push(ticket);\n    return `Seat ${ticket.seat} for ${show}`;\n  }\n}\n\nconst office = new BoxOffice(2);\nconsole.log(office.sell("Moon Play"));\nconsole.log(office.sell("Moon Play"));\nconsole.log(office.sell("Moon Play"));\nconsole.log(office.sold.length);\n',
        },
        mode: "console",
      },
    },
    {
      id: "lend-books",
      title: "Lend books",
      summary: "Write Loan and lend, then add the two rules that can refuse a loan.",
      kind: "practice",
      body: mdx("steps/11-lend-books.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "lend",
          text: "Write a class `Loan` whose constructor takes `book`, `member` and `startDay`, stores them, and sets `dueDay` to `startDay + LOAN_DAYS`. Give `Library` the methods `findBook(id)`, `findMember(id)` and `lend(bookId, memberId)`. `lend` finds both, makes a `Loan` that starts on the library's `today`, pushes it onto `loans`, adds 1 to the book's `onLoan` and the member's `borrowed`, and returns text such as `Lent Kite Weather to Bo Lund, due day 114`. On day 100, lend `b2` to `m2` and `b1` to `m1`, pushing each reply onto a `log` array, and show the loans count and the log on the card.",
          checks: [
            declaresClass("Loan", "Declare a class called `Loan`."),
            value(
              "library.loans[0].dueDay",
              114,
              "The first loan starts on day 100, so it should be due `LOAN_DAYS` days later.",
            ),
            value(
              "library.loans[1].member.name",
              "Ada Quist",
              "The second loan should hold the member object for Ada Quist, not just her id.",
            ),
            cardMatches(
              "shelf",
              "Kite Weather by Tom Aldane \\(0 of 1 in\\)",
              "Lending a book should take one copy off the shelf, so Kite Weather shows no copies in.",
            ),
            cardMatches(
              "members",
              "Bo Lund: 1 of 3",
              "Lending a book should add one to the member's books, so Bo Lund shows 1 of 3.",
            ),
            cardMatches(
              "log",
              "^Lent Kite Weather to Bo Lund, due day 114\\nLent The Salt Road to Ada Quist, due day 114",
              "The log should start with the two replies from `lend`, one per line, worded like the example in the task.",
            ),
          ],
          hints: [
            "Write `Loan` first; it is a constructor and nothing else. In `lend`, look the book and the member up by id, build the loan, then change the three objects that know about it.",
            "Use the array method `find` to return the first book whose `id` matches, or undefined. A [method](/reference/method) can call another method of the same object with `this.findBook(id)`. See [Composition over inheritance](/lessons/objects-and-classes/composition).",
            '  lend(bookId, memberId) {\n    const book = this.________(bookId);\n    const member = this.findMember(________);\n    const loan = new ____(book, member, this._____);\n    this.loans.push(____);\n    book.onLoan += _;\n    member.borrowed += _;\n    return `Lent ${book._____} to ${member.____}, due day ${loan.______}`;\n  }\n\nconst log = [];\nlog.push(library.lend("b2", "m2"));\nlog.push(library.lend("b1", "m1"));',
          ],
        },
        {
          id: "lending-rules",
          text: "Make `lend` refuse a loan, changing nothing, in two cases. First, when the book has no copies available, return text such as `Kite Weather has no copies in`. Then, when the member already has `MAX_LOANS` books, return text such as `Ada Quist already has 3 books`. Add to the diary: on day 103 (set `library.today = 103`), lend `b3` to `m1` and `b2` to `m3`; on day 108, lend `b4` to `m1` and `b3` to `m1`.",
          checks: [
            cardShows(
              { log: LOG_AFTER_LENDING },
              "The log should hold all six replies of the diary, including the two refusals, one per line.",
            ),
            call(
              "library.lend",
              ["b4", "m2"],
              "A Map of Rivers has no copies in",
              "Lending a book with no copies in should be refused with the book's title and the words has no copies in.",
            ),
            call(
              "library.lend",
              ["b1", "m1"],
              "Ada Quist already has 3 books",
              "Lending to a member who already has `MAX_LOANS` books should be refused with their name and the limit.",
            ),
            value(
              "library.loans.length",
              4,
              "A refused loan should not be added to `library.loans`.",
            ),
            cardMatches(
              "members",
              "Ada Quist: 3 of 3",
              "A refused loan should not change the member's count of books.",
            ),
            call(
              "library.lend",
              ["b3", "m2"],
              "Lent Night Garden to Bo Lund, due day 122",
              "A loan that breaks no rule should still go ahead, due 14 days after the library's day.",
            ),
          ],
          hints: [
            "Put the two checks at the top of `lend`, after finding the book and the member and before anything changes. Each one returns early.",
            "The book's `available` getter says how many copies are in. An [early return](/reference/early-return) leaves the method straight away, so the lines that change the objects never run. See the Rules in methods step.",
            '    if (book._________ === 0) {\n      return `${book.title} has no copies in`;\n    }\n    if (member.borrowed >= _________) {\n      return `${member.name} already has ${MAX_LOANS} books`;\n    }\n\nlibrary.today = ___;\nlog.push(library.lend("b3", "m1"));\nlog.push(library.lend("b2", "m3"));',
          ],
        },
      ],
      filesAfter: files("after/lend-books"),
    },
    {
      id: "giving-back",
      title: "Giving back",
      summary: "Remove one object from a list inside a method, and filter a list in a getter.",
      kind: "concept",
      body: mdx("steps/12-giving-back.mdx"),
      example: {
        files: {
          "main.js":
            'class Pantry {\n  constructor(today) {\n    this.today = today;\n    this.jars = [];\n  }\n\n  add(name, bestBefore) {\n    this.jars.push({ name, bestBefore });\n  }\n\n  take(name) {\n    const index = this.jars.findIndex((jar) => jar.name === name);\n    if (index === -1) {\n      return `No ${name} in the pantry`;\n    }\n    this.jars.splice(index, 1);\n    return `Took the ${name}`;\n  }\n\n  get expired() {\n    return this.jars.filter((jar) => jar.bestBefore < this.today);\n  }\n}\n\nconst pantry = new Pantry(30);\npantry.add("jam", 45);\npantry.add("pickles", 21);\npantry.add("honey", 28);\n\nconsole.log(pantry.take("jam"));\nconsole.log(pantry.take("jam"));\nconsole.log(pantry.expired.map((jar) => jar.name));\npantry.today = 25;\nconsole.log(pantry.expired.map((jar) => jar.name));\n',
        },
        mode: "console",
      },
    },
    {
      id: "returns-and-overdue",
      title: "Returns and overdue loans",
      summary: "Take a book back, then list every loan past its due day with a getter.",
      kind: "practice",
      body: mdx("steps/13-returns-and-overdue.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "return-book",
          text: "Give `Library` a method `returnBook(bookId, memberId)`. It finds the loan of that book to that member with `findIndex`, removes it with `splice`, takes 1 off the book's `onLoan` and the member's `borrowed`, and returns text such as `Ada Quist returned The Salt Road`. When there is no such loan, it changes nothing and returns text such as `Bo Lund does not have Kite Weather`. In the diary, on day 112, Ada Quist returns `b1`, then `b3` is lent to `m3`.",
          checks: [
            cardMatches(
              "log",
              "Ada Quist returned The Salt Road\\nLent Night Garden to Cy Moreno, due day 126$",
              "The log should end with the reply for the return, then the reply for the new loan.",
            ),
            value(
              "library.loans.length",
              4,
              "Returning a book should remove its loan from `library.loans`.",
            ),
            cardMatches(
              "shelf",
              "The Salt Road by Ines Moro \\(2 of 2 in\\)",
              "A returned book should go back on the shelf, so both copies of The Salt Road are in.",
            ),
            call(
              "library.returnBook",
              ["b2", "m3"],
              "Cy Moreno does not have Kite Weather",
              "Returning a book that member does not have should change nothing and say so, with the member's name and the book's title.",
            ),
            call(
              "library.returnBook",
              ["b2", "m2"],
              "Bo Lund returned Kite Weather",
              "Returning a book the member does have should say who returned which book.",
            ),
          ],
          hints: [
            "A loan matches when its `book` is this book and its `member` is this member. Find its position first, and only remove it when it was found.",
            "`findIndex` returns -1 when nothing matches, and `splice(index, 1)` removes one item. You can compare the loan's objects with [strict equality](/reference/strict-equality), because the loan holds the very same objects the library holds. See the Giving back step.",
            "  returnBook(bookId, memberId) {\n    const book = this.findBook(bookId);\n    const member = this.findMember(memberId);\n    const index = this.loans.findIndex((loan) => loan.book === ____ && loan.member === ______);\n    if (index === __) {\n      return `${member.name} does not have ${book.title}`;\n    }\n    this.loans.______(index, 1);\n    book.onLoan -= 1;\n    member.borrowed -= 1;\n    return `${member.name} returned ${book.title}`;\n  }",
          ],
        },
        {
          id: "overdue-getter",
          text: "Give `Library` a getter `overdue` that returns the loans whose `dueDay` is before the library's `today`. At the end of the diary, set `library.today` to `TODAY`. Show one overdue loan per line, such as `Kite Weather (Bo Lund), due day 114`.",
          checks: [
            cardShows(
              { day: "Day 120" },
              "At the end of the diary the library's day should be `TODAY`.",
            ),
            cardShows(
              {
                overdue:
                  "Kite Weather (Bo Lund), due day 114\nNight Garden (Ada Quist), due day 117",
              },
              "The overdue row should list every loan due before today, one per line: the title, the member in round brackets, and the due day.",
            ),
            usesThisIn(
              "overdue",
              "Write `overdue` as a getter in `Library` that reads `this.loans` and `this.today`.",
            ),
          ],
          hints: [
            "Read the getter without brackets: `library.overdue.map(...)`. A loan is overdue when its due day is smaller than today.",
            "A [getter](/reference/getter) can return a new array made with [filter](/reference/array-filter). It is worked out again on every read, so it always uses the latest day. See [Methods, getters and setters](/lessons/objects-and-classes/methods-getters-setters).",
            '  get _______() {\n    return this.loans.filter((loan) => loan.______ < this._____);\n  }\n\nlibrary.today = _____;\n\nconst overdueLines = library.overdue\n  .map((loan) => `${loan.book.title} (${loan.member.____}), due day ${loan.______}`)\n  .join("\\n");',
          ],
        },
      ],
      filesAfter: files("after/returns-and-overdue"),
    },
    {
      id: "class-level-tools",
      title: "Class-level tools",
      summary: "Static members belong to the class; private fields hide data behind a setter.",
      kind: "concept",
      body: mdx("steps/14-class-level-tools.mdx"),
      example: {
        files: {
          "main.js":
            "class Thermostat {\n  static MIN = 10;\n  static MAX = 30;\n\n  static clamp(degrees) {\n    return Math.min(Math.max(degrees, Thermostat.MIN), Thermostat.MAX);\n  }\n\n  #target;\n\n  constructor(target) {\n    this.#target = Thermostat.clamp(target);\n  }\n\n  get target() {\n    return this.#target;\n  }\n\n  set target(degrees) {\n    if (degrees >= Thermostat.MIN && degrees <= Thermostat.MAX) {\n      this.#target = degrees;\n    }\n  }\n}\n\nconsole.log(Thermostat.clamp(45));\nconst hall = new Thermostat(19);\nhall.target = 21;\nconsole.log(hall.target);\nhall.target = 80;\nconsole.log(hall.target);\nconsole.log(Object.keys(hall));\nconsole.log(hall.clamp);\n",
        },
        mode: "console",
      },
    },
    {
      id: "fines-and-the-calendar",
      title: "Fines and the calendar",
      summary: "Work out fines with a static method, and stop the calendar going back.",
      kind: "practice",
      body: mdx("steps/15-fines-and-the-calendar.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "static-fine",
          text: "Give `Library` two static fields, `FINE_PER_DAY = 0.25` and `MAX_FINE = 5`, and a static method `fineFor(daysLate)` that returns the days times `FINE_PER_DAY`, but never more than `MAX_FINE`. Write each overdue line as `Kite Weather (Bo Lund), 6 days late, $1.50`, and show the total of the fines, such as `$2.25`, in the fines row.",
          checks: [
            call(
              "Library.fineFor",
              [6],
              1.5,
              "`Library.fineFor(6)` should return the fine for six days late.",
            ),
            call("Library.fineFor", [0], 0, "A loan that is 0 days late should have no fine."),
            call(
              "Library.fineFor",
              [40],
              5,
              "No fine should be bigger than `MAX_FINE`, however late the book is.",
            ),
            cardShows(
              { overdue: OVERDUE_WITH_FINES },
              "Each overdue line should give the title, the member in round brackets, the days late and the fine with two decimals after a dollar sign.",
            ),
            cardShows(
              { fines: "$2.25" },
              "The fines row should show the total of every overdue fine, with a dollar sign and two decimals.",
            ),
          ],
          hints: [
            "Call the method on the class, not on the library: `Library.fineFor(6)`. The days late are today minus the due day.",
            "A [static method](/reference/static-method) belongs to the class itself. `Math.min` returns the smaller of two numbers, which makes a cap. `toFixed(2)` writes a number with two decimals. Add the fines up with [reduce](/reference/array-reduce). See [Private fields and statics](/lessons/objects-and-classes/private-and-static).",
            "  static FINE_PER_DAY = ____;\n  static MAX_FINE = _;\n\n  static fineFor(daysLate) {\n    return Math.___(daysLate * Library.FINE_PER_DAY, Library.________);\n  }\n\nconst fineTotal = library.overdue.reduce(\n  (sum, loan) => sum + Library.fineFor(library.today - loan.______),\n  _,\n);\nconst totalFines = `$${fineTotal.toFixed(_)}`;",
          ],
        },
        {
          id: "guard-the-calendar",
          text: "Add the line `library.today = 95;` at the end of the diary and watch the card break. Then keep the day in a private field `#today`, read it with a getter `today`, and write a setter `today` that only accepts a day later than the current one, so the slip changes nothing.",
          checks: [
            usesThisIn(
              "today",
              "Write a getter and a setter called `today` in `Library` that keep the day in a private field.",
            ),
            cardShows(
              { day: "Day 120" },
              "A day earlier than the library's day should be ignored, so the day row still shows today.",
            ),
            cardShows(
              { overdue: OVERDUE_WITH_FINES },
              "The overdue list should not change when someone tries to move the calendar back.",
            ),
          ],
          hints: [
            "The setter runs on `library.today = 95`. Inside it, compare the new day with the one you have, and store it only when it is later.",
            "A [setter](/reference/setter) and a getter with the same name cannot store the value under that name too, so they use a [private field](/reference/private-field) such as `#today`, declared at the top of the class body. The constructor sets `this.#today`. See [Private fields and statics](/lessons/objects-and-classes/private-and-static) and [Methods, getters and setters](/lessons/objects-and-classes/methods-getters-setters).",
            "  #today;\n\n  constructor(name, today) {\n    this.name = name;\n    this.#today = _____;\n    // ...\n  }\n\n  get today() {\n    return this.______;\n  }\n\n  set today(day) {\n    if (day _ this.#today) {\n      this.#today = ___;\n    }\n  }",
          ],
        },
      ],
      filesAfter: files("after/fines-and-the-calendar"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Four classes that work together, and the tools that keep their data honest.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking the library desk further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a reservation list to Book: when a member asks for a book with no copies in, put them in a queue, and lend it to the first person in the queue when it comes back.",
    "Give Loan a renew() method that moves the due day on by LOAN_DAYS, at most twice, and refuses a renewal for a loan that is already overdue.",
    "Move the card rows into a summary getter on Library that returns the whole object for render, so the bottom of the file shrinks to render(library.summary).",
  ],
});
