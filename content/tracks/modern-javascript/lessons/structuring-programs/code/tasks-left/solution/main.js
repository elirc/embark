import { tasks, addTask, completeTask } from "./state.js";
import { formatTasks, formatLeft } from "./render.js";
import { countLeft } from "./logic.js";

addTask("Pack the tent");
addTask("Check the map");
addTask("Fill the bottles");
completeTask("Check the map");

console.log(formatTasks(tasks));
// Print how many tasks are left here.
const leftLine = formatLeft(countLeft(tasks));
console.log(leftLine);
