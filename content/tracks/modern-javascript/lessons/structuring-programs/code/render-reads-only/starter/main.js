import { tasks, addTask } from "./state.js";
import { formatByTitle } from "./render.js";

addTask("Water the plants");
addTask("Call the library");
addTask("Buy stamps");

console.log(formatByTitle(tasks));
console.log(`First added: ${tasks[0].title}`);
