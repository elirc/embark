// main.js: the entry file. It wires the other modules together.
import { books, addBook, markRead } from "./state.js";
import { pagesRead } from "./logic.js";
import { formatLog } from "./render.js";

addBook("The River Map", 240);
addBook("Small Engines", 180);
markRead("The River Map");

console.log(formatLog(books, pagesRead(books)));
