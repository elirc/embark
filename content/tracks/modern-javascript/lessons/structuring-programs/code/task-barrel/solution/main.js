import { tasks, addTask, formatTasks, formatCount } from "./tasks/index.js";

addTask("Pack the tent");
addTask("Check the map");

console.log(formatTasks(tasks));
console.log(formatCount(tasks));
